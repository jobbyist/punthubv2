import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import { emailKeyForEvent, isSafeInternalPath } from "@/lib/email/registry";

/**
 * Sends queued emails (admin messages, account notices, later marketing) in small batches. Every send claims the
 * shared `resend` quota, so this job, the Founding sequences and the service emails together never pass Puntr's
 * daily cap; what is left waits for the next run or the next day. pg_cron: every 15 minutes, 07:00 to 19:59 SAST.
 */
const BATCH = 15;

interface PersonalizedEvent {
  category: string;
  event_type: string | null;
  target_url: string | null;
  payload: Record<string, unknown> | null;
}

/** A personalised alert's button: its own label (payload.email_cta_label) on its internal destination. */
function personalizedCta(event: PersonalizedEvent | null): { label: string; url: string } | null {
  const label = event?.payload?.["email_cta_label"];
  const path = event?.target_url;
  if (typeof label !== "string" || !label.trim() || !path || !isSafeInternalPath(path)) return null;
  return { label: label.trim().slice(0, 40), url: `https://puntr.co.za${path}` };
}

interface CampaignRow {
  kind: "service" | "marketing";
  provider: "resend" | "brevo";
  heading: string | null;
  cta_label: string | null;
  cta_url: string | null;
  status: string;
  automation_key: string | null;
  send_by: string | null;
}

/** A campaign is "sent" once none of its emails are waiting or being sent. */
async function finishCampaign(db: import("@supabase/supabase-js").SupabaseClient, id: string) {
  const count = (statuses: string[]) =>
    db
      .from("email_outbox")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", id)
      .in("status", statuses);
  const [open, sent] = await Promise.all([count(["queued", "sending"]), count(["sent"])]);
  if (open.error || sent.error || open.count !== 0) return;
  const { error } = await db
    .from("marketing_email_campaigns")
    .update({ status: "sent", sent_count: sent.count ?? 0 })
    .eq("id", id)
    .eq("status", "sending");
  if (error) console.error("email-outbox: could not finish campaign", error.message);
}

/** Checked at send time, so a ban, a withdrawn consent or a cancelled campaign stops what is still queued. */
async function campaignSkipReason(
  db: import("@supabase/supabase-js").SupabaseClient,
  campaign: CampaignRow | null,
  userId: string | null,
  toEmail: string | null,
): Promise<string | null> {
  if (!campaign || campaign.status === "cancelled" || campaign.status === "paused")
    return "campaign_stopped";
  if (campaign.automation_key && campaign.status !== "active") return "campaign_stopped";
  if (campaign.send_by && Date.parse(campaign.send_by) <= Date.now()) return "too_late";
  // The one reminder to an account that never finished signing up has no member profile yet.
  if (
    !userId &&
    toEmail &&
    campaign.kind === "service" &&
    campaign.automation_key === "finish_signup"
  )
    return null;
  // The team's own copy of a service update has no member behind it.
  if (!userId)
    return campaign.kind === "service" && toEmail === "support@puntr.co.za" ? null : "no_member";
  const { data: profile } = await db
    .from("profiles")
    .select("is_banned, marketing_opt_in, is_18_attested, responsible_play_locked")
    .eq("id", userId)
    .maybeSingle();
  if (!profile || profile.is_banned) return "member_unavailable";
  if (campaign.kind !== "marketing") return null;
  if (!profile.is_18_attested || profile.responsible_play_locked) return "not_eligible";
  const { playRestrictedMembers } = await import("@/lib/email/audience.server");
  if ((await playRestrictedMembers(db, userId)).has(userId)) return "play_restriction";
  if (campaign.automation_key === "first_pick" || campaign.automation_key === "follow_teams") {
    const table = campaign.automation_key === "first_pick" ? "predictions" : "team_follows";
    const done = await db
      .from(table)
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", userId);
    if (done.count) return "step_already_done";
  }
  const { data: consent } = await db
    .from("consent_records")
    .select("granted")
    .eq("user_id", userId)
    .eq("purpose", "marketing_email")
    .order("seq", { ascending: false })
    .limit(1)
    .maybeSingle();
  return profile.marketing_opt_in && consent?.granted === true ? null : "no_marketing_consent";
}

export const Route = createFileRoute("/api/cron/email-outbox")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        if (process.env["EMAIL_DAILY_CAP"] === "0")
          return Response.json({ ok: true, paused: true, sent: 0 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendViaResend, isEmailQuotaStop, REPLY_TO } =
          await import("@/lib/email/resend.server");
        const { outboxEmail, UNFINISHED_SIGNUP_REASON, npiWaitlistLayout } =
          await import("@/lib/email/outbox");
        const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;

        const { data: batch, error } = await db.rpc("email_outbox_claim", { p_limit: BATCH });
        if (error) {
          console.error("email-outbox: claim failed", error.message);
          return Response.json({ ok: false, error: "claim_failed" }, { status: 500 });
        }
        const rows = (batch ?? []) as {
          id: string;
          user_id: string | null;
          to_email: string | null;
          subject: string;
          body: string;
          kind: string;
          event_key: string | null;
          priority: number;
          campaign_id?: string | null;
        }[];
        rows.sort((a, b) => a.priority - b.priority); // the claim returns a set; send the most important first
        const campaignIds = new Set<string>();
        // Send budget: alert Admin at 80 percent and keep room for service email (see src/lib/engagement/budget.ts).
        const { resendUsedToday, checkEmailBudget } =
          await import("@/lib/engagement/budget.server");
        const { mayDeliver, EMAIL_PRIORITY } = await import("@/lib/engagement/budget");
        let usedToday = await resendUsedToday(db).catch(() => 0);
        await checkEmailBudget(db, usedToday).catch((e) =>
          console.error("email-budget check failed", e),
        );

        let sent = 0;
        let failed = 0;
        let stopped = false;
        for (const row of rows) {
          const personalizedId = row.event_key?.startsWith("personalized:")
            ? row.event_key.slice("personalized:".length)
            : null;
          let personalized: PersonalizedEvent | null = null;
          if (personalizedId && row.user_id) {
            const [{ data: event }, { data: preference }, { data: consent }] = await Promise.all([
              db
                .from("personalized_notification_events")
                .select("category, event_type, target_url, payload")
                .eq("id", personalizedId)
                .eq("user_id", row.user_id)
                .maybeSingle(),
              db
                .from("notification_preferences")
                .select("email_enabled,categories")
                .eq("user_id", row.user_id)
                .maybeSingle(),
              db
                .from("consent_records")
                .select("granted")
                .eq("user_id", row.user_id)
                .eq("purpose", "marketing_email")
                .order("seq", { ascending: false })
                .limit(1)
                .maybeSingle(),
            ]);
            const { data: profile } = await db
              .from("profiles")
              .select("is_banned,marketing_opt_in")
              .eq("id", row.user_id)
              .maybeSingle();
            const allowed = Boolean(
              event &&
              preference?.email_enabled &&
              (preference.categories ?? []).includes(event.category) &&
              profile &&
              !profile.is_banned &&
              (event.category !== "marketing" ||
                (profile.marketing_opt_in && consent?.granted === true)),
            );
            personalized = (event as PersonalizedEvent | null) ?? null;
            if (!allowed) {
              await db
                .from("email_outbox")
                .update({ status: "cancelled", last_error: "preference_or_consent_withdrawn" })
                .eq("id", row.id);
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "suppressed",
                  error_code: "preference_or_consent_withdrawn",
                  updated_at: new Date().toISOString(),
                })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
              continue;
            }
            const { data: nextAllowed, error: quietError } = await db.rpc(
              "notification_next_delivery_at",
              {
                p_user_id: row.user_id,
                p_requested_at: new Date().toISOString(),
              },
            );
            if (
              quietError ||
              (nextAllowed && new Date(String(nextAllowed)).getTime() > Date.now())
            ) {
              const deferUntil = quietError
                ? new Date(Date.now() + 5 * 60_000).toISOString()
                : nextAllowed;
              await db.from("email_outbox").update({ not_before: deferUntil }).eq("id", row.id);
              const left = rows.slice(rows.indexOf(row)).map((item) => item.id);
              const { error: releaseError } = await db.rpc("email_outbox_release", { p_ids: left });
              if (releaseError)
                console.error("email-outbox quiet-hours release failed", releaseError.message);
              stopped = true;
              break;
            }
          }
          // Only marketing email is held back by the budget; admin messages, receipts and notices are service.
          const klass =
            row.kind !== "marketing"
              ? "service"
              : row.priority >= EMAIL_PRIORITY.marketing
                ? "marketing"
                : "digest";
          if (!mayDeliver(klass, usedToday)) {
            // Over this class's share of today's budget: wait for tomorrow, never drop. Rows are claimed by priority,
            // so everything left in the batch is the same class or lower.
            const left = rows.slice(rows.indexOf(row)).map((item) => item.id);
            const { error: releaseError } = await db.rpc("email_outbox_release", { p_ids: left });
            if (releaseError)
              console.error("email-outbox budget release failed", releaseError.message);
            stopped = true;
            break;
          }
          let to = row.to_email;
          if (!to && row.user_id) {
            const { data: user } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
            to = user.user?.email ?? null;
          }
          if (!to) {
            await db
              .from("email_outbox")
              .update({ status: "skipped", last_error: "no address" })
              .eq("id", row.id);
            if (personalizedId)
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "suppressed",
                  error_code: "no_email_address",
                  updated_at: new Date().toISOString(),
                })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
            continue;
          }
          let campaign: CampaignRow | null = null;
          if (row.campaign_id) {
            campaignIds.add(row.campaign_id);
            // Read for every row, so a campaign cancelled during this batch stops at the next email.
            const { data: found } = await db
              .from("marketing_email_campaigns")
              .select(
                "kind, provider, heading, cta_label, cta_url, status, automation_key, send_by",
              )
              .eq("id", row.campaign_id)
              .maybeSingle();
            campaign = (found as CampaignRow | null) ?? null;
            const skip = await campaignSkipReason(db, campaign, row.user_id, row.to_email);
            if (skip) {
              await db
                .from("email_outbox")
                .update({ status: "cancelled", last_error: skip })
                .eq("id", row.id);
              continue;
            }
          }
          const npi = campaign ? null : npiWaitlistLayout(row.event_key);
          const { html, text } = outboxEmail(row.subject, row.body, {
            heading: campaign?.heading ?? null,
            cta:
              campaign?.cta_label && campaign.cta_url
                ? { label: campaign.cta_label, url: campaign.cta_url }
                : (npi?.cta ?? personalizedCta(personalized)),
            ...(campaign?.kind === "marketing"
              ? { unsubscribeUrl: "https://puntr.co.za/account" }
              : {}),
            ...(campaign?.automation_key === "finish_signup"
              ? { reason: UNFINISHED_SIGNUP_REASON }
              : {}),
            ...(npi ? { reason: npi.reason } : {}),
          });
          const res = await sendViaResend(
            { to, subject: row.subject, html, text, reply_to: REPLY_TO },
            campaign
              ? { provider: campaign.provider }
              : {
                  emailKey: row.event_key?.startsWith("redemption-")
                    ? "reward_redemption"
                    : (emailKeyForEvent(personalized?.event_type) ?? "outbox_message"),
                },
          );
          if (isEmailQuotaStop(res)) {
            // Put this one and the rest of the batch back for the next run.
            const left = rows.slice(rows.indexOf(row)).map((r) => r.id);
            // Release them without using up an attempt: the cap stopped them, not a failed send.
            const { error: releaseError } = await db.rpc("email_outbox_release", { p_ids: left });
            if (releaseError) console.error("email-outbox release failed", releaseError.message);
            stopped = true;
            break;
          }
          if (res.ok) {
            sent++;
            usedToday++;
            await db
              .from("email_outbox")
              .update({ status: "sent", sent_at: new Date().toISOString(), last_error: null })
              .eq("id", row.id);
            if (personalizedId)
              await db
                .from("notification_channel_deliveries")
                .update({ status: "sent", updated_at: new Date().toISOString() })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
          } else {
            failed++;
            await db
              .from("email_outbox")
              .update({ status: "failed", last_error: `${res.status} ${res.body}`.slice(0, 300) })
              .eq("id", row.id);
            if (personalizedId)
              await db
                .from("notification_channel_deliveries")
                .update({
                  status: "failed",
                  last_error: `${res.status}`.slice(0, 100),
                  error_code: String(res.status),
                  updated_at: new Date().toISOString(),
                })
                .eq("event_id", personalizedId)
                .eq("channel", "email");
          }
        }
        for (const id of campaignIds) await finishCampaign(db, id);
        console.info(
          "email-outbox",
          JSON.stringify({ claimed: rows.length, sent, failed, stopped }),
        );
        return Response.json({ ok: true, claimed: rows.length, sent, failed, stopped });
      },
    },
  },
});
