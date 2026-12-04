import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

async function verifiedSubmitterId(): Promise<string | null> {
  try {
    const request = getRequest();
    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) return null;
    const token = authorization.slice(7);
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key || !token) return null;
    const client = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getClaims(token);
    const sub = data?.claims?.sub;
    return !error && typeof sub === "string" && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

const schema = z.object({
  form: z.enum(["support", "privacy_request", "survey", "report", "other"]),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  message: z.string().trim().max(4000).optional(),
  meta: z.record(z.string().max(60), z.string().max(300)).optional(),
  /** Honeypot: real people leave it empty. */
  website: z.string().max(0).optional(),
});

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Logs a form submission and emails both Puntr operational inboxes. Public (the support and privacy forms are
 * open to signed-out visitors), so it is size-limited, honeypotted and rate-limited per address and overall.
 * It never receives passwords or tokens. Delivery failure does not lose the submission: it stays in
 * form_submissions with emailed = false.
 */
export const submitForm = createServerFn({ method: "POST" })
  .validator((input: unknown) => schema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string; emailSent?: boolean }> => {
    if (data.website) return { ok: true };
    const { supabaseAdmin: typed } = await import("@/integrations/supabase/client.server");
    // The table is new; types.ts is regenerated after the migration, so use a loose view until then.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = typed as any;
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count: total } = await db
      .from("form_submissions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    if ((total ?? 0) > 300) return { ok: false, error: "busy" };
    if (data.email) {
      const { count } = await db
        .from("form_submissions")
        .select("id", { count: "exact", head: true })
        .gte("created_at", since)
        .eq("email", data.email);
      if ((count ?? 0) >= 5) return { ok: false, error: "rate_limited" };
    }
    const userId = await verifiedSubmitterId();
    const safeMeta = { ...(data.meta ?? {}) };
    // Identity is derived from the verified auth token, never from client-supplied metadata.
    delete safeMeta["user_id"];
    const { data: row, error } = await db
      .from("form_submissions")
      .insert({
        form: data.form,
        user_id: userId,
        name: data.name ?? null,
        email: data.email ?? null,
        message: data.message ?? null,
        meta: safeMeta,
        priority:
          safeMeta["severity"] === "urgent"
            ? "urgent"
            : safeMeta["severity"] === "high"
              ? "high"
              : safeMeta["category"] === "abuse"
                ? "high"
                : "normal",
      })
      .select("id")
      .single();
    if (error || !row) return { ok: false, error: "save_failed" };

    // Every submission starts with an auditable lifecycle event. Feature ideas are
    // automatically added to the internal product-feedback roadmap for triage.
    await db.from("feedback_updates").insert({
      submission_id: row.id,
      event_type: "created",
      new_value: "new",
      public_message: null,
      internal_note: null,
    });
    if (safeMeta["category"] === "feature") {
      await db.from("feedback_roadmap_items").insert({
        submission_id: row.id,
        title: (safeMeta["subject"] ?? "Feature suggestion").slice(0, 180),
        description: (data.message ?? "").slice(0, 4000),
        status: "under_review",
        priority: data.meta?.["severity"] === "urgent" ? "urgent" : "normal",
      });
    }

    let emailSent = false;
    try {
      const { SUPPORT_INBOX, sendViaResend } = await import("@/lib/email/resend.server");
      const ambassadorApplication =
        data.form === "other" && data.meta?.["application_type"] === "brand_ambassador";
      // Keep partner operations copied on ambassador applications, while ensuring both
      // core admin/support inboxes receive every public user submission.
      const recipients = ambassadorApplication
        ? ["partners@puntr.co.za", "admin@puntr.co.za", SUPPORT_INBOX]
        : [SUPPORT_INBOX, "admin@puntr.co.za"];
      const formLabel = ambassadorApplication
        ? "Brand ambassador application"
        : (safeMeta["category"] ?? data.form);
      const rows = [
        ["Form", formLabel],
        ["Name", data.name ?? "-"],
        ["Email", data.email ?? "-"],
        ...Object.entries(safeMeta),
      ]
        .map(
          ([k = "", v = ""]) =>
            `<tr><td style="padding:4px 12px 4px 0;color:#4B5563;">${esc(k)}</td><td style="padding:4px 0;font-weight:700;">${esc(String(v))}</td></tr>`,
        )
        .join("");
      const res = await sendViaResend(
        {
          to: recipients,
          ...(data.email ? { reply_to: data.email } : {}),
          subject: ambassadorApplication
            ? `[Puntr Partners] Brand ambassador application from ${data.name ?? "applicant"}`
            : `[Puntr ${safeMeta["severity"] === "urgent" ? "URGENT " : ""}${formLabel}] ${data.name ? `from ${data.name}` : "new submission"}`,
          html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#111;"><h2 style="margin:0 0 12px;">New ${esc(formLabel)} submission</h2><table>${rows}</table>${data.message ? `<p style="white-space:pre-wrap;">${esc(data.message)}</p>` : ""}</div>`,
          text: [
            `New ${formLabel} submission`,
            `Name: ${data.name ?? "-"}`,
            `Email: ${data.email ?? "-"}`,
            ...Object.entries(safeMeta).map(([key, value]) => `${key}: ${value}`),
            "",
            data.message ?? "",
          ].join("\n"),
        },
        { emailKey: "form_submission" },
      );
      if (res.ok) {
        emailSent = true;
        await db.from("form_submissions").update({ emailed: true }).eq("id", row.id);
      } else console.error(`form email failed [${res.status}]`);
    } catch (e) {
      console.error("form email threw", e);
    }
    return { ok: true, emailSent };
  });
