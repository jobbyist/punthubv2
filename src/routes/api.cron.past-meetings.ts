import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * Checks the past meetings lookup end to end for one match: `?fixture=<uuid>`. Not on a schedule: members' own lookups
 * fill the table, so nothing is researched that nobody asked for.
 */
export const Route = createFileRoute("/api/cron/past-meetings")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const id = new URL(request.url).searchParams.get("fixture") ?? "";
        if (!/^[0-9a-f-]{36}$/i.test(id))
          return Response.json({ ok: false, error: "fixture_required" }, { status: 400 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { researchMeetings } = await import("@/lib/past-meetings.server");
          const { data: match } = await supabaseAdmin
            .from("fixtures")
            .select("home, away, competition")
            .eq("id", id)
            .maybeSingle();
          if (!match) return Response.json({ ok: false, error: "not_found" }, { status: 404 });
          const found = await researchMeetings(supabaseAdmin as never, match, new Date());
          return Response.json({ ok: true, ...found });
        } catch (error) {
          console.error("past-meetings: run failed", error);
          return Response.json({ ok: false, error: "run_failed" }, { status: 500 });
        }
      },
    },
  },
});
