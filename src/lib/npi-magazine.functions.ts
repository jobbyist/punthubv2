import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Privacy notice version shown beside the download form (also in notice_versions). */
export const NPI_DOWNLOAD_NOTICE = "2026-12-19-npi-magazine";
/** Signed links to a PDF last this long, so a link shared on later stops working. */
export const NPI_PDF_LINK_SECONDS = 600;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type NpiPdfResult =
  | { ok: true; url: string }
  | { ok: false; code: "invalid" | "unavailable" | "slow_down" | "error" };

/**
 * The email-gated PDF. The reader gives an email and confirms they're 18 or older; a separate, unticked box asks for an
 * email when a new volume is out. The PDF sits in a private bucket and is only reached through a 10-minute signed link.
 */
export const requestNpiPdf = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const v = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
    const email = typeof v["email"] === "string" ? v["email"].trim().toLowerCase() : "";
    const issueId = typeof v["issueId"] === "string" ? v["issueId"] : "";
    const spam = typeof v["website"] === "string" && v["website"].trim() !== "";
    return {
      email,
      issueId,
      spam,
      adult: v["adult"] === true,
      alerts: v["alerts"] === true,
    };
  })
  .handler(async ({ data }): Promise<NpiPdfResult> => {
    if (data.spam) return { ok: false, code: "error" };
    if (
      !EMAIL.test(data.email) ||
      data.email.length > 254 ||
      !UUID.test(data.issueId) ||
      !data.adult
    )
      return { ok: false, code: "invalid" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as unknown as SupabaseClient;
    const { data: issue } = await admin
      .from("npi_issues")
      .select("id, slug, status, published_at, pdf_path")
      .eq("id", data.issueId)
      .maybeSingle();
    const row = issue as {
      status: string;
      published_at: string;
      pdf_path: string | null;
      slug: string;
    } | null;
    if (
      !row ||
      row.status !== "published" ||
      Date.parse(row.published_at) > Date.now() ||
      !row.pdf_path ||
      !/^[a-z0-9-]{3,80}\.pdf$/.test(row.pdf_path)
    )
      return { ok: false, code: "unavailable" };

    // One row per address per issue; a later "yes" to alerts is kept, a later "no" never removes an earlier yes here
    // (readers withdraw through the privacy contact or the unsubscribe link in an alert).
    const { data: existing } = await admin
      .from("npi_downloads")
      .select("id, alerts_opt_in")
      .eq("issue_id", data.issueId)
      .eq("email", data.email)
      .maybeSingle();
    const prior = existing as { id: string; alerts_opt_in: boolean } | null;
    const write = prior
      ? data.alerts && !prior.alerts_opt_in
        ? admin
            .from("npi_downloads")
            .update({
              alerts_opt_in: true,
              notice_version: NPI_DOWNLOAD_NOTICE,
              created_at: new Date().toISOString(),
            })
            .eq("id", prior.id)
        : null
      : admin.from("npi_downloads").insert({
          issue_id: data.issueId,
          email: data.email,
          alerts_opt_in: data.alerts,
          notice_version: NPI_DOWNLOAD_NOTICE,
        });
    if (write) {
      const { error } = await write;
      if (error) {
        if (error.message.includes("slow_down")) return { ok: false, code: "slow_down" };
        console.error("npi download record failed", error.message);
        return { ok: false, code: "error" };
      }
    }
    const { data: signed, error: signError } = await admin.storage
      .from("npi")
      .createSignedUrl(row.pdf_path, NPI_PDF_LINK_SECONDS, {
        download: `NO-PUNT-INTENDED-${row.slug}.pdf`,
      });
    if (signError || !signed?.signedUrl) {
      console.error("npi pdf link failed", signError?.message);
      return { ok: false, code: "unavailable" };
    }
    return { ok: true, url: signed.signedUrl };
  });
