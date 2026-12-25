# Running Puntr on Cloudflare

Puntr runs on Vercel today. This page is for the planned move to Cloudflare Workers. Vercel ignores `cloudflare/` and
the `:cloudflare` scripts, so the live site does not change until the switch.

## What is different on Cloudflare

| Part | Vercel | Cloudflare |
| --- | --- | --- |
| Build | `bun run build` | `bun run build:cloudflare` |
| Deploy | on every push | `bun run deploy:cloudflare`, or Workers Builds with the same two commands |
| Caller's address (PayFast) | `x-real-ip`, `x-forwarded-for` | `cf-connecting-ip` (`src/lib/client-ip.ts`) |
| WebAssembly (invite pictures) | compiled while running | must be part of the deploy (`cloudflare/worker.mjs`, `src/lib/host.ts`) |
| Slip photos | read by the site itself | read by a second Worker, `puntr-slips` (`cloudflare/slips.mjs`) |
| Video in parts, for iPhones | built in | `cloudflare/parts.mjs` |
| Host's own scheduled jobs | `vercel.json` | `cloudflare/cron.mjs` |
| PuntPicks start | at once | within a minute, by the every-minute job |
| Work after the caller leaves | carries on | stops |
| Runs in | US East | next to the database in Ireland |

- `VITE_` settings are needed when building, the others when running. `SUPABASE_URL` and the publishable key are needed for both.
- Slip photos have a Worker of their own because a Worker may use 128 MB in total. Measured locally: the site takes
  60 to 105 MB, and the reader about 85 MB at its highest. `puntr-slips` has no public address and needs no settings.
- `cloudflare/wrangler.jsonc` must not move to the project root: Nitro would merge it into Lovable's builds.
- A test deploy uses the live database. Leave `CLOUDFLARE_CRONS` unset there, or jobs run twice.

## Before the switch, on the test address

- [ ] Read three slip photos (small, large, blurred) and watch the memory of `puntr-slips` and `puntr` in the dashboard.
- [ ] Play the explainer video on an iPhone.
- [ ] Open an invite picture (`/api/og/league/CODE`) and compare it with the live one.
- [ ] PayFast sandbox: a credit pack, a Pro subscription and a repeated notification.
- [ ] Sign-up email, push message, PUNT AI answer, a 10-fixture PuntPicks run.
- [ ] Compare the answers of `/api/cron/settle` and `/api/cron/sync-results?priority=1` with the live site's.

## The switch (never while matches are being played)

1. DNS records, mail records included, are already copied and compared.
2. In Vercel, disable the project's Cron Jobs.
3. In the database, pause the jobs that Cloudflare now starts:
   ```sql
   select cron.alter_job(jobid, active := false) from cron.job
   where jobname in ('puntpicks-worker', 'content-breaking', 'content-editorial',
     'content-editorial-retry-1', 'content-editorial-retry-2', 'content-intelligence');
   ```
4. Point the domain at the Worker, then set `CLOUDFLARE_CRONS` to `on`.
5. Check: sign in, make a pick, one small live payment, `net._http_response` for five minutes, the next settlement.

## Way back

Set `CLOUDFLARE_CRONS` to `off`, point the domain at Vercel, run the SQL above with `active := true`, and enable Cron
Jobs in Vercel. The Vercel project keeps its settings until the owner says it can go.
