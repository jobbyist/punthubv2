/** Writes match campaign drafts and queues the onboarding steps an admin has switched on. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { playRestrictedMembers } from "./audience.server";
import { isMajorMatch, matchDraft, type MatchFixture } from "./major-matches";
import { isDue, isOnboardingStep, type OnboardingStep } from "./onboarding";

const LOOK_AHEAD_DAYS = 7;

export async function draftMajorMatches(db: SupabaseClient, now = new Date()): Promise<number> {
  const { data, error } = await db
    .from("fixtures")
    .select("id, sport, competition, home, away, kickoff_at, status")
    .eq("sport", "soccer")
    .eq("status", "scheduled")
    .gt("kickoff_at", new Date(now.getTime() + 12 * 3_600_000).toISOString())
    .lt("kickoff_at", new Date(now.getTime() + LOOK_AHEAD_DAYS * 86_400_000).toISOString())
    .order("kickoff_at")
    .limit(1000);
  if (error) throw new Error(error.message);
  const major = ((data ?? []) as MatchFixture[]).filter(isMajorMatch);
  if (!major.length) return 0;
  const saved = await db
    .from("marketing_email_campaigns")
    .upsert(major.map(matchDraft), { onConflict: "match_fixture_id", ignoreDuplicates: true })
    .select("id");
  if (saved.error) throw new Error(saved.error.message);
  return saved.data?.length ?? 0;
}

interface Account {
  id: string;
  email: string;
  createdAt: string;
}

/** Confirmed, real accounts young enough to be enrolled. */
async function recentAccounts(db: SupabaseClient): Promise<Account[]> {
  const out: Account[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    for (const u of data.users)
      if (u.email && u.email_confirmed_at && !u.user_metadata?.["is_ai_participant"])
        out.push({ id: u.id, email: u.email, createdAt: u.created_at });
    if (data.users.length < 1000) break;
  }
  return out;
}

export async function queueOnboarding(db: SupabaseClient, now = new Date()): Promise<number> {
  const { data: campaigns, error } = await db
    .from("marketing_email_campaigns")
    .select("id, automation_key, kind, subject, content")
    .eq("status", "active")
    .not("automation_key", "is", null);
  if (error) throw new Error(error.message);
  if (!campaigns?.length) return 0;
  const accounts = (await recentAccounts(db)).filter(
    (a) => now.getTime() - Date.parse(a.createdAt) <= 31 * 86_400_000,
  );
  if (!accounts.length) return 0;
  const ids = accounts.map((a) => a.id);
  const [profiles, picks, follows, restricted] = await Promise.all([
    db
      .from("profiles")
      .select("id, is_banned, is_ai_participant, is_18_attested, marketing_opt_in")
      .in("id", ids),
    db.from("predictions").select("user_id").in("user_id", ids).limit(10000),
    db.from("team_follows").select("user_id").in("user_id", ids).limit(10000),
    playRestrictedMembers(db),
  ]);
  for (const r of [profiles, picks, follows]) if (r.error) throw new Error(r.error.message);
  type Profile = {
    id: string;
    is_banned: boolean;
    is_ai_participant: boolean;
    is_18_attested: boolean;
    marketing_opt_in: boolean | null;
  };
  const byId = new Map(((profiles.data ?? []) as Profile[]).map((p) => [p.id, p]));
  const picked = new Set((picks.data ?? []).map((r) => r["user_id"] as string));
  const following = new Set((follows.data ?? []).map((r) => r["user_id"] as string));

  let queued = 0;
  for (const c of campaigns as Record<string, string>[]) {
    const step = c["automation_key"] as OnboardingStep;
    if (!isOnboardingStep(step)) continue;
    for (const a of accounts) {
      const p = byId.get(a.id);
      if (p && (p.is_banned || p.is_ai_participant)) continue;
      if (c["kind"] === "marketing" && (!p?.marketing_opt_in || !p.is_18_attested)) continue;
      if (c["kind"] === "marketing" && restricted.has(a.id)) continue;
      const member = {
        createdAt: a.createdAt,
        hasProfile: Boolean(p),
        hasPick: picked.has(a.id),
        followsTeam: following.has(a.id),
      };
      if (!isDue(step, member, now)) continue;
      // The event key is unique, so a step is queued once per account however often this runs.
      const { error: insertError } = await db.from("email_outbox").insert({
        user_id: p ? a.id : null,
        to_email: p ? null : a.email,
        kind: c["kind"] === "service" ? "service" : "marketing",
        subject: c["subject"],
        body: c["content"],
        priority: 6,
        campaign_id: c["id"],
        event_key: `onboarding:${step}:${a.id}`,
      });
      if (!insertError) queued++;
      else if (insertError.code !== "23505") throw new Error(insertError.message);
    }
  }
  return queued;
}
