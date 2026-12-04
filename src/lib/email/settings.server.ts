/** Reads Admin > Emails settings. Any failure means "no override", so email never stops because of settings. */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { EmailKey, EmailOverride } from "./registry";

const TTL_MS = 60_000;
let cache: { at: number; rows: Map<string, EmailOverride> } | null = null;

export function clearEmailSettingsCache() {
  cache = null;
}

export async function emailOverride(key: EmailKey): Promise<EmailOverride | null> {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return null;
  try {
    if (!cache || Date.now() - cache.at > TTL_MS) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await (supabaseAdmin as unknown as SupabaseClient)
        .from("email_templates")
        .select("key, provider, subject, heading, body");
      if (error) return null;
      cache = {
        at: Date.now(),
        rows: new Map(((data ?? []) as (EmailOverride & { key: string })[]).map((r) => [r.key, r])),
      };
    }
    return cache.rows.get(key) ?? null;
  } catch {
    return null;
  }
}
