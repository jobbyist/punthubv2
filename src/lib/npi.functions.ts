import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { NPI_VOL1_AT } from "@/lib/npi";

export const joinNpiWaitlist = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const v = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
    const email = typeof v["email"] === "string" ? v["email"].trim().toLowerCase() : "";
    const spam = typeof v["website"] === "string" && v["website"].trim() !== "";
    if (
      !spam &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || v["consent"] !== true)
    )
      throw new Error("invalid");
    const source = v["source"] === "landing" ? "landing" : "popup";
    return { email, spam, source };
  })
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    if (data.spam) return { ok: true };
    if (Date.now() >= NPI_VOL1_AT) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // A repeat sign-up is ignored, so the answer never reveals whether an address is already listed.
    const { data: added, error } = await (supabaseAdmin as unknown as SupabaseClient)
      .from("npi_waitlist")
      .upsert(
        { email: data.email, source: data.source },
        { onConflict: "email", ignoreDuplicates: true },
      )
      .select("id");
    if (error) {
      console.error("npi waitlist failed", error.message);
      return { ok: false };
    }
    // Only a new address alerts the admin inbox; the sign-up is already stored if the email fails.
    if ((added ?? []).length > 0) {
      const { sendNpiAdminAlert } = await import("@/lib/npi-alert.server");
      await sendNpiAdminAlert(data.email);
    }
    return { ok: true };
  });

export const adminNpiWaitlist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ total: number; emails: string[] } | null> => {
    // Read with the admin's own session: row level security allows admins only.
    const { supabase } = context as unknown as { supabase: SupabaseClient };
    const { data: ok } = await supabase.rpc("is_admin");
    if (ok !== true) return null;
    const { data, count, error } = await supabase
      .from("npi_waitlist")
      .select("email", { count: "exact" })
      .order("consented_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return { total: count ?? 0, emails: (data ?? []).map((r) => String(r["email"])) };
  });
