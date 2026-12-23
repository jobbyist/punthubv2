import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ServiceState } from "@/lib/service-status";
type Ctx = { supabase: SupabaseClient; userId: string };
async function adminDb(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("is_admin");
  if (error || data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}
export const getPublicServiceStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { data, error } = await db
    .from("service_status")
    .select(
      "service_key,name,category,status,description,is_coming_soon,last_checked_at,updated_at",
    )
    .order("category")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
});
export const adminUpdateServiceStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
    if (typeof o.serviceKey !== "string" || !/^[a-z0-9-]{2,50}$/.test(o.serviceKey))
      throw new Error("Invalid service");
    if (!["online", "maintenance", "offline", "automatic"].includes(String(o.status)))
      throw new Error("Invalid status");
    return {
      serviceKey: o.serviceKey,
      status: o.status as ServiceState | "automatic",
      message: typeof o.message === "string" ? o.message.trim().slice(0, 240) : "",
    };
  })
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    const db = await adminDb(ctx);
    if (!db) return { ok: false as const, message: "Admin permission required" };
    const { data: before, error: readError } = await db
      .from("service_status")
      .select("status,name")
      .eq("service_key", data.serviceKey)
      .single();
    if (readError || !before) return { ok: false as const, message: "Service not found" };
    const patch =
      data.status === "automatic"
        ? { manual_status: null, manual_message: null }
        : {
            manual_status: data.status,
            manual_message: data.message || null,
            status: data.status,
            description: data.message || before.name,
            updated_at: new Date().toISOString(),
          };
    const { data: after, error } = await db
      .from("service_status")
      .update(patch)
      .eq("service_key", data.serviceKey)
      .select("status,name")
      .single();
    if (error || !after) return { ok: false as const, message: error?.message ?? "Update failed" };
    if (data.status !== "automatic" && before.status !== after.status) {
      await db.from("service_status_events").insert({
        service_key: data.serviceKey,
        previous_status: before.status,
        new_status: after.status,
        message: data.message || null,
        changed_by: ctx.userId,
        source: "admin",
      });
      await db.from("notifications").insert({
        title: after.name + " status update",
        message: data.message || after.name + " is now " + after.status + ".",
        category: "Product",
        target_url: "/status",
        audience: "all",
        published_at: new Date().toISOString(),
        created_by: ctx.userId,
      });
    }
    await db.from("admin_actions").insert({
      admin_id: ctx.userId,
      action: "service_status.update",
      target: data.serviceKey,
      detail: { status: data.status, message: data.message },
    });
    return { ok: true as const };
  });
