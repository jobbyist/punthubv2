# Parallel data layer: architecture and credit budget

Owner direction (15 Nov 2026): Parallel's APIs power fixtures, results, tables, match stats, team news, slip
analysis, Confidence Scores, Deep Analysis, the Punt AI chatbot, Newsroom research and **pre-match odds** (no
in-play). "Manually added odds" means the odds members enter when they submit a pick or a slip (owner, 15 Nov). Credits are spent as sparingly as possible without hurting quality.

Budget (owner decision, 12 Dec 2026): the hard stop is **US$200 cumulative from 28 Nov 2026 through 31 Mar 2027** (`api_spend_period_limits`; general traffic stops at US$175 so settlement keeps US$25). Monthly ceilings (`api_budgets`, sum US$200) follow measured use: **core US$150** (every PFIE Search, Extract and Responses call: fixtures, results, settlement, standings; plus team badges; the general lane stops US$10 below the ceiling so settlement keeps headroom), **aux US$10** (PUNT AI live-web, slip analysis, Monitor lite, Task lite), **newsroom US$12** (Responses Medium) and **synthetic US$28** (synthetic QA and AI community, also capped by the experiment ledger). Measured on 12 Dec: core US$53.49 month to date at about US$4-7 a day; aux US$0.39; newsroom US$3.95; synthetic US$0.21. Admin > PFIE shows each family against its ceiling and any active guard backoff; an admin alert (`pfie_budget_backoff`) is raised at 80% of a ceiling or when a backoff starts, and clears itself. These are internal spend guards, not the provider wallet balance. Reconcile the provider dashboard monthly. At about US$5 a day the cumulative US$200 is reached in early January 2027: the owner decides before then whether US$200 is a monthly or a cumulative cap.

## PuntPicks budget family (owner brief, 13 Dec 2026)

PuntPicks Deep drafts use one Parallel **Task core** run per fixture (US$0.025 list price, about R0.46 at R18.50 to the dollar), cached in `puntpicks_research` and shared across members until kick-off (24 h at most). Quick drafts and Surprise me make **no** Parallel call. Every Deep call claims the provider key `parallel-task:core:picks` first, which `api_provider_family` counts in its own family, `parallel-picks`: **US$10 a month**, carved out of core, so the ceilings now read **core 140, picks 10, aux 10, newsroom 12, synthetic 28 = US$200**. The US$200 cumulative hard stop is unchanged. Call caps: 12 a day, 360 a month (at most US$9 a month); Admin > PUNT AI has the on/off switch, per-run and per-member daily caps, a daily limit on fresh researches and this family's spend. The 80% admin alert (`pfie_budget_backoff`) covers every `parallel%` family, so it covers this one. Parallel receives only the teams, competition and date.

Cost against credit revenue (credits cost R0.86 to R1.00 to buy; Quick 1 credit and Deep 3 credits a fixture, set in `credit_prices`): a Deep fixture costs at most about R0.46 uncached against R2.58 to R3.00 of credits, and nothing for the second and later members on the same fixture. Quick costs no provider spend. **These are list-price figures: no real Task core run had been measured before launch (the live check is blocked, see the PR).** Re-measure from `api_call_events` after the first live runs and adjust `credit_prices` if the real cost per run is higher.

## Ground rules

1. **Code decides truth, AI does not.** Parallel finds and reads sources. Gemini extracts PFIE standings/results;
   odds use Parallel Chat low for structured extraction after source-rights approval. Deterministic code validates
   and corroborates every output (official source or two independent domains agreeing).
2. **Cache before you call.** Every Parallel request goes through `parallelCache` keyed on endpoint + normalised
   body, with a TTL per purpose (below). A repeated question inside its TTL costs nothing.
3. **Cheapest tool that answers.** Search `fast` ($1/1,000), Decisions ($1/1,000 requests, up to 100 questions per request) and Extract ($1/1,000 URLs) do most of the work. Task API, Responses/Chat and Monitor are used only where they replace many cheaper calls or add real quality.
4. **Dollar caps, not just call caps.** Each call claims units against `api_quota_limits` (daily/monthly call caps,
   fail closed), the monthly USD family budget (`api_budgets`) and the active cumulative period limit
   (`api_spend_period_limits`), priced from `api_unit_prices`.
5. **No personal data to Parallel.** Queries are about teams, fixtures and competitions only. Slip analysis sends
   scrubbed slip text through the existing scrubber, never a photo, name, username or balance.

## Prices (docs.parallel.ai/getting-started/pricing, checked 23 Nov 2026)

| API | Tier | USD per call | Puntr provider key |
|---|---|---|---|
| Search | fast | 0.001 | `parallel` |
| Extract | per URL | 0.001 | `parallel-extract` |
| Decisions | fast; up to 100 named questions per request | 0.001 | `parallel` |
| Task | lite / base / core / pro | 0.005 / 0.01 / 0.025 / 0.10 | `parallel-task:<processor>` |
| Chat (Responses) | low / medium / high | 0.01 / 0.05 / 0.25 | `parallel-chat:<effort>` |
| Monitor | lite / base, per execution | 0.003 / 0.01 | `parallel-monitor:<processor>` |

Rate limits are far above our needs (Search/Extract 600/min, Tasks 2,000/min, Chat 300/min).



## Production usage review and Q1 controls (27 Nov 2026)

Production usage review (28 Nov 2026): November's provider ledger shows **$34.398** in priced Parallel usage:
- Responses Medium: 600 calls, approximately $30.00.
- Search: 2,478 calls, approximately $2.478.
- Extract: 1,910 calls, approximately $1.910.
- Responses Low: 1 call, approximately $0.01.

Responses Medium is the largest cost driver. It is isolated in its own Newsroom family (US$12 a month since 12 Dec 2026). All PFIE calls share the core family (US$150). PUNT AI live-web, Monitor lite and Task lite share the auxiliary family (US$10). Synthetic QA has its own family (US$28) and experiment ledger.

Controls:
- Enforce separate core (US$150), Newsroom (US$12), auxiliary (US$10) and synthetic (US$28) monthly family caps (12 Dec 2026), with one global US$200 cumulative cap from 28 Nov 2026 through 31 Mar 2027.
- Keep Responses Medium at **12 calls/day and 360/month** (maximum $18/month at the current $0.05 unit price).
- Raise Search and Extract daily caps to **500 and 400**, respectively, for the bounded historical backfill; retain their existing monthly call caps and the core family guard (US$150 a month since 12 Dec 2026).
- PFIE uses Parallel Responses low only and fails closed when its Parallel quota is exhausted; it never falls back to Gemini or Firecrawl. Newsroom remains on Parallel Medium.
- Review the provider wallet and `api_spend_period_status()` at least weekly. Do not treat the internal caps as a substitute for reconciling the Parallel dashboard.

## Feature map

| Feature | Parallel API | Cadence | Cache TTL | Est. per day after launch |
|---|---|---|---|---|
| Fixtures (21 competitions) | Search fast + Parallel Extract + Responses low | daily 03:00-03:42, only competitions with matches in the next 10 days | 12 h | ~40 calls, $0.04 |
| Results | Search fast + Parallel Extract + Responses low | after full time with back-off (existing) | 30 min | ~30, $0.03 |
| League tables | Search fast + Parallel Extract + Responses low | daily when stale (existing) | 18 h | ~12, $0.012 |
| Team news and line-ups | Not production-live; Monitor/webhook pipeline is not yet implemented and verified | Deferred | n/a | $0 at MVP |
| Match stats (post-match) | Current outcome aggregates are derived from stored verified results; no dedicated event-level stats feed is production-live | Deferred | n/a | $0 at MVP |
| **Pre-match odds** | Deferred. No South African bookmaker has supplied Puntr an authorized odds API, affiliate feed or other integration. Parallel Search/Extract/Monitor are not data rights. | Disabled for MVP | n/a | $0 at MVP |
| **Member-entered odds** (picks and slips) | Typed by the member; retain the submitted bookmaker, decimal price and timestamp as the member's record. Label user-submitted; no market-reference check is required for MVP. | per pick | n/a | $0 |
| Confidence Score | none: deterministic model on stored form, H2H, table, home/away and odds | on fixture change | n/a | $0 |
| Deep Analysis drawer | none for numbers; Gemini prose from stored facts, cached per fixture | once per fixture per day | 24 h | $0 (Gemini free tier) |
| Deep research brief (featured fixtures only) | Task **lite** with a JSON output schema and source policy | ~3 a matchday | until kick-off | ~$0.02 |
| Slip analysis | none for parsing (on-device OCR + parser); odds check against stored odds | per slip | n/a | $0 |
| Punt AI chatbot | Answers first from Puntr's own data via Gemini; **Chat low** only for questions needing the live web, and only for Pro or credit-paying members | per message | 1 h per normalised question | charged to the member's credits |
| Newsroom research | Search fast + Extract (existing) | 1 article a day | 6 h | ~8, $0.008 |
| Internal synthetic QA | Decisions fast; up to 100 persona-market questions per shared fixture request; cached through `parallelCache` and guarded by `api_budget_claim` | owner-controlled batch; paused by default | 24 h | ~$0.001 per uncached fixture batch |
| Team badges | Parallel Search fast + Parallel Extract for official team/league pages; SofaScore and Wikipedia image verification; mirrored to Supabase Storage | one-off per fixture team and curated hero marquee team; admin can force retry | permanent | ~0 |

**Synthetic QA note:** The 30-day experiment groups up to two preferred market questions for each of 50 synthetic personas into one Decisions request per fixture. It does not create 50–100 individual API requests. The $50 experiment ledger now covers fixture research, AI community post/reply generation and AI H2H decisions. These calls also pass through the separate synthetic monthly family and the global US$200 cumulative guard, with caching before provider calls.

**Cost note:** The earlier steady-state estimate is not a current forecast: it assumed automated odds and Monitor-based team news that are not launch-enabled. Use api_spend_status() and the live quota/budget tables before increasing any provider cadence. At MVP, automated bookmaker odds and team-news Monitor jobs remain disabled.

## Odds rules (owner decision, 22 Nov 2026)

**MVP decision: member-entered odds only. Automated bookmaker odds remain deferred until written source rights are approved.**

Owner implementation update (27 Nov 2026): the automated reference-odds pipeline now uses Parallel Search, Parallel Extract
and Parallel Chat low. It is protected by a default-off `ODDS_AUTOMATION_ENABLED` feature flag and a database rights
registry. A bookmaker is eligible only after its current South African licence is verified, written collection/storage/
display/attribution/retention/redistribution rights are recorded, automated access is permitted, and an evidence URL
and review timestamp are stored. All candidate rows are seeded disabled. Hollywoodbets is first in discovery priority,
followed by approved affiliate partners SupaBets and YesPlay. This is prioritisation only, not permission.

Puntr has not received an authorized odds API, affiliate odds feed or other odds-data integration from any South African bookmaker. Affiliate approval (including Hollywoodbets) does not by itself grant odds-feed rights.

- **Member-entered odds:** the member enters the bookmaker and price for a pick or slip leg. Preserve the submitted price, bookmaker attribution and timestamp as the member's record and in the pick verification hash (src/lib/verify.ts). Never overwrite it with a later market price.
- Label these values **User-submitted**. Do not imply that Puntr independently verified the price or that it is live/current.
- Do not block pick submission because no automated reference price exists.
- Do not enable automated odds, comparison tables, bookmaker logos or odds links unless the relevant data rights and branding permissions are documented and approved. The production cron remains disabled unless both the environment feature flag and the source registry permit it.
- Parallel Search can discover potential sources; Parallel Extract can retrieve pages only where automated access and reuse are permitted; Parallel Chat low performs structured extraction. Monitor can detect scheduled changes. None is a substitute for a licensed data feed or permission to store/display/redistribute prices.
- Do not bypass logins, bot protections, geofencing, CAPTCHAs, rate limits or other access controls.
- A future automated reference-price product needs written rights for South African coverage, collection, storage, display, attribution, refresh frequency, retention and redistribution. Prefer an authorized bookmaker API/affiliate feed or a commercial data provider with those rights.
- If enabled later, keep bookmaker prices separate by operator, fixture, market, selection and capture time. Do not treat differing prices as conflicting facts. Only calculate a benchmark when at least two independent, permitted bookmakers cover the same selection; otherwise show no benchmark.
- Reject stale, suspended, in-play, mismatched or post-kick-off prices from a pre-match reference product. Never use stale prices as current.
- Member-entered odds remain immutable and separate from any future reference price.

## PUNT AI request policy (owner implementation update, 27 Nov 2026)

- Answer from Puntr's own verified fixtures, recent results, ten launch standings and published Newsroom items first, using the Gemini model router. Internal-data answers are free and cached for one hour.
- Only questions that need current external reporting (injuries, suspensions, transfers, breaking news, live updates or weather) may use Parallel Search + Extract + Chat low. Use at most three trusted sources and include their links in the response.
- Pro members use the existing fair-use allowance (15 live answers per day and 90 per rolling 30 days); other members pay 2 credits per live-web answer. If access is unavailable, answer from Puntr data only.
- Per-user request limits: 12 per hour and 60 per South African calendar day. Cache keys use normalized questions; raw prompts are not stored.
- Private account/contact/financial/health requests are short-circuited. Contact details, handles, long numeric identifiers and URLs are redacted before any external call.
- PUNT AI does not fetch or quote bookmaker prices while the bookmaker rights registry remains unapproved. Member-entered prices remain clearly user-submitted.

## One-off work to fund from the expiring balance (before 7 Dec)

The ~$50 does not roll over, so spend it on lasting data while it exists. Estimates are deliberately generous.

| Job | Method | Est. cost |
|---|---|---|
| 2025/26 season results, 10 launch competitions | season backfill, Search + Extract | $3 |
| 2024/25 season results, 10 launch competitions (form and H2H depth) | same job, earlier windows | $3 |
| 2023/24 UEFA and CAF competition history where source evidence is available | same job, bounded competition-specific batches | $2 |
| Head-to-head history (last 10 meetings) for every fixture pair in the next 4 weeks | Task lite, JSON schema, two-source check | $3 |
| Team profiles (stadium, city, coach, nickname) for ~350 teams | Task lite batches | $2 |
| Evergreen deep-research briefs for the 20 biggest clubs and derbies (Newsroom, Marquee card) | Task core | $1 |
| Reserve for retries and launch week | n/a | $10 |
| **Total** | | **~$22** |

That leaves headroom to raise the season-backfill caps so it finishes before 1 Dec instead of trickling.

## Build order and MVP launch scope (22 Nov 2026)

1. **PFIE fixtures/results:** implemented multi-source verification; launch work is production freshness, coverage and settlement QA.
2. **Standings:** multi-source extraction and deterministic validation exist; coverage is uneven and needs competition-by-competition readiness checks.
3. **Form:** derived deterministically from verified completed results.
4. **Member-entered odds:** existing manual path is the MVP approach; verify persistence, bookmaker attribution, timestamp and user-submitted labelling.
5. **Automated odds:** deferred until written source rights are secured and a permitted feed is tested end-to-end.
6. **Match stats and player/roster data:** dedicated event-level and canonical player data products remain post-launch work.
7. **Team news / Monitor:** not production-live; defer until webhook, provenance, retention, costs and failure handling are implemented.
8. **Punt AI, Confidence Score and Deep Analysis:** only surface claims based on verified stored facts; keep any unsupported or uncalibrated capability disabled.

## Unknowns to confirm on the first live call

- Task result endpoint (`GET /v1/tasks/runs/{run_id}/result`, used by the SDK) and the exact `basis` field names.
- Monitor billing per scheduled execution, and the update/cancel endpoints.
- Chat endpoint `/v1beta/chat/completions` request shape (OpenAI-compatible).


## 22 Nov 2026: La Liga standings source coverage

The La Liga direct-page candidate roster is capped at five independent publishers: official LaLiga, TACTIX, Football Edge Lab, Flashscore and The Analyst. Parallel Extract reads each independently; publisher identity normalization prevents subdomains or mirrored properties from inflating consensus. These are candidate sources, not guaranteed coverage: each must pass the same 20-team, row-evidence, arithmetic, date and two-independent-publisher checks before publication.


## Production status and migration/cron audit (22 Nov 2026)

- Production migration history contains 101 entries and ends at 20261121235610.
- The repository main branch also has 101 migration files, but only one exact version-prefix match exists between the two histories. Several entries are renamed, split or consolidated; do not use filename similarity alone to repair migration history.
- Four active PFIE table cron jobs exist in production (IDs 61–64). Their current schedules differ from the latest pending schedule migration. Keep the live schedule unchanged until a complete migration mapping and backup/rollback plan are verified.
- 20261122110000_pfie_live_standings_refresh.sql contains malformed dollar-quote syntax and must not be applied as written.
- Production audit: standings have 7/12 scopes with a recorded successful sync; 5/12 have never succeeded. Automated odds have 0/11 successful scopes. Recent fixture/result runs exist.
- cron.job_run_details contains 17,919 records overall, but none yet for the new PFIE table job IDs 61–64 as of 01:22 UTC; their first scheduled window begins at 02:10 UTC. Other scheduled jobs continue to run. net._http_response showed successful Vercel responses and one 55-second timeout; the response record did not retain the request path, so the timeout could not be assigned to a specific cron job.
- No production migration, cron schedule or schema change was made during this audit. The detailed launch gate and reconciliation procedure are tracked in /dev/IMPLEMENTATION-PRIORITIES.md.



## 22 Nov 2026: PFIE pull-request sequencing

- **PR #185 (pre-launch):** La Liga direct-page candidates are capped at five: LaLiga, TACTIX, Football Edge Lab, Flashscore and The Analyst. A source candidate is not a verified table; extraction, freshness, complete-row evidence and two-independent-publisher consensus remain mandatory. If fewer than two sources pass, retain the last verified table and surface stale/unavailable status.
- **PR #195 (pre-launch merge candidate):** evidence validation must require captured page text and a curated source-registry mapping from each source ID to its publisher identity. Bookmaker source policy requires explicit ZA licence evidence and terms review. Roster records use canonical PFIE team IDs. Its migration is not approved for production application until the complete migration baseline and backup/rollback plan are reconciled.
- **PR #196 (post-launch):** match intelligence, automated odds and the associated exclusions-page work are deferred from the 1 December MVP. Automated odds remain disabled until written rights cover collection, storage, display, attribution, retention and redistribution. A technical API or affiliate approval alone is not sufficient.


## PR sequencing and launch boundary (22 Nov 2026)

- **PR #185 (pre-launch):** La Liga table source candidates are limited to five independent publishers: LaLiga, TACTIX, Football Edge Lab, Flashscore and The Analyst (Opta). The configured source list is not proof of operational coverage. Publish only after the existing full-table validation and two-independent-publisher consensus succeed.
- **PR #195 (pre-launch foundation):** shared evidence checks and service-role-only schema foundation may be merged after tests and schema/security review. No bookmaker source is seeded or enabled, and no automated ingestion path is activated. Its migration remains unapplied in production pending migration-ledger reconciliation and explicit backup/rollback approval.
- **PR #196 (post-launch):** match intelligence, automated odds and exclusions work remain out of the MVP critical path. Keep the PR draft until a post-launch scope, rights, legal, security, quota and migration review is completed.


## 22 Nov 2026 — verification snapshot

- PR #185: five independent La Liga publishers are configured (LaLiga, TACTIX, Football Edge Lab, Flashscore, The Analyst/Opta). Standings tests pass 47/47; typecheck and Vercel build pass. Four remaining full-suite failures also reproduce on main; this PR resolves nine additional standings regressions. Production-like extraction and two-source consensus remain launch QA gates.
- PR #195: 15 evidence tests, targeted Prettier/ESLint, typecheck and Vercel build pass; review findings are resolved, including case-insensitive www normalization. Isolated SQL validation remains pending because Supabase's only branch is MIGRATIONS_FAILED. The service-role-only migration remains unapplied.
- PR #196 remains post-launch only.


PR #195's reference-price foundation stores source IDs and publisher domains separately. The bookmaker count must match both arrays, and a database trigger enforces distinct identities and checks that every source is an enabled, licensed ZA bookmaker with recorded licence/terms evidence. The migration remains unapplied pending migration-baseline reconciliation.


## Latest PR verification snapshot — 22 November 2026

**#185 — La Liga source coverage (pre-launch; still draft)**
- Current branch head: 051f4e03bf34e6241fc9f0ac0ea22de6340de477.
- Five configured independent publishers: LaLiga, TACTIX, Football Edge Lab, Flashscore and The Analyst (Opta). The source-cap regression test asserts five unique publisher identities.
- Targeted verification: TypeScript typecheck, Vercel build and standings suite (47/47) pass. Prettier also flags standings.ts and standings.test.ts on current main; this inherited formatting debt is not new to this PR.
- Production build and Vercel preview are ready: https://punthubv2-ebq8bm0or-michael-chigbus-projects-6fad9571.vercel.app
- The full repository test command remains red on this head (4 failed tests across 3 files; one confirmed mismatch is the existing PFIE provider model-fallback expectation). Do not treat the targeted suite as a substitute for the repository-wide gate. Production-like extraction and two-publisher consensus evidence are also still required.

**#195 — PFIE evidence foundation (pre-launch; still draft)**
- Current branch head: 1b6f2e7cede4f05236ba419cb61f71a1c66b1382.
- Targeted verification: formatting, ESLint, TypeScript and the evidence suite passed (15/15).
- Production build and Vercel preview are ready: https://punthubv2-lskkd1to6-michael-chigbus-projects-6fad9571.vercel.app
- The full repository test command remains red on this head (13 failed tests across 4 files, including two season-backfill fixture failures on this branch). The current branch's targeted evidence suite passes, but the full-suite baseline must be reconciled before merge.
- Disposable-database SQL validation and the final schema/RLS/grant review remain outstanding. The migration is source-control only and must not be applied to production before migration-ledger reconciliation and separate backup/PITR/rollback approval.

**#196 — post-launch only**
- Keep draft and outside the MVP release scope. No automated bookmaker odds, match-intelligence worker or exclusions feature from #196 is enabled for MVP.

**Merge decision:** #185 and #195 remain drafts. A ready Vercel deployment proves the build can deploy; it does not clear a failing full test suite, missing production-like data evidence, or the #195 disposable-schema validation gate.


**Test baseline note (22 Nov 2026):** current main reports 13 failures across four test files. PR #185 reduces this to four failures across three files; the same four failures reproduce on main. PR #195 retains the 13-failure baseline. Do not treat the full repository suite as green.

## Core spend savings (12–13 Dec 2026, Job 2c)

Measured over 7 days to 12 Dec (core, US$): settlement-priority Responses Low 20.40 + Search 1.64 + Extract 1.38; standard results 6.21 + 0.63; standings 3.52 + 0.59 + 0.35 (Medium); team badges 0.11. About US$5.3 a day.

Implemented (settlement path and verification untouched):
- **Stale no-pick results:** the hourly standard run re-checks a match more than 72 hours past kick-off only every 6 hours (`dueStandardResultFixtures`). Matches with open picks or duels stay on the five-minute watchdog. Estimated saving about US$0.30 a day (Ligue 1, CAF Confederation Cup, Saudi Pro League and Bafana friendlies were polled hourly because of one stale fixture each).
- **Standings after the matchday:** a confirmed result no longer refreshes a table while other matches of that matchday are open (kicked off in the last 4 hours, or kicking off in the next 3); the table refreshes once the matchday is over, at most 6 hours after the first new result. The 12-hour refresh and forced runs are unchanged. Estimated saving about US$0.15 a day.

Estimate: core from about US$5.3 a day to about US$4.6 a day (the Banyana fix of 12 Dec also ends about US$0.25 a day of hourly re-checks).

Evaluated and not done:
- Skipping Search/Extract when the ESPN feed already has a final: the feed settles on its own only when no official or trusted page states a different score; dropping those pages would remove the contradiction check, which loosens verification.
- Re-checking finalised matches: already not done; only `scheduled`/`live` fixtures are targets.
- Reusing search results across competitions: queries are competition-specific; identical requests are already served from `parallelCache`.
- Routing PFIE calls to the aux family: an accounting move with no saving.
