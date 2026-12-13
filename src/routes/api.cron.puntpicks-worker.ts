import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * PuntPicks background drafting. runPuntPicks queues a run and nudges this route; pg_cron calls it every minute as
 * the backstop. One call drafts one queued (or abandoned) run, and a bare cron call keeps going while runs wait.
 */
export const Route = createFileRoute("/api/cron/puntpicks-worker")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        const { admin } = await import("@/lib/puntpicks.server");
        const { processPuntPicksRun } = await import("@/lib/puntpicks.worker.server");
        const db = await admin();
        const only = new URL(request.url).searchParams.get("run") ?? undefined;
        const handled: string[] = [];
        for (let i = 0; i < 3; i += 1) {
          const id = await processPuntPicksRun(db, only);
          if (!id) break;
          handled.push(id);
          if (only) break;
        }
        return Response.json({ ok: true, handled });
      },
    },
  },
});
