import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SERVICE_STATUS_CATALOGUE, type ServiceState } from "@/lib/service-status";
export const Route = createFileRoute("/api/cron/service-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as SupabaseClient;
        const origin = new URL(request.url).origin;
        const web = await fetch(origin, { method: "HEAD", signal: AbortSignal.timeout(12000) })
          .then((r) => r.ok)
          .catch(() => false);
        const { data: rows, error } = await db
          .from("service_status")
          .select("service_key,status,manual_status,manual_message,last_checked_at");
        if (error || !rows)
          return Response.json({ ok: false, error: "status_store_unavailable" }, { status: 500 });
        const existing = new Map(rows.map((r) => [r.service_key, r]));
        const results = [];
        for (const service of SERVICE_STATUS_CATALOGUE) {
          const current = existing.get(service.key);
          if (!current) continue;
          let automatic: ServiceState = "online";
          let message = "Automated checks passed";
          let detail: Record<string, unknown> = { database: true, web };
          if ("comingSoon" in service && service.comingSoon) {
            automatic = "maintenance";
            message = "Coming soon";
            detail = { comingSoon: true };
          } else if (service.key === "platform" && !web) {
            automatic = "offline";
            message = "Public web application health check failed";
          } else if (service.table) {
            const probe = await db.from(service.table).select("*", { count: "exact", head: true });
            if (probe.error) {
              automatic = "offline";
              message = "Required data service could not be reached";
              detail = { database: true, web, probe: "failed", error: probe.error.message };
            } else detail = { database: true, web, probe: "passed", records: probe.count ?? null };
          }
          const effective = (current.manual_status ?? automatic) as ServiceState;
          const effectiveMessage = current.manual_status
            ? (current.manual_message ?? "Manually set by Puntr administrators")
            : message;
          const changed = current.status !== effective;
          const initialCheck = !current.last_checked_at;
          const now = new Date().toISOString();
          const { error: updateError } = await db
            .from("service_status")
            .update({
              status: effective,
              description: effectiveMessage,
              last_checked_at: now,
              updated_at: now,
              check_details: detail,
            })
            .eq("service_key", service.key);
          if (updateError) {
            results.push({ service: service.key, ok: false, error: updateError.message });
            continue;
          }
          if (changed) {
            await db.from("service_status_events").insert({
              service_key: service.key,
              previous_status: current.status,
              new_status: effective,
              message: effectiveMessage,
              source: "automated",
            });
            if (!initialCheck)
              await db.from("notifications").insert({
                title: service.name + " status update",
                message:
                  service.name +
                  " is now " +
                  effective +
                  ". " +
                  effectiveMessage +
                  " View the System Status page for details.",
                category: "Product",
                target_url: "/status",
                audience: "all",
                published_at: now,
              });
          }
          results.push({ service: service.key, status: effective, changed });
        }
        return Response.json({
          ok: true,
          checked: results.length,
          results,
          checkedAt: new Date().toISOString(),
        });
      },
    },
  },
});
