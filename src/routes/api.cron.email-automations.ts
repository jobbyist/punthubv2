import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Daily at 08:10 SAST. Drafts campaigns for major matches (an admin sends them) and queues the onboarding steps
 * that an admin has switched on. It sends nothing itself: the email outbox does that.
 */
export const Route = createFileRoute("/api/cron/email-automations")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
        const { draftMajorMatches, queueOnboarding } =
          await import("@/lib/email/automations.server");
        try {
          const drafted = await draftMajorMatches(db);
          const queued = await queueOnboarding(db);
          console.info("email-automations", JSON.stringify({ drafted, queued }));
          return Response.json({ ok: true, drafted, queued });
        } catch (error) {
          console.error("email-automations failed", error);
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});
