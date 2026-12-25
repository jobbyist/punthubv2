import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { readCreditAccess, type CreditPlan } from "@/lib/credit-access";
import type { MeetingSource, PastMeeting } from "@/lib/past-meetings";
import { hasActivePlayRestriction, puntAiOverCeiling } from "@/lib/punt-ai.logic";

export type PastMeetingsResult =
  | {
      ok: true;
      unlocked: boolean;
      /** Set only once unlocked. */
      found: { meetings: PastMeeting[]; sources: MeetingSource[]; researchedAt: string } | null;
      /** Looked up lately with nothing confirmed: there is nothing to sell. */
      nothing: boolean;
      cost: number;
      balance: number;
      plan: CreditPlan;
      left: number;
      charged: number;
    }
  | {
      ok: false;
      code:
        | "unavailable"
        | "account_restricted"
        | "insufficient_credits"
        | "fair_use_reached"
        | "rate_limited";
    };

/**
 * Past meetings of a match's two teams. `find: false` only reports the price and what is already open. With
 * `find: true` the work is done first and credits are taken only when at least one meeting is confirmed.
 */
export const pastMeetings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ fixtureId: z.string().uuid(), find: z.boolean().default(false) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<PastMeetingsResult> => {
    const { userId, supabase } = context as unknown as { userId: string; supabase: SupabaseClient };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { researchMeetings, storedMeetings } = await import("@/lib/past-meetings.server");
    const db = supabaseAdmin as unknown as SupabaseClient;
    const now = new Date();
    const [launched, profile, setting, restrictions, fixture, unlock, credit] = await Promise.all([
      supabase.rpc("mvp_open"),
      db
        .from("profiles")
        .select("is_ai_participant, is_banned, role, posting_paused_until")
        .eq("id", userId)
        .maybeSingle(),
      db.from("app_settings").select("value").eq("key", "punt_ai_enabled").maybeSingle(),
      db
        .from("responsible_play_restrictions")
        .select("kind, ends_at")
        .eq("user_id", userId)
        .in("status", ["active", "reinstatement_requested"]),
      db
        .from("fixtures")
        .select("sport, competition, home, away")
        .eq("id", data.fixtureId)
        .maybeSingle(),
      db
        .from("team_meeting_unlocks")
        .select("fixture_id")
        .eq("user_id", userId)
        .eq("fixture_id", data.fixtureId)
        .maybeSingle(),
      readCreditAccess(db, userId, "past_meetings"),
    ]);
    const member = profile.data;
    const match = fixture.data;
    if (launched.data !== true || !member || member.is_banned || member.is_ai_participant)
      return { ok: false, code: "unavailable" };
    if (!match || match.sport !== "soccer" || unlock.error)
      return { ok: false, code: "unavailable" };
    if (setting.data?.value !== "true" && member.role !== "admin")
      return { ok: false, code: "unavailable" };
    const paused =
      member.posting_paused_until && Date.parse(member.posting_paused_until) > now.getTime();
    if (restrictions.error || paused || hasActivePlayRestriction(restrictions.data ?? [], now))
      return { ok: false, code: "account_restricted" };

    const unlocked = Boolean(unlock.data);
    let stored = await storedMeetings(db, match.home, match.away, now);
    const state = (open: boolean, charged = 0, balance = credit.balance): PastMeetingsResult => ({
      ok: true,
      unlocked: open,
      found: open && stored?.meetings.length ? stored : null,
      nothing: stored?.meetings.length === 0,
      cost: credit.cost,
      balance,
      plan: credit.plan,
      left: credit.left,
      charged,
    });
    if (!data.find) return state(unlocked);
    if (!unlocked && credit.plan === "none")
      return { ok: false, code: credit.pro ? "fair_use_reached" : "insufficient_credits" };

    if (!stored) {
      const { data: usageId, error: usageError } = await db.rpc("punt_ai_claim", {
        p_user: userId,
        p_mode: "live_web",
        p_cache_key: `punt-ai:meetings:${data.fixtureId}`,
      });
      if (usageError) return { ok: false, code: "unavailable" };
      if (!usageId) return { ok: false, code: "rate_limited" };
      const mark = (status: "completed" | "failed") =>
        db
          .from("punt_ai_usage")
          .update({
            status,
            latency_ms: Date.now() - now.getTime(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", usageId);
      try {
        const { data: spend, error } = await db
          .from("api_call_events")
          .select("estimated_cost_usd, claimed_at")
          .like("feature", "punt-ai%")
          .gte("claimed_at", `${now.toISOString().slice(0, 7)}-01T00:00:00Z`)
          .limit(10_000);
        if (error || puntAiOverCeiling(spend ?? [], now))
          throw new Error("PUNT AI spend ceiling reached or unreadable");
        stored = await researchMeetings(db, match, now);
        await mark("completed");
      } catch (error) {
        console.error("past meetings failed", error);
        await mark("failed");
        return { ok: false, code: "unavailable" };
      }
    }
    if (unlocked || !stored.meetings.length) return state(unlocked);

    // Payment and unlock are one transaction: nobody pays without getting the meetings.
    const { data: paid, error } = await supabase.rpc("unlock_past_meetings", {
      p_fixture: data.fixtureId,
      p_pair: stored.pair,
    });
    if (error || !paid) {
      const reason = error?.message ?? "";
      if (reason.includes("insufficient_credits"))
        return { ok: false, code: "insufficient_credits" };
      if (reason.includes("fair_use_reached")) return { ok: false, code: "fair_use_reached" };
      return { ok: false, code: "unavailable" };
    }
    const receipt = paid as { charged?: number; balance?: number };
    return state(true, Number(receipt.charged ?? 0), receipt.balance ?? credit.balance);
  });
