## 19 December 2026 — Monthly Mini-League giveaway: R250 OTT, Takealot or Mr D voucher; rules published; no "no prizes" copy

- The monthly giveaway's winner picks a R250 OTT, Takealot or Mr D voucher (`giveaways.prize_options`). The draw notifies the winner (in-app and email, with images between paragraphs); the winner picks on `/leagues` (`GiveawayWinCard`); admins send the code from Admin > Mini-Leagues & Growth > Giveaway (`admin_giveaway_send_voucher`), which reaches the winner in the app and by email.
- Giveaway copy names the retailers from the database (`giveawayCopyArgs` in `src/lib/festive-campaign.ts`), with a link to the rules at `/terms#giveaway`.
- Owner rule (19 Dec 2026): Mini-League copy and comms never say there are no prizes. Swept the locales, Terms, two published articles, three unpublished articles and four email drafts; redrew `mini-leagues-2.png`, `festive-1.png` and `festive-2.png`, and added `giveaway-voucher-1/2.png` for the winner emails.
- Legal: Terms and Privacy `2026-12-19-giveaway-vouchers` (English and Afrikaans), see `docs/legal-changelog.md`.

## 19 December 2026 — Pool invites: link preview picture and captain QR code; release comms scheduled

- Every Mini-League invite (`/l/<code>`) now has its own link preview picture (`/api/og/league/<code>`, rendered with satori and resvg from public facts: the league name, captain's username and member count). A moved pool reads "Our pool has moved to Puntr". Fonts and the PNG encoder are served from `public/og-assets`.
- Captains of a moved pool see a QR code on desktop (`qrcode`, drawn in the browser) that opens the invite, with a download link.
- "Bring your pool over" release comms: Newsroom article (slug `bring-your-pool-over`, Product development, cover `public/newsroom/bring-your-pool-over.png`, four images between sections in `public/newsroom/sections/pool-move-*.png`), 14-day pop-up and a service email draft with images between paragraphs, all scheduled for Monday 21 Dec 2026 12:00 SAST. Migration `20261219150300_pool_move_release_comms.sql` (apply after deploy). The email stays a draft until the owner approves its screenshot.
- No legal copy changed: nothing new is collected or stored.

## 19 December 2026 — Images between paragraphs in member emails

- Owner rule (19 Dec 2026), recorded in CLAUDE.md: member emails carry images between paragraphs. In campaign and outbox bodies, a paragraph that is only `![alt text](/newsroom/<file>.png)` renders as a full-width image served from puntr.co.za (`emailImage()` in `src/lib/email/founding-shared.ts`); other addresses stay as text, and the plain-text twin leaves the image out.
- No legal copy changed: images load from puntr.co.za with no tracking parameters, and nothing new is collected.

## 19 December 2026 — Images between Newsroom sections; December roundup scheduled

- Newsroom article bodies can carry images between sections: a block that is only `![alt text](/newsroom/<file>.png)` renders as a full-width image (same-origin `.png`, `.jpg` or `.webp` only; anything else stays as text). Ads never sit straight under an article image. Owner rule (19 Dec 2026), recorded in CLAUDE.md: every Newsroom article carries images between its sections.
- "What's new in Puntr - December 2026" (slug `whats-new-in-puntr-december-2026`, Product development, cover `public/newsroom/whats-new-december-2026.png`) with five section images, scheduled for 20 Dec 2026 12:00 SAST with a 14-day pop-up. Migration `20261219110000_whats_new_december_2026.sql` (apply after deploy). The member email stays a draft until the owner approves it.
- No legal copy changed: nothing new is collected, stored or sent, and images are served from puntr.co.za.

## 19 December 2026 — Festive League dates shown in South African time

- The Festive League starts at 00:00 SAST on 26 December (stored as 25 Dec 22:00 UTC). The homepage Mini-Leagues card and the Festive League pop-up formatted that date in the visitor's own time zone, so anyone outside South Africa saw "25 Dec". Both now use `formatDayMonth` (Africa/Johannesburg), so every surface reads 26 December to 7 January.
- No legal copy changed.

## 19 December 2026 — Pinned "Your guide to Puntr", How it works toolkit, sign-in redirect fix

- Newsroom articles can be pinned (`pinned_at`), carry a self-hosted video (`video_url`, same-origin only) and use `[label](/path)` links and `**bold**` in the body. Migration `20261219075020_newsroom_pinned_and_video.sql` (applied).
- "Your guide to Puntr" (slug `guide-to-puntr`), with a 58-second captioned explainer (`public/newsroom/puntr-guide-explainer.mp4`, no voiceover yet) and cover image. Published and pinned on 19 Dec 2026 once this release deployed.
- How it works: refreshed copy (no pre-launch wording) and a "Your Puntr toolkit" section with the explainer and one card per live feature, shared with the guide through `src/lib/puntr-guide.ts`.
- Fix: signed-out visitors opening Tables, Fixtures, Results, Leaderboards, Live Scores or a member-only match view were sent to `/join` with the join URL nested inside itself many times; they now return to the page they asked for after signing in.
- No legal copy changed: nothing new is collected, stored or sent, and the video is served from puntr.co.za.

## 15 December 2026 — Weekly top-predictor PuntPoints bonus; counsel review tracker

- Top 10 on the weekly leaderboard earn PuntPoints (100, 60, 40, then 20), starting with the week of 14 Dec, paid Tuesdays. Banner on /leaderboards. Migration `20261215060000` (applied).
- Admin > Attorney reviews now holds all 110 legal-changelog items with status filter, due date, counsel notes and CSV export; they import automatically on first open.

## 15 December 2026 — Festive League campaign surfaces, pop-up controls, Brevo allowance

- Homepage Mini-Leagues card, Mini-Leagues link with a New tag in header, footer, sidebar and mobile menu (removed from PuntPoints), restyled invite page, leaderboard page now shows only the functional boards.
- Admin > Pop-ups: master switch and per-popup rules; Festive League pop-up shown to visitors, NPI and exit promos paused. Admin > Emails shows the Resend and Brevo daily allowance, and Brevo overflow now respects a 295/day cap. Migrations `20261215020000`, `20261215030000`, `20261215040000` (applied separately where noted).

## 15 December 2026 — Fix: Mini-Leagues page error

- `/leagues` showed "Something went wrong" because members had no read permission on the leagues tables. Migration `20261215010000_leagues_member_read_grants.sql` (applied) restores it; row-level security still shows each member only their own leagues.

## 14 December 2026 — Fix: admin 180-day plan, attorney reviews and giveaway tabs

- The growth hub tables had no table privileges, so those three tabs failed to load. Migration `20261214040000_admin_growth_hub_grants.sql` (applied) grants admin read/write (RLS still admin-only) and removes the default truncate grants.

## 14 December 2026 — Festive League card; giveaway announcement drafts

- /leagues shows a Festive League card with a join button (English and Afrikaans) while the public league runs. Newsroom article and email for the Festive League and January giveaway are saved as drafts, not published or sent.

## 14 December 2026 — Giveaway needs verified identity; public leagues

- Giveaway entries require an approved identity check (switchable per giveaway in admin); admin can edit the minimum picks and entry tiers. Admin can create public leagues (up to 2,000 members) for the Festive League. Migration `20261214010000_giveaway_verified_and_festive_league.sql`.

## 14 December 2026 — Admin: Mini-Leagues & Growth hub

- New admin tab (Growth & partnerships > Mini-Leagues & Growth): league health KPIs and size buckets, league actions (archive, new invite link, remove member), 180-day milestones with live numbers, attorney review tracker, and the monthly OTT voucher giveaway with entries, exclusions and a witnessed, once-only weighted draw. The giveaway cannot open or be drawn until counsel approves it. Migration `20261214000000_admin_growth_hub.sql`.

## 14 December 2026 — Mini-League weekly PuntPoints bonuses

- Leagues with 4 or more ranked members: +5 PuntPoints for a week with 3 or more settled picks, +25 for the week's winner, double for the festive weeks (14 to 28 Dec). Paid Tuesday 06:00 SAST. Migration `20261213230000_mini_leagues_weekly_bonuses.sql`.
- League page nudges captains to reach 4 members. No prize or cash; monthly giveaway awaits legal sign-off.

## 13 December 2026 — Mini-Leagues, PuntPoints v2, Good Sport moved to March 2027

- Mini-Leagues: free, private leagues of friends scored on accuracy (3 points per correct pick, +1 upset at odds 2.50+). New `/leagues`, `/leagues/$leagueId` and invite page `/l/$code`; migration `20261213220000_mini_leagues_1.sql`. AI profiles cannot join.
- PuntPoints v2: only correct picks pay; lock +1 (10 a week); upset +50%; streak bonuses; existing balances untouched. Migration `20261213220100_puntpoints_v2_accuracy_not_volume.sql`.
- The Good Sport premiere is "March 2027" (`src/lib/good-sport-premiere.ts`); countdown and premiere email are off until a day is set.
- Terms and Privacy updated (version `2026-12-14-mini-leagues`); see `docs/legal-changelog.md`.

## 28 November 2026 — Type checks, lint and database migrations

- `bun run lint` is clean (was about 2,250 errors): one repo-wide Prettier sweep (#312) plus a parse error in `experiments/synthetic/tests/public-journeys.spec.ts`.
- `bun run typecheck` is clean (was about 150 errors): Supabase types regenerated from the live database, plus real bugs the checker found. `createQuotaClaim()` was called without its required feature name in email sending, endorsements and the slip converter; `Sparkles`, `ProBadge`, `Link` and `normaliseTeam` were used without imports; a sign-in link pointed at a non-existent `/login`; `provider.ts` had a duplicate `saudi-pro` entry.
- Migrations `20261128080000_team_follows.sql`, `20261128081000_team_badges_sofascore.sql` and `20261128090000_tracking_notice_r3.sql` are applied to the live Puntr database and verified (tables, functions, notice rows, `upgrade_checked_at`). Team follows now work; the follow buttons no longer wait for the migration.
- CLAUDE.md: recurring Pro referral commissions (10–30%) replace the "no cash referrals" rule; the Support FAQ no longer says referrals pay no cash.
- Still open: 25 unit tests already failed on main before this work (content, PFIE standings, odds, roadmap, translations, sports sync) and the PFIE and odds GitHub workflow never starts (it runs `npm ci` but the repo uses `bun.lock`).

## 28 November 2026 — Team badges from SofaScore

- The badge job now looks for each team's SofaScore page first (found through Parallel search, matched on the club name and rejecting youth, women's and reserve sides) and mirrors its crest to Puntr storage. Wikipedia stays the fallback.
- Teams in stored league tables are now included, not only teams in upcoming fixtures, so every team in the directory gets a badge.
- Spare capacity in each run upgrades existing Wikipedia badges to the SofaScore crest, once per team. Mirrored files carry a version query so browsers pick up the new crest.
- Migration `20261128081000_team_badges_sofascore.sql` adds the `parallel_sofascore` method and `upgrade_checked_at`. Until it is applied the job keeps the Wikipedia path.
- No personal data is involved; legal-changelog notes the crest-source question for counsel.
## 28 November 2026 — Team directory with follows

- Add `/teams`: an SEO-friendly directory of every football team Puntr covers (from league tables, upcoming fixtures and the verified badge registry), with search, competition filters, a Following filter and CollectionPage/ItemList JSON-LD. Clicking a team opens a modal (bottom sheet on mobile) with badge, table position, recent verified form, next fixture and links; each team also has its own page at `/teams/<slug>` with SportsTeam JSON-LD, listed in the sitemap.
- Members can follow and unfollow teams (`set_team_follow`, migration `20261128080000_team_follows.sql`). Follows are logged for admin analytics (Admin > Analytics > Team follows), shown on `/account` ("Teams you follow"), mirrored into favourites for the Matchday card, included in the data export, and recorded as PFIE learning events only with separate PFIE-learning consent. Follow buttons stay hidden until the migration is applied.
- Footer link "Team directory" and a Team directory card on `/sports/soccer`.
- Legal: Privacy (English and Afrikaans) updated for team follows; notice version `2026-11-28-team-follows`; `docs/legal-changelog.md` entry marked `[attorney review]`.

## 27 November 2026 — Football coverage page driven by the PFIE registry

- Add `src/lib/sports/coverage.ts`: one football coverage registry with a phase per competition (launch 10, post-launch, planned), matching the owner's 27 Nov split and PFIE v2.1 (Nedbank Cup and CAF Champions League labelled post-launch, recommendation D9). A test keeps it equal to `PFIE_SOURCES` and the launch standings set.
- Rebuild `/sports/soccer` from that registry and live public data (fixtures in the next 14 days, verified results, stored tables, teams covered): phase tabs, per-competition fixture and table status, markets, odds rules, Duels, Practice Mode, the PFIE checking pipeline and an FAQ with FAQPage JSON-LD. New leagues appear automatically once given a phase.
- Fix a stray `\n` in `src/integrations/supabase/types.ts` that stopped the file parsing.
- No legal copy or data-collection behaviour changed.

## 22 November 2026 — Discover hub, responsive previews and PWA safe-area fixes

- Move the Predictions hub to the canonical `/discover` route; preserve `/predictions` bookmarks with a redirect and update PWA launch, notification fallback, canonical metadata and sitemap destinations.
- Remove the Insights destination from navigation and the sitemap; legacy `/insights` visits redirect to Discover.
- Remove the Community shortcut from the mobile header menu.
- Improve responsive sizing and overflow handling for weekly leaders, head-to-head duels, latest results and league tables.
- Add an animated Fantasy Arena upcoming-feature spotlight beneath the Betting Slip Converter.
- Add a five-article sports newsroom preview beneath the weekly leaders, reading only published sports articles.
- Reserve the installed-PWA status-bar safe area and use a non-translucent iOS status bar style.
- No legal copy or data-collection behaviour changed.

## 22 November 2026 — PWA authentication and Web Push foundation

- Preserve the originating internal route through password, OTP, Google OAuth, email confirmation, onboarding, MFA and password recovery.
- Add the PKCE OAuth callback route and reject unsafe external/auth/admin return destinations.
- Replace the Predictions guest-gate signup iframe with first-party navigation.
- Add opt-in Web Push subscriptions, account-wide opt-out and auditable consent events.
- Add a Vercel server-side push API, VAPID configuration, notification click deep links and expired endpoint cleanup.
- Add the Admin > Community > Push notifications campaign console and delivery metrics.
- Add database migrations and operational documentation in `docs/PWA_PUSH_NOTIFICATIONS.md`.
- GitHub Actions remains disabled as a verification dependency due to the account billing issue; use Vercel Sandbox for lint, typecheck, tests and production build.

## 22 November 2026 — Onboarding rewards and historical-results milestone correction

- Preserve the historical-results milestone target at 2,500. Mark it achieved with 7,775 verified historical results imported and available under /results.

## 22 November 2026 — Matchday discovery and interaction upgrades

- Reuse the Discover betting-slip animation at the top of /slips.
- Add global Cmd/Ctrl+K and Tap to Search for upcoming fixtures, league position and a transparent last-five form index.
- Add haptic and spring/checkmark feedback to successful pick locks and PuntPoints balance updates.
- Replace the match crowd split rows with a segmented, animated three-outcome bar and count-up percentages.
- Add a match-page Challenge a Friend entry point, presetting a 50 PuntPoints stake and generating a WhatsApp duel link after successful creation.

# Changelog

Implementation log for the master brief (13 November 2026). Newest first. Earlier history is in the Git log and
`docs/HANDOFF.md`.

## 15 Nov 2026 – Archive: club names Wikipedia spells differently
- The archive import now matches Athletic Club, PSV, NEC Nijmegen, AZ Alkmaar and Sparta R. to their Wikipedia names (archive-only; badge and fixture names unchanged). No legal copy change.

## 15 Nov 2026 – Current-season tables: tolerant table reader + diagnostics
- The Wikipedia league-table reader now accepts `Team vte` headers and rows whose empty trailing cells were dropped, and the archive job records what it saw (and which club names failed to match) when it cannot read a table. No change to what is shown or collected; legal copy unchanged.
## 15 Nov 2026 – Bundesliga fixtures from a page that prints UTC
- Bundesliga fixtures now also read `products.bundesliga.com/fixtures`, an official page printing each kick-off in CET and UTC, so more matches carry a verified time zone. No legal copy change (same data, same sources).

## 15 November 2026 (morning): kick-off time zones

- About 95 fixtures a run were lost to "no kick-off time with a known time zone" (La Liga, Serie A, Eredivisie, UCL,
  Championship, Saudi). New rule (`src/lib/pfie/time.ts`, `corroborate.ts`): national outlets (.es, .it, .de, .fr,
  .nl, .pt, .sa, .co.uk and named sites such as marca.com) and the official site read in the league's home zone
  (`HOME_ZONES` in `provider.ts`) give an INFERRED instant. It never decides alone (not even for the official
  site): two different sites must infer the same instant, or a zone-less page must confirm it, or it confirms a time
  another site printed. Disagreeing inferred instants are a dispute and block the trusted single-outlet rule.
- Fixture searches add national-press and South African phrasings per league (same call, max 5 phrasings).
- Labels WET/WEST and KSA recognised. 8 new tests.
## 15 November 2026 (morning): season archive import

- New job `archive` (`src/lib/pfie/archive.ts`, `archive-run.ts`): whole seasons for PSL, EPL, La Liga, Serie A,
  Bundesliga, Ligue 1, Eredivisie, Liga Portugal, Championship and Saudi Pro League (2024/25, 2025/26, current) from
  FBref's schedule page and Wikipedia's results matrix, parsed in code (no model) and stored only when both agree.
  Current-season tables are replaced when the Wikipedia table matches the verified results exactly. Cron
  `sync-archive` 02:10-02:55 SAST (migration `20261115060000`). The search-based season backfill now skips these
  leagues. Manual run: `/api/cron/sync-tables?job=archive&max=3`.

## 15 November 2026 (night): dark-mode logo wall, staff admin, admin notch

- Bookmaker logos (`public/logos`) are transparent PNGs, trimmed to their artwork and capped at 720 px wide. The
  opaque white backgrounds turned into solid white blocks under the dark-mode invert filter. Interior whites are real
  cut-outs now, so marks stay legible as white silhouettes. `wsb.PNG` is now `wsb.png`. In dark mode the logos stay
  white and brighten on hover (several marks are near-black, so the colour reveal is light mode only).
- `@puntr.co.za` accounts are admins automatically (migration `20261115043000_staff_auto_admin`): only for a confirmed
  email, exact domain, applied at profile creation and when the email is confirmed or changed. Banned accounts and
  MFA rules still apply through `is_admin()`. No automatic demotion. Each grant logs `staff_auto_admin` in
  `admin_actions` (admin_id null).
- `AdminNotch`: slim dismissible tab on the middle right edge, admin-only, opens `/admin`, hidden inside the portal.
  Dismissal is remembered for 7 days in localStorage (UI preference only).
- Legal copy: nothing needed (no new data collected, no new processor, no new promise to members).

## 15 November 2026 (later): odds feed hardened after a live probe

Fixed (found by a live Parallel probe of this weekend's Premier League pages before the first scheduled run)
- Hollywoodbets shows "profit" odds (winnings per R1, without the stake: a 1.60 favourite appears as 0.6). Prices
  from `PROFIT_ODDS_DOMAINS` are copied as shown and converted (+1) after the quote check. Without this every
  Hollywoodbets price would have been rejected (safely) by the margin check.
- Search excerpts can be days old (a bookmaker excerpt showed "last updated" two days earlier). The odds feed now uses
  live page reads only: Firecrawl (always live, renders JavaScript) then Parallel Extract with
  `fetch_policy.max_age_seconds = 900` and no stale fallback.
- One malformed item in the model's answer no longer discards the whole answer.

## 15 November 2026 (later): pre-match reference odds and the member-odds check

Added
- `sync-odds` cron (07:00-07:50 and 14:00-14:50 SAST, two competitions a call): competitions with fixtures in the
  next 72 hours; Parallel Search (cached 6 h) for licensed SA bookmaker pages, Extract of the best two, Gemini copies
  prices with quotes, plain code keeps only complete markets with plausible margins whose prices appear on the page;
  median across bookmakers. `src/lib/odds/` with 14 tests.
- Migration `20261115030000_reference_odds.sql`: `market_odds`, `predictions.reference_odds` / `odds_unverified`
  set by a trigger at posting (more than 25% above the reference), `prediction_odds_overrides` and
  `admin_set_odds_check()`, `prediction_odds_state` (settle odds = lower price for unverified picks) used by
  settlement, admin settlement and the weekly leaderboard, `reference_odds()` for eligible members only.
- Pick form: "Market reference 2.10, as at 14:00" with "Use this price", and a warning when the typed odds would be
  marked unverified. Pick cards: "Odds unverified · ranked at 2.10".
- Terms r21 and Privacy r19 (English and Afrikaans); legal changelog entry with `[attorney review]` items.

## 15 November 2026 (later): Parallel data layer foundation

Added
- `docs/PARALLEL_ARCHITECTURE.md`: which Parallel API powers each feature, cache lifetimes, the pre-match and manual
  odds rules, the credit budget (about $0.20 a day after launch) and the one-off jobs to fund before the prepaid
  balance expires on 7 Dec.
- `src/lib/parallel/`: prices and provider keys, cache keys (SHA-256 of normalised requests), a read-through
  response cache (`cachedCall`, `withSearchCache`), Task API and Responses API clients. 12 tests.
- Migration `20261115010000_parallel_data_layer.sql` (APPLIED 15 Nov at the owner's approval): `parallel_cache`, `api_unit_prices`,
  `api_budgets` (Parallel $25 for November, $5 from 7 Dec), `api_budget_claim()`, `api_spend_status()`, call caps
  for Task, Chat and Monitor, daily cache purge. Tested first on production in a transaction that was rolled back.
- Migration `20261115020000_parallel_budget_dec.sql` (APPLIED): one-shot pg_cron job that sets the Parallel budget to
  US$5 at 00:05 SAST on 7 Dec 2026, then removes itself (owner decision, 15 Nov).
- `types.ts`: the three new tables and four functions added by hand (matching production).
- Admin > System shows spend against the monthly budget once the migration is applied.
- /dev checklist: nine new tasks from the owner's 15 Nov directions (pre-match reference odds and the member-odds check, team news, match
  stats, one-off research jobs, Parallel layer, Confidence Score, Punt AI chatbot, page motion, Afrikaans go-live).

Changed
- `createQuotaClaim()` now checks the USD budget first (`api_budget_claim`) and falls back to the call caps alone
  while the migration is not applied, so this code is safe to deploy before it.

## 15 November 2026: Marquee Matchup card (home)

Changed
- Home preview card (`src/components/match-preview.tsx`): the static Soweto Derby card is now a Marquee Matchup card
  with six rivalries (Soweto Derby, Boks vs All Blacks, El Clásico, Stormers vs Bulls, Celtics vs Lakers, Proteas vs
  Australia). Rivalry tabs, an 8-second auto-rotation with a progress bar (pauses on hover, focus, touch or the pause
  button; off with reduced motion; stops once a visitor picks), an animated confidence dial, floodlight backdrop,
  glowing VS badge, spring-animated community split bars and a "Punt AI pick" badge. SSR always renders the Soweto
  Derby, so hydration is unchanged.
- Guest picks open a Founding Member dialog naming the rivalry and team; the CTA carries the pick to `/founding` in
  router history state (no cookie or storage), where a confirmation line shows it.

Added
- `src/lib/marquee-matchups.ts` (sample data, roadmap tags from `SPORT_ROADMAP`) and tests; `home.matchups.*` and
  `founding.marqueePick*` strings in English and Afrikaans.

Not done, on purpose
- Odds comparison teaser: CLAUDE.md rules out odds comparison at launch.
- Form guide / head-to-head drawer: form comes only from recorded results, and these are illustrative matchups.
- Team-colour glows: CLAUDE.md allows no new colours, so the glow uses brand green.

## 14 November 2026 (later): betting slips

Added
- `/slips`: add a slip by typing, pasting or uploading a photo; review and edit every leg (Puntr fixture, market,
  selection, odds), bookmaker, stake and return; save as a draft or publish. Community and My slips feeds with
  results from settled picks. "Slips" in the side nav; sitemap.
- On-device OCR (self-hosted tesseract.js copied to `public/ocr` at build time), PII scrubber, deterministic parser
  with bookmaker-wording to market mapping, Gemini fallback on scrubbed text only (20 a day per member), fixture
  matching, bookmaker adapter registry for post-MVP share-link and API imports (`src/lib/slips/`).
- Database: `bet_slips`, `bet_slip_legs`, `slip_parses`, `publish_slip`, `slip_detail`, `slips_feed`, private `slips`
  bucket, `slip-images` daily job (03:25 SAST) removing photos after 30 days.
- Terms and Privacy r18 (English and Afrikaans); `docs/BETTING_SLIPS.md`.

## 14 November 2026 (later): league standings and form sync

Added
- `/standings` (12 leagues: PSL, EPL, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie, Liga Portugal, EFL
  Championship, Saudi Pro League, Motsepe Foundation Championship, UCL league phase) with last-five form from
  completed matches and a stale-data notice; "Tables" in the side nav; sitemap.
- Daily standings sync and one-time form history backfill (`/api/cron/sync-tables`, 04:10-05:50 SAST), matchday
  updates by trigger without API calls, `sync_status` monitoring (Admin > System > Data sync).
- Form everywhere (cards, analytics sheet, match page, tables) now reads `completed_matches` (fixtures + verified
  history), so guides are filled from launch.
- Migration `20261114140000_standings_form_sync.sql`.

## 14 November 2026 (batch 1, PR E): /tools copy and plan

Changed
- Betting Slip Converter card description (owner copy, English and Afrikaans): positioned as a bridge from bookmaker
  slips to trackable Puntr picks, AI match analysis and community sentiment. The card stays "Coming soon".

Added
- `docs/TOOLS_PLAN.md`: what "live" means for each tool, order, dependencies and the decisions needed before launch.

## 14 November 2026 (batch 1, PR C): member Matchday card and favourites

Added
- Account > Your favourites: sports (roadmap sports marked "soon"), up to 10 competitions and up to 10 teams (search
  over teams with upcoming fixtures). Private, RLS own-row only; deleted with the account.
- Signed-in home: the illustrative preview is replaced by "Your matchday" (favourite teams first, then favourite
  competitions, with reason tags), "View full intelligence" (filtered /fixtures when one competition is chosen),
  "Challenge a tipster", and the member's active duels. Guests keep the illustrative preview (also in server HTML).
- Migration `20261114090000_member_preferences.sql` (applied); Privacy r17 (English and Afrikaans).

## 14 November 2026 (batch 1, PR D): Community Head-to-Head Duels

Added
- `/duels` hub (how it works, open/live/settled/my duels, H2H Duel Leaderboard) and `/duels/$duelId` duel room
  (both members' calls side by side, hidden until kick-off, accept/decline/cancel, share, "Who called it better?"
  poll with an animated split bar).
- Challenge dialog (named opponent or open challenge, 2-3 calls from 1X2/BTTS/OU25, optional stake, message) on the
  hub and in every match room ("Duels on this match"); Duels in the side nav; Duel board on /leaderboards.
- Settlement in `/api/cron/settle` with the shared `grade()`; unaccepted challenges expire at kick-off.
- Migrations `20261114080000_h2h_duels.sql`, `20261114081000_duel_config.sql` (applied). Admin > System: duel
  switches and limits. Stakes default OFF pending counsel.
- Legal: Terms and Privacy r16 (English and Afrikaans).

Fixed
- Analytics sheet could show the previous match's community split (review finding on #113).
- Duplicate `uefa.com` in the PFIE trusted list (review finding on #114).

## 14 November 2026 (batch 1, PR B): /fixtures hub and wider coverage

Added
- `/fixtures` is a real page (it redirected to /predictions): search, date strip, region and competition filters
  (counts follow the other filters), group by day or competition, cards or compact list, analytics sheet on every
  match, coverage panel, SportsEvent JSON-LD, sitemap entry.
- PFIE coverage from 6 to 21 competitions: + Europa League, Conference League, Ligue 1, EFL Championship, FA Cup,
  EFL Cup, Eredivisie, Liga Portugal, Saudi Pro League, Nedbank Cup, Motsepe Foundation Championship, CAF Champions
  League, CAF Confederation Cup, AFCON (incl. qualifiers), Bafana Bafana friendlies.

Fixed
- European leagues published no fixtures because their pages print no time zone (see docs/PFIE_INTEGRATION.md):
  SAST queries plus zone-less confirmation (still two independent sites).
- Results checks back off instead of searching every 50 minutes for 36 hours when a result stays unconfirmed.
- Filter chip highlight hidden inside cards (stacking context).

## 14 November 2026 (batch 1, PR A): modern match cards

Added
- Match card v2 (`FixtureCard` + `LiveMatchCard`): competition monogram (original artwork, no league logos),
  kick-off pill ("Today 15:30 SAST", live countdown in the last 6 hours), crests with last-5 W/D/L form guides, a
  one-line goals-per-game read, and a "View Deep Analytics" sheet (bottom on phones, right on desktop) with form,
  goals per game, head to head, community split and the model placeholders, without leaving the list.
- Form, goals and head to head come only from final scores Puntr has stored (`src/lib/match/form.ts`). No xG or
  third-party stats; averages need 3 recorded results. Empty guides show until results are recorded.
- Animated filter chips (`FilterChips`, motion shared layout) on /predictions (All, Today, each competition) and
  the weekly leaderboard; cards animate in and out when filters change (reduced motion respected).
- Match page header: monogram, kick-off pill, form guides, insight line and the same analytics sheet.

Changed
- /predictions no longer shows the illustrative sample fixtures above the real feed (Task 1, /predictions part).
- Fixed the untranslated "side.liveNow" heading in the right rail.

## 14 November 2026 (later): Afrikaans, Admin > Translations, isiZulu coming soon

Added
- Afrikaans for every public section (`src/locales/af/`, 37 files) and the six legal pages
  (`src/content/legal/af/`), with an English-prevails notice. New `pages` namespace moves the hardcoded Tools,
  Bookmakers, Refer a friend, PuntPoints and Live scores pages (and the home proof demo and bookmaker notice) onto
  translation keys.
- Admin > Translations: side-by-side review, approve or suggest per string, approve a section, legal pages page by
  page, stale detection when either text changes, named sign-off. Migration `20261114050000_translation_reviews.sql`.
- Language selector (Radix): enabled languages, "In review" languages for admins (preview cookie), "Coming soon"
  badge for isiZulu. isiXhosa removed.
- `src/lib/translations.test.ts`: every English key must exist in Afrikaans with the same placeholders.

Fixed
- `/pricing` Annual Pass box described an old payment flow; now matches the reservation + PayFast link flow.

Known gap before Afrikaans goes public
- Weekday and month names in dates are English in every language (`src/lib/format.ts`); needs a locale-aware hook.

## 14 November 2026: QA audit, UI/UX polish, Gemini fallbacks

Fixed
- Signed-out visitors got "permission denied" on the community feed, weekly leaderboard, tipster stats, public
  profiles, team badges (so no fixtures showed) and quests. Cause: `public_profiles` and `visible_predictions` were
  switched back to caller's rights outside the repo, and two anon policies called `is_admin()`. Migration
  `20261114030000_qa_public_reads_gemini_fallbacks.sql` (apply with owner approval).
- `main`'s committed `.env` pointed at another Supabase project and `types.ts` was a one-table stub (Lovable commit
  7592ef4); restored.
- Header overflowed on phones (compact Founding counter ignored `hidden`); community feed showed "no picks yet" when
  loading failed; match page had two `h1`s and sport-blind badges; publish-on-schedule control looked active while
  auto-publish was off; `FundingRow` kept stale input after saving; Insights offered a non-existent beta group.

Added
- `PageArt`: ten original animated SVG scenes (CSS only, reduced-motion safe) on page banners, account screens and
  empty states. `FixtureCard`, `EmptyState`, `Podium`/`RankRow` shared components; shimmer skeletons.
- Results as cards (no sideways table), leaderboards as podium plus ranked rows with share bars, community threads
  with a vote rail and comment bubbles, consistent section spacing utilities.
- Gemini fallbacks: 3.6 Flash, 3.5 Flash, 3.5 Flash-Lite (plus 3.8 Flash and 3.1 Flash-Lite). The router moves on
  from a busy model and retries only the last one. Quota rows added in the migration.

## 13 November 2026 (evening): launch gate, admin portal, wallet, newsroom desk, API limits

Owner decisions (13 Nov, 16:12 and 16:51 SAST): all recommendations approved; wallet holds PuntPoints and
Pay-As-You-Go credits with transfers; demo wallet in Practice Mode with demo credits; first newsroom run of 2 to 3
articles with branded covers; schema, SEO and AI discoverability across the site; Users and Analytics tabs; strict
limits on every API; emails batched inside Resend's free quota; live MVP features only for admins until 1 December.

Added
- Migration `20261113170000_platform_controls_wallet.sql`: launch gate (`mvp_open`, picks refused before launch for
  non-admins), admin action log, account type, entitlements, suspensions, warnings, private notifications, API quota
  claims (fail closed), email outbox, PuntPoints transfers with limits, PAYG credit ledger and prices, Practice demo
  wallet, admin analytics, sports articles without notifications, deletion clean-up, notice versions r12.
- Admin tabs: System (status, API limits, launch and transfer settings, scoring), Users (account controls, messages,
  broadcast), Newsroom (queue, checks, edit, publish, reject, generate, sources, run log, engine settings, project
  updates), Analytics, Action log.
- `/wallet` (launch-gated), demo wallet and paid match insight in `/practice`, launch-gate component, points board
  gated until launch.
- Quota guard for Gemini (per model), Parallel search and extract, Firecrawl and Resend; email outbox cron.
- Generated branded article covers (`/api/newsroom-cover/<slug>`), AI label and source list on articles, absolute
  share images.
- `robots.txt` (AI crawlers allowed on public pages, private pages excluded), `llms.txt`, FAQ and breadcrumb data
  on `/founding`, sitemap additions.
- Privacy and Terms r12.

Fixed
- `robots.txt` described Puntr as "odds comparison", which the product does not offer at launch.
- Article share images were relative URLs, which social networks ignore.

## 13 November 2026: competition scoring, points leaderboards, practice club badges

Added
- Migration `20261113160000_competition_scoring.sql`: `scoring_rules` (1X2 3, BTTS 2, OU25 2, DC 1, HCP 2; admin
  editable, every change logged), append-only `competition_score_ledger` written by a trigger on each settlement
  event, `competition_leaderboard()` and `my_competition_rank()` (week, month, all time; all or one competition).
- `/leaderboards`: "Competition points" board with period and competition filters, the member's own row when it is
  outside the first page, and the scoring rules.
- `src/lib/scoreboard.ts` with the same rules in TypeScript, tested.
- Eight original badges for the invented Practice Mode clubs (`public/teams/practice`), shown on practice fixtures.

Tested
- Scoring migration on a local Postgres 16 with stand-ins: tie-break order, weekly and per-competition boards, a
  corrected result re-scoring a pick, void picks not counted, hidden picks and banned members left out, rule change
  applying only to later picks, ledger append-only, member cannot edit rules or read other members' ledger rows.

Not done
- Leaderboard snapshots, admin screen for scoring rules (the table is editable by admins in Supabase for now),
  history filters on the profile page.

## 13 November 2026: PFIE fixtures provider, Parallel page-reader fallback, review fixes

Owner decisions (13 Nov, 14:28 SAST): fixtures come from Parallel Search + Gemini with no data subscription; Parallel
is also the fallback page reader when Firecrawl runs out; competition scoring is left to engineering judgement;
Practice Mode keeps fictional teams (badges to be added); migrations and merges may proceed without prior approval
in that session.

Added
- `src/lib/pfie/`: team-name matching, time-zone handling, extraction prompt and deterministic validation,
  corroboration, the `pfie` provider (implements the existing `SportsProvider`), audit store. 29 tests.
- `src/lib/sports/select.server.ts`: `SPORTS_PROVIDER=pfie` switches the three sync entry points to PFIE.
- Parallel Extract adapter and `createPageReader` (Firecrawl first, Parallel second), used by the content engine and
  PFIE.
- Migration `20261113150000_pfie_fixtures.sql` (`pfie_runs`, `pfie_observations`, 60-day purge).
- `docs/PFIE_INTEGRATION.md`.

Fixed (review of PR #82)
- A manual content run while the engine is off can no longer publish.
- A content job never re-saves its article.

Not tested
- No live call yet (keys pending). The official fixture page addresses for the Premier League and the Champions
  League are assumptions until the first live run.

## 13 November 2026: content engine foundation (branch `mvp/content-engine`)

Added
- `docs/PUNTR_IMPLEMENTATION_PLAN.md`: repository audit, gaps, decisions, risks and the execution plan.
- `src/lib/content/`: provider interfaces, Parallel Search, Firecrawl and Gemini adapters, free-only model router
  with fallback, research ranking, prompts, deterministic quality gate, the daily pipeline, the Supabase store.
- `/api/cron/content-daily` (cron secret required; `dry`, `kind`, `force`).
- Migration `20261113120000_content_engine.sql` (additive, not applied to production).
- Newsroom category "Sports Intelligence".
- `.env.example` with placeholders.
- 53 tests (266 in total).

Not done
- Admin newsroom desk, AI label and sources on article pages, live provider calls.

Pending
- Credentials: `GEMINI_API_KEY`, `PARALLEL_API_KEY`, `FIRECRAWL_API_KEY`.
- Administrator approval: applying the migration; decisions D1 to D6 in the implementation plan.

## 13 Nov 2026 (evening): newsroom first-run fixes
- Generated articles could not be saved: `on conflict (generation_job_id)` needs a non-partial unique index (migration 20261113190000, applied).
- Gemini primary timeout 40 s to 30 s so the fallback has time; run budget 50 s to 120 s (a production run took 88 s without being stopped).
- One revision pass when the first draft fails a critical check.

## 2026-11-22 — Context-aware fixture rails
- Added a pre-launch guest Matchday Intelligence rail with snap scrolling, timed auto-advance, pause-on-interaction, and a Founding Member join CTA.
- Added a compact member/post-launch live and upcoming fixture ticker, with direct links to match rooms for real fixtures.
- Switched the sitewide top strip between Founding Bar and Fixture Ticker using session state and the configured launch date.
- Added clearly labelled illustrative fixtures for offline/empty-data states; no fabricated scores, AI confidence percentages, or community-pick percentages are displayed.


## 28 November 2026 — Desktop push hardening

- Allow signed-in desktop browsers to explicitly opt in to web push; the prompt remains user-initiated and does not request permission automatically.
- Reject test sends and campaigns when no active opted-in devices match, preventing empty campaigns and false-success responses.
- Require at least one confirmed device delivery before the admin test action reports success.

- Follow-up: the "last week" board now says its PuntPoints are added on Tuesday morning (copy only, EN and AF).

## 15 December 2026 — Festive League entry points; admin Release control

- "Join the Festive League" card with one-tap join and WhatsApp share, after a pick and on Fixtures, match and Discover pages. Admin > Release control shows daily health (sign-ups, active predictors, failed jobs, email allowance, pop-ups, attorney reviews, tasks) and a comms calendar. Migrations `20261215080000`, `20261215090000`.

## 15 December 2026 — R500 OTT voucher draw retired

- Closed 14 Dec with no valid entries, so no draw ran. Entry form removed from Referrals, card removed from Practice, Terms and Privacy updated (English and Afrikaans), Feedback keeps the rules with a closed notice. Migration `20261215100000`.
