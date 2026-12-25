/**
 * Jobs that Cloudflare itself starts. Two kinds are here, everything else stays with the database's own scheduler:
 *
 * 1. The jobs that Vercel's scheduler runs today (vercel.json).
 * 2. Jobs that can take longer than the database waits for an answer (120 s). On Vercel they carry on after the
 *    database stops waiting. On Cloudflare a request ends when its caller leaves, but a scheduled job gets 15 minutes.
 *
 * The keys must match `triggers.crons` in wrangler.jsonc (a test checks it). Times are UTC.
 */
export const JOBS = {
  "* * * * *": ["/api/cron/puntpicks-worker"],
  "0,20,40 4 * * *": ["/api/cron/content-daily?slot=breaking&trigger=cron"],
  "30 4 * * *": ["/api/cron/pfie-learning-ingest"],
  "0 8 * * *": ["/api/cron/ai-community-daily"],
  "30,50 10 * * *": ["/api/cron/content-daily?slot=editorial&trigger=cron"],
  "10 11 * * *": ["/api/cron/content-daily?slot=editorial&trigger=cron"],
  "0,20,40 16 * * *": ["/api/cron/content-daily?slot=intelligence&trigger=cron"],
  "0 */6 * * *": ["/api/cron/service-status"],
};

/**
 * Off unless CLOUDFLARE_CRONS is "on". A test deploy uses the live database, so it must never run the jobs a second
 * time while Vercel and the database still do.
 */
export async function runScheduled(cron, env, fetchApp) {
  if (env.CLOUDFLARE_CRONS !== "on") return [];
  const secret = env.CRON_SECRET;
  if (!secret) {
    console.error("scheduled jobs skipped: CRON_SECRET is not set");
    return [];
  }
  const paths = JOBS[cron];
  if (!paths) {
    console.error("scheduled time has no job", cron);
    return [];
  }
  const site = (env.SITE_URL || "https://puntr.co.za").replace(/\/+$/, "");
  return Promise.all(
    paths.map(async (path) => {
      try {
        const response = await fetchApp(
          new Request(site + path, { headers: { authorization: `Bearer ${secret}` } }),
        );
        // Read to the end: the job is finished only when its answer is.
        const body = await response.text();
        if (!response.ok)
          console.error("scheduled job failed", path, response.status, body.slice(0, 300));
        return { path, status: response.status };
      } catch (error) {
        console.error("scheduled job failed", path, error instanceof Error ? error.message : error);
        return { path, status: 0 };
      }
    }),
  );
}
