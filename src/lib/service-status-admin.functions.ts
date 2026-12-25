import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const adminListServiceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as { supabase: SupabaseClient };
    const { data: allowed, error: authError } = await ctx.supabase.rpc("is_admin");
    if (authError || allowed !== true) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as SupabaseClient;
    const { data, error } = await db
      .from("service_status")
      .select(
        "service_key,name,category,status,description,is_coming_soon,manual_status,manual_message,last_checked_at",
      )
      .order("category")
      .order("name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });
