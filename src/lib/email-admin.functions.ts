/** Admin > Emails: per-email provider and wording, and member campaigns. Every function re-checks is_admin(). */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  parseCampaignInput,
  parseId,
  parseTemplateInput,
  type CampaignAudience,
} from "@/lib/email-admin";
import { EMAILS, type EmailOverride } from "@/lib/email/registry";

type Ctx = { supabase: SupabaseClient; userId: string };
type Result = { ok: true; message?: string; id?: string } | { ok: false; message: string };

async function adminDb(context: unknown) {
  const ctx = context as Ctx;
  const { data, error } = await ctx.supabase.rpc("is_admin");
  if (error || data !== true) throw new Error("Admin permission required.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { db: supabaseAdmin as unknown as SupabaseClient, userId: ctx.userId };
}

async function log(db: SupabaseClient, adminId: string, action: string, target: string) {
  await db.from("admin_actions").insert({ admin_id: adminId, action, target, detail: {} });
}

/** Real members only: no AI participants, banned or deleted accounts; marketing also needs consent. */
async function recipients(db: SupabaseClient, audience: CampaignAudience, kind: string) {
  let query = db
    .from("profiles")
    .select("id, marketing_opt_in, is_18_attested, responsible_play_locked")
    .eq("is_banned", false)
    .eq("is_ai_participant", false)
    .not("username", "like", "deleted-%");
  if (audience === "founding") query = query.not("founding_number", "is", null);
  const { data, error } = await query.limit(5000);
  if (error) throw new Error(error.message);
  let rows = (data ?? []) as {
    id: string;
    marketing_opt_in: boolean | null;
    is_18_attested: boolean | null;
    responsible_play_locked: boolean | null;
  }[];
  if (kind === "marketing") {
    const { data: consents, error: consentError } = await db
      .from("consent_records")
      .select("user_id, granted, seq")
      .eq("purpose", "marketing_email")
      .order("seq", { ascending: true })
      .limit(20000);
    if (consentError) throw new Error(consentError.message);
    const latest = new Map<string, boolean>();
    for (const c of (consents ?? []) as { user_id: string; granted: boolean }[])
      latest.set(c.user_id, c.granted);
    const { playRestrictedMembers } = await import("@/lib/email/audience.server");
    const restricted = await playRestrictedMembers(db);
    rows = rows.filter(
      (r) =>
        r.marketing_opt_in &&
        latest.get(r.id) === true &&
        r.is_18_attested &&
        !r.responsible_play_locked &&
        !restricted.has(r.id),
    );
  }
  return rows.map((r) => r.id);
}

export interface CampaignView {
  id: string;
  name: string;
  kind: "service" | "marketing";
  audience: CampaignAudience;
  provider: "resend" | "brevo";
  subject: string;
  heading: string | null;
  content: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  status: string;
  automationKey: string | null;
  sendBy: string | null;
  queued: number;
  sent: number;
  failed: number;
}

export interface ProviderBudget {
  today: number;
  dailyCap: number;
  month: number;
  monthlyCap: number;
}

async function providerBudgets(db: Awaited<ReturnType<typeof adminDb>>["db"]) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const [limits, usage] = await Promise.all([
    db
      .from("api_quota_limits")
      .select("provider, daily_cap, monthly_cap")
      .in("provider", ["resend", "brevo"]),
    db
      .from("content_api_usage")
      .select("provider, day, calls")
      .in("provider", ["resend", "brevo"])
      .gte("day", monthStart),
  ]);
  const out = {} as Record<"resend" | "brevo", ProviderBudget>;
  for (const p of ["resend", "brevo"] as const) {
    const lim = (
      (limits.data ?? []) as { provider: string; daily_cap: number; monthly_cap: number }[]
    ).find((l) => l.provider === p);
    const rows = ((usage.data ?? []) as { provider: string; day: string; calls: number }[]).filter(
      (u) => u.provider === p,
    );
    out[p] = {
      today: rows.filter((u) => u.day === today).reduce((n, u) => n + Number(u.calls), 0),
      dailyCap: lim?.daily_cap ?? 0,
      month: rows.reduce((n, u) => n + Number(u.calls), 0),
      monthlyCap: lim?.monthly_cap ?? 0,
    };
  }
  return out;
}

export const adminEmailOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await adminDb(context);
    const [templates, campaigns, service, marketing] = await Promise.all([
      db.from("email_templates").select("key, provider, subject, heading, body"),
      db
        .from("marketing_email_campaigns")
        .select(
          "id, name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, automation_key, send_by",
        )
        .order("created_at", { ascending: false })
        .limit(40),
      recipients(db, "all", "service"),
      recipients(db, "all", "marketing"),
    ]);
    if (templates.error) throw new Error(templates.error.message);
    if (campaigns.error) throw new Error(campaigns.error.message);
    const saved = new Map(
      ((templates.data ?? []) as (EmailOverride & { key: string })[]).map((t) => [t.key, t]),
    );
    const views: CampaignView[] = [];
    for (const c of (campaigns.data ?? []) as Record<string, string | null>[]) {
      const count = async (status: string[]) =>
        (
          await db
            .from("email_outbox")
            .select("id", { count: "exact", head: true })
            .eq("campaign_id", c["id"]!)
            .in("status", status)
        ).count ?? 0;
      const [queued, sent, failed] = await Promise.all([
        count(["queued", "sending"]),
        count(["sent"]),
        count(["failed"]),
      ]);
      views.push({
        id: c["id"]!,
        name: c["name"] ?? "",
        kind: (c["kind"] ?? "marketing") as CampaignView["kind"],
        audience: c["audience"] === "founding" ? "founding" : "all",
        provider: (c["provider"] ?? "resend") as CampaignView["provider"],
        subject: c["subject"] ?? "",
        heading: c["heading"] ?? null,
        content: c["content"] ?? "",
        ctaLabel: c["cta_label"] ?? null,
        ctaUrl: c["cta_url"] ?? null,
        status: c["status"] ?? "draft",
        automationKey: c["automation_key"] ?? null,
        sendBy: c["send_by"] ?? null,
        queued,
        sent,
        failed,
      });
    }
    return {
      configured: {
        resend: Boolean(process.env["RESEND_API_KEY"]),
        brevo: Boolean(process.env["BREVO_API_KEY"]),
      },
      emails: EMAILS.map((e) => ({
        ...e,
        provider: saved.get(e.key)?.provider ?? ("resend" as const),
        subject: saved.get(e.key)?.subject ?? null,
        heading: saved.get(e.key)?.heading ?? null,
        body: saved.get(e.key)?.body ?? null,
      })),
      campaigns: views,
      reach: { service: service.length, marketing: marketing.length },
      budgets: await providerBudgets(db),
    };
  });

export const adminSaveEmailTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(parseTemplateInput)
  .handler(async ({ data, context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const { error } = await db
      .from("email_templates")
      .upsert({ ...data, updated_by: userId, updated_at: new Date().toISOString() });
    if (error) return { ok: false, message: error.message };
    const { clearEmailSettingsCache } = await import("@/lib/email/settings.server");
    clearEmailSettingsCache();
    await log(db, userId, "email.template", data.key);
    return { ok: true };
  });

export const adminSaveCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(parseCampaignInput)
  .handler(async ({ data, context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const row = {
      name: data.name,
      kind: data.kind,
      audience: data.audience,
      provider: data.provider,
      subject: data.subject,
      heading: data.heading,
      content: data.content,
      cta_label: data.ctaLabel,
      cta_url: data.ctaUrl,
    };
    const saved = data.id
      ? await db
          .from("marketing_email_campaigns")
          .update(row)
          .eq("id", data.id)
          .eq("status", "draft")
          .select("id")
      : await db
          .from("marketing_email_campaigns")
          .insert({ ...row, status: "draft" })
          .select("id");
    const id = (saved.data?.[0] as { id: string } | undefined)?.id;
    if (saved.error || !id)
      return { ok: false, message: saved.error?.message ?? "Only drafts can be edited." };
    await log(db, userId, "email.campaign.save", id);
    return { ok: true, id };
  });

async function loadCampaign(db: SupabaseClient, id: string) {
  const { data } = await db
    .from("marketing_email_campaigns")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data as Record<string, string | null> | null;
}

export const adminPreviewCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(parseId)
  .handler(async ({ data, context }): Promise<{ html: string } | null> => {
    const { db } = await adminDb(context);
    const c = await loadCampaign(db, data.id);
    if (!c) return null;
    const { outboxEmail } = await import("@/lib/email/outbox");
    return { html: renderCampaign(outboxEmail, c).html };
  });

function renderCampaign(
  render: typeof import("@/lib/email/outbox").outboxEmail,
  c: Record<string, string | null>,
) {
  return render(c["subject"] ?? "", c["content"] ?? "", {
    heading: c["heading"] ?? null,
    cta: c["cta_label"] && c["cta_url"] ? { label: c["cta_label"], url: c["cta_url"] } : null,
    ...(c["kind"] === "marketing" ? { unsubscribeUrl: "https://puntr.co.za/account" } : {}),
    ...(c["automation_key"] === "finish_signup"
      ? {
          reason:
            "You are receiving this because a Puntr sign-up was started with this email address.",
        }
      : {}),
  });
}

export const adminTestCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(parseId)
  .handler(async ({ data, context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const c = await loadCampaign(db, data.id);
    const { data: user } = await db.auth.admin.getUserById(userId);
    const to = user.user?.email;
    if (!c || !to) return { ok: false, message: "Campaign or your email address not found." };
    const { outboxEmail } = await import("@/lib/email/outbox");
    const { sendViaResend, REPLY_TO } = await import("@/lib/email/resend.server");
    const res = await sendViaResend(
      {
        to: [to],
        subject: `[TEST] ${c["subject"]}`,
        reply_to: REPLY_TO,
        ...renderCampaign(outboxEmail, c),
      },
      { provider: c["provider"] === "brevo" ? "brevo" : "resend" },
    );
    return res.ok
      ? { ok: true, message: `Test sent to ${to}` }
      : { ok: false, message: `Send failed (${res.status}) ${res.body.slice(0, 120)}` };
  });

/** Queues one email per recipient. The draft is claimed first, so a double click cannot queue it twice. */
export const adminSendCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(parseId)
  .handler(async ({ data, context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const before = await loadCampaign(db, data.id);
    if (before?.["automation_key"])
      return { ok: false, message: "This one is automatic: switch it on instead." };
    if (before?.["send_by"] && Date.parse(before["send_by"]) <= Date.now())
      return { ok: false, message: "Kick-off has passed, so this can no longer be sent." };
    const claim = await db
      .from("marketing_email_campaigns")
      .update({ status: "sending" })
      .eq("id", data.id)
      .eq("status", "draft")
      .select("*");
    const c = claim.data?.[0] as Record<string, string | null> | undefined;
    if (claim.error || !c) return { ok: false, message: "Only a draft can be sent." };
    const ids = await recipients(
      db,
      c["audience"] === "founding" ? "founding" : "all",
      c["kind"] ?? "marketing",
    );
    const { error } = ids.length
      ? await db.from("email_outbox").insert(
          ids.map((user_id) => ({
            user_id,
            kind: c["kind"] === "service" ? "service" : "marketing",
            subject: c["subject"],
            body: c["content"],
            priority: c["kind"] === "service" ? 4 : 7,
            campaign_id: data.id,
            created_by: userId,
          })),
        )
      : { error: null };
    if (error || !ids.length) {
      await db.from("marketing_email_campaigns").update({ status: "draft" }).eq("id", data.id);
      return { ok: false, message: error?.message ?? "Nobody is eligible to receive this." };
    }
    await log(db, userId, "email.campaign.send", data.id);
    return { ok: true, message: `Queued for ${ids.length} members` };
  });

/** Stops whatever has not left yet. */
export const adminCancelCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(parseId)
  .handler(async ({ data, context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const { error } = await db
      .from("marketing_email_campaigns")
      .update({ status: "cancelled" })
      .eq("id", data.id);
    if (error) return { ok: false, message: error.message };
    await db
      .from("email_outbox")
      .update({ status: "cancelled" })
      .eq("campaign_id", data.id)
      .eq("status", "queued");
    await log(db, userId, "email.campaign.cancel", data.id);
    return { ok: true };
  });

/** Switches an onboarding email on or off. Off returns it to a draft that can be reworded. */
export const adminSetAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => ({
    ...parseId(input),
    on: (input as { on?: unknown } | null)?.on === true,
  }))
  .handler(async ({ data, context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const { data: rows, error } = await db
      .from("marketing_email_campaigns")
      .update({ status: data.on ? "active" : "draft" })
      .eq("id", data.id)
      .not("automation_key", "is", null)
      .select("id");
    if (error || !rows?.length) return { ok: false, message: error?.message ?? "Not found." };
    if (!data.on) {
      // Removed, not cancelled, so switching on again can queue them again.
      const cleared = await db
        .from("email_outbox")
        .delete()
        .eq("campaign_id", data.id)
        .eq("status", "queued");
      if (cleared.error) return { ok: false, message: cleared.error.message };
    }
    await log(db, userId, data.on ? "email.automation.on" : "email.automation.off", data.id);
    return { ok: true };
  });

export const adminDraftMatchEmails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Result> => {
    const { db, userId } = await adminDb(context);
    const { draftMajorMatches } = await import("@/lib/email/automations.server");
    const drafted = await draftMajorMatches(db);
    await log(db, userId, "email.matches.draft", String(drafted));
    return { ok: true, message: `New match drafts: ${drafted}` };
  });
