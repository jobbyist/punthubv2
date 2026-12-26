# Puntr MVP — Launch Scope & Change Log

Last updated: 24 December 2026

## Pre-launch release priorities

The MVP remains focused on stabilising the existing Puntr product and making PFIE dependable before the 1 December 2026 launch. PUNT AI feature implementation is deferred to the post-MVP phase.

### Priority standings coverage — ten competitions

1. Betway Premiership (PSL) — `psl`
2. English Premier League — `epl`
3. English Championship — `championship`
4. La Liga — `laliga`
5. UEFA Champions League — `ucl`
6. UEFA Conference League — `uecl`
7. Bundesliga — `bundesliga`
8. Serie A — `seriea`
9. Ligue 1 — `ligue1`
10. CAF Confederation Cup — `caf-cc`

### Deferred until after MVP launch

Saudi Pro League (`saudi-pro`) and Liga Portugal (`primeira`) are outside the ten-competition pre-launch scope. Do not prioritise additional source expansion, backfills, refreshes, or league-specific refinements for these competitions until the ten launch competitions meet their acceptance criteria.

Other post-launch competitions remain deferred according to `STANDINGS_POST_LAUNCH_KEYS` in `src/lib/pfie/standings.ts`.

## PFIE pre-launch acceptance criteria

Each of the ten priority competitions must be checked for:

- Correct competition identity, season, participating teams and table structure.
- Fresh, complete standings and fixture/result coverage.
- Source quality and freshness, including official sources where available.
- Independent publisher corroboration when the official source is incomplete or stale.
- Existing deterministic validation: team counts, table arithmetic, freshness, and consensus rules must pass before data is persisted.
- No publication of ambiguous, disputed, or insufficiently corroborated data.
- Successful scheduled syncs, useful audit records, and safe quota behaviour.
- Regression coverage for previously observed failures.

Secondary standings publishers are enabled only for the ten priority launch competitions. A single secondary publisher must not become sufficient evidence by itself; the existing validation and consensus rules remain in force.

## Engineering and release policy

- Vercel preview deployment must reach `READY` for the exact PR head SHA before merge.
- GitHub Actions are not used as a PR acceptance gate.
- Review the code diff and relevant regression coverage before merging.
- Do not merge a PR solely because an older commit on its branch has a successful preview.
- Record merged changes, purpose, validation and follow-up items here.
- Keep preview validation distinct from production deployment verification.
- Do not increase provider budgets or daily quotas without a separate, evidence-based approval.

## Change log

### 26 December 2026: Fantasy Arena moves into the Community tab (Platform Updates "Fantasy Arena under Community")

- [x] Owner: "I want the Fantasy Arena tab on the floating bottom navigation bar to go under the Community tab. It looks uneven on one side." The bottom bar is five equal tabs again: Home, Matchday, Pick, Community, Me. Community opens with Fantasy Arena across the top of its sheet, and stays lit on Arena pages. The menu and the desktop top row keep their Arena links.

### 26 December 2026: App icons repaired

- [x] Owner: "Fix the app icon files". Since 15 December the five icons for the installed app (home screen, install prompt, alerts) were one cut-off file that no phone could open. They are back to Puntr's green icon at their real sizes, and `favicon.ico` no longer shows the old PuntHub logo. `src/lib/app-icons.test.ts` now opens every icon in the manifest.

### 26 December 2026: The side tabs sit lower (Platform Updates "Side tabs clear of the header and bottom bar")

- [x] Owner: "Yes, move them". "Get the app" (left) and PUNT AI (right) sit near the bottom of the screen, always below the header and above the bottom bar and its prompts, at any window height. A PUNT AI tab that a member dragged keeps its place inside those limits. "Get the app" shows its words from 1480px, where it fits beside the page; below that it is the icon. Both have rounded corners. The admin tab moved up so it no longer sits on the PUNT AI tab.

### 26 December 2026: Fantasy Arena in the menu and the bottom bar (Platform Updates "Fantasy Arena in the navigation")

- [x] Owner: "Add a Fantasy Arena tab where the Leaderboards tab is in the header navigation drawer menu and add a Fantasy Arena link to the floating bottom navigation bar." Fantasy Arena takes the third tile; Leaderboards sits below the tiles in a row of its own. The Arena leaves the "Tools" list, so the menu names it once. The bottom bar goes from five to six: Home, Matchday, Pick, Arena, Community, Me. Tabs are now as wide as their label needs. Members go to where they play, visitors to the public page. How it works, the roadmap and the homepage don't describe the menu, and no legal page changes.
- [x] Owner, same day ("Live with the link"): Fantasy Arena is also in the desktop top row, beside Leaderboards. The row had been pushing the logo out and running off the page for signed-in members on windows under about 1,200px. Between 1024 and 1279px it now shows four links and leaves the points balance to the account menu; under 1366px the PUNT AI button is its icon; the username next to the avatar is gone (it is in the account menu).

### 25 December 2026: Arena addresses show the public page to visitors again (Platform Updates "Fantasy Arena")

- [x] Someone without access who opened an address inside the Arena (`/fantasy-arena/play` and below) got the error page, because the new public page needs two values that this route did not pass. `ArenaLandingInside` now looks them up. Seen on the live site; test added. `bun run typecheck` covers only the files listed in `tsconfig.onboarding.json`, so it did not catch this.

### 25 December 2026: Homepage, roadmap and How it works follow the Arena switches (Platform Updates "Pages in step with releases")

- [x] The three pages ask `fantasy_open_sports()` which Arena sports members can play. Until the owner opens the Arena it is a dated item under "Coming next" (Monday 28 December, as on `/fantasy-arena`). Once it is open it leads "New on Puntr" and joins the toolkit on How it works, naming only the sports that are open. If it is not open after that day it goes to "Later". No release is needed on the day.

### 25 December 2026: Fantasy Arena pilot, database (Platform Updates "Fantasy Arena pilot: episode 1 and friendly Face-Off")

- [x] Seasons, episodes, choices, saved progress and unlocks for Story Mode; matches, calls, entries and quick lines for Face-Off. Same early-access list and 18+, standing and break checks as the rest of the Arena. Both switches start off.
- [x] A full episode costs 5 credits, once. A Face-Off's first three entries are free, then 1 credit; the entry goes back where it came from (balance or Pro allowance) when nobody accepts in 24 hours. Nothing can be won.
- [x] Story text, art and voices live only in the private database and storage. This repository is public: never add scripts, scene text or spoilers here.
- [x] Radebe wears 14 (migration `20261225221000_radebe_shirt_14.sql`), so two players no longer share 10.
- [x] Story Mode screens: season page, free or full choice, the episode player (opening, dressing room, team sheet, match, tunnel, last scene), squad and stat raises, on-a-break page. They show only while the switch is on. The player draws its own scenes, so it works before any artwork is loaded. Every episode goes through a checker (`src/lib/arena-story/pack.ts`) before it is loaded.
- [x] Face-Off screens: challenge a Mini-League mate, anyone by username or by link, or practise free; six moments with both calls shown together; result, rivalry and rematch; Tunnel Talk with ready-made lines only. The cost of an entry is on the button before it is taken, and it is shown when it comes back.
- [x] Face-Off fixes before it opens (migration `20261226010000_faceoff_missed_calls_and_export.sql`): two missed calls in a row end a match, as the Terms say, and a call that was made clears the count; a member's download of their own data lists their entries.
- [x] Ready to open with the Arena on 28 December (migration `20261226013000_arena_story_faceoff_ready.sql`): an unanswered Face-Off gives its entry back by itself; the button for a full episode always shows its price, also half way through a free one; the full version promises voices and a comic, not animated scenes; a full episode starts with a button that turns the voices on. Played start to finish on a copy by a free, a paying, an upgrading and a no-credit member, and a Face-Off by two members.
- [x] Comic book of a finished full episode, with the member's own score and five in it, to read or save as a PDF. It is drawn on their device. Members can also share a picture of their result.
- [x] Every page of every comic carries the official Puntr logo (owner's rule, 26 Dec 2026): on the cover beside "Fantasy Arena", and below the panels on the other pages, clear of faces and speech. The shared layout draws it, so new episodes have it without any work; a comic without it is never made.
- [x] Admin > Fantasy Arena: one switch each for Story Mode and Face-Off, both off, and how many members started, finished and came back.
- [x] Admin > Fantasy Arena manages all of it (migration `20261225235000_arena_story_studio.sql`): seasons and squads; episodes with a script and choices editor, voices, comic pages and a play-it-here preview; open, close, schedule and go back a version; prices and free entries; give a payment back, cancel a Face-Off, give a member the full version or start their season over. Every change is in the admin log and nothing here turns the pilot on.
- [x] Voices can also read captions, the team sheet, match moments, their results and the last scene, and several on one screen play one after the other. The speaker button in the episode's header turns sound on and off (it starts off); every word stays on the screen. Admin > Fantasy Arena > an episode > Voices lists every part that can be heard and which still have no voice.
- [ ] Before the switches go on: load episode 1 (script, art, voices), counsel's answers in Admin > Legal, a play-through by two people on phones.

### 25 December 2026: Duels respect a responsible-play break (Platform Updates "Fantasy Arena pilot: episode 1 and friendly Face-Off")

- [x] `create_duel`, `accept_duel` and `duel_check_stake` now refuse a member who is on a break or self-excluded, and an open challenge can't be accepted once its challenger has started a break. Cancelling and declining still work. Confirmed with a database test before and after (migration `20261225220000_duels_respect_breaks.sql`). No member was on a break when this was written, so nobody was affected.
- [ ] The same check is missing in `transfer_puntpoints` and `take_credits` (sending points, spending credits). Found by reading the live functions, not tested; the owner decides whether to close it the same way.

### 25 December 2026: Fantasy Arena public page for three sports (Platform Updates "Fantasy Arena: public page for three sports")

- [x] `/fantasy-arena` shows football, rugby and basketball (owner, 25 Dec: "Put it live with all three sports"): a panel for each with its daily time, then its six clubs, six players and how a round works. It reads which sports members can play from `fantasy_open_sports()` (`20261226001000_fantasy_open_sports.sql`). A closed sport says it opens on Monday 28 December, and "Opening soon" after that day.
- [x] Player tiles on My five and the sport home show the whole portrait. They were zoomed in and cut off the tops of heads.
- [x] The other 96 rugby and basketball players have a painted portrait in the style of the owner's first 12, saved over the code-drawn ones at `public/fantasy/player-<slug>.webp`. The first 12 are unchanged; the drawn set stays in the history (PR 884).

### 25 December 2026: Homepage marquee shows open leagues only (Platform Updates "Homepage marquee: open leagues and next match")

- [x] The signed-in homepage marquee lists every covered league with a match open for picks in the next 14 days (it was five fixed leagues and 7 days), and hides the rest. A match leaves the marquee when its picks close at kick-off or once the member has locked any pick on it (single, stacked or from a slip), and the league moves to its next match without a reload. Rules in `src/lib/matchday-marquee.ts`.

### 25 December 2026: Homepage, roadmap, How it works and Sports pages in step with releases (Platform Updates "Pages in step with releases")

- [x] New owner rules in `CLAUDE.md` and Admin > Project Rules: the homepage, roadmap and How it works change with every release, and the Sports pages change with every new league or sport.
- [x] One list of what is new and what is coming (`src/lib/puntr-updates.ts`), read by the homepage and the roadmap. Dated items leave by themselves.
- [x] Roadmap rebuilt on the new look: coming up with dates, new on Puntr, sports timeline, already here, later with no date.
- [x] How it works: odds filled in, stacks, slip-photo limit, leaderboard rule and 16 tools in four groups. Rugby markets removed until rugby is live.
- [x] Homepage: "New on Puntr" and "Coming next"; sample matches and the club strip show football only.
- [x] Sports pages: dates come from the roadmap, old launch weeks removed; football page shows the number of league tables and drops Practice Mode (Founding Members only) and out-of-date odds comparison text.

### 25 December 2026: PuntPoints this-week panel (Platform Updates "PuntPoints: this week's progress and streak")

- [x] `/puntpoints` balance card shows the member's lock points (of 10) and scoring picks (of 15) since Monday 00:00 SAST, and their current streak with the next bonus (+10 at 3, +25 at 5, +60 at 10). Read in the browser from the member's own ledger and picks, same rules as the database; no migration. In the new look (sentence case, 12px bars, streak on mint).

### 23 December 2026: Voids, alerts, points history and reward prices (Platform Updates "Owner fixes")

- [x] Picks (single and stacked) are void as soon as a match is postponed, cancelled or abandoned; the 72-hour wait is gone. The free scoreboard feed now also reads "postponed" lines: three hours after the scheduled kick-off it can mark a match as not played on its own (`espnNotPlayed`). Before that, two sources are still needed.
- [x] Stellenbosch v Mamelodi Sundowns (20 Dec) marked postponed.
- [x] Personal alerts skip AI profiles, which used about three quarters of alert emails in the last two weeks. Reminders are dropped at kick-off and other alert emails after 24 hours. Past 60 alert emails a day (`app_settings.email_alert_daily_room`) alerts go out in the app and as push only.
- [x] Points history: the member's own entries only (admins saw everyone's), a label for every kind of entry, "Show more".
- [x] Reward prices at 1.5 times the standard rate; the automatic return to 1x on 31 December is removed. Move to 1x when three things hold for 4 weeks: 100 or more weekly active predictors, three months of rewards funded by sponsors, and voucher codes loaded for every live reward.
- [ ] Next: open a postponed match for new picks once its new date is confirmed.

### 24 December 2026: The new look, built (owner approved the 13 boards on 23 December)

- [x] Design system on every page: colours, type, corners, buttons, cards, tabs, sheets, page headings and feature heroes. Recorded in `CLAUDE.md` and Admin > Project Rules.
- [x] New header, full menu, floating bottom navigation with a Pick button, and footer, all reading from `src/lib/nav.ts`.
- [ ] Betslip Converter rename, Betslip Builder upgrade, logos and landing pages.
- [ ] Rewards, account, match cards, match drawer, match room, PUNT AI.
- [x] Mini-Leagues home and league table with what-if (24 Dec 2026).
- [ ] Guest and member views.
- [ ] Exact scores and Puntr estimates.

### 24 December 2026: Fantasy Arena early access build (Platform Updates "Fantasy Arena: public landing with notify-me, then the game")

- [x] Part 1: public landing page at `/fantasy-arena` (approved boards), early-access list and open switch (off) in Admin > Fantasy Arena, enforced in the database (`private.fantasy_can_play`). Migration `20261224010000_fantasy_arena_access.sql` applied. The unused draft set-up screen is removed.
- [x] Part 2: 6 clubs, 66 players, build your five, captain, daily round at 19:00, hourly Arena Sprints, live matches and points, season table, how to play, feedback button. Migration `20261224020000_fantasy_arena_game.sql` applied. No scheduled job: rounds move forward when somebody opens the Arena.
- [x] Part 3: Fantasy Arena in private Mini-Leagues (captain switches it on), head to head every round and a table; Kasi Knockout Cup at 20:00 (eight squads, three rounds). Migration `20261224030000_fantasy_arena_leagues_cup_badges.sql` applied.
- [x] Part 4: 12 badges from the owner's sheet (11 can be earned now).
- [x] Follow-up: nobody can join after kick-off (`20261224050000_fantasy_arena_kickoff_clock.sql`, applied), an error instead of a round without scores if the match engine fails, and a scoring table that fits small phones.
- [ ] First run of the match engine on the live site with a signed-in admin.
- [x] 25 Dec (owner decisions): early access for all Founding Members, brand ambassadors and Puntr Pro members, each with a switch; one daily round stays; no licence needed; PR #827 closed.
- [x] 25 Dec: admin controls in Admin > Fantasy Arena: pause and start football, check and correct results with a reason players see, answer reports, test sprint and cup, rules. Migration `20261225200000_fantasy_arena_admin_controls.sql`.
- [x] 25 Dec: portraits for all 66 players (60 new, drawn in the style of the owner's six).
- [x] 25 Dec: rugby and basketball designs approved by the owner.
- [ ] Rugby and basketball built: 12 clubs, 108 players, an engine, daily round, sprints, season table and switch for each sport (`20261225230000_fantasy_arena_rugby_basketball.sql`). Both ship switched off. Mini-Leagues and the cup stay football only. Still to do: apply the migration, 96 portraits (players without one wear their club shirt), an admin test round per sport, then the owner decides when each sport opens.
- [ ] Every Arena control in Admin > Fantasy Arena: season dates, move or call off a round, sprint and cup switches, clear test results, squads, keep a member out, badges, Mini-Leagues, clubs and players, messages, launch checks and a change log (`20261225234500_fantasy_arena_manage.sql`). The public page says "Join free and play" once the Arena is open to everyone. Waits for the owner.
- [ ] Opens to everyone only after 250 weekly active predictors (owner, 23 Dec 2026). No announcement until then.

### 23 December 2026: Product redesign, designs waiting for approval (Platform Updates "Designs for approval" tasks)

- [ ] 13 boards on the design canvas: match drawer, match cards, match room, PUNT AI, rewards with brand logos, account, guest and member views, Mini-Leagues home, league table, weekly league email, Fantasy Arena landing (phone and desktop) and squad. Nothing is built until the owner approves.
- [ ] Exact scores, and Puntr estimates where Polymarket has no odds. Overlaps with "Polymarket as the default automated odds": one session should own both.
- [ ] Email and push sequences, SMS (needs a provider and separate consent).
- [x] New owner design rules (one graphic one place, motion, plain language) added to `CLAUDE.md` and Admin > Project Rules.

### 23 December 2026: UX upgrades, batch 1: pick first (Platform Updates "UX upgrades")

Owner approved six designs on 23 Dec 2026; 1, 2 and 4 are built first.

- [x] 1. Pick before you join: signed-out visitors tap a result in the homepage hero (`src/components/home/hero-pick.tsx`); the privacy bar is compact, with the full notice behind "What this means"; one fixed headline (the A/B copy test is retired). The member homepage quick pick now reads published market prices; before, it stayed disabled.
- [x] 2. Sign-up that keeps the pick: picks tapped before joining wait on the device (`puntr:pending-picks`, `src/lib/quick-picks.ts`) and are locked in the last step (`pick-step.tsx`). That path has 4 steps (email, confirm, profile, lock pick); other sign-ups are unchanged.
- [x] 4. Quick picks in Matchday Hub (`src/components/picks/quick-picks.tsx`): one tap per match, a review sheet with odds and confidence, and a weekly goal of three picks. A published market price is used as is; the member types odds only where there is no price. Confidence starts at 3 and is always editable.
- [x] Fixed on the way: Polymarket over/under parsing, three type errors, four lint errors and three failing tests already on `main`.
- [ ] 3. Mini-League invite with an open spot, 5. member home "your week", 6. results are in: planned, batch 2.
- [ ] Release pop-up, Newsroom article and email: waiting for the owner's approval of the email.

### 18 December 2026: Job 7, PSL coverage enhancement (Platform Updates sort 1170)

Strategy report sections 2.3, 3, 4.3 and 5.3 (PSL-first, local voice, derby moments, SEO fixture pages).

- [x] 1170: PSL fixtures pinned first within each SA day on Fixtures and the Matchday Hub (`src/lib/psl/flags.ts`, `pinPslFirst`). The three big clubs (Chiefs, Pirates, Sundowns) sort ahead of other PSL fixtures.
- [x] `/match/:id` is public for signed-out visitors (`PublicFixture`): title, meta, canonical, `SportsEvent` JSON-LD, community 1X2 percentages from human picks only once 5 exist (`getPublicFixtureSplit`, aggregate only), 18+ line and `<RgNotice />`. Members still see the match room. PSL slate fixtures (3 days back to 3 weeks ahead) are in `/sitemap.xml`.
- [x] Flags: Soweto derby, Derby Week (6 to 13 Mar 2027), big-club match, PSL finale (22 May 2027); badges on fixture rows and match pages; copy in `match.json` (en-ZA, af), test checks every key.
- [ ] Open: derby and finale flags light up only when the provider lists those fixtures; crest and standings audit found no gaps (16 of 16 teams verified, table synced 18 Dec); settlement latency confirmed in practice, formal 30 minute measurement left to the PFIE SLA panel. No email, pop-up or Newsroom article: the owner activates comms.

### 18 December 2026: Campaign Manager 3, funnel snapshots, activation and WAP (Platform Updates sort 1230)

Strategy report sections 4.4, 4.5 and 8, and the 13 Mar 2027 gate (250+ Weekly Active Predictors, W4 retention 25%+). Builds on Campaign Manager 1 (sign-up attribution).

- [x] 1230: human-only measurement layer. WAP, Activated (3 picks in a matchweek + league or duel vs a named human + returned after settlement, within 7 days), Activated-lite, W1/W4 retention, % of WAP in a league and reachability, new/retained/resurrected split. AI profiles and admins are excluded everywhere (`private.m_humans`). Admin-only RPCs `admin_north_star_panel` and `admin_run_measurement_snapshot`; daily cron `measurement-daily-snapshot` writes per-campaign funnel counts to `marketing_campaign_metrics` (source `funnel_snapshot`, new columns) and history to `north_star_snapshots`. Admin > Marketing > Measurement shows the weekly North Star panel against the Phase 1 targets and the gate. Targets live in `src/lib/north-star.ts`. Sign-ups that started but never finished are counted (7 on 18 Dec). No email, pop-up or Newsroom article. Legal: nothing collected changes; `docs/legal-changelog.md` entry `[attorney review]`.

### 18 December 2026: Campaign Manager 1, sign-up attribution (Platform Updates sort 1210)

Strategy report section 8 and the 13 Mar 2027 gate (250+ Weekly Active Predictors, W4 retention 25%+): no sign-up could be traced to a campaign because `signup_attribution` had 0 rows.

- [x] 1210: every new human account now gets one `signup_attribution` row, written by the server inside the sign-up request (first and last touch: utm_source/medium/campaign/content/term, `marketing_links.short_code`, league invite, referrer member, ambassador, landing path, device type; `direct` when no tags). Tags wait in `sessionStorage` (`puntr:touch`) until sign-up. Short links resolve at `/go/CODE`. Existing accounts backfilled as `unknown`. Admin > Marketing > Measurement shows sign-ups by source. Legal copy (Privacy, Cookies, EN and AF), `docs/legal-changelog.md` and `notice_versions` 2026-12-18-signup-attribution updated `[attorney review]`. No email, pop-up or Newsroom article sent.

### 13 December 2026: owner rows 1100-1106 and Annual Pass closure (Platform Updates sync)

Inserted directly in the database by the owner on 13 Dec 2026; listed here so Platform Updates and mvp.md match.

- [x] 941: Annual Pass payments verified, 12 months counted from 14 Dec (entitlement ends 14 Dec 2027); hosted-link payments confirmed by an admin. Closed by the owner.
- [ ] 1100: Admin alerts beyond PFIE: cron, PayFast notification and email failures, each with an Open button to the right tab.
- [ ] 1101: Parallel budget review after 7 days on the new ceilings (core 150, aux 10, newsroom 12, synthetic 28).
- [ ] 1102: PFIE operator runbook in Admin > Internal Docs.
- [ ] 1103: Database security review: SECURITY DEFINER functions and pg_net schema. Leaked-password protection stays off until the Supabase plan upgrade (Jan/Feb 2027).
- [ ] 1104: Bookmaker gap register: split open items (G3-01, G4-07, G5-05, G5-11 and others) into tasks.
- [ ] 1105: Signed-in admin testing on production (gap G5-10).
- [ ] 1106: AI-generated member profile product: scoping only.

### 13 December 2026: synthetic AI activity, Job 4 (Platform Updates 1115-1117)

- **Picks:** all 50 labelled AI participants pick pre-kick-off fixtures in 2 to 8 runs a day between 06:00 and 22:00 SAST (`ai_pick_runs_per_day`, `ai_pick_daily_cap` 100). One research call per fixture is shared by 2 to 8 personas (followers of the competition first), so cost stays flat. Picks still go through `publish_ai_pick`; the hash-chained pick log is untouched and nothing is backdated. AI picks count in the leaderboards (the balanced board stays).
- **Duels:** `ai_accept_open_duels` lets AI participants accept other AI participants' open challenges once members have had two hours (or within three hours of kick-off); cap 20 a day; stakes from the AI sports wallets only.
- **Replies and reactions:** new `/api/cron/ai-community-pulse` every 30 minutes, 06:00 to 23:00 SAST: replies (cap 40 a day, members' threads first, earlier threads included, one reply per persona per thread) and reactions (`ai_react_batch`, cap 150 a day, members' posts first, no self-reactions or duplicates), plus duel notes replacing the generic AI challenge message. Backfill uses today's real time.
- **Voice:** one shared guide, `src/lib/ai-voice.ts` (`AI_VOICE_GUIDE`, banned words, human-claim guard, scrubbing of member text before it reaches the AI service), used by the post, reply and duel-note writers, with tests.
- **Rewards:** a ledger trigger drops any PuntPoints row for an AI participant; referrals and rewards stay blocked by `member_can_transact`.
- **Admin:** System settings for the switch (`ai_engagement_enabled`) and caps; Analytics leaves AI participants out of member totals and shows an "AI participants" section. Activity is logged in `ai_community_activity` (new types: pick, reaction, duel_accept, duel_note).
- **Front end:** the AI tag is borderless, about 9px, faded and raised (tooltip kept). Personas have distinct favourite teams, tones, posting hours and interests; every AI profile uses a self-hosted shirt avatar (`public/avatars/ai`, no faces or likenesses).
- **No release comms** for this batch (owner, 13 Dec 2026). Legal: changelog entry only, approved by counsel.

### 13 December 2026: Founding sign-ups closed in the front end, vote quest and Discover welcome fixes (Platform Updates 1111-1113)

- [x] 1111: prospect-facing Founding Member copy removed (home hero, Founding bar, header and join spots counters, early-access modal, pricing card, search entry, hero fixture rail dialog, structured data, llms.txt, sitemap). `/founding` redirects home (301); the Annual Pass claim moved to `/pricing#annual-pass` (pass emails and older `/founding#annual-pass` links follow it). The go-live override layer (`live-copy.ts`) is folded into the base locale files, so the first paint no longer shows pre-launch wording. "Founding Annual Pass" is now "Annual Pass" everywhere; product, price and entitlements unchanged. Existing Founding Members keep badges, numbers, credits and Practice Mode. Test: `src/lib/founding-closed.test.ts`.
- [x] 1112: Kickoff Quest "Cast a community duel vote". Root cause: the quest's Vote button opened the duels Open tab, where nothing can be voted on (votes are taken only on Live duels after kick-off), so no member has ever cast a duel vote; the database check itself works (verified with a rolled-back vote). Fix: the button opens `/duels?scope=live`, and the quest re-checks on focus, page show and visibility (quest_progress is not on the realtime publication). Tests in `src/lib/quests.test.ts`.
- [x] 1113: Discover welcome line now follows the member's real pick count ("You have locked 3 picks…") instead of quest completion. en-ZA and af keys, test in `src/lib/member-greeting.test.ts`.
- [x] Legal: Terms and Privacy (EN, AF) updated, `notice_versions` 2026-12-13-founding-closed. No release comms for this batch (owner, 13 Dec 2026).

### 12 December 2026: PFIE operator tools and Banyana fix (Platform Updates 1060)

- [x] Admin alerts for overdue settlement have a "Re-check now" button: runs the results check for that match's competition (watchdog pass, skips only the "checked minutes ago" wait). Admin-only, audited in `admin_actions` (`pfie_run_now`), never grades a pick.
- [x] Admin > PFIE job table: "Run now" for every run type (results, fixtures, standings, history). Admin-only, audited, cool-down per job (5 min results, 30 min others), 20 runs per admin per hour, blocked when the Parallel spend period is used up.
- [x] Team names ignore ®, ™, ℠ and © (™ used to become "TM"). Tests added.
- [x] Banyana root cause: the extraction prompt (rule 8, "only matches of the named competition") dropped ESPN's women's World Cup qualifier lines under "Bafana Bafana friendlies", so no observation was ever made. Feed lines now count as the named competition; code validation unchanged.
- [x] Banyana v Uzbekistan settled (3-0) after the deploy. Banyana v Ecuador stayed "result disputed": the model read "1 – 0" as 1-1 on one SAFA row and the old quote check (both digits appear somewhere) let it through. Stricter now: if a quote prints an n-n score (dates and times ignored), the reported score must be one of them. Only ever rejects.
- [x] Standings (EPL, UCL, UECL, Bundesliga, La Liga, Championship): main reasons are `invalid_json_on_retry`, `positions_not_1_to_n`, `played_regressed` (a safeguard, left alone) and quota backoff. The parse-failure detail added earlier today was not yet in these runs, so no change until new runs show it.
- [x] Legal copy: nothing changed (internal admin tool, no member data).
- [x] Merged (PRs 652, 653) and verified on production: Banyana v Uzbekistan (4 picks, 3-0) and v Ecuador (1 pick, 1-0) settled through the normal pipeline.

### 12 December 2026: settlement time tracking and admin alerts (Platform Updates 1050)

- [x] Admin > PFIE shows "Settlement time": share of matches graded within 30 minutes of full time, median, slowest 10%, matches overdue now, and a table of recent graded matches (`settlement_sla()` read only, admin only).
- [x] Alert banner at the top of every admin tab: any match whose picks are still open 30 minutes after full time is flagged with its open-pick count and an "Open" button to the PFIE tab. It raises on the 5-minute results check, appears live (Realtime), clears itself once the picks are graded, and can be dismissed. Match details only, no member data. Uses `admin_notifications` (new `severity` and `target_tab` columns).
- [x] Optional support-inbox email for the same alert stays off until switched on in Admin > PFIE; the email wording is to be shown to the owner before it is enabled.
- [x] Legal copy: nothing changed (internal admin tool, no member data collected).
- [ ] Owner merge; apply migration `20261212235500_settlement_sla.sql`

### 12 December 2026: Banyana results from ESPN's women's feeds (Platform Updates 1040)

- [x] "Bafana Bafana friendlies" (which also lists Banyana fixtures) reads ESPN's men's and women's friendly feeds and the Women's World Cup qualifying play-off feed, keeping only South Africa's matches; the women's team is named Banyana Banyana.
- [x] Results runs also read the days of older matches that still have open picks (up to four), not just the last four days.
- [ ] Owner merge, deploy; confirm Banyana v Ecuador (1 Dec) and v Uzbekistan (5 Dec) settle

### 12 December 2026: fast settlement from the scoreboard feed (Platform Updates 1030)

- [x] Owner decision: a final score printed by ESPN's scoreboard feed (checked line by line in code) settles on its own unless an official or trusted source gives a different score or the match is reported postponed. Kick-offs and tables keep the two-source rule.
- [x] Member copy (How it works, Results, Predictions, Sports; en-ZA and af) and legal changelog updated [attorney review]
- [ ] Owner merge, deploy; confirm NEOM v Al Taawoun and Lecce v Sassuolo settle

### 12 December 2026: scoreboard source and club-name fixes (Platform Updates 1020)

- [x] Root cause of slow results: after full time, search still returned previews, fixture-list PDFs and betting previews, so no final could verify. Results and fixtures runs now also read ESPN's scoreboard (one trusted publisher; the official site or a second trusted publisher must still agree). In-play matches are left out.
- [x] Tables: club names with numbers (Bayer 04 Leverkusen, 1. FSV Mainz 05, SC Paderborn 07) failed the on-page check and pushed tables to the model; fixed. ESPN's "Deportivo" now matches "Dépor".
- [x] La Liga crest codes ("ATM Atlético de Madrid") removed from the stored and displayed table.
- [x] Position errors now say which ranks repeat or are missing; CAF accent regex corrected.
- [x] Unsettled picks stay on the 5-minute priority list for 30 days after kick-off (was 7; Banyana v Uzbekistan fell off)
- [ ] Owner merge, deploy; confirm today's unsettled picks settle

### 12 December 2026: league tables read again, fresher result pages, Banyana coverage (Platform Updates 1010)

- [x] Tables: a model answer with empty optional fields (group, table date) voided the whole table ("invalid_json_on_retry"); empty fields now mean "not stated". Numbers, names and quotes are still validated strictly. Failure reasons now say why.
- [x] Results: page reads ask Parallel for a copy at most ten minutes old (default copies were hours old), falling back to the default copy only if the live read fails.
- [x] Banyana Banyana: result and fixture queries added, and "South Africa Women" resolves to Banyana Banyana (the 5 Dec Uzbekistan match was never searched for).
- [x] Corroboration rule unchanged; no legal copy change needed
- [ ] Owner merge, deploy; check tables and settlement times after the next matchday

### 5 December 2026: final scores protected, wider result sources

- [x] A run that verifies no score can no longer blank a finished fixture (code and database trigger)
- [x] Results runs take at most three official pages when other publishers are available
- [ ] Owner merge, deploy and production verification

### 5 December 2026: wider PFIE coverage and faster verification (owner)

- [x] PR #637 (PFIE recovery) merged and deployed
- [x] Fixtures and results for 12 more competitions, including Europa League, FA Cup, EFL Cup, Carling Knockout (from now), Saudi Pro League, Liga Portugal and CAF Champions League
- [x] More vetted results publishers; two different publishers must still agree
- [x] Fixture sync has ten overnight slots; general Responses Low call cap raised to 1,000/day and 15,000/month
- [x] PR #638 merged and migration applied
- [x] Core Parallel ceiling set to US$100 a month (owner); daily usage monitoring to the 11 December review
- [x] Fixtures and results (`parallel-aux`) ceiling raised from US$35 to US$100 a month (owner)
- [ ] 11 December review: the US$200 cumulative Parallel cap to 31 March 2027 is unchanged
- [ ] Production verification of settlement times

### 5 December 2026: PFIE recovery (fixtures, results, standings)

- [x] Fixtures: a 0-0 placeholder on an unplayed match no longer rejects the fixture (the main cause of near-zero fixture ingestion)
- [x] Results: four competitions read at once, fair rotation, one failure no longer stops the run
- [x] Results: publisher spellings for Sporting CP, Al Qadsiah and Al Hazem match stored fixtures
- [x] Standings: team names found inside pipe-table cells (ESPN and most publishers); longer table pages read
- [ ] Production verification: settlement within 30 minutes and refreshed tables
- [ ] Owner decision: results reported by only one trusted publisher are still held (verification rules unchanged)

### 4 December 2026 (Deep Analytics)

- [x] Confidence Score, Algorithmic Read and model analysis live in the match drawer for signed-in members (upcoming football, 5+ recorded results a side). Method: `src/lib/match/model.ts`, tested.
- [x] Terms updated (English and Afrikaans).
- [x] Release article and pop-up (`/newsroom/deep-analytics-is-live`).
- [ ] One combined PUNT AI and Deep Analytics email: draft, waiting for the owner's approval.
- [ ] Researched match write-up with Parallel and Gemini, cached per match: needs the owner's decision on who pays. Until then "Ask PUNT AI" in the drawer gives the researched view.
- [ ] Back-test the method against settled results before tuning it.

### 4 December 2026 (PUNT AI streamed answers)

- [x] Release pop-up and Newsroom article for 1.3.0 beta published.
- [ ] Release email: draft, waiting for the owner's approval.
- [x] PUNT AI streams progress: the sources show while the answer is written, and the answer reveals four times faster.
- Note: the answer provider (Parallel Responses) returns the finished text in one piece, so token-by-token streaming is not claimed. Revisit with the OpenRouter work (11 to 14 December).

### 4 December 2026 (PUNT AI 1.3.0 beta)

- Owner switched PUNT AI on. Chat shows "Release Version 1.3.0 (beta)"; thumbs up and down get a reply, with reasons and comments on a thumbs down.
- Admin > PUNT AI: add future update tasks (shared with Platform Updates), review marked-down answers, and write answer guidance applied from the next question.
- Odds comparison copy: in development from 11 December, not available.
- Next: release pop-up, Newsroom article and email (owner approves the screenshot first), streamed answers, Deep Analytics.

### 4 December 2026 (PUNT AI v3, production readiness)

- Owner tested v2 and switched PUNT AI off. Football questions are now researched on verified external sources with citations; Puntr data personalises.
- Chat formatting with real bold and italics and emojis, follow-up chips, conversation context, feedback check-ins, plan and credit auto-sync with a refresh button.
- Smaller edge tab; "Ask PUNT AI" in every match's Deep Analytics drawer.
- Planned: wire Confidence Score, Algorithmic Read and Model Analysis to the same research framework; odds comparison from 11 December; release pop-up, Newsroom article, email and promo reel once PUNT AI is live.

### 4 December 2026 (PUNT AI v2)

- New PUNT AI mark and logo, redesigned edge tab, chat and admin tab.
- Personalised prompt cards from followed teams, picks and fixtures; free "your numbers" cards that never reach an AI service. Context leads with teams named in the question.
- Chat storage and service-improvement use is now a condition of use, accepted on first use. `[attorney review]`
- Owner admin account: Pro plus unlimited AI access (`unlimited_ai`). Provider spend ceiling unchanged.
- PUNT AI switched on by the owner. Follow-up: owner test, then release pop-up, Newsroom article and email (screenshot approval).

### 28 November 2026 (motion, PWA and onboarding pass)

- **PWA signed-out start:** session bootstrap can no longer hang (4 s timeout, never rejects), the service worker falls back to the offline page after 15 s on a stalled navigation, and the controllerchange reload is guarded. `/discover` now has a guest start (how it works in three steps, Join/Sign-in primary) for signed-out PWA visitors only; the website is unchanged.
- **Motion kit (`src/components/motion`):** reusable `Press`, `Stagger`, `Spotlight`, `ProgressRing`, `TickNumber`, `Equalizer`, `PingRing`, `SparkBurst`, all reduced-motion safe. Applied to the latest-results tile, `/rewards`, `/wallet`, `/pricing`, the Tipster Support hero (new art), and the Good Sport player and page.
- **League logos:** `CompetitionBadge` shows the logo (monogram fallback) everywhere, cropped to fill a circle. The site footer carries a short trademark notice above the copyright line (English and Afrikaans); counsel to confirm the wording, see `docs/legal-changelog.md`.
- **Slip converter:** nudge card in the match room.
- **Product tour:** skippable, mobile-first, first sign-up, retake from Discover. Afrikaans included.
- **Navigation:** desktop header now mirrors the mobile menu (Community, Sports, Tools, Rewards and More groups; Tipster Support, Newsroom, Feedback, Pricing added). Footer labels: Teams, Cookie Preferences, Terms of Service, Privacy Statement, Refund Policy, About Puntr; Bookmakers moved under Community; Brand ambassadors moved under Company.
- **Test suite green (89 files, 812 tests) and typecheck clean:** stale tests were updated to the current deliberate behaviour (300-character page minimum, 42-day history window, launch-scope allowlist, "other"-tier sites never verify, 5/15/60-minute result back-off, Parallel-only model router). Two small code fixes: standings quote evidence now requires the row stats in order, and a few club aliases (Eindhoven, St Truiden, Inter d'Escaldes) were added. Afrikaans parity restored (`bookmakers`, `teams`, `tipster` files plus nav, pages, sports keys); the stale Afrikaans slip-converter wording now matches the English "Planned" copy. The Playwright harness in `experiments/` is excluded from vitest. Lint still reports about 419 Prettier-only formatting errors in files outside this work.

### 28 November 2026

- **PR #383 — PFIE quota-aware model routing:** merged. The router now respects provider quota headroom and skips capped providers instead of repeatedly attempting unavailable models. Vercel preview was READY before merge.
- **PR #384 — Championship standings source consensus:** merged. Restored independent source consensus for Championship standings. Vercel preview was READY before merge.
- **PR #385 — PFIE verified unmatched results:** merged. Preserves Paris FC as distinct from generic Paris labels and persists publishable terminal PFIE results when the fixture schedule is missing or mislabels the match. Vercel preview was READY before merge.
- **PR #386 — Newsroom quota-aware fallback:** merged. Parallel Medium remains preferred with Parallel Low fallback; usage accounting includes refused attempts and provider caps. Denied provider claims are memoized within a job. Vercel preview was READY before merge.
- **PR #352 — PFIE results model-scope incident:** the fix was already present on `main` and the results-path audit regression test was present. The PR branch was 38 commits behind and conflicted with later PFIE changes; closed as superseded. No force-merge was performed.
- **PR #305 — older secondary standings source change:** closed as superseded by the scoped implementation in PR #387.
- **PR #387 — trusted secondary standings publishers:** merged after the exact updated PR head (`c34f8c0`) received a Vercel preview marked `READY`. Secondary-source expansion is restricted to the ten priority launch competitions; regression coverage explicitly excludes Saudi Pro League (`saudi-pro`) and Liga Portugal (`primeira`).
- **PR #380 — GitHub Actions typecheck/lint workflow:** closed without merging. Vercel is the required PR build gate; GitHub Actions are not used as an acceptance requirement.
- **PR #331 — community AI participant badges:** merged after its exact PR head received a Vercel preview marked `READY`. AI participant profiles now use the Pro badge treatment, while AI-generated posts retain a separate disclosure.
- **PR #303 — older result-sync rotation branch:** closed because it was 85 commits behind, conflicted, and bundled unrelated changes and GitHub Actions modifications. Its relevant fairness fix was reimplemented cleanly in PR #388.
- **PR #388 — fair unresolved-result rotation:** merged after the exact PR head received a Vercel preview marked `READY`. The 12-fixture batch now rotates every 30-minute cron slot, is scoped to the active provider, and preserves PFIE's verified unmatched terminal results.
- **PR #389 — defer Saudi Pro League and Liga Portugal refreshes:** merged after the exact PR head received a Vercel preview marked `READY`. PFIE fixture/result selection now skips `saudi-pro` and `primeira`; the standings scheduler was already limited to the ten launch keys. Regression coverage confirms these deferred competitions generate zero PFIE calls and no run records.
- **PR #390 — deterministic plain-text standings extraction:** merged after the exact PR head received a Vercel preview marked `READY`. Adds deterministic parsing for full plain-text tables and configures the Sports Mole Championship table as a direct source. The test preserves Southampton's four-point deduction without weakening the points validation rule. Next production sync must confirm two independent Championship tables validate and the stale standings are refreshed.
- **PR #391 — desktop push opt-in and empty-audience safety:** merged after the exact PR head received a Vercel preview marked `READY`. Signed-in desktop users can explicitly opt in; empty audiences are rejected before campaign creation; admin tests only report success after at least one confirmed delivery. Real-device push verification remains outstanding.
- **PR #392 — bounded Championship fixture retry:** merged after the exact PR head received a Vercel preview marked `READY`. Parallel Low remains the default; only Championship fixture JSON repair retries prefer Medium, subject to the existing quota guard, with Low fallback.
- **PR #210 — older PWA hardening branch:** closed as superseded by the clean current-main implementation in PR #391; responsive ticker/rail, reduced-motion and Afrikaans fixes were already present on main.
- **PR #195 — PFIE verified data-products foundation:** not merged. Its preview is from an old branch 325 commits behind current `main`; the schema/evidence-ledger foundation needs a fresh current-main review and is not required to stabilise the ten launch competitions.
- **PR #196 — match intelligence, odds and exclusions:** not merged. Its branch is 358 commits behind and contains substantial match-intelligence and odds feature work. Defer this bundle pending the post-MVP scope decision; responsible-gambling content can be reviewed separately if needed.
- **PR #210 — PWA desktop hardening:** not merged. Its branch is 229 commits behind and has conflicts despite an older READY preview; port only validated UX fixes into a current-main PR if they remain launch-critical.
- **PUNT AI:** recommend deferring new AI-facing product implementations until after MVP launch. Pre-launch engineering capacity is reserved for PFIE reliability, the ten priority competitions, existing product functionality, UX refinement and production readiness.

- **PR #398 — bookmaker profiles, reviews and 1xBet:** every `/bookmakers` entry opens a profile (popup via `?bookmaker=<slug>`, full page `/bookmakers/<slug>`) with licence, payment methods, SA popularity (Semrush Oct 2026), member ratings/reviews, logo and dated sources (`src/lib/bookmaker-profiles.ts`). 1xBet added as an offshore Curaçao entry; affiliate "Visit" box only for live partners (Ad, 18+ gate, T&Cs, helpline). Migration `20261128310000_bookmaker_reviews.sql` is **not applied** yet (connector approval auto-cancelled); the review UI stays hidden until it is. Next: apply the migration and regenerate types; counsel to rule on promoting 1xBet without an SA provincial licence; refresh payment data from operator cashiers (several withdrawal lists unverified); check the Hollywoodbets brand_logos image (file name suggests it was swapped with Parallel.ai's); add Afrikaans `bookmakers.json`.

## Bookmaker directory and advertising inventory audit, prompt 2 of 6 (4 December 2026)

- Audit only: no listing, placement, schema or tracking change. Deliverables (directory audit, inventory catalogue, placement map, inventory JSON) were handed to the owner and are not stored in the repo.
- 44 listings (A 26, B 0, C 2, D 3, E 13); 13 existing placements (P01 to P13).
- Gaps from every prompt in the pack are kept in `docs/analytics/bookmaker-pack-gap-register.md` and will be addressed after prompt 6 (owner, 4 December 2026).
- Platform Updates task: `c53e9c3e-d596-4bbe-b6c8-c05d26448425`.

## Bookmaker partnership programme and rate card, prompt 3 of 6 (4 December 2026)

- Delivered outside the repo: partnership programme, rate card, affiliate framework, advertising terms (draft), commercial overview (PDF) and a confidential internal pricing model (DOCX).
- Three tiers: free Standard Directory; Featured Operator and Strategic Advertising Partner as fixed-fee pilots. No CPM or reach is sold.
- Most paid products are not built yet and are marked "On build". Gaps G3-01 to G3-09 are in `docs/analytics/bookmaker-pack-gap-register.md`.
- No product, database or public legal-page change. Nothing was sent to any operator.

## Bookmaker pack: ad fixes and attribution plan (4 December 2026)

- Done: profile sign-up box follows ad audience rules; offshore licence note on every 1xBet unit (PR #558).
- Done: partnership documents updated with company details; not VAT registered; owner decided no attorney approval is needed.
- Awaiting owner review: prompt 4 attribution and reporting plan (`docs/analytics/bookmaker-attribution-plan.md`).
- Open: 1xBet South African authorisation evidence; owner to update partner creatives.

## Outstanding pre-launch work

- Complete PFIE source, consensus, freshness and result-sync audits across all ten priority competitions.
- Verify that the next Championship standings run produces two independent validated full tables and refreshes the 24-team persisted table; do not publish a single-source result.
- Verify the latest Vercel production deployment and scheduled sync outcomes after each merged PFIE change.
- Complete a real desktop-browser opt-in and test push, then verify installed iOS/Android PWA delivery on owner devices.
- Review remaining open PRs individually; merge only when their current head SHA has a READY Vercel preview and the change is still in scope.
- Defer Saudi Pro League and Liga Portugal refinements until the priority ten are stable.

## 28 November 2026 — PFIE Production Readiness audit (Phase 1 started)

- **Programme tracking:** the Platform Updates admin tab is being extended with six phase-level trackers. The existing `platform_implementation_tasks` and `platform_implementation_task_events` tables remain the source of truth; no duplicate project-management schema is introduced.
- **Production baseline:** main commit `9eb0679acd2c4cb4578fd9103e78d5328d2849cd`; latest production Vercel deployment for that commit is `READY`.
- **Standings:** Championship has six consecutive failed runs; the last successful persisted table is dated 18 November 2026. The 28 November attempt still failed after extraction retry. The other nine priority standings scopes have a successful sync recorded between 27 and 28 November.
- **Results:** the 24-hour PFIE run ledger records a UECL results failure with `answer is not defined` and a CAF Confederation Cup results quota refusal. The Championship fixture run also failed JSON extraction after one retry. Root-cause tracing for the UECL runtime error remains open; do not treat the ledger message alone as a confirmed code-level diagnosis.
- **Scope drift:** standings are explicitly limited by `STANDINGS_LAUNCH_KEYS`, but fixture/results selection still starts from the broader active competition registry and only excludes Saudi Pro League and Liga Portugal. Production run history contains other non-priority competitions. Phase 2 must align fixture/results work with the ten launch keys while retaining the two named deferrals.
- **Parallel usage:** on 28 November the usage ledger recorded 675 Search calls, 624 Extract calls, 246 Low Responses calls and 9 Medium Responses calls. At configured unit prices this is approximately $4.21 across PFIE and other platform features for that day. Month-to-date family spend at audit time: core $7.687 / $50, Newsroom $30.45 / $50, auxiliary $0.01 / $35, synthetic $0.015 / $50. The shared cumulative allowance is $200 from 28 November 2026 through 31 March 2027; measured spend within that period is approximately $4.209 at the time of the query.
- **Learning data:** the real-activity learning-signals view correctly filters to verified, approved `real_activity_event` records. However, the broader `pfie_training_dataset` view includes all approved, verified sources; two approved `synthetic_session` examples currently appear alongside nine real-activity examples. Phase 5 must explicitly preserve real activity as primary and synthetic QA as secondary.
- **Security:** Supabase reports 39 informational RLS-without-policy findings. The inspected Platform Updates and PFIE learning tables have service-role-only grants and are accessed through admin/server-side functions; these are not automatically public-access vulnerabilities. The public-read `sync_status` policy and its error/metadata fields require a separate exposure review.
- **Cross-platform errors:** Vercel's 24-hour error aggregation includes a stale PostgREST schema-cache error for `team_follower_counts(p_sport)` even though the function exists in the database, plus team-badge write/constraint errors on older deployments. Current-main call sites now pass named quota features; verify whether these errors persist after the latest production deployment before changing code.
- **Open PRs:** #195 remains draft and requires isolated migration validation plus backup/rollback review; #196 remains draft and post-launch-only. #185 is merged.
- **No production schema or provider-budget changes were made as part of this audit snapshot.**

- **PR #393 — PFIE six-phase production readiness tracker:** merged after the exact PR head `666c7901ddf1b2d24014c5cd07385042d63bc2a3` received a Vercel preview marked `READY`. Admin → Platform Updates now presents all six phases, progress bars, phase status, expandable acceptance criteria and links to the existing task editor. Six phase records and six audit events were seeded into the existing Supabase implementation tracker; Phase 1 is `in_progress` at 45%, with Phases 2–6 planned. The merged production commit `a20693cf5fd35b2ce24f6204c5e17673b7a4d651` has a Vercel production deployment marked `READY`.

### Phase 1 follow-up — database integrity, history and archive audit

- **Critical — standings mutation guard:** `apply_result_to_standings` currently has no ten-competition allowlist or fixture/table season check. Its application ledger records 9 Championship results, 5 Saudi Pro League results and 1 Liga Portugal result applied to standings. The latter two competitions are deferred. The Championship source snapshot is dated 18 November and contains 46–49 played per team; later results have been incrementally added to those stale rows. The table is therefore a mixed snapshot and must not be treated as current.
- **Critical — corrected result handling:** `standings_applied` stores only competition key, fixture ID and applied time. A corrected final score hits `already_applied` and is not reversed/reapplied. The result trigger needs an auditable correction/reconciliation design.
- **High — archive scope:** `archiveJobsDue` iterates all `ARCHIVE_SOURCES`, not the ten launch keys. The archive registry includes Eredivisie, Liga Portugal and Saudi Pro League; current-season archive jobs for these keys ran on 28 November. Apply the same pre-launch allowlist to archive work.
- **High — history freshness:** `syncHistory` skips a competition once team match counts are considered sufficient, without checking the latest stored match date. It can mark zero verified rows as a successful run. The UECL history table currently ends on 15 October. Replace the one-time-only logic with bounded incremental refresh and explicit empty-window proof.
- **High — history corroboration:** `verifyHistory` counts raw distinct domains rather than the curated independent-publisher identity used by fixture/result corroboration. Canonicalise publishers before counting independent sources.
- **High — archive completeness:** the 28 November Championship archive run reported success with 107 verified matches and zero inserted, while persisted Championship history still ends on 7 November. Archive success currently requires only a non-empty verified result set; add season-coverage checks before marking a snapshot complete.
- **Medium — corrected historical scores:** `team_results` has a unique natural-match index and the current 7,982 rows contain no duplicate match keys. However, `insert_team_results` uses `ON CONFLICT DO NOTHING`, so a corrected score for an existing match is not propagated to history.
- **Competition scope:** the standings/history/season scheduler already uses the ten launch keys, but fixture/results selection and archive scheduling do not consistently share that allowlist. The seven-day run ledger confirms activity across numerous additional competitions.
- **Provider routing:** older 28 November history/season runs recorded Gemini models. Current main's sync-tables route is explicitly Parallel Responses Low only, and the latest observed CAF-CC/UECL history runs use `parallel-low`. Verify all post-deployment calls remain on Parallel.
- **Phase 1 tracker:** the admin Platform Updates phase-one task is now 70% complete; remaining audit work is to finish the severity-ranked issue register and reconcile post-deployment job evidence before Phase 2 begins.

- **High — source independence:** fixture/result corroboration in `corroborate.ts` also counts raw hostnames. `domainOf` removes only `www`, so publisher subdomains (for example, ESPN properties) can be treated as separate trusted publishers. Standings has a curated `independentSourceKey` map, but fixtures/results and history do not share it. A common canonical publisher identity helper is required across all three pipelines.
- **High — failure diagnostics:** the PFIE provider catch path stores only `error.message` in `pfie_runs`, not the failing stage or stack. The UECL `answer is not defined` record has six source entries but no model or decisions; its exact failing stage cannot be isolated from the persisted run. Add bounded, redacted server-side error diagnostics.

- **Migration provenance:** live Platform Updates tables, the three-argument `api_budget_claim`, revised `api_family_spend_usd` and the 18/day Newsroom Medium quota exist, but the corresponding repository migration names `platform_updates_and_implementation_checklist`, `api_usage_attribution_and_pfie_budget_routing`, `fix_parallel_budget_spend_reporting` and `parallel_newsroom_medium_quota_headroom` are absent from `supabase_migrations.schema_migrations`. Reconcile exact live definitions before any rerun; do not blindly replay migrations that may insert archive rows or reset budget limits.
- **Global spend display:** the $200 guard in `api_budget_claim` counts every `parallel%` provider, but `api_spend_period_status` filters through `api_provider_family = 'parallel'`, omitting Low/Medium families. Enforcement is broader than the displayed remaining-budget figure; fix the status function in Phase 3.
- **Updated 28 November spend:** 683 Search, 624 Extract, 246 Low and 9 Medium calls; approximately $4.217 at configured unit prices, leaving approximately $195.783 of the $200 allowance. Month-to-date family spend: core $7.687/$50, Newsroom $30.45/$50, auxiliary $0.01/$35, synthetic $0.015/$50. 342 Medium refusals today and 467 month-to-date are denied claims, not successful provider calls; stop repeated attempts after denial.
- **Runtime errors:** the 24-hour Vercel error groups map to older production commits; the latest production deployment had no runtime errors in the last hour. Continue monitoring after the next scheduled jobs.
- **Open PR safety:** #196 remains draft and must not merge as-is: its match-intelligence route calls `createQuotaClaim()` without a feature argument and requires Gemini. #195 remains draft; its source registry defaults to disabled and its data-product scope stays outside MVP until reviewed.

- **Post-tracker production verification:** PR #393's production deployment and the subsequent audit-document deployment are both `READY`; the latest production commit at this check is `27a1e9d3464bad0e021ff9ac7792d77769c2f921`. Vercel reported no runtime errors in the preceding hour. No PFIE runs or sync-status updates had occurred after the 10:26 UTC deployment at the time of this check; eight post-deployment Parallel Search claims were attributed to team-badge discovery. The next scheduled PFIE run is still required to verify the current provider path in production.

### PFIE Phase 1 close-out — 28 November 2026

- **Status:** Phase 1 — Production audit & issue register is complete (100%). The six-phase tracker in Admin → Platform Updates now records Phase 1 as completed and Phase 2 as in progress (5% initialisation).
- **Production evidence:** latest production deployment is Vercel READY on commit c11f41ee206ad3bc0d76a2542995817b7ff4c9a2. Vercel reported no runtime errors in the preceding hour.
- **Provider evidence:** the latest available PFIE run ledger entries on 28 November (05:00–07:50 UTC) recorded parallel-low. The latest production deployment occurred after those runs, so a PFIE execution against that exact deployment is still required and is carried into Phase 6 production verification. No Gemini fallback was observed in the latest available run batch.
- **Migration provenance:** Supabase's applied migration list does not contain four migration names present in the repository: platform_updates_and_implementation_checklist, api_usage_attribution_and_pfie_budget_routing, fix_parallel_budget_spend_reporting, and parallel_newsroom_medium_quota_headroom. Their live database objects exist. Treat this as migration-history drift: compare exact live definitions and repository SQL before any migration replay; do not blindly reapply them.
- **Phase 1 boundary:** all audit findings are captured in the Phase 1 issue register with severity and remediation direction. The outstanding defects are implementation work, not blockers to closing the audit phase. In particular, Phase 2 owns the shared ten-competition allowlist, stale/mixed standings repair, result-correction reconciliation, incremental history/archive completeness, and canonical publisher identity. Phase 3 owns global spend reporting and consumption controls. Phase 6 owns post-deployment scheduled-job and final production verification.
- **No PFIE ingestion, standings, history, fixture/result data, provider configuration, budget limits or cron schedules were changed during Phase 1 close-out.

### PFIE Phase 2 implementation — PR #394

- **PR #394 — ten-competition launch-scope guard:** merged after the exact PR head SHA ab33748ee7c4ae1b9e41c2e45347140f5e0e1b27 received a Vercel Preview marked READY. Merge commit: 23ae523ec70cde8ecbdf16f3ae5eadc4543b5210.
- Added src/lib/pfie/launch-scope.ts as the single ten-key allowlist and made standings, fixture/results selection and archive scheduling consume it. Direct archive invocation also rejects competitions outside the allowlist.
- This prevents future pre-launch PFIE fixture/result/archive jobs from spending budget on non-priority competitions. It does not delete or rewrite historical records already ingested outside the launch scope.
- Remaining Phase 2 work: protect and repair persisted standings (season/freshness and score-correction reconciliation), restore Championship standings from fresh corroborated sources, repair incremental history/archive coverage, and unify publisher identity across fixture/results/history/standings.

## 28 November 2026 — PFIE Phase 2 execution update

- **Task 1 — standings integrity and corrected-result reconciliation:** re-opened for one final edge-case repair. PR #426 and migration `pfie_standings_snapshot_ledger_reconciliation` are deployed. Championship refreshed with 24 teams and two independent publishers; Bundesliga refreshed with 18 teams and four publishers. All 10 launch-scope legacy ledger rows were reconciled. A later audit found that a score correction for a match already included in the standings snapshot returned `in_snapshot_refresh_required_on_correction` without creating/flagging its ledger row. The new migration in PR #428 flags that fixture for the next validated full snapshot instead of applying an unsafe delta. Saudi Pro League and Liga Portugal ledger rows remain untouched. PR #426 and migration `pfie_standings_snapshot_ledger_reconciliation` are deployed. Championship refreshed with 24 teams and two independent publishers; Bundesliga refreshed with 18 teams and four publishers. All 10 launch-scope legacy ledger rows are reconciled. The score-correction trigger and season-scoped ledger path are deployed; Saudi Pro League and Liga Portugal ledger rows remain untouched.
- **Task 2 — historical reuse and provenance:** complete. Production audit confirmed 6,134 stored results across the ten launch competitions and zero duplicate natural match keys. The existing `completed_matches` view reuses `team_results`; no bulk historical refetch is required.
- **Task 3 — UEFA Conference League history:** historical archive recovery complete. Production contains 378 UECL results from 2 October 2024 through 26 November 2026. The rolling current-season verifier has still returned zero independently verified additions in recent attempts; current incremental freshness remains in the all-competition audit.
- **Task 4 — ten-competition validation:** in progress. Production standings snapshots exist for all ten launch competitions. The rolling 42-day fixture/result comparison found unmatched finished fixture records in several competitions and one Bundesliga score disagreement. Official DFB and Hamburger SV reports confirm Werder Bremen 4–0 Hamburger SV on 22 November 2026; the stale fixture score was corrected from 2–0 to 4–0 in production. Some unmatched rows are team-name aliases (for example QPR/Queens Park Rangers). The existing `completed_matches` view suppresses only exact lowercased team-name/date matches and uses `UNION ALL`, so alias variants can evade deduplication. Do not blindly overwrite or duplicate these records; reconcile canonical team identity and corroborating score evidence first.
- **Task 5 — archive completeness and idempotency:** complete. PR #427 merged as `066a723` after exact-head Vercel Preview READY; production deployment `dpl_62a1jTaYBa28LX5mohQqyJ7kQqWy` is READY. Completed double-round-robin archives require at least 90% of expected corroborated matches; current seasons are exempt. Incomplete archives are rejected before partial writes.
- **Task 6 — production verification and release evidence:** complete. PR #438 passed its exact-head Vercel Preview, merged, and reached READY in production. The post-release 30-minute production error/fatal log check returned no entries. All Phase 2 updates are recorded in mvp.md and the Realtime-enabled Platform Updates tracker. No GitHub Actions were used.

- **Task 4 follow-up:** current standings rosters are now the canonical identity reference for fixture/history deduplication. Short publisher labels are resolved against the latest season roster; ambiguous names are quarantined instead of counted. PR #429 adds this roster-aware identity pass on top of PR #428.

## PFIE Phase 2 — final production evidence (28 November 2026)

**Phase 2 acceptance: all six workstreams are complete against the ten-competition launch scope (28 November 2026).**

| Launch competition     | Raw stored results | Canonical usable matches | Stored history range    | Latest standings snapshot | Current teams | Finished fixtures in the last 42 days with scores |
| ---------------------- | -----------------: | -----------------------: | ----------------------- | ------------------------- | ------------: | ------------------------------------------------: |
| Betway Premiership     |                526 |                      526 | 14 Sep 2024–27 Nov 2026 | 28 Nov 2026               |            16 |                                                 3 |
| Premier League         |                862 |                      862 | 16 Aug 2024–27 Nov 2026 | 28 Nov 2026               |            20 |                                                11 |
| EFL Championship       |              1,223 |                    1,223 | 9 Aug 2024–7 Nov 2026   | 28 Nov 2026               |            24 |                                                26 |
| La Liga                |                915 |                      880 | 15 Aug 2024–21 Nov 2026 | 28 Nov 2026               |            20 |                                                 4 |
| UEFA Champions League  |                486 |                      486 | 17 Sep 2024–25 Nov 2026 | 27 Nov 2026               |            36 |                                                 7 |
| UEFA Conference League |                378 |                      378 | 2 Oct 2024–26 Nov 2026  | 27 Nov 2026               |            36 |                                                21 |
| Bundesliga             |                703 |                      703 | 23 Aug 2024–27 Nov 2026 | 28 Nov 2026               |            18 |                                                 9 |
| Serie A                |                870 |                      870 | 17 Aug 2024–8 Nov 2026  | 28 Nov 2026               |            20 |                                                11 |
| Ligue 1                |                729 |                      719 | 16 Aug 2024–22 Nov 2026 | 28 Nov 2026               |            18 |                                                10 |
| CAF Confederation Cup  |                 29 |                       27 | 16 Oct 2026–27 Nov 2026 | 28 Nov 2026               |            15 |                                                 1 |

### Acceptance evidence

1. **Standings integrity and corrected-result reconciliation — complete.** Championship (24 teams) and Bundesliga (18 teams) have validated snapshots. The 10 launch-scope legacy standings ledger rows are reconciled; no launch-scope `needs_refresh` rows remain. The 22 November 2026 Werder Bremen 4–0 Hamburger SV score is consistent in fixtures, team_results and the verified standings baseline. The 27 November 2026 Werder Bremen 3–3 Borussia Mönchengladbach correction is also aligned in fixtures and team_results and verified against DFB/Bundesliga reporting. The correction migration ensures a match already included in a snapshot is flagged for a full snapshot reconciliation rather than an unsafe second delta. Saudi Pro League and Liga Portugal remain excluded.
2. **Historical reuse and provenance — complete.** The ten launch competitions contain 6,721 raw stored rows and 6,674 canonical usable matches after roster-aware alias reconciliation. PR #433 fixed the 45 residual alias-duplicate copies (35 La Liga, 10 Ligue 1). Two CAF preliminary-round rows involving eliminated ZED FC remain in raw history but are excluded from current-roster form/backfill counts. Existing records are reused; no bulk refetch or raw-history deletion was performed.
3. **UEFA Conference League recovery — complete.** The archive now contains 378 historical UECL results from October 2024 through 26 November 2026.
4. **Ten-competition validation — complete.** All ten competitions have current standings snapshots. The rolling 42-day audit found 103 finished fixtures with scores, zero finished fixtures missing scores and zero canonical fixture/history score mismatches. Six fixture/history alias copies are collapsed in the combined evidence set. CAF correctly remains at 15 confirmed teams while the Group C qualifier is pending; CAF confirmed this outstanding place in its 26 November 2026 matchday-one preview ([official CAF update](https://www.cafonline.com/caf-confederation-cup/news/al-ahly-raja-and-defending-champions-usm-alger-headline-totalenergies-caf-confederation-cup-group-stage-kick-off/)). No placeholder team was inserted. Exact duplicates count once; conflicting scores and ambiguous team labels are quarantined.
5. **Archive completeness and idempotency — complete.** Completed double-round-robin archives must corroborate at least 90% of expected season matches. The active season is exempt. Incomplete archives are rejected before partial writes.
6. **Production verification and release evidence — complete.** The Phase 2 implementation/release PRs #426–#431, #433, #434, #436 and #438 were merged only after exact PR-head Vercel Previews were READY. PRs #432, #435 and #437 were closed unmerged and had no production effect. PR #433 exact-head Preview `dpl_42LECR8LmsbdB1KpwwL7kRdkuKeH` was READY for SHA `b84dcac9387d` before merge; merge commit `238cc661254e575185f67d56589ee4c07bcccf66` is production READY as deployment `dpl_8cLMZRVu4fG3brDPfPiVM3nTW83T`. The final evidence update in PR #436 also passed its exact-head Preview (`dpl_2GPTNa4xCd74KCbVw6pCu8VmrTVf`, SHA `678893fe784593a0f5ca7ebd801fe99382e2d584`) before merge; documentation merge commit `738561d6f3ade999d5fd2458809c8e39fd6b61c4` is production READY as deployment `dpl_5ngafXPqGEHMfMD1k5KxvhfXYZX7`. The 30-minute production error/fatal log check after the final release returned no entries. Platform Updates Realtime, standings reconciliation and snapshot-included score-correction migrations are applied; migration filenames are aligned with the production ledger. No GitHub Actions were used as an acceptance gate.

### Operational note

The latest CAF rolling-history retry was blocked by the Parallel daily request cap (`502/500 today`). Other recent history jobs for Championship, La Liga, Serie A and UECL reported no independently verified additions in their rolling windows. This did not create missing completed fixture scores: the 42-day fixture audit found scored finished fixtures for all ten competitions, and the deployed PFIE completed-count pipeline now reuses those fixture results alongside `team_results` without duplicate counting. Avoid additional retries until the provider cap resets; do not bulk-fetch existing seasons.

### Post-audit history reconciliation (28 November 2026)

The final history audit added only missing or weakly represented records; it did not bulk-refetch the ten competitions.

- **La Liga:** added the 76 missing Athletic Club league results from 2024/25 and 2025/26 (38 per season), using the official Athletic Club match logs and an independent fixture export. The archive now contains 380 results in each completed season and 155 in 2026/27, for 915 total.
- **UEFA Champions League:** the archive now contains 189 results for 2024/25, 189 for 2025/26 and 108 for 2026/27 (18 qualifying results plus 90 completed league-phase matches through 25 November). The three-season backfill uses UEFA's official results archives.
- **CAF Confederation Cup:** rebuilt the current-season history as 14 verified second-preliminary-round first legs, 14 second legs and the 27 November group-stage opener (29 results total). The current standings contain 15 confirmed teams across four groups; one Group C qualifier remains pending. The available store has no 2024/25 or 2025/26 CAF archive rows, so prior-season CAF depth remains an explicit gap rather than being represented as complete.
- **Canonical deduplication:** the earlier audit consolidated 200 alias-duplicate rows and merged their source-domain evidence. A second production re-audit found 45 residual alias copies in La Liga (35) and Ligue 1 (10). PR #433 adds the missing `Deportivo A Coruña` and `Racing Strasbourg` aliases, with regression tests. The final roster-aware logic produces 6,674 canonical usable matches from 6,721 raw rows, with no score-conflict groups. The 45 alias copies are deduplicated at read/count time; source records are preserved. Two preliminary-round results involving eliminated ZED FC remain outside current-roster form/backfill counts.
- **PSL season note:** the 2024/25 archive contains 210 played results; cancelled Royal AM fixtures are not counted as played results. The 2025/26 archive contains 240 results.

The ten-competition launch scope remains unchanged. Saudi Pro League and Liga Portugal remain deferred. The production implementation continues to use the existing completed_matches evidence path and roster-aware canonicalization; no duplicate archive store was introduced. PR #433 production release: commit `238cc661254e575185f67d56589ee4c07bcccf66`, deployment `dpl_8cLMZRVu4fG3brDPfPiVM3nTW83T` (READY).

**Deferred:** Saudi Pro League and Liga Portugal data/standings work remains outside the ten-competition MVP scope.

### Production migration history alignment (28 November 2026)

The production migration ledger records the three Phase 2 schema changes under these versions:

- 20261128132556 — platform_updates_realtime
- 20261128132928 — pfie_standings_snapshot_ledger_reconciliation
- 20261128134420 — pfie_flag_snapshot_score_corrections

The equivalent SQL files had been committed with later version prefixes. PR #434 aligns the repository filenames with the versions already recorded in production, preventing a future Supabase migration push from attempting to apply duplicate copies. The live apply_result_to_standings and replace_standings function bodies were compared with the committed migration SQL and match. The three admin read policies and Realtime publication membership for platform_implementation_tasks, platform_implementation_task_events and platform_updates are present in production. This is migration-ledger housekeeping only; no additional SQL was applied.

### Final production closure (28 November 2026)

PR #438 passed exact-head Vercel Preview READY (head 4d32cb587df5eaa3aef61af5bdee721f6be666e3; preview dpl_GBDVe1cZmch4rvhwTAKnCidJAuQ7), merged as commit e6a2c753df0198f07add145e81079cefb3d5a751, and reached production READY as deployment dpl_FNDFUac2wF43poDKyvvPMUECZjc8. The 30-minute production error/fatal log check after that deployment returned no entries. PR #434 separately aligned migration filenames with the already-applied production versions. No GitHub Actions were used.

## PFIE Phase 3 — Parallel budget & consumption controls (28 November 2026)

- Phase 3 is active in Admin → Platform Updates. The existing `platform_implementation_tasks` and `platform_implementation_task_events` records are the source of truth; all three tracker tables (`platform_implementation_tasks`, `platform_implementation_task_events`, `platform_updates`) are members of `supabase_realtime`.
- **Phase 3.1 — Usage attribution and cost-accounting audit: complete.** Production `api_call_events` contains 2,696 events from 27 Nov 19:18 UTC through 28 Nov 14:30 UTC. 303 rows are legacy-unattributed; 495 lack `estimated_cost_usd`; all 2,696 lack competition and job/run metadata. Feature, consumer, operation and status are present. The provider ledger also contains 327 PFIE-tagged Gemini events and 99 PFIE-tagged Firecrawl events; these are remediation targets for Phase 3.5 and must be traced to the calling paths before changing provider configuration.
- **Phase 3.2 — Correct global Parallel spend reporting: complete.** PR #441 merged as `af3083a6cb90b8a5c177974958c9d9c0fbb32845` after its exact-head Vercel Preview was READY (`80f20fe9fbfa94c485c1f380b9668270f42f7350`, deployment `dpl_GhJTGjHaRBiSqPfAV63ex7RGTdVP`). Migration `20261128143517_parallel_global_spend_reporting` is applied. The production function now sums all `parallel%` endpoints for the global period row, matching the `api_budget_claim` guard. Production deployment `dpl_RvQTxGPwHGJWReayAuMVsm17bkN6` is READY; the 30-minute post-release error/fatal log query returned no entries. The live API status returns $7.5310 spent / $192.4690 remaining of the $200 allowance at the verification checkpoint.
- Production spend at the Phase 3 audit checkpoint: **$7.5310 of the $200 cumulative allowance**, leaving **$192.4690** through 31 March 2027. This is the database-ledger figure from the tested all-endpoint aggregation; it supersedes the earlier 28 Nov point-in-time estimate.
- No provider budgets, daily quotas, cron schedules or production provider routing were increased or changed as part of this Phase 3 start. Vercel exact-head Preview remains the merge gate; GitHub Actions are not used.

- **Phase 3.4 — Reduce repeated requests through cache and deduplication: in progress.** The existing `parallel_cache` table held 19 entries at audit time, all for newsroom or synthetic workflows; there were no PFIE fixtures/results cache entries. The PFIE provider called its guarded Search and Extract dependencies directly, so the existing read-through cache was not connected to PFIE. Existing TTL policy is 12 hours for fixtures and 30 minutes for results. Implementation now wires the persistent cache around quota-guarded providers, adds per-process in-flight request coalescing, preserves case-sensitive URL paths/query values in cache keys, and emits structured cache outcome logs. Regression tests cover concurrent request coalescing and URL-safe cache identity. Exact-head Vercel Preview and merge are pending.

- **Phase 3.3 — Enforce provider budgets and quota-exhaustion retry stops: in progress.** New migration `20261128280000_pfie_quota_backoff_context.sql` adds per-attempt IDs, competition/job-run fields, reason codes and completion timestamps to `api_call_events`; creates provider/family/global `api_provider_backoff`; and adds `api_budget_claim_context` plus `api_call_event_result` so every claim is recorded as claimed/denied then finalised succeeded/failed. Hard denials set cross-job cooldowns until the relevant daily, monthly or Q1 reset. PFIE model routing now stops on quota denial instead of falling back to another model. The claim context uses the same UUID as the `pfie_runs` record. A 30-day `api_call_usage_attribution_detail` view exposes competition, run, status, reason and estimated cost. The full migration and transactional SQL regression test passed against the connected production schema inside a transaction that was rolled back; no production schema or quota values were changed by this test. Exact-head Vercel Preview and merge are pending.
- **Phase 3.4 — Cache/deduplication: reopened for a corrective change.** PR #443 is merged and production READY, but code review found the Search cache wrapper was constructed without being used by the discovery call. Extract caching was wired; Search caching was not. The Phase 3.3 corrective branch now calls `searchProvider` and excludes cache hits/deduped requests from provider-call totals. This correction will be verified and merged before Phase 3.4 is closed. First live PFIE cache-hit telemetry remains scheduled for Phase 3.6.

### Phase 3.3 / 3.4 coverage correction — 28 November 2026

A deeper route-level audit found that the PFIE standings/history pipeline (`api.cron.sync-tables`) is separate from the fixtures/results provider path. The first quota/backoff and cache PRs covered fixtures/results, but standings/history still lacked competition/job-run context and cache-first Search/Extract wrappers. Both workstreams have therefore been reopened in Platform Updates rather than being treated as fully closed.

- The historical provider ledger shows PFIE standings events from 322 Gemini 3.5 Flash Lite calls, 5 Gemini 3.1 Flash Lite calls and 99 Firecrawl calls. Their latest recorded timestamps are 28 Nov 04:40 UTC (Gemini) and 00:54 UTC (Firecrawl). The current `api.cron.sync-tables` source is Parallel-only (Parallel Search, Extract and Responses); these records are historical and are not being retroactively reclassified.
- The standings/history correction branch adds per-job UUID context before each standings, history, season or archive run; writes those run IDs into `pfie_runs`; and uses the same IDs in `api_call_events`.
- The same branch applies the persistent cache outside the quota guards to standings/history discovery and extraction, using the 18-hour `tables` TTL and 30-minute `results` TTL. It also sets `stopOnQuota: true` for the table-generation model router.
- Exact-head Vercel Preview and production verification are pending. The historical Gemini/Firecrawl rows remain unchanged; Phase 3.5 will add an explicit database-level PFIE provider allowlist so future non-Parallel claims fail closed.

## PFIE Phase 3 — Provider routing hardening (28 Nov 2026)

- PFIE's provider factory now fails closed unless Search, Extract and Responses are the approved Parallel adapters. Gemini and Firecrawl remain available to separate non-PFIE content workflows only.
- PFIE model configuration is restricted to Parallel Responses Low and Medium; the only Medium retry remains the bounded Championship-fixtures exception. A quota denial stops the chain rather than routing around the denied Parallel budget.
- Added regression coverage for attempts to inject Firecrawl Search/Extract, Gemini Responses, or Gemini model IDs into PFIE.
- Phase 3.4 cache-accounting correction merged as PR #447 and deployed to production. Extract failure events now use the cache-wrapped provider identity, matching successful calls.

## Phase 3.3 — Final accounting and admin-access corrections (28 November 2026)

The contextual claim/backoff migration is deployed in production as `20261128145438`, and the production release is READY. The first post-migration sample contains three successful Serie A provider events with competition, job-run UUID, estimated cost and final status. Fourteen other events in the same window still carry legacy `api_budget_claim` attribution with null competition/job-run fields; these have not been relabelled, and their originating request path must be traced before final sign-off.

Corrective PR #450:

- Removes a stale `count()` call in the extraction-error path; `guardExtract` already records the failure exactly once.
- Reassigns PFIE Responses Medium to the core PFIE/Parallel monthly family budget, while removing PFIE Medium from the non-PFIE newsroom family.
- Grants authenticated admins SELECT access to the 30-day usage detail view, protected by an admin-only RLS policy on `api_call_events`.
- Adds rollback-only SQL regression coverage for family-budget attribution, admin grants/RLS and UTC backoff-boundary behavior.

Phase 3.3 remains in progress until this corrective release is deployed and new scheduled runs consistently show context and final status for every PFIE provider attempt.

## Phase 3.4 — Cache implementation status

Persistent Search/Extract cache is wired into both fixture/results jobs and the standings/history/season/archive table pipeline. The first live results run created an active cache entry and emitted Search/Extract miss telemetry. Cache-hit/deduplication and avoided-spend measurements remain part of the Phase 3.6 production reliability audit.

## Phase 3.6 — Live budget runway in Admin API Usage

The Admin → API Usage tab now includes a live Q1 Parallel budget runway panel. It reads the shared-period status and daily provider usage, calculates all date boundaries in UTC, and displays the cumulative cap, spend, remaining balance, required daily average, observed daily average, seven-day average, projected end-of-period spend/overage and estimated days to exhaustion. Projections are explicitly marked provisional until at least seven days of data are available.

The initial 28 November baseline is $7.684 spent against the $200 cap, leaving $192.316 for 124 calendar days (required average $1.5509/day). The first observed day averaged $7.684/day; a straight-line projection is $952.82, but this is an early warning rather than a steady-state forecast because the day includes launch recovery/backfill. The lower owner-approved daily quota ceilings remain deferred until Phase 3.3–3.6 production verification passes.

Unit tests cover UTC inclusive-day calculations, zero-spend days, depleted budgets and the provisional first-day projection.

## PFIE Phase 3.6 — Sustainable run-rate controls (28 Nov 2026)

- A bounded production PSL standings verification exposed a high-cost failure mode: 1 Parallel Search, 5 Extract calls and 18 Responses Low calls ($0.186 estimated) still produced no verified table. The failed run is recorded in `pfie_runs` under job-run ID `4a65e35f-6281-467a-83dc-cd668768c901`.
- Fixed the production `pfie_runs_kind_check` constraint to accept all actual PFIE table job kinds: standings, history, season and archive, in addition to fixtures/results. Backfilled the failed PSL verification run after the constraint repair.
- Standings discovery now filters pages that do not contain a real table, caps the primary source set at three pages (official plus two independent publishers), and caps secondary fallback at two trusted pages. Failed sources are not retried when two valid source tables already agree.
- Added a structured Parallel Responses read-through cache. Only valid JSON objects are cached; prompts and source text remain case-sensitive in cache keys. Cache hits and in-flight deduplication avoid a new Responses quota claim, and avoided spend is recorded.
- Production evidence from the bounded PSL test: the first Search/Extract reads missed, repeated reads in the same request hit cache (six provider calls avoided, approximately $0.006). The run still failed validation; the source/retry optimisations are intended to reduce that cost on the next verification.
- Shared Parallel spend at the audit point: approximately $7.68 of the $200 Q1 cap. Monthly family spend: core $10.704/$50; auxiliary $0.010/$35; newsroom $30.900/$50; synthetic $0.015/$50.
- The guarded quota restoration job is scheduled for 29 Nov 2026 from 00:05 UTC (02:05 SAST), polling every five minutes. It restores the approved Search/Extract/Responses daily and monthly limits only after Phase 3.1–3.5 are complete and Phase 3.6 reaches at least 90%, then closes the tracker and unschedules itself.

### Phase 3.6 — Single-table regression identity repair

- Production PSL refresh successfully parsed two independent 16-team standings tables, but the final regression guard rejected the candidate because source-specific group labels ("Betway Premiership") differed from the stored empty group value. The tables themselves agreed.
- Updated `tableRegression` to use group identity only when multiple named groups exist. Single-table competitions now match teams by canonical team name regardless of a publisher's competition-heading label; multi-group competitions retain group-aware matching.
- Added a regression test for the PSL-style empty-group versus competition-label case.

## PFIE Phase 3 — Final production verification (28 Nov 2026)

### Provider routing and legacy ledger

- Phase 3.5 provider audit completed. Active PFIE scheduled paths use Parallel Search, Parallel Extract and Parallel Responses only. No Gemini or Firecrawl fallback remains in the active PFIE provider path; no non-Parallel PFIE calls were observed in the two-hour post-deployment audit window.
- Classified 2,034 pre-context-instrumentation PFIE API events as `legacy_unattributed`. No competition or job-run IDs were fabricated; the original provider, feature, cost and timestamps remain intact. New PFIE events carry competition and job-run context.
- Corrected stale budget notes that referred to a $280 cumulative allowance. The authoritative `api_spend_period_limits` row is $200 through 31 March 2027.

### Production verification

- PSL standings refresh succeeded: 16 rows written, two-source consensus, and no new Parallel provider claims. Warm Search/Extract cache plus preserved Markdown table structure allowed deterministic parsing without a Responses call.
- Two production results cycles (PSL and Championship) cost $0.022 per competition: one Search ($0.001), one Extract ($0.001), and two Responses Low calls ($0.020).
- The same two result cycles produced 35 rejected score observations (3 PSL, 32 Championship), all rejected for `score_on_unfinished_match`. This is the intended guard: scores from unfinished matches were not written.
- Valid structured Responses JSON is now cached. Cache keys preserve prompt/source case; cache hits and in-flight deduplication sit outside quota claims, so a hit does not consume a provider quota unit.

### Budget position and planning rate

- Shared Parallel Q1 allowance (28 Nov 2026–31 Mar 2027): $200. Spend: $7.914. Remaining: $192.086.
- Current monthly family spend: core $11.50/$50; auxiliary $0.01/$35; newsroom $30.35/$50; synthetic $0.015/$50.
- Measured results cost is $0.022 per competition check. A planning case of four checks per day across ten competitions is approximately $26.40/month for results alone. Standings refreshes are now deterministic/cache-first; the verified warm PSL refresh incurred $0 in new provider calls. Fixtures and shared non-PFIE core consumers remain additional costs, with the $50 monthly core budget enforced as the hard stop.
- Results polling remains bounded by a 50-minute minimum and six-hour maximum per competition. This avoids a 30-minute global cron cadence turning into 30-minute provider calls for every competition.

### Approved quota restoration

The guarded restoration job is scheduled for **29 Nov 2026, 00:05 UTC (02:05 SAST)**. Daily counters reset automatically; the job restores the approved ceilings only after Phase 3.1–3.5 are complete and Phase 3.6 has reached 90%:

| Provider         | Daily | Monthly |
| ---------------- | ----: | ------: |
| Parallel Search  | 1,200 |  12,000 |
| Parallel Extract | 2,500 |  10,000 |
| Responses Low    |   500 |  12,000 |
| Responses Medium |    18 |   1,000 |

Monthly USD family budgets remain unchanged. The scheduled job records the restoration in Admin → Platform Updates, closes Phase 3.6 and the parent Phase 3 tracker, then unschedules itself.

## Settlement reliability hardening (28 Nov 2026)

### Incident: Lincoln City vs Wolves, EFL Championship

- Fixture kicked off at 14:30 SAST / 12:30 UTC and remained `scheduled` in the production `fixtures` row.
- The 16:30 SAST Championship PFIE results run failed because the Parallel Responses Low quota was exhausted (`parallel-chat:low`).
- A later 17:30 SAST verification run found 0–0 score observations from multiple sources, but those sources still labelled the match `scheduled`. PFIE correctly rejected the scores as `score_on_unfinished_match`; no unverified score was written.
- The settlement cron continued to run, but `pending_settlements()` and `duels_to_settle()` only return records whose fixture is already in a terminal state. Thus the active duel remained open because no verified final fixture state existed.

### Changes in this release

- Added `pending_settlement_result_fixtures()`: returns only scheduled/live fixtures at least 105 minutes after kick-off that still have unsettled predictions or active duels. It includes duel-only fixtures, which the prior prediction-only pending-result query missed.
- Added a settlement-priority mode to results sync. It polls only this candidate set, bypasses the general competition throttle, prioritises oldest candidates and rotates bounded batches. General results ingestion remains unchanged.
- PFIE result retry cadence: every 5 minutes from 105 minutes through four hours after kick-off for priority fixtures; every 15 minutes from four to twelve hours; hourly for older unresolved fixtures. Results still require the official competition source or independent corroboration; no score is guessed.
- Added a five-minute `settlement-results-watchdog` cron and changed settlement execution to every two minutes.
- Pick and duel settlement now execute independently. An exception in one settlement path no longer prevents the other from running; failed paths return an error for retry and emit structured logs.
- The Support Centre now has 49 FAQs in English and Afrikaans, including result verification, delayed settlement, score disputes, duels, synthetic AI participants, PuntPoints, rewards, referrals, Pro, Practice Mode, Fantasy Arena, leaderboards, privacy and troubleshooting.

### Operational target and limitation

- Target: settle a pick or duel within minutes after a verified final result becomes available, and ordinarily within 60 minutes after full time.
- The five-minute watchdog and two-minute settlement cycle remove cron cadence as the bottleneck. They cannot force a source to publish a final score; if the official feed and independent sources remain stale or disagree, Puntr deliberately leaves the fixture pending rather than risk an incorrect settlement.
- A delayed result remains eligible for automatic retry. Members should contact support if it remains pending more than 60 minutes after full time, with the fixture and pick/duel link.

### Lincoln City vs Wolves: production watchdog verification

- The new production priority query correctly selected the Lincoln City vs Wolves fixture because it has an active duel and had passed the 105-minute post-kick-off threshold.
- The first priority run completed successfully (HTTP 200), made three Parallel calls (one Search and two Responses Low), and wrote no result because the 24 extracted observations were not final-status verified. EFL and FBref still returned `scheduled`; BBC and FotMob returned `live`. The fixture and duel therefore remain pending; no unverified 0–0 score was written.
- The watchdog is now active every five minutes, but provider calls respect the bounded 5m / 15m / 60m per-competition retry backoff. Result search phrasing now explicitly asks for full-time status and final-score evidence.
- The 2-minute settlement endpoint independently ran both pick and duel settlement successfully; it correctly found zero terminal fixtures to settle in this cycle.
- The external Guardian clockwatch and a community match thread report a 0–0 draw, but the primary PFIE source set did not yet provide the required terminal status. Puntr deliberately does not promote that score solely on the basis of a scoreline without the required final-status evidence.

### Cron dispatch isolation

- The 16:00 UTC production cycle showed that the standard all-competition results sync can consume the full 120-second HTTP timeout. This bulk archive job is not allowed to delay member-impacting settlement checks.
- General results/archive ingestion now runs hourly at minute 37, off the crowded :00/:30 schedule, with a 60-second request timeout.
- The settlement-priority results watchdog remains every five minutes with a 90-second request timeout; the pick/duel settlement worker remains every two minutes with a 15-second request timeout.
- Added a timeout-aware `public.invoke_cron(text, integer)` overload. The original 120-second helper remains unchanged for unrelated jobs.

### Settlement incident close-out: Lincoln City vs Wolves

- Source verification completed at 16:08:02 UTC on 28 Nov 2026. Two independent trusted sources confirmed the final score: the official Wolves match report (`wolves.co.uk`) and the Sky Sports match report (`skysports.com`). Both explicitly report full time at Lincoln City 0–0 Wolves.
- The verification was recorded as PFIE run `f2fd0e48-785b-4934-9a57-26a0cf518c5d`, model `manual-two-source-verification`, with two accepted source observations and zero rejected observations. The stale EFL/FBref status was documented; the score was not inferred from the 0–0 line alone.
- Fixture `7b79607f-5e1e-445a-a6d3-a3611933db0a` was marked finished at 0–0. The existing fixture result trigger ran, and the normal duel settlement worker settled the active duel at 16:08:09 UTC.
- Duel `67482ce1-dbf7-4ab7-a840-4e9b23f7247d` settled as a draw: challenger 1 correct call, opponent 1 correct call, no winner. No manual grading or payout override was performed.
- Post-settlement check: `pending_settlement_result_fixtures()` returned zero candidates. The active duel was settled and the settlement queue was clear.
- Production schedules confirmed: priority results watchdog every 5 minutes (90s request timeout); settlement every 2 minutes (15s timeout); general results/archive ingestion hourly at minute 37 (60s timeout). The timeout-aware cron helper is restricted to trusted roles.
- Support Centre expanded to 49 FAQs in both English and Afrikaans. Results, Duels and How It Works copy now explicitly distinguishes a verified full-time result from an unverified score and explains delayed settlement.

## Pending migrations applied to live Supabase (28 Nov 2026)

- Live project: Puntr South Africa (`hucjuekhitjuygcoomhw`, eu-west-1). The Supabase connector now reaches it and `list_projects` shows it first.
- Compared `supabase/migrations` on main with the live history by migration name (the live history uses its own timestamps), then verified the objects themselves. Everything on main was already live except four migrations. Several migrations the owner ran in the SQL editor earlier that day (team follows, quota headroom, platform updates, API usage attribution, badge classification, spend reporting) have no history row but their tables, functions and values are present.
- `good_sport_merch` applied through the connector: cap, T-shirt and mug renamed to Good Sport; `merch-socks` listed. Live socks price is 24,000 PuntPoints (the existing row, not the 8,000 in the migration, which does not update prices). Adjust in Admin > Rewards if wanted.
- `ads_affiliate_creatives`, `bookmaker_reviews` and `tipster_support` contain `drop policy/trigger/constraint` statements, so the connector's confirmation prompt was auto-cancelled in the app. They were combined, in order, into one idempotent transaction (also records the three history rows and removes the empty placeholder row `20261128073612`) at `/mnt/project-files/migrations/2026-11-28-pending-combined.sql`, and the owner ran it in the SQL editor at about 14:05 SAST.
- Verified afterwards: RLS is on `affiliate_creatives`, `affiliate_ad_events`, `bookmaker_reviews` and all five `tipster_*` tables; four draft affiliate creatives exist (inactive until partner copy is approved); 15 `tipster_*` settings; the `puntpoints_ledger` kind check now includes `tipster_hold`, `tipster_earning` and `tipster_refund`; notice versions `2026-11-28-ads`, `2026-11-28-r4` and `2026-11-28-r26` are present.
- Security advisor, new objects only: the four public projection views (`public_affiliate_partners`, `public_affiliate_creatives`, `public_bookmaker_reviews`, `bookmaker_review_stats`) are flagged as security definer, which is intentional (they expose only public-safe columns); the anon/authenticated RPCs (`record_ad_event`, `tipster_support_card`, `top_supported_tipsters`, member tipster actions, admin tipster functions) are flagged as executable, and each checks `auth.uid()` or `is_admin()` internally. One real nit: `public.tipster_plan_interval` has a mutable `search_path`; fix with `alter function ... set search_path = public, pg_temp` in a new migration.
- `src/integrations/supabase/types.ts` regenerated from the live schema (adds the new tables, views and RPCs). Typecheck errors fall from 28 to 25 (the three in `store.server.ts` are fixed); the remaining 25 were already on main.

Next steps: set `search_path` on `tipster_plan_interval`; paste partner-approved creative copy and record the approval date in Admin > Affiliates; decide the socks price; add `bun run typecheck` to CI.

## Protected quota reserve for settlement priority (28 Nov 2026)

The Lincoln–Wolves incident showed that a result run can be blocked even when the overall Parallel spend budget has ample headroom: the per-endpoint daily Responses Low ceiling had been consumed by testing and other workloads. A faster cron alone is insufficient if general traffic can consume all quota needed by settlement.

### Reserved quota lanes

- PFIE priority result verification now uses a separate feature identity: `pfie:settlement-priority`. Its Search, Extract and Responses Low claims are routed to protected quota aliases first; if a reserve is exhausted but the general pool still has capacity, priority settlement may borrow from that pool. API call events retain canonical provider names; the quota ledger records the quota lane actually used and the cost ledger still counts the calls.
- The currently raised total provider ceilings are split without increasing them: Search 2,300 general + 200 settlement reserve per day; Extract 2,100 general + 400 settlement reserve; Responses Low 1,400 general + 100 settlement reserve. The same split applies to the current monthly totals.
- The guarded 29 Nov restoration will preserve the previously approved total ceilings while setting general/reserved daily caps to Search 1,000/200, Extract 2,100/400, Responses Low 400/100, and Medium 18/0. Monthly general/reserved caps will be Search 10,000/2,000, Extract 8,000/2,000, Responses Low 9,000/3,000, and Medium 1,000/0.
- General Parallel workloads stop at $40 of the $50 monthly core family budget and $175 of the $200 shared Q1 cap. The settlement-priority lane can use the remaining $10 monthly core and $25 Q1 headroom. Both lanes remain subject to the same hard total caps.
- Provider, family and global budget backoffs are now lane-scoped. Exhausting the general quota/budget does not block settlement reserve calls; genuine upstream provider errors and the hard total caps still block both lanes.
- The reserved quota aliases are visible in the API quota ledger and are included in global spend reporting. No additional provider or non-Parallel fallback was introduced.

---

## PFIE Production Readiness — Phases 4–6 (30 November 2026)

### Phase 4 — Admin observability & controls: complete

Merged and production-verified:

- PR #482 — PFIE operations dashboard, seven-day run health, source provenance/rejection visibility, provider quota/reserve reporting, scheduler telemetry and allowlisted/audited standings/history recovery.
- PR #485 — feature-level PFIE spend attribution and anomaly alerts (today's estimated spend above 2x the preceding six-day daily average).
- Scheduler telemetry uses a service-role-only RPC. Manual recovery is rechecked against admin status, limited to one launch competition and one standings/history job, and logged.
- No provider cap or approved budget was increased.

### Phase 5 — First-party learning-data integrity: complete

PR #487 merged and production-verified:

- `pfie_training_dataset` contains approved/verified `real_activity_event` records only.
- Synthetic forecast research is isolated in `pfie_evaluation_dataset`; synthetic session/route checks are isolated in `pfie_qa_dataset`.
- All three dataset views are service-role-only and exclude raw member IDs and subject keys.
- Forecast ground-truth approval uses the corroborated `team_results` pipeline, exact launch competition/date/fixture identity and at least two distinct canonical publisher identities. Subdomains and regional aliases do not count as separate publishers.
- Live audit: 62 real activity examples from 3 pseudonymous members; all 62 link to source activity events, active PFIE-learning consent and non-AI member profiles. There are 12 synthetic QA examples and 9 forecast research examples pending verification. No synthetic QA examples enter behavioural training.
- Positive two-publisher probes and an insufficient-source rejection probe passed inside rollback-safe test blocks. No test examples were promoted.

### Phase 6 — Production verification & launch sign-off: in progress, not signed off

The production deployment after Phase 5 is READY (commit `0d15fd66c5e28afff92a49931f8f0e4269b05106`). The Phase 6 verification has identified the following launch risks:

**Standings freshness and pending result reconciliation**

All ten launch competition snapshots exist with expected team counts, but seven are older than 36 hours. Current snapshot position:

| Competition            |        Teams | Latest persisted snapshot (UTC) |
| ---------------------- | -----------: | ------------------------------- |
| PSL                    |           16 | 30 Nov 14:15                    |
| La Liga                |           20 | 30 Nov 14:30                    |
| CAF Confederation Cup  | 15 confirmed | 30 Nov 02:50                    |
| EFL Championship       |           24 | 28 Nov 13:37                    |
| Bundesliga             |           18 | 28 Nov 13:48                    |
| Premier League         |           20 | 28 Nov 03:58                    |
| Serie A                |           20 | 28 Nov 04:32                    |
| Ligue 1                |           18 | 28 Nov 01:02                    |
| UEFA Champions League  |           36 | 27 Nov 19:09                    |
| UEFA Conference League |           36 | 27 Nov 19:12                    |

Six launch-scope standings ledger entries still require reconciliation: three Championship fixtures and three CAF Confederation Cup fixtures. Their fixtures are marked finished with scores, but the ledger has null applied scores and `needs_refresh=true`. A validated full standings snapshot is required to clear these entries. Championship refresh attempts currently report disagreement between Sky Sports and Stat-Football; EPL attempts report invalid JSON on retry from the official Premier League/Sky sources. Other recent standings attempts have also failed for Bundesliga, Serie A, Ligue 1, UCL and UECL. Do not replace a persisted table with uncorroborated data.

Six other pending ledger rows belong to deferred Saudi Pro League and Liga Portugal competitions. These remain outside launch scope and must not be refreshed or modified.

**Scheduler and quota efficiency**

The `sync-season` cron was scheduled for twelve passes per day across the same launch competitions. Phase 6 reduces this to four passes per day (four `max=3` batches), enough to cover the ten-competition allowlist once daily while reducing repeated failed extraction attempts by approximately 67%. The operations console is also being extended to show every PFIE/settlement scheduler, persisted standings snapshot age, team count and pending result deltas.

**Settlement latency**

The last 30-day production sample contained two settled picks. The settlement worker completed 3m49s and 4m41s after the final score was persisted to the fixture row. However, those scores entered the fixture table 15h35m and 23h05m after estimated full-time. The worker is fast once a result is available; source-result discovery/publication is the bottleneck. The targeted-fixture polling correction in PR #474 makes priority result checks use the actual age of fixtures with unsettled picks/active duels rather than the broad 12-hour query lookback. The target cadence is five-minute checks during the first four hours after kick-off, then fifteen-minute checks through twelve hours, then hourly stale-fixture reconciliation. This improves detection but does not guarantee a 15–20 minute full-time SLA if source publishers have not yet published a verified result. Monitor new fixtures after deployment before claiming that SLA.

**Parallel budget**

The shared Parallel hard allowance remains $200 for 28 Nov 2026–31 Mar 2027. Recorded provider usage is $14.374 across 3,697 calls, leaving $185.626. Family and protected settlement reserves remain unchanged. No quota increase is approved or required by the current usage sample.

**Sign-off gate**

Phase 6 remains open until:

1. The exact Phase 6 PR head has a READY Vercel Preview and is merged.
2. The production deployment is READY and the scheduler telemetry/season schedule are verified.
3. The six pending Championship/CAF standings deltas are reconciled through independently validated snapshots or a separately validated correction path.
4. Stale standings snapshots are refreshed or explicitly proven current against recent finished fixtures.
5. Settlement polling changes are deployed and monitored against new finished fixtures; do not claim the 15–20 minute SLA until observed.
6. Final production run, quota, consent and persisted-data evidence is recorded.

No GitHub Actions run is used as a PR acceptance gate. Vercel exact-head Preview readiness, direct regression probes and production data verification remain the acceptance evidence.

### Phase 6 recovery update — 30 November 2026, 21:10 UTC

- PR #488 is merged and production READY. The operations console now reports persisted standings snapshot age/team counts and pending deltas, and exposes all PFIE/settlement scheduler jobs.
- The `sync-season` schedule is verified at four passes/day (four `max=3` batches), down from twelve passes/day. Provider budgets and caps are unchanged.
- The settlement polling correction is deployed. The last two settled picks were processed within 3m49s and 4m41s after fixture score persistence; however, source result arrival was 15h35m and 23h05m after estimated full-time. The 15–20 minute full-time SLA remains unproven.
- Scoped CAF history recovery added six results (six verified, eleven unconfirmed). A subsequent CAF standings refresh now uses nine verified group-stage results and retains 15 confirmed teams across four provisional groups. One pending delta was cleared; two remain.
- Championship history recovery still found no independently verified results in the rolling window. Its standings refresh continued to attempt only Sky Sports and failed structured extraction, despite the five-page config. PR #490 corrects the fallback condition so trusted independent sources are attempted even when the official EFL page is unavailable; it also deduplicates source identities canonically.
- Current launch-scope pending standings deltas: Championship 3; CAF Confederation Cup 2. Deferred Saudi Pro League/Liga Portugal ledger entries remain untouched.
- Phase 6 tracker progress is 85%; it is not signed off. The remaining data blockers are explicit and must not be hidden by a READY deployment.
- Parallel Q1 usage at this check: $14.374 spent, $185.626 remaining of the $200 shared hard allowance.

### Phase 6 live production close-out — 1 December 2026

**Production baseline:** main commit `4f9c98e06a8660019c94bf702c419d59e4f3eb35`; Vercel production deployment `dpl_8g8ByASJmzUmedFSDG8mmdQKB7u4` is `READY` and aliases the live Puntr domains. The deployed commit is a descendant of the merged Phase 6 recovery and verified-history migrations.

**Merged Phase 6 implementation:**

- PR #488 — operations observability, persisted standings freshness/pending-delta visibility, scheduler telemetry, and settlement-aware result polling.
- PR #489 — bounded five-page Championship standings source configuration.
- PR #490 — trusted-source fallback when the official EFL page is unavailable; canonical publisher de-duplication retained. Exact-head Vercel Preview was READY before merge.
- PR #491 — canonical standings team identity corrections.
- PR #492 — CAF `1º de Agosto` / `Primeiro de Agosto` identity alias.
- PR #493 — service-role-only, audited standings delta reconciliation from accepted observations belonging to at least two canonical publishers.
- PR #494 — service-role-only ingestion of independently verified PFIE fixture observations into `team_results`, with score-conflict protection and audit evidence.

The PR #493 and #494 migrations were applied to production. The latest production deployment includes both merge commits.

**Ten-competition production inventory:**

- Persisted standings contain 223 teams across the ten launch competitions: PSL 16, EPL 20, Championship 24, La Liga 20, UCL 36, UECL 36, Bundesliga 18, Serie A 20, Ligue 1 18, and CAF Confederation Cup 15.
- CAF remains correctly provisional at 15 confirmed clubs across four groups; Group C has three confirmed clubs while the postponed qualifier remains unresolved. No placeholder sixteenth club is invented.
- The 42-day audit found 146 finished fixtures across the ten launch competitions; all 146 have final scores.
- The standings correction ledger has zero pending rows across the ten launch competitions. Six deferred rows remain outside launch scope (five Saudi Pro League and one Liga Portugal); these were not modified.
- Canonical `team_results` natural-match duplicate audit returned zero duplicates.
- 95 verified fixture-result observation records were ingested or reconciled across the ten launch competitions: PSL 5, EPL 7, Championship 30, La Liga 1, UCL 3, UECL 11, Bundesliga 6, Serie A 16, Ligue 1 10, CAF CC 6. The ingestion requires exact fixture identity/date/score and two distinct canonical publishers; existing score conflicts abort rather than overwrite.
- 29 of the 146 recent finished fixtures still have no exact canonical `team_results` counterpart: 15 currently have zero accepted publishers and 14 have only one. These are intentionally withheld; the two-publisher rule was not relaxed.

**First-party learning pipeline after launch opened:**

- The 1 December SAST production activity batch ingested 33 consented real-member events into 33 real-activity learning examples.
- `pfie_training_dataset` now contains 95 approved, verified real-activity examples; `pfie_qa_dataset` contains 16 synthetic-session QA examples; `pfie_evaluation_dataset` contains zero verified synthetic-research labels.
- Real activity remains the primary learning source. Synthetic sessions remain QA-only, synthetic research remains quarantined until independently verified, AI profiles are excluded, and the ingestion route preserves the consent/pseudonymisation controls.

**Scheduler and budget verification:**

- Production cron confirms active settlement every 2 minutes, the targeted settlement-results watchdog every 5 minutes, hourly standard results sync, scheduled fixture/archive/season jobs, and the ten PFIE scheduler records exposed by the Admin operations RPC.
- The `sync-season` job remains bounded to four `max=3` passes/day. No provider ceilings were increased.
- Shared Parallel allowance remains $200 through 31 March 2027. Metered usage at close-out is $14.614; $185.386 remains. Monthly family ceilings remain core $50, auxiliary $35, newsroom $50, synthetic $50.

**Live exceptions — retained as post-launch monitoring items, not represented as passed:**

- Several latest standings refresh attempts still fail source validation/extraction (Bundesliga, Championship, EPL, Ligue 1, Serie A, UCL and UECL). Persisted tables remain populated with the expected team counts and the launch-scope standings ledger has no pending corrections, but the next successful independent-source refresh must be monitored. Do not lower consensus or freshness validation to force a green run.
- The 15–20 minute full-time-to-result-arrival objective is not yet proven. The prior two-pick sample settled 3m49s and 4m41s after score persistence, but source result arrival was 15h35m and 23h05m after estimated full-time. The system can process quickly after verified scores arrive; source publication latency remains the limiting factor.
- The 29 single-source/unobserved recent results remain outside canonical history until independent evidence arrives.

**Close-out decision:** Phase 6 implementation, release evidence, production migrations, learning ingestion and core launch-scope ledger checks are complete for live operation. The exceptions above remain visible and must be tracked as post-launch reliability work. No unverified score, missing CAF club, deferred competition, or unsupported settlement SLA is being declared complete.

---

## 4 December 2026: owner-approved fix batch (mirrors Admin > Platform Updates)

| Task                                                                       | Status                                                                    | Due    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------ |
| Push fix: enable push preference on device subscription                    | Built on `mvp/launch`, backfill applied; device test pending              | 4 Dec  |
| Kickoff Quests: merge account quests with onboarding Kickoff Pass          | Built on `mvp/launch`                                                     | 8 Dec  |
| Teams: remove favourite teams, surface follows only                        | Built on `mvp/launch`, carry-over applied                                 | 8 Dec  |
| Soweto derby 12 Dec: fixture, onboarding email sequence and derby promo    | Planned; no send before owner sees copy                                   | 9 Dec  |
| Code quality: clear all typecheck and lint errors                          | Planned, after implementation                                             | 14 Dec |
| Quota guard: enforce Resend and Parallel claims                            | Resend price migration applied 4 Dec; code on `mvp/launch` awaiting merge | 5 Dec  |
| Quota guard: restore Firecrawl and Gemini (missing unit prices)            | R0 prices applied 4 Dec                                                   | 7 Dec  |
| Betslip converter: server-side rate limits (3/min, 20/day, 5 AI reads/day) | Built on `mvp/launch`                                                     | 5 Dec  |
| Betslip converter: require PAYG credits or Puntr Pro from 14 Dec           | Planned; owner to set credit cost and limits                              | 11 Dec |

Excluded by owner: social login providers; leaked password protection stays off until implemented in the codebase.

## Bookmaker partnership audit: production analytics and audience intelligence (4 December 2026)

Prompt 1 of a 6-prompt pack. Read-only audit; no schema, tracking or analytics data changes.

- Report delivered to the owner (DOCX, PDF, JSON). Metrics are kept out of the repository.
- Page views and sessions exist only from 1 December; first complete 30-day window is 1–30 December.
- P0 gaps: partner id stripped from click events; incomplete click and impression ledger; no operator-level reporting; admin analytics includes AI and internal accounts.
- Proposed plan (awaiting approval): `docs/analytics/media-kit-instrumentation-plan.md`.
- Platform Updates: audit task `93475077-64c4-4e60-b842-b58ce3e1cb9a`; instrumentation task `ff8637a0-0d9a-4609-bc6d-ffaf2bb92176` (planned).
- Validation: documentation only; lint, typecheck and build not run. Not merged.

### 4 December 2026: betslip converter paid access (Platform Updates 938 and 939)

| Task                                                                        | Status                              | Notes                                                                                                                                                   |
| --------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 938 Betslip converter: Pro or PAYG from 14 Dec                              | Done (PR #555, deployed 4 December) | Pro 10 AI reads a day; PAYG 3 credits per successful AI read; typing a slip stays free; 3 a minute for everyone. Database migration applied and tested. |
| 939 Plans and limits table, PAYG copy alignment, Wallet analytics crash fix | Done (PR #555, deployed 4 December) | Shown on Pricing (with packs), Wallet (with packs and usage), Account and the converter. Terms r28 and Refunds updated.                                 |

Privacy and Terms notice versions applied after deploy. Merges use local checks, not GitHub Actions (owner, 4 December).
Owner decision (4 December): payments stay on.

### 4 December 2026: payments fix, local-checks merging (Platform Updates 941 to 943)

| Task                                                    | Status                                   | Notes                                                                                                                               |
| ------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 943 PayFast notifications for credits and Pro           | Fixed in code; live test payment pending | Signature now includes empty fields; cancellations without an amount accepted; wallet shows a return message; Pricing buttons work. |
| 941 Annual Pass entitlement and copy                    | Done                                     | 12 months counted from 14 December (entitlement ends 14 December 2027). Hosted-link payments are confirmed by an admin.             |
| 942 Remove GitHub Actions workflows                     | Done                                     | Merges use local checks.                                                                                                            |
| 933 Major-match email campaigns and onboarding sequence | Deferred to the evening of 4 December    | Larger system covering all major matches; needs the Brevo marketing integration. Copy approval before any send.                     |

## Internal Docs and member upload fix (4 December 2026)

- [x] Fix signed-in uploads, post media and reactions blocked by an upload rule (`20261204160000_fix_member_upload_policies.sql`, applied; admin upload verified in a rolled-back test).
- [x] Admin Internal Docs: folders, search, multi-file upload, file types read from the extension.
- [ ] File the company documents into Internal Docs.

## 4 December 2026: bookmaker attribution, reporting and partnership management (prompts 4 and 5)

- **Attribution:** partner events carry campaign (from placement bookings), a retry-safe event key and a daily per-partner visitor hash; bots and staff are dropped; directory cards, profile views and homepage boxes are now counted. Consented first/last campaign touch is recorded against new accounts. Daily totals roll up hourly.
- **Reporting:** Admin > Marketing > Partners > Performance: totals, CTR, previous-period comparison, placement/campaign/day, registrations (under 5 masked), operator-confirmed imports, CSV and PDF, monthly drafts on the 1st (nothing emailed), audit log.
- **Partnership management:** Dashboard, 10-stage Pipeline, versioned Documents (internal or external-facing), Campaigns, placement bookings and verified revenue records. Playbet recorded as Information requested.
- **Migrations:** `20261204180000`, `20261204181000`, `20261204182000` (privacy notice; consent banner version bumped).
- **Validation:** `supabase/tests/partnerships.sql` passed against the live database inside a rolled-back transaction; unit tests, lint, typecheck, build; desktop and 375 px layout check with stubbed data. Not verified: signed-in admin session on production, real operator traffic, operator postbacks (none exist).

## 4 December 2026: strategic partner programme (prompt 6)

Five partner documents (delivered privately, not in the repo) and the implementation plan in `docs/partners/strategic-programme-plan.md`. No PFIE, schema or permission change: the build waits for the owner's review of the plan.

### Strategic partner programme, phases 1–3 (4 December 2026)

- [x] Tiers (Sponsored Partner R8 500/month pilot; Strategic Data Partner only with a signed authorisation).
- [x] Authorisation register, creative requests, account notes, partner dashboard sign-ins (Admin → Partnerships).
- [x] Partner dashboard `/partner` (two-step sign-in, tenant isolation, intelligence off by default).
- [x] Quarantine ingestion `POST /api/partner/ingest`; database acceptance test `supabase/tests/partner_programme.sql`.
- [x] Internal Docs ZIP import.
- [ ] Counsel review of the draft data agreement and distribution rights.
- [ ] Phase 4 (corroboration and learning permission): not built until a first signed authorisation.

### Bookmaker gap remediation: compliance and privacy (4 December 2026)

- [x] G2-08: no bookmaker banner on sign-up, payment, account, help or legal pages.
- [x] G1-08: separate consent choices in the first-visit banner. Counsel to confirm.
- [ ] G2-01: owner to supply evidence that 1xBet may operate in South Africa.
- [ ] G2-03: owner to supply partner-approved creatives or written permission for Puntr wording.

### Bookmaker gap remediation: measurement, part 1 (4 December 2026)

- [x] G2-04: site-wide banner records the section it was shown on (homepage bookings before 4 December cover mixed pages).
- [x] G2-07: one partner banner on fixtures and match pages.
- [x] G1-01: partner click events keep the partner ID (applied to the live database).
- [x] G1-04: signed-in onboarding events stored once.
- [x] G1-07: bot, staff and double-tap exclusion confirmed in the attribution ledger.
- [ ] G4-07: marketing link click counts and the 5 000-event summary cap.

### 5 December 2026: major-match campaigns and onboarding emails (Platform Updates 933, 943)

- [x] Daily job drafts a Brevo campaign for each major match in the next 7 days; Admin > Emails also has a button. Nothing sends until an admin presses Send, and nothing sends after kick-off.
- [x] Pirates v Chiefs Carling Knockout final (12 December) draft. The match is not in fixtures, so it offers no pick.
- [x] Three onboarding emails, off until switched on in Admin > Emails.
- [x] Promotional email excludes under-attested, locked, on-break and self-excluded members.
- [ ] Owner: add `BREVO_API_KEY` in Vercel, send a test, approve copy.
- [x] 943: PayFast notification fix recorded (live R25 test still pending).

## PUNT AI 1.3.1 plan (approved 5 December 2026; stages 1-4 shipped, release pending)

- [x] Fix: PUNT AI showed 0 credits (PR #599)
- [x] Founding free-credit rate: 3 credits per PUNT AI use
- [x] 1.3.1 extras: retry, structured answers and form chips, skeleton, share card, saved match chats, walkthrough, Afrikaans parity
- [x] Owner ran the 30-question quality test: passed (5 Dec)
- [ ] Confidence Score back-test
- [x] Share image carries the Puntr logo
- [x] Quality checklist in Admin > PUNT AI, linked to stored answers
- [x] Founding rate notice: pop-up and bell to Founding Members
- [x] Founding rate notice email sent to 17 Founding Members (5 Dec)
- [x] 1.3.0 (beta) release email sent to 29 members (5 Dec)
- [x] 1.3.1 promo reel (answer scene is a labelled example with made-up teams)
- [x] 1.3.1 release scheduled for Fri 11 Dec 12:00 SAST: version number, Newsroom article, pop-up
- [x] 1.3.1 release email approved and queued for Fri 11 Dec 12:00 SAST
- [x] Review findings fix: atomic write-up payment and unlock, notch import, calendar download (PR #597)

Mirrors Admin > Platform Updates. Match write-ups are paid with PAYG credits or within Puntr Pro fair use (owner, 4 December).

- [x] Owner approval of the plan (5 Dec; chat sponsors exclude 1xBet and wait for Hollywoodbets written approval; write-ups 2 credits; square corners)
- [x] Match-aware chat, Ask PUNT AI bottom sheet, analytics drawer, notch and /punt-ai
- [x] Contextual actions and admin figures
- [x] Paid match write-ups (2 credits or Pro fair use)
- [x] Sponsored units in chat built, switched off (awaiting Hollywoodbets written approval and an approved punt-ai-chat creative) [attorney review]
- [ ] Promo video reel

### 5 December 2026: onboarding email hardening (Platform Updates 944)

- [x] Sign-up lookups are batched and paged, the restriction list is read in full, the 30-day limit is shared, and the profile-less reminder must be a service email.

### 5 December 2026: Parallel budget (Platform Updates 945)

- [x] Scheduled 7 December cut removed (20261204175000).
- [x] Standings refresh slowed to 24 hours (priority leagues) and 48 hours (others).
- [x] Owner approved a US$75 core monthly ceiling (20261205120000).
- [ ] Owner: top up the Parallel account before 7 December.
- [x] 12 December: owner approved the split (core $60, aux $60, newsroom $30, synthetic $20) and slower checks for results more than four hours old (Platform Updates 946, 20261212200000). Hard stop stays $200 until the owner confirms the exact allowance.
- [x] 11 December, 11:00 SAST: final Parallel allocation review as part of Unit Economics configuration (cumulative allowance about US$250+ to March 2027 per owner; live hard stop still US$200).

## 5 December 2026: Task A and Task B (approved 5 December)

Mirrors Admin > Platform Updates. Detail: docs/plans/2026-12-engagement-and-release-scope.md.

- [x] A1 /tools refresh + Tools in the Discover dock menu
- [x] A2 Context-aware and analytics-driven UI; Explore Matchday
- [x] A3 Tipster Support verification incl. labelled AI tipsters
- [x] A4 /discover CTAs for signed-in members
- [x] A5 Personalised match cards and engagement components
- [x] A6 PAYG auto top-up built 11 December (off; switch-on after the PayFast ad hoc enablement and sandbox test)
- [x] A7 Purchase notifications, PDF receipts, billing history (receipt emails on since 5 December)
- [x] A8 Wallet pack names and non-refundable notice
- [x] A9 Analytics capture, admin surfacing, personalisation
- [x] A10 Quick top-up drawer and CTAs
- [x] B6 NO PUNT INTENDED waiting-list pop-up
- [x] A11 AI participant activity and 50/50 weekly leaderboard
- [x] A12 Preferred bookmaker in Account and directory
- [x] B1 Betslip Builder with PUNT AI slip analysis: built and deployed 5 December; opens to members 7 December 00:00 SAST (moved from 14, owner 5 December)
- [x] B1 release pop-up, in-app and push notification, email and Newsroom article scheduled for Monday 7 December 08:00 SAST (email approval waived by owner)
- [ ] B1 admin test of a live analysis before release
- [x] Newsroom cover cards and in-article partner slots (5 December; slots stay empty until a partner is live)
- [x] Marketing email graphics, partner slot and onboarding emails 4 to 6: approved and merged 5 December (emails 4 to 6 stay drafts until switched on in Admin > Emails; the partner slot is not wired to sending because no partner qualifies)
- [x] Pre-launch emails retired and their schedules removed; Betslip Builder 30-day limit wording and uncharged-attempt fix
- [ ] New welcome email and rewards onboarding email: awaiting owner approval of screenshots (welcome sending paused until then)
- [x] "Your matchday, quicker" release (pop-up, email and Newsroom article, approved 5 December)
- [x] Email: switch to Brevo at 99 Resend sends a day (5 December)
- [x] Smaller "AI" account tag and less AI participant copy (5 December)
- [ ] A6 switch-on check: 18 December, 11:00 SAST
- [x] B2 WhatsApp share card: skipped by the owner
- [x] B3 NO PUNT INTENDED (weekly evergreen series): brand system, rollout and 2027 calendar PDF approved; Vol. 1 on 18 December
- [ ] B4 NO PUNT INTENDED teaser video (11 December, 11:15 SAST; owner, 5 December)
- [ ] B5 NO PUNT INTENDED landing page (11 December, 11:15 SAST)

### 5 December 2026: community in emails, pick points, rewards, builder prompts

- [x] Community features (forum, head-to-head duels, Tipster Support) in the welcome and every marketing email
- [x] 5 to 10 PuntPoints per pick by fixture; OTT R10 (3,000) and 5 credits (1,500) rewards; credit rewards add credits when fulfilled
- [x] Betslip Builder prompts (match, after pick, Discover, Fixtures, Slips) opening a bottom sheet; toolkit link removed from the Discover tab
- [x] Check after 7 December 08:00 SAST that the announcement sent Sent 08:15 SAST after a one-line fix (migration 20261207080000).

### 5 December 2026: onboarding, fixes and follow-ups (PR #631)

- [x] Date of birth at sign-up with under-18 block, first-matchday onboarding, notify-me for Fantasy Arena, exit promos, NPI waiting-list fix, raw plan keys fixed
- [x] R500 OTT voucher draw open to all members (owner approved the migration, applied 5 December 2026)
- [x] Settlement: all competitions with open picks are checked every 5 minutes; just-finished matches first; unresolved picks up to 7 days old retried hourly
- [x] Tipster analytics copy: Puntr Pro, or 2 credits for one tipster until midnight
- [ ] Confirm in production that stranded picks settle; review Parallel spend at the 11 December budget review
- [ ] Announcement migration and release email after the release is live
- [ ] Owner: add Hollywoodbets and 1ForYou reward inventory

## Brand ambassador activation (brief received 5 December 2026)

Mirrors Admin > Platform Updates. Approved ambassador: one (name held in Admin). Terms: 15% recurring Pro, 10% PAYG, 25% Pro discount code (100 redemptions). Ambassadors are separate from member referrals; one payment never earns two commissions.

- [ ] Admin > Marketing tab showed nothing (panel never mounted, so no Marketing or ambassador admin screen could be opened in production before this fix): fixed with a regression test, mocked browser run passed; live 5 December 2026 (PR #630); signed-in owner check outstanding
- [x] Marketing tab fixes: commission ledger only under Ambassadors, no writes from untouched code fields, attribution read in full, one trial length, a failed request no longer blanks the tab
- [x] Attribution and commission database: applied and rollback test passed, 5 December 2026
- [x] Approved ambassador record created; trial 7 December 2026 to 5 January 2027
- [x] Link capture and partner dashboard (/partners/dashboard), privacy and cookie copy: live 5 December 2026 (PR #616)
- [x] Dashboard shows the confirmed R250 payout minimum: live 5 December 2026 (PR #617)
- [x] 25% first-month discount code (BOOM25) and admin controls for it: live 5 December 2026 (PR #619); no real PayFast payment run yet
- [x] Admin dashboard preview and demo ambassador: live 5 December 2026 (PR #619); admin controls reachable since PR #630; signed-in owner check outstanding
- [ ] Ambassador documents, graphics and document library: live 5 December 2026 (PR #628); signed-in download check outstanding
- [ ] Onboarding emails and notifications: live and switched on 5 December 2026 (owner approved the screenshots); first welcome sent and notification created; other events not yet triggered in production
- [ ] Remaining admin controls (approval statuses, payouts, audit log, flags, adjustments, export): database live 5 December 2026 (PR #628), migrations applied; screens reachable since PR #630; signed-in owner check outstanding
- [ ] End-to-end and security testing: local database, mocked browser and production permission checks passed; signed-in production and real payment tests outstanding

### 5 December 2026: sign-up favourites redesign and bookmaker directory hero

- [x] Sign-up step 4: sport emojis, team badges, competition logos, clear section headings and selected counts
- [x] Bookmaker directory: logos removed from the hero

## 5 December 2026: required sign-up, faster favourites and Discover greetings

- Every sign-up step is required (bookmaker preference stays optional). New accounts that leave before saving favourites are returned to that step.
- Step 3 asks for first name, last name and an optional phone number instead of a language. Autofill hints and show/hide password added.
- Step 4: swipeable rails for teams, leagues and sports, bookmaker name buttons, spring and haptic feedback, and a pinned Continue dock.
- Discover: "You're all set" on the first visit, then "Welcome back" with a South African time-of-day line. Kickoff Quests redesigned for phones.
- Follow-up: text and WhatsApp notifications are not built.

## 20 December 2026: Fantasy Arena 3.0 implementation sprint

- [x] Create a reviewable implementation sprint with one focused branch and PR per stage; production merges require the owner's approval for each PR.
- [x] Sprint 01 — foundation: PR #799 merged on 20 Dec 2026. Corrects the Arena entry page to the three in-scope sports, applies the shared feature-page shell, fixes hero CTA contrast, and removes all Yahoo-facing product copy until integration approval.
- [x] Sprint 02 — Mini-League participation: PR #800 merged on 20 Dec 2026. Fantasy Arena now links to existing league discovery/create, invite-code joining and captain-owned draft setup entry points; no parallel league system or new live schema was introduced.
- [x] Sprint 03 — draft setup and room foundation: PR #801 merged 21 Dec 2026; migration `20261220110000_fantasy_arena_draft_setup.sql` applied and verified. Secure server-side setup, snake/salary-cap format selection, member order and pick timing, plus member autopick preferences are live. Live picks and queue editing remain gated on verified player data and sport-specific scoring.
- [x] Sprint 04 — league rules and roster presets: PR #824 merged 21 Dec 2026; migration `20261221100000_fantasy_arena_rules_scoring.sql` applied and verified. PR #825 corrected the PL/pgSQL delimiter before application. Versioned soccer, rugby and basketball roster presets and captain-only configuration are stored in `fantasy_league_rules` with member-gated reads and server-side season locks. The product model is a fictional sports universe; no third-party player feed is required.
- [x] Sprint 05 — replaced on 24 Dec 2026 by `20261224020000_fantasy_arena_game.sql` (the owner's clubs and players). Earlier note: in progress on `feat/fantasy-arena-sprint-05-fictional-universe`. Seeds original fictional clubs, athletes, competitions and fixtures for all three sports; introduces a deterministic, versioned match simulator and an authenticated player search RPC. Matchday scoring and live draft picks follow in Sprint 06.
- [ ] Phase 0 remains a release gate: free-to-play legal opinion, data/name/image rights and Yahoo written permission [attorney review]. Yahoo integration remains optional, read-only and disabled until written approval.
- [ ] Each PR must include a Vercel preview for owner review. Do not merge to production until that PR is approved.

## 5 December 2026: Fantasy Arena 3.0 identity and feature guide (design only)

- [x] Fantasy Arena wordmark, mark and visual system
- [x] Concept UI mockups (soccer, rugby, basketball, Yahoo consent, desktop) and marketing assets
- [x] Feature guide PDF, draft v1 (delivered to the owner; nothing is built)
- [ ] Phase 0 clearances: free-to-play legal opinion, data and name rights, Yahoo written permission, trade mark search [attorney review]
- [ ] Owner decision: the roadmap date (weeks 2–3) does not fit this scope

### 13 December 2026: About page, roadmap and logos kept as they were (Platform Updates 1120)

- Owner: the roadmap in `src/lib/roadmap.ts` (including athletics, later windows) is the updated rollout plan, and the About logos are fine and will be integrated soon. The roadmap, sport pages, sitemap, sidebar, mobile list, Terms section 4 and the About logo placements are restored (migration 20261213190000). The About page's "Coming next" still reads from the roadmap file.

### 13 December 2026: About page fixes (Platform Updates 1120)

- Partner strip: logo images were checked one by one and the labels match the pictures (only the stored file names looked swapped). The strip now shows only technology Puntr uses today (Supabase, Vercel, Parallel, Gemini), never a bookmaker, and no "Logo n" placeholders. Anthropic, OpenAI, OpenRouter, Cloudflare and ElevenLabs are off the About placement until the owner confirms they are live; the footer placement is untouched. Heading shortened to "Built on a world-class foundation".
- "Coming next" reads from `src/lib/roadmap.ts` (`src/lib/about-page.ts`). The roadmap now follows the owner schedule: basketball and rugby week 2, horse racing week 4, combat sports weeks 6 to 8, cricket week 10, tennis week 12; athletics removed (sports pages, sitemap, sidebar, mobile list, Terms section 4).
- Founding wording: Practice Mode card and its "Founding Members" tag removed from the About list; no prospect-facing Founding copy remains on the page (test added).
- Layers list now includes PUNT AI, tools (Betslip Converter), credits and, only once switched on, PuntPicks.
- Duplicate badge text ("Puntr ProPuntr Pro") fixed, hero heading reads with a space, page and share titles aligned ("Sports intelligence, on the record").
- Faded "Puntr is live" section: `overflow-hidden` on the page root made it the scroll container for the scroll-reveal timeline, so the reveal never completed. Now `overflow-x-clip`. The PUNT AI tab no longer shows on `/about`.
- Legal: Terms section 4 sports list (EN and AF), terms notice version `2026-12-13-sports-list`, `docs/legal-changelog.md`. No release comms (owner decision).

### 13 December 2026: PuntPicks background drafting, owner test fix (Platform Updates 1160)

- Owner test: Today's top 5 on Deep timed out. Measured Parallel Task (core) at 64 to 100 seconds a fixture, run one after another inside the member's web request; three of five finished, the request died, nothing was charged (as designed).
- Fix: `runPuntPicks` now only queues the run. `/api/cron/puntpicks-worker` (nudged at once, plus pg_cron every minute) claims it atomically, drafts fixtures in parallel, and `puntpicks_deliver_as` takes the credits on delivery. The member sees "drafting in the background" with progress and can leave; a bell notification says when the drafts are ready or that nothing was charged. One open run at a time. Migration `20261213130000_puntpicks_background.sql`.
- Legal: no new collection beyond the existing run and draft records plus one bell notification per run; Terms already cover PuntPicks.

### 13 December 2026: Owner rules, PuntPoints branding, Matchday Hub wording (Platform Updates, new row)

- [x] "Discover" is now "Matchday Hub" in member-facing copy (English and Afrikaans, cookies notice); routes unchanged (`/discover`). "Predictions" no longer names the hub ("Explore the Matchday Hub").
- [x] PuntPoints branding like PuntPicks: `PuntPointsLogo`, `PuntPointsPromo` (homepage), logo on `/puntpoints` and `/rewards`, side-navigation entry.
- [x] Sparkles icon retired platform-wide; PuntPicks uses the pen-line icon (menus, Tools, About, Roadmap, wordmark, assets, cover).
- [x] Entry-point clean-up: duplicate PuntPicks banner removed from Tools (the Tools card stays); /punt-ai shows the full PuntPicks banner instead of the small prompt.
- [x] Email draft and Newsroom article reworded (Matchday Hub, PUNT AI, PuntPoints look); email stays a draft awaiting approval. Migration `20261213200000_puntpicks_comms_wording.sql`.
- Legal: wording of the cookies notice only (Discover to Matchday Hub); no change to what is collected.

### 13 December 2026: PuntPicks switched on, nav, pricing and banner (Platform Updates, new row)

- [x] Owner approved switching PuntPicks on (13 Dec 2026). Production check: two Deep runs (2 and 5 fixtures) delivered and charged on delivery after the background fix. Migration `20261213150000_puntpicks_on.sql` sets `puntpicks_enabled` true.
- [x] "New" tag (until 1 Feb 2027, `PUNTPICKS_NEW_UNTIL`) in the desktop Tools menu, mobile menu and side navigation; items show only while PuntPicks is on.
- [x] Pricing: PuntPicks row in the Pay-As-You-Go and Pro plan lists, from `plan-catalog.ts` (`PUNTPICKS_CREDITS` mirrors `credit_prices`: Quick 1, Deep 3 a fixture; fair use 10 fixtures a day).
- [x] Branding: `PuntPicksLogo` wordmark and `PuntPicksPromo` banner on the homepage, /pricing and /tools; member prompts carry the wordmark and tag.
- Legal: nothing new collected or promised; Terms, Privacy and Refunds already cover PuntPicks (`[attorney review]` pending).
- [x] Release comms: Newsroom article `puntpicks-is-here` (Product development, cover `public/newsroom/puntpicks.png`), 14-day pop-up linking to it (no second bell notification), service-update email saved as a DRAFT 'Release: PuntPicks is here', not sent, awaiting the owner's screenshot approval. Migration `20261213170000_puntpicks_release_comms.sql`.

### 13 December 2026: PuntPicks, Job 5 (Platform Updates 1160)

- [x] PuntPicks built (switched off): PUNT AI drafts football picks for chosen fixtures, "Today's top 5" or "Surprise me"; Quick (1 credit a fixture, recorded results plus cached research) and Deep (3 credits a fixture, one shared Parallel Task core run per fixture). Review screen with sources, Lock one, Lock all (with confirm) or skip; locking uses `create_prediction` as the member (odds are the member's own entry). Locked picks carry a small "PuntPicks" tag and count on leaderboards.
- [x] Credits are taken only on delivery (`puntpicks_deliver`, one transaction, idempotent per draft); a failed run costs nothing. Prices are read from `credit_prices` (`puntpicks_quick`, `puntpicks_deep`).
- [x] New budget family `parallel-picks` US$10 a month, carved from core (now US$140): 140 + 10 + 10 + 12 + 28 = US$200; US$200 hard stop unchanged. Admin > PUNT AI: on/off switch, per-run and daily caps, spend; the 80% alert covers the family.
- [x] Entry points: match page, Discover "Fill my slate", post-pick next step, PUNT AI sheet and /punt-ai, quick top-up drawer when credits are short; /tools and /roadmap list it only when it is switched on.
- [x] Terms, Privacy and Refunds (EN, AF) and `docs/legal-changelog.md` [attorney review]; notice versions in the migration.
- [ ] Owner: apply migration 20261213090000_puntpicks.sql (the database connector refused it in auto mode). Until it is applied the feature cannot run; it stays switched off.
- [ ] Owner: approve the PUNT AI scope update (PuntPicks is a new PUNT AI feature, football only) and decide leaderboard treatment of assisted picks (included and tagged by default).
- [ ] After applying: run one real draft with an admin test account on production, then switch PuntPicks on in Admin > PUNT AI. Release comms (pop-up, Newsroom article, email draft) follow only after that check.

### 12 December 2026: reward redemptions need approval (Platform Updates 947)

- [x] Redeeming never fulfils on its own; all rewards set to require approval, admin checkbox removed.
- [x] Emails: alert to support, "received", "approved" (with code) and "declined" (points refunded) to the member; email key `reward_redemption`.
- [x] Terms (English and Afrikaans, 2026-12-12-reward-approval) and Rewards copy updated; legal changelog entry [attorney review].
- [x] Owner approved the four email texts (12 Dec); migration applied and merged.

### 12–13 December 2026: Parallel budget, backoff alerts and spend savings (Platform Updates 1107–1110)

- [ ] Owner: apply migration 20261212230000 (PR #655 merged; the database tool asked for an approval nobody could give overnight). Until then the general core lane stays blocked to 1 January.
- [x] Monthly ceilings by measured use: core US$150, aux US$10, newsroom US$12, synthetic US$28 (sum US$200; owner 12 Dec). US$200 hard stop unchanged. The month-long block on the general core lane (hit 12 Dec 19:37 UTC at US$50) lifted and archived (`api_provider_backoff_archive`).
- [ ] Owner: decide before early January whether US$200 is monthly or cumulative to 31 Mar 2027 (at about US$5 a day the cumulative cap is reached around 5 January; general traffic stops at US$175).
- [x] Budget backoffs visible in Admin > PFIE (family vs ceiling, reason, family/provider, lane, ends at); `pfie_budget_backoff` admin alert at 80% of a ceiling or when a backoff starts, cleared when it ends (five-minute watchdog, no provider call)
- [x] Core spend savings: stale no-pick results every 6 h after 72 h; standings wait for the matchday to finish (max 6 h). Estimate about US$5.3 a day down to about US$4.6 (see docs/PARALLEL_ARCHITECTURE.md)
- [x] Job 1 on production: Banyana v Ecuador (1 pick) and Banyana v Uzbekistan (4 picks) graded; Re-check now / Run now verified in Job 1.
- [ ] Chinese Taipei v Banyana (28 Nov, 0 picks, ESPN has it 0-1 full time): never read because hourly priority runs for the two Banyana matches with picks kept resetting the competition's last-run time, so the standard run (the only one that covers no-pick matches) was always "checked less than 60 minutes ago". Those picks are graded, so the standard run reads it next, once the general core lane is unblocked (migration 20261212230000).
- [ ] Standings (EPL, UCL, UECL, Bundesliga, La Liga, Championship): failures since 19:37 UTC 12 Dec are the budget block; earlier ones were extraction/validation failures from before Job 1. Re-check after the ceilings migration.
- [x] Team-name spellings behind duplicate fixtures (AS FAR, Ahli Tripoli, Stade Brestois 29, Hapoel Be'er Sheva, Bafana Bafana), with tests.
- [ ] Phantom PSG v Angers SCO and duplicate Ahli Tripoli v AS FAR: archive-and-remove migration 20261212233000 (zero picks, nothing referring to them, audited). Needs applying. Finished duplicate pairs (zero picks) listed for the owner; not touched.
- [ ] Late-graded picks, last 7 days: 119 of 136 picks (10 of 10 members) graded more than 30 minutes after full time. In-app note and email drafted for owner approval; nothing sent.
- [ ] Overdue support-email alert: wording drafted; `ops_settings.settlement_overdue_alerts` stays off until the owner approves.

### 13 December 2026: live scores for every fixture we cover (Platform Updates 1130)

- [x] Display-only live scores in their own table (`live_scores`, RLS on, public read only while the admin kill switch is on); never written into `fixtures`; PFIE settlement, the 30-minute SLA, the pick log and grading are untouched. A live score never shows a pick as won or lost.
- [x] Poller `/api/cron/live-scores` (pg_cron, every minute; returns at once when the switch is off or nothing is in play): fixtures from kick-off minus 15 minutes to plus 3 hours, one ESPN scoreboard call per competition feed per kick-off day. API-Sports is a secondary source for matches ESPN does not cover, asked at most every 2 minutes, and its display is OFF until the owner confirms its terms (they grant no licence to publish the data).
- [x] Every score is labelled "live, unofficial" with one shared info tip (`LiveScoreInfoTip`, EN and AF); "no live score" when no fresh source has the match. Surfaces: Live Scores page, match page and drawer header, fixture rows, Discover and league cards, favourites, My Picks / pick cards line, home "Live now" strip.
- [x] Realtime on `live_scores` with 30-second polling fallback. Admin > System: kill switch, API-Sports display switch, feed health, call counts; `live_scores_stale` admin alert when the feed has not answered for over 5 minutes while fixtures are in play.
- [x] Legal: `docs/legal-changelog.md` and `docs/legal-alignment.md` entries `[attorney review]`; no page changes needed (no personal data). Football on Puntr copy updated (EN, AF).
- [ ] Owner: decide display rights for ESPN's public scoreboard and API-Football (see changelog); goal and full-time alerts are a separate task (notification preferences, consent, legal copy).
- [ ] Owner: apply migration 20261213172500_live_scores.sql if the database connector refuses it, then switch live scores on in Admin > System.

## 13 December 2026: live-score picks view, analytics events and two follow-up jobs (Platform Updates 1130, 1180, 1190)

- Live Scores page now groups matches where the member has an ungraded pick ("My live picks"); display only, never won or lost.
- Consent-gated analytics events: `live_score_page_viewed`, `live_score_my_picks_viewed`, `live_score_card_clicked`, `live_score_strip_viewed`, `live_score_strip_clicked`, `live_score_info_opened`.
- Job 8 (1180): analytics events audit for 12 to 13 Dec work and under-tracked features. Scheduled 13 Dec 19:00 UTC, new session.
- Job 9 (1190): engagement email, in-app and push notifications, including goal and full-time alerts; Resend and Brevo free-tier limits apply; owner approves email screenshots before any send. Scheduled 13 Dec 21:00 UTC, new session.

## 13 December 2026: homepage live scores and compact Good Sport card for members (Platform Updates 1200)

- "Next fixtures" on the home page shows the live score (labelled "live, unofficial", with the info tip) for a match in play, and the kick-off date otherwise.
- Signed-in members see a one-line The Good Sport card with a premiere reminder until episode one (March 2027; moved from 5 Jan 2027 on 13 Dec 2026); guests and everyone after the premiere keep the full block.

## 13 December 2026: analytics events audit and instrumentation (Platform Updates 1180)

- [x] Audit of 12 to 13 Dec releases against `trackEvent` coverage; catalogue in `docs/analytics/events-2026-12-13.md` and `src/lib/analytics-events.ts`.
- [x] 26 new consent-gated events: PuntPicks (9), PUNT AI (4), Annual Pass (4), release pop-ups (3), Roadmap (2), Good Sport (2), Referrals (2). Live-score events not duplicated.
- [x] Migration `20261213210000_analytics_flow_events.sql`: categories `live_scores`, `puntpicks`, `punt_ai`; flow funnels in `admin_analytics_enhanced`; shown in Admin > Analytics.
- [x] Test `analytics-events.test.ts`: names, allow-list keys, category rules, every event fired in `src`.
- [x] Legal: no page changes; changelog entry `[attorney review]`. No member email or notification.

## Job 9 (13 Dec 2026): engagement notifications (Platform Updates 1190)

Optional live goal and full-time alerts (opt-in, off by default, consent `live_score_alerts`, 6 a day, "live, unofficial", Admin switch OFF); email send budget with an Admin alert at 80 percent and priority deferral; three email drafts awaiting owner approval; Newsroom draft; privacy row. Details: `docs/ENGAGEMENT_NOTIFICATIONS.md`.

## 13 December 2026: Mini-Leagues, PuntPoints v2 and Good Sport moved to March (Platform Updates 1210 to 1277)

- [x] Owner approvals (13 Dec): Mini-Leagues scoring (3 points per correct pick, +1 upset at odds 2.50+), name "Mini-Leagues", 30-member cap; PuntPoints v2 numbers, existing balances untouched; Good Sport premiere "March 2027" (no day yet); NO PUNT INTENDED Vol. 1 publishes Fri 18 Dec; the 50 AI profiles stay as they are.
- [x] Mini-Leagues 1 (migration `20261213220000_mini_leagues_1.sql`, applied): `leagues`, `league_members`, `league_join_events`, RPCs `create_league`, `join_league`, `leave_league`, `league_preview`, `regenerate_invite`, `league_standings`; RLS on all three tables; AI profiles blocked from leagues by trigger; 18+ attested, not on a break, 3 leagues per member, 30 members per league.
- [x] Mini-Leagues 2 and 3 (code): `/leagues` hub, `/leagues/$leagueId` standings (This week, Season), invite landing `/l/$code`, WhatsApp share, side, header and mobile navigation, English and Afrikaans copy, legal copy (Terms, Privacy, versions `2026-12-14-mini-leagues`).
- [x] PuntPoints v2 (migration `20261213220100_puntpoints_v2_accuracy_not_volume.sql`, applied): lock +1 (10 a week); settled pays only correct picks at odds 1.50+ (15 a week); upset +50% at odds 2.50+; streaks 3/5/10 correct = +10/+25/+60. Rewards page and pick form copy updated.
- [x] Good Sport premiere moved to March 2027: `src/lib/good-sport-premiere.ts` is the single source; countdown, notify-me cut-off and premiere email cron stay off until a day is set.
- [ ] Release comms migration `20261213220200_mini_leagues_release_comms.sql` (Newsroom article, pop-up, draft email): apply after deploy; owner approves the email screenshot before any send.
- [x] Mini-Leagues 5 (admin part): Admin > Growth & partnerships > Mini-Leagues & Growth (overview, leagues, 180-day plan, attorney reviews, monthly giveaway with weighted entries 1/2/3 at 4/8/15 qualifying members, witnessed once-only draw, gated on counsel approval). Migration `20261214000000_admin_growth_hub.sql`, applied. Analytics events for leagues still to do.
- [x] Owner (13 Dec): public Festive League approved (26 Dec to 7 Jan, no prize); giveaway entries require verified identity; weighting is the owner's call in admin. Migration `20261214010000_giveaway_verified_and_festive_league.sql`, applied. Create the league in Admin > Mini-Leagues & Growth > Leagues.
- [x] Festive League live (created 13 Dec, invite `ZN4R6ZF`, 26 Dec to 7 Jan, no prize); card on /leagues via `festive_league_public()` (migration `20261214020000`). Giveaway announcement article and email are DRAFTS (migration `20261214030000`), held for counsel approval and email screenshot approval. Marketing assets in the project docs.
- [ ] Mini-Leagues 4 (nudges, weekly recap, captain tools, by 12 Jan).
- [ ] Owner: choose the Good Sport premiere day; confirm a public Festive League (opt-in, no prize until CPA s36 rules exist).

## 14 December 2026: Mini-League weekly bonuses (Platform Updates 1278)

- [x] Owner decision: incentive for joining Mini-Leagues = PuntPoints bonus (not blanket double points) plus a Puntr-funded monthly OTT voucher giveaway (up to R250), giveaway pending attorney sign-off and not announced.
- [x] Migration `20261213230000_mini_leagues_weekly_bonuses.sql` (applied): rules `league_active` (+5) and `league_week_win` (+25), double for weeks starting 14, 21 and 28 Dec; leagues qualify at 4 or more ranked members; `award_league_weekly_bonuses()` runs Tuesday 06:00 SAST (pg_cron `league-weekly-bonuses`); idempotent per league and week (`league_bonus_runs`).
- [x] League page shows "Invite N more" until 4 members, then the bonus line; en-ZA and af copy and rule titles.
- [ ] Monthly OTT voucher giveaway: rules and attorney brief drafted; build (eligibility table, admin draw, winner notice) only after sign-off.

## 15 December 2026: Festive League campaign, weekly bonus, counsel tracker, Release control

- [x] Homepage Mini-Leagues card, "Mini-Leagues" nav link with New tag (header, footer, sidebar, mobile), restyled invite page, leaderboards show only the functional boards (PR #681).
- [x] Admin > Pop-ups (master switch, per-popup rules, stats) and the Festive League pop-up for visitors; NPI and exit promos paused. Migrations `20261215020000`, `20261215030000`, `20261215040000` (applied).
- [x] Brevo allowance tracked (295/day) and shown in Admin > Emails; Brevo is the automatic overflow when Resend's daily cap is reached.
- [x] Counsel tracker: all 110 legal-changelog items import into Admin > Attorney reviews (status, due date, notes, CSV). Counsel approved the monthly giveaway, so giveaway wording shows wherever the giveaway is open.
- [x] Weekly top-predictor PuntPoints bonus (migration `20261215060000`, applied): 100/60/40/20, +10 streak, cap 500, double in festive weeks, paid Tuesday 06:15 SAST from the week of 14 Dec. "Last week" board says when points land (PR #684).
- [x] Weekly bonus payout check, 18 Dec 2026 (migration `20261218160000`, applied): cron `weekly-top-bonuses` confirmed active (Tue 04:15 UTC = 06:15 SAST), no run errors. Fixed: AI profiles and admin accounts are never paid. Owner decisions 18 Dec: they keep their rank slots on the weekly board until 50+ WAP (migration `20261218170000`), and admin accounts count toward the 4-member league bonus threshold but are not paid (migration `20261218180000`). Preview for the week of 14 Dec: 1 member, +200 (festive double). First payout Tue 22 Dec.
- [ ] Release comms for the weekly bonus and the Festive League (pop-up, email, Newsroom): the owner activates and sends these manually from admin; the email needs an approved screenshot first. Tracked in Admin > Release control.
- [x] Stage 2: `FestiveJoinCard` (one-tap join and WhatsApp share) after a pick and on the fixtures, match and Discover pages. Admin > Release control (migration `20261215080000`, applied): daily health card and comms calendar.
- [x] Stage 2 remainder (18 Dec, Job 4): sign-up `festive` step after the plan step (`FestiveJoinCard` placement `onboarding`, skipped on break or already in the league). Feature-switch audit log: migration `20261218160000` (applied), `switch_audit_log` + triggers on 9 switch tables, read-only list in Admin > Release control. Comms (pop-up, email, Newsroom) not sent: the owner activates manually.
- [x] Owner decision (15 Dec): R500 OTT draw retired (closed 14 Dec, 0 valid entries, no draw run). Entry form, Practice card and Privacy row removed; Terms says retired (2026-12-15-draw-retired); Feedback keeps rules with a closed notice. Migration `20261215100000`.

## 15 December 2026: Navigation tidy-up (owner request)

- [x] Mobile dock tab renamed "Matchday Hub" to "Matchday" (`mobile.dock.predictions`, EN and AF); the hub keeps its full name elsewhere. Live Scores added to the Matchday flyout (`mobile.dock.flyout.liveScores`) and `/live-scores` lights the tab.
- [x] Mini-Leagues now uses the Medal icon in the header, mobile menu, dock flyout and sidebar, so it no longer matches Brand ambassadors. Migration `20261215110000_nav_matchday_live_scores.sql` records it in Platform Updates.

## 15 December 2026: Mini-League share cards (owner request)

- Invite card and weekly/season standings card on the league page. Drawn on the member's device (canvas, 1080x1350 PNG), shared through the native share sheet with WhatsApp, or downloaded on desktop. Top 3 plus the sharer's own rank; the message text carries only the league name and link. UTM-tagged links, 18+ and helpline on every card. EN and AF copy in `leagues.json`. Analytics reuse `league_invite_shared` (`channel`: `invite_card`, `standings_card`).
- Next: a dedicated analytics event once the ML5 events land; extend cards to PUNT AI picks, Annual Pass and result moments.
- Release comms (pop-up, email, Newsroom article) are not sent yet: owner to decide whether this ships with the next service update.

## 19 December 2026: Homepage polish and Matchday Hub "Manage alerts" drawer (Platform Updates, row f3c6fc4e)

- [x] Homepage: PUNT AI, PuntPicks and PuntPoints cards share one design (`src/components/home/feature-card.tsx`) in a "matchday toolkit" row shown to guests and members (each card still hides itself when its feature is off). Members get a snapshot of their own PuntPoints balance, picks awaiting a result and Mini-Leagues (a figure that fails to load shows "—", never 0). The old "Next fixtures" block is now a Matchday section with Live / Upcoming / Full-time states (PSL first), latest verified results, Live scores and Matchday Hub links, and empty and error states. Refreshed live strip. Voucher banner moved to i18n and stays dismissed on the device. Reveals respect reduced motion.
- [x] Matchday Hub: "Manage alerts" opens a Vaul bottom sheet on `/discover` (no navigation, no new route). Its body loads only when it opens (`React.lazy`), so the settings modules stay out of the route's first render (the #709 isolation stays in place). It reuses the existing push and notification preference components and persistence: no new settings and no migration. Push is shown as "on" only when this device can receive it. Preference copy moved to i18n (EN and AF). Unsaved edits are guarded on close. The Discover summary refreshes after changes.
- Release comms (pop-up, email, Newsroom article) not sent: owner to decide.

## 19 December 2026: shorter live match alerts (owner approved)

- [x] Push and in-app live alerts now read "Kick-off! ⏱️", "Goal for {team}! ⚽️" (falls back to "Goal! ⚽️"), "Half-time ⏸️" and "Full time 🏁", with teams and score underneath (minute on goals). "live, unofficial" and the 18+ / helpline line removed from alerts per the owner; opt-in text and match pages keep the notice. Scoring side comes from the previous score (`detectAlerts`), copy keys from `alertCopyKeys`. EN and AF. Legal changelog entry `[attorney review]`; Privacy row label names all four alert types. No migration.

## 19 December 2026: Meta Ads onboarding fixes (Platform Updates, row 487a9c38)

- [x] `/l/CODE` for the public Festive League: Festive copy (what Puntr is, 26 Dec to 7 Jan, three-step how it works, Festive meta tags) instead of the private-invite copy; member count hidden below 25 (`FESTIVE_MEMBERS_SHOWN_FROM`).
- [x] Google sign-in hidden inside Facebook, Instagram, Messenger, TikTok and Snapchat in-app browsers (`isInAppBrowser`), with a note to use email.
- [x] Sign-ups from a league invite (`/join?next=/l/CODE`) take a four-step path: email, confirm, profile, then `LeagueStep` joins the league, saves a default soccer favourites row and sends them to the Matchday Hub to make picks. Falls back to the normal steps if the join fails.
- [x] Tracked Meta links for campaign `festive_league_dec26` (`/go/mfsettle`, `mf50games`, `mfchat`, `mftable`, `mfprove`); old Founding Members Meta campaigns ended and their link deactivated.
- Release comms: none (onboarding change for new visitors; no member-facing feature).

## 19 December 2026: Meta Ads Reel B hosting (Platform Updates, "Meta Ads: host Reel B and build the Festive League campaign draft")

- [x] `public/ads/puntr-meta-reel-B-50-games.mp4` (1080x1920, 14 s, silent, 580 KB) served at `puntr.co.za/ads/` so Meta can fetch the video for the Festive League test ad. Storage buckets refuse uploads from the session, so the file ships with the site.
- [x] `public/ads/puntr-meta-01-group-chat-feed-4x5.png` (1080x1350, 443 KB): Static 01 "group chat" as the A/B alternate creative in the same ad set.
- [x] `public/ads/puntr-meta-reel-B-50-games-music.mp4` (1080x1920, 14 s, 870 KB): Reel B with an original instrumental track (generated, no vocals, royalty-free for ads), swapped into the Meta ad in place of the silent cut.
- Release comms: none (internal marketing asset; no page or member-facing change).

## 19 December 2026: follow members (owner approved; Platform Updates "Follow members (incl. AI profiles) and Following feed")

- [x] Follow button with public follower/following counts on every profile (`FollowControls`); follow lists private (RLS: own rows only); AI profiles followable with their label, AI cannot follow; cap 500. Following tab on the community feed (`/forum?feed=following`) and a "From members you follow" card in the Matchday Hub. No alerts on follow: instant alerts stay a Tipster Support benefit, and the profile note points followers to Support. Migration `20261219080000_member_follows.sql` (applied), types regenerated, data export includes follows, Privacy 2026-12-19-member-follows, legal changelog `[attorney review]`. EN and AF. Release comms (pop-up, email, Newsroom) drafted for owner approval, not sent.

## 19 December 2026: Mini-Leagues Simple score mode (owner approved the plan and its five decisions; opens Fri 8 Jan 2027)

- Captains choose "How will you score?" when starting a league: Puntr scoring (unchanged) or Simple score, with 1 to 3 competitions. Captains can switch until the league's first match kicks off (`set_league_scoring_mode`).
- Members guess the full-time score of each match: 3 exact, 2 right result and goal difference, 1 right result (`score_pick_points`, mirrored in `src/lib/score-mode.ts` with a parity test). Guesses live in `league_score_picks`, save as you tap until kick-off and never touch `predictions`, the hash chain, units, ROI or public leaderboards. No per-guess PuntPoints; weekly league bonuses apply, ties broken on exact scores.
- Scores tab on `/leagues/$leagueId` (week by kick-off, other members' scores after kick-off), "Your league score" box on match pages, a home reminder for scores due in the next 48 hours, Exact / Result column in standings.
- Admin: Simple score league count, score guesses and pickers (7 days), WAP including score guesses (Growth overview and the North Star table), per-league guesses in the leagues list.
- Release gate: `score_mode_open()` (database) and `SCORE_MODE_RELEASE_AT` (app) open the mode to members on 8 Jan 2027 07:00 SAST; admins can test before. Article, pop-up and service email are drafts until the owner approves (migration `20261219150100_simple_score_release_drafts.sql`).
- Events: `score_mode_selected`, `score_pick_saved`, `score_pick_cleared`, `league_scores_viewed`, `league_scoring_changed`; `league_created` gains `scoring_mode`.

## 19 December 2026: social profiles programme, sessions 1 and 2 (owner approved; Platform Updates "Session 1" and "Session 2" rows)

- [x] Admin > Project Rules tab: `project_rules` table (admin-only RLS), add, edit, switch on or off, delete, audit log. Seeded with the owner and repo rules (active) and five recommended rules (proposed). CLAUDE.md names it the primary guardrail. Migration `20261219230000_project_rules_and_fixture_duplicates.sql`.
- [x] Duplicate fixtures: aliases for AZ, Dundee Utd and N.E.C. Nijmegen (`src/lib/pfie/teams.ts`), `findDuplicateFixtures` (`src/lib/pfie/duplicates.ts`), and three zero-child duplicate rows archived to `fixtures_removed_archive` (Beer-Sheva, Sheffield Utd, West Brom). Left for owner decisions: the N.E.C. 20:00 row (one SLA event refers to it), the phantom Motherwell v Dundee United fixture with picks, and the Porto/Sporting and Bayern/Slavia pairs that hold duels or picks.
- [x] PUNT AI chat: 16px composer input (no iOS zoom), visualViewport keyboard handling, rounded tablet and desktop side panel.
- [x] Session 2: names on the PSL weekly board, the podium, the leaderboards page and league tables link to `/u/<username>`. The profile page has a new hero (share, follow, follower and following counts), sticky section nav, animated stat tiles, last-10 form strip and an empty badge slot (badges ship in Session 3).
- [ ] Sessions 3 to 7 (badges, TO DO checklist, follow requests and invitations, direct messages, PUNT AI duel preview) wait for the owner's go-ahead after the usage check.

## 20 December 2026: Polymarket integration and PFIE / PUNT AI upgrade (owner authorised; Phase 1 in progress)

- Owner authorised the expanded PFIE/PUNT AI learning framework on 20 December 2026. The existing restriction on conversation-derived features and adaptive calibration is superseded only for the approved, consent-governed design: separate explicit PFIE-learning consent, pseudonymisation, strict separation of human and synthetic activity, exclusion of identifiable/free-text conversation content, and validated model-version promotion. No uncontrolled live model-weight changes.
- Phase 1 (feat/polymarket-match-card-ui): redesign the existing match intelligence sheet's PUNTR MODEL section with a Polymarket 1X2 comparison panel, decimal-equivalent price and implied-probability columns, source logo/attribution, explicit unavailable/stale/illiquid states, and an owner-only illustrative preview mode. PSL / Betway Premiership is excluded from Polymarket.
- The UI is presentation-only in this phase. No live Polymarket feed, market prices, database schema, learning capture or production behaviour is enabled. Illustrative sample values are shown only when polymarketPreview=1 or the #polymarket-preview hash is explicitly supplied, and are labelled as non-live sample data.
- Phase 1 is subject to owner review of its Vercel Preview before merge. Later phases cover canonical market data and the OddsProvider abstraction, Gamma/CLOB ingestion, inference and governed calibration, and observability/fallbacks. No production migration or deployment without separate approval.

## 20 December 2026: Phase 2 — PFIE Polymarket canonical data model (owner approved to proceed after Phase 1 merge)

- Phase 1 Match Card UI PR #803 merged to main (squash merge commit b8f134d7a91c4000c0cd80f5211d7d50f4f2873e).
- Phase 2 branch: feat/pfie-polymarket-data-model. Adds a disabled-by-default provider rights registry and separate PFIE event, market, binary outcome, order-book observation and sync-run tables. The migration is a review artifact only; it is not applied to live Supabase.
- public.market_odds remains exclusively for approved bookmaker reference prices. Polymarket is kept in a separate source class and cannot enter bookmaker odds verification or pick settlement.
- Adds the OddsProvider contract, explicit football competition allowlist, PSL exclusion at application and database layers, TypeScript contracts and Python TypedDict mirror for offline validation tooling.
- The provider remains disabled pending documented collection, storage, display, attribution, retention and redistribution rights approval. No live feed or user-data collection is enabled in this phase.

## 21 December 2026: Fantasy Arena fictional universe correction

- Owner clarified that Fantasy Arena uses fictional players, clubs, competitions and match outcomes. Third-party sports-data licensing is not a technical dependency for the core game.
- The Arena is being built as a self-contained, free-to-play sports simulation. Player attributes, match events and fantasy points must be generated internally using versioned deterministic logic, with reproducible fixture seeds and auditable result records. Real-world team/athlete names, likenesses, fixtures and match data are not imported.
- Any external data use is optional and must be explicitly scoped; it is not required for player search, drafting, match simulation or scoring.

## 23 December 2026: Brand Ambassador Festive League campaign (Platform Updates "Ambassador Festive League campaign: dashboard, assets, co-captain and voucher emails")

- [x] Ambassador dashboard: Festive League section (join, share link with the ambassador's code, targets and live totals, private-league prompt), shown once an admin starts the campaign. New Festive League and private-league graphics, captions (EN and AF), Campaign Brief rewritten (was the closed founding campaign), and all graphics and Brand Guidelines moved to rounded corners.
- [x] Ambassadors become co-captain (a title) when they join the public Festive League; badge in the standings.
- [x] Joining voucher: an admin saves the code (Admin > Marketing > Ambassadors > Save joining voucher) and it is emailed after the ambassador joins, whichever happens first.
- [x] Reusable per ambassador: "Start Festive campaign" sets the targets (25 joins, 15 active, 10 in a private league, 12 posts), extends the trial and discount code to the end date, and emails the brief. Emails now run 07:00 to 23:45 SAST.
- [x] Recruiting commission: R50, once, per introduced ambassador who brings in 5 active players (Admin > Set recruiter; checked daily, starts as pending).
- [x] Links with an ambassador's code credit joins by existing members too. Migration `20261223200000_ambassador_festive_campaign.sql`. Terms and Privacy `2026-12-23-ambassador-festive` `[attorney review]`.
- [x] Queen of Boom: owner approved both emails and the merge on 23 Dec 2026 (merged with lint, typecheck and Polymarket test failures that were already on main).
- [ ] Voucher code for Queen of Boom to be supplied by the owner.
- Release comms: none (ambassadors only; no change for other members).

## 23 December 2026: Database types refreshed (Platform Updates "Refresh the generated database types")

- [x] `src/integrations/supabase/types.ts` regenerated from production (adds ambassador vouchers, community badges, stacked picks, Fantasy Arena drafts, NO PUNT INTENDED. and PFIE market tables). Types only: no change to what the site does. Lint, typecheck, 1,561 tests and build pass; the failures noted on main earlier the same day are gone since PR #832.
- Release comms: none.

## 23 December 2026: Polymarket coverage (Platform Updates "Polymarket as the default automated odds")

- [x] Belgian clubs matched by Puntr's club names (Club Brugge and Cercle Brugge stay separate). Over/under 2.5 and both teams to score collected. Price updates cover every open match, soonest first; they used to stop at 100 markets.
- [x] Puntr sets the odds on every pick (`docs/ODDS.md`): Polymarket where its price is good enough, Puntr's own odds everywhere else and always for the Betway Premiership. Stacked Picks use the same prices. Typed odds retired; own odds only from a slip photo Puntr reads, at most 15% above Puntr's. Migrations `20261223230000_puntr_odds_prices.sql` and `20261223230500_puntr_odds_locking.sql`.
- [x] New match picker in the approved dark look: single picks, separate or stacked picks, Betslip Converter, Betslip Builder and PuntPicks in one place.
- [x] Mini-League upset point fixed for new picks (the reference odds it needs were always empty).
- [x] Terms and Privacy `2026-12-24-puntr-odds`, English and Afrikaans `[attorney review]`.
- [x] Clubs with few results are rated from their league table, and 12 clubs with two spellings are joined for ratings (ratings only, not settlement).
- [ ] Exact scores: waiting for the owner to confirm the market.
- Release comms: pop-up, email and Newsroom article to be drafted for owner approval.

## 24 December 2026: Belgian fixtures corrected (Platform Updates "Check Belgian Pro League fixture")

- [x] Club Brugge v Charleroi (was Cercle Brugge), Standard Liege v Union St.-Gilloise added, seven kick-offs moved one hour later. Migration `20261224020000_fix_belgian_round_16.sql`. No member picks affected.
- [ ] Check January kick-off times for La Liga, Serie A and Ligue 1, and fix the time zone reading in the fixture import.
- Release comms: none.

### 24 December 2026: Betslip Builder upgrade, Betslip Converter rename

| Task                                                        | Status | Notes                                                                                                                                                   |
| ----------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Betting Slip Converter renamed Betslip Converter everywhere | Done   | English and Afrikaans copy, search, tools, tour, menus                                                                                                  |
| Logos and landing pages                                     | Done   | `/betslip-builder` and `/betslip-converter`, own logo and own motion graphic each, in the sitemap, menu and search                                      |
| Betslip Builder upgrade                                     | Done   | Odds on every pick, day and league filters, combined odds and chance, slip kept on the device, save privately or lock as picks, new PUNT AI read layout |

### 24 December 2026: New look, rewards and account (Platform Updates "New look: rewards with brand logos, account, guest and member views")

- [x] Rewards: points and the way to the next reward up top, one ticket per brand (OTT, Takealot, Mr D logos) with its values as buttons, trademark notice, "Get there faster", own guest view.
- [x] Account: last ten calls, points history, then settings as a list. Each group opens its own view (`/account?section=...`); older links such as `/account#identity` open the right one.

### 24 December 2026: PUNT AI 1.4.0 (approved by the owner; Platform Updates 1446 to 1448)

- [x] Past meetings from outside sources when Puntr has none: 2 credits, two agreeing publications, nothing found nothing charged. In the match drawer and the match room.
- [x] One Pro allowance (150 credits a month, 50 on new Annual Passes) for every PUNT AI feature, enforced in the database. Free answers after a first pick.
- [x] Top-up sheets where credits run out, "Your plan" in the Wallet, Pricing with a calculator, prices before every tap, the waiting question kept through checkout.
- [x] New chat look with a headline on each answer and "Go deeper on this match".
- [x] AI budget grows with sales; free extras pause first. Admin > PUNT AI shows what every feature earns and costs.
- [x] Past meetings checked on six live matches: five returned two to five confirmed meetings, one found nothing (and would charge nothing). Old functions dropped (`20261224140000`).
- [x] PUNT AI feature guide 1.4.0 filed in Admin > Internal documents by the server (`internal_guides`, `/api/cron/file-guides`).
- [ ] Release pop-up, email and Newsroom article: drafts for the owner's approval first.

### 24 December 2026: Mini-Leagues in the new look, and the community split counts AI tipsters (Platform Updates "New look: Mini-Leagues, league table and weekly email")

- [x] Mini-Leagues home leads with your leagues, your place and how it moved; "Start a league" and "I have a code".
- [x] League table with "What if": tap an ending and the table re-sorts. Other members' calls count only after kick-off.
- [x] Community split counts members and Puntr's AI tipsters and says how many came from each. AI tipsters share Match result picks out like the researched chances, five a match first.
- [x] Project rules added: AI features pay for themselves, designs before building, PUNT AI guide with every version.
- [ ] Weekly league email: template built (`src/lib/email/league-weekly.ts`) and screenshot shown to the owner. Sending, the opt-out setting and legal copy follow his approval.

### 24 December 2026: New look, match cards, drawer and match room (Platform Updates "New look: match drawer, match cards, match room, PUNT AI")

- [x] Match cards in every state: odds to tap, live score with how your pick stands, right, wrong or void. A guest's tap is kept for sign-up.
- [x] Match drawer: bottom sheet on phones, side panel on desktop. Pick first, then which leagues it counts in, PUNT AI, form, head to head, how members picked.
- [x] Match room: scoreboard with countdown or live score, "What happened" (goals, `live_score_goals`, filled by a trigger from the live scores).
- [x] Live Scores: "your matches" grouping fixed (it asked for a column that does not exist, so it was always empty).
- [ ] Room chat: not built. It needs moderation and reporting first; the forum covers discussion for now.

## 25 December 2026: Session 6, direct messages (owner delegated; Platform Updates "Session 6: direct messages")

- [x] Opt-in DMs between Puntr Pro members and Tipster Support tipsters, and between members of the same Mini-League (private or public). Both off by default (Account > Privacy > Direct messages); either side can switch off or block. Human, 18+ and not-on-a-break members only; AI profiles never. Messages are text only (1000 characters), with no links, phone numbers, emails, bookmaker names or promotion; block, mute, remove, report (copy kept), rate limits (60 an hour, 30 an hour per conversation, 10 new conversations a day, repeat-message guard), automatic 7-day pause after three different reporters in a week. In-app notification only, never showing the message. Retention 90 days (daily job), erased on account deletion, included in the data export. New `/messages` and `/messages/:threadId` pages with `FeatureHero`, a Message button on profiles, and a Direct messages section in Account > Privacy. No message text goes to any AI service, so the AI economics rule does not apply.
- [x] Switched ON at the owner's request on 25 Dec 2026 (`dm_enabled` = true, Admin > System). Moved to `main` on its own; the rest of `mvp/launch` stays there. Migrations `20261225060000_direct_messages.sql`, `20261225061000_platform_updates_direct_messages.sql`. `/privacy` row (EN and AF) and version `2026-12-25-direct-messages`, `docs/legal-changelog.md` entry `[attorney review]`.
- [x] Admin > Reports lists reported messages, with the text, the reason and both members; an admin marks each one dealt with.
- [x] 25 Dec 2026, after review: conversations longer than 50 messages can be read back with "Show earlier messages", and a new message in a long conversation is marked read while it is open; the database (not the browser) records which admin closed a report and when (`dm_resolve_report`, migration `20261225190000_dm_resolve_report.sql`); Account > Privacy shows the live number of days messages are kept.
- [ ] Owed: release comms (pop-up, email with screenshot, Newsroom article) wait for the owner's approval of the email screenshot; `[attorney review]` items in `docs/legal-changelog.md`.

## 25 December 2026: Fantasy Arena rollout and Create Your Player (Platform Updates, five tasks of the same date)

- [x] Owner approved the Story Mode and Face-Off screens, the voices and the credit prices. Building starts with the pilot: episode 1 and friendly Face-Off, invited adult testers only.
- [x] Direct messages switched on at the owner's request.
- [x] Owner approved the rollout order, the prices and the Create Your Player screens (evening of 25 Dec). English first; Afrikaans versions of the game are not a priority for now.
- [x] Rare player cards: 18 at launch, one star per club, unlocked with Arena Points (80 football, 500 rugby, 600 basketball), 5% more points for the holder in daily rounds, 500 of each. In the Arena, wallet, profile and Admin > Fantasy Arena. PR #896, migration `20261226020000_arena_cards.sql`. Ships switched off; opens with the Arena on Monday 28 December at the owner's request.
- [ ] Buying, swapping and selling cards, and 3D matches as a paid feature: shown as coming soon only. Needs its own rules and counsel's review.
- [ ] Print and deliver for the comic (The Courier Guy, locker or door), paid in rand. Prices approved; needs a courier account and a printer quote.
- [ ] PuntPoints for finishing a paid game, the same win or lose, with daily and monthly caps. Waiting for counsel before it goes live. Stakes stay on hold.
- [ ] Create Your Player, after the pilot: Puntr Pro only, from the monthly allowance. Standard voices, or a cloned voice made with ElevenLabs and deleted afterwards. Needs `/privacy`, consent wording, data export and `[attorney review]`.
- [ ] 13+ version: a separate, limited version after written clearance from counsel, ElevenLabs and the Film and Publication Board.

### 25 December 2026: Messages in the new look, and Admin > Messages (Platform Updates "Messages: new look and admin screen")

- [x] Built on branch `feat/direct-messages`, screens shown to the owner. Not merged: waits for his approval.
- [ ] `/messages`: hero with its own example-chat graphic, the two "who can message you" switches on a first visit, chat list with times. Conversation: fills the phone screen, list beside it on desktop, bottom sheets for options, block and report. No affiliate banner on these pages.
- [ ] Entry points: site menu, account (with the unread count), profile button.
- [ ] Admin > Messages: on/off switch, counts, reports to review and closed, pause a member for 7, 30 or 90 days, lift a pause, every action in the admin log, a bell for admins on each new report. Replaces the list in Admin > Reports. Migration `20261225223000_direct_messages_admin.sql` (reports now outlive a deleted profile), applied with the release.
- [x] Joined up with PR #863 (long conversations, deleted messages, report closing). A first visit keeps both switches on screen until the member leaves the page.
- [x] Release drafts: Newsroom article `puntr-messages`, pop-up and email with new pictures (`20261225223200_messages_release_drafts.sql`, drafts only). The email is marketing kind, so only members who agreed to marketing email get it.
- [x] `supabase/tests/direct_messages.sql` rehearses the whole feature with invented members and rolls back; passes on a local database, not yet run on the hosted one.
- [ ] Live check with two accounts the owner holds: `docs/messages-live-test.md`.

## 25 December 2026: Dundee read as Dundee United (Platform Updates "Fixtures: Dundee no longer read as Dundee United")

- [x] Owner said "Correct the match" and "Correct it" on 25 Dec 2026. Corrected in place, checked against spfl.co.uk and logged in `admin_audit_log`: Dundee v St Mirren (26 Dec, 17:00 SAST) and Rangers v Dundee (30 Dec, 21:45 SAST). No member picks were on either. Five AI picks and one duel between AI profiles stay on the first; both were priced again.
- [x] Cause: `resolveTeam` (`src/lib/pfie/teams.ts`) took "Dundee" as a short form of "Dundee United" when Dundee was not yet in the fixture list. `OTHER_CLUB_WORDS` now lists clubs whose full name sits inside another club's, with the word that marks the other club. Tests in `teams.test.ts`.
- [x] Owner said "Yes, fix it" on 25 Dec 2026 at 23:45 SAST: the same guard for Club Brugge, which could be read as Cercle Brugge (the cause of the Belgian correction of 24 December).
- [x] Owner said "Yes, correct them" on 25 Dec 2026 at 23:52 SAST: eight matches stored under the wrong club. Seven were Inter's, listed as Milan's (Atalanta, Genoa, Frosinone, Torino and Lecce, all played; Sassuolo on 3 January and Lazio on 6 January), and one was Union v Club Brugge (20 December), listed as Cercle Brugge. Names only: no score, pick or duel changed.
- [x] The same guard for the other names that could be confused: Al Ahly and Al Ahli Tripoli, Al Riyadh and the other Riyadh clubs, Marseille and Marseille Endoume, Rouen and Quevilly-Rouen, Guinea, Sudan and Congo. All spellings of Union Saint-Gilloise now count as one club, so both listings of Standard Liege v Union (26 December) settle; both stay because they hold AI picks.
- [x] Owner said "Move it" on 26 Dec 2026 at 00:08 SAST: Abha v Al Riyadh (0-0) was stored under an early schedule's date, 26 November; it was played on 10 December, 14:30 SAST. Date corrected, score unchanged.
- [x] Owner said "Yes, remove the copy" on 26 Dec 2026 at 00:10 SAST: CR Belouizdad v AC Douane (27 November) was a second copy of CR Belouizdad v AS Douanes (1 December, 6-0). No picks or duels; copied to `fixtures_removed_archive`, then removed. The two spellings now count as one club.

## 25 December 2026: Festive League announcement (Platform Updates "Festive League announcement: article, email and new pictures")

- [x] Owner chose "Both now" on 25 Dec 2026 at 20:53 SAST: publish the Newsroom article `festive-league-and-january-giveaway` and send the email "Festive League and January giveaway" to members who agreed to marketing email.
- [x] New copy: scoring, which picks count (locked from 26 December, whenever the member joins), Puntr's odds, the match picker, the new look and the January R250 voucher.
- [x] Five pictures in the new look, replacing the cover that named only an OTT voucher: `public/newsroom/festive-league-2026.png` and `public/newsroom/sections/festive-league-{scoring,picker,voucher,entries}.png`.
- Pop-up: the Festive League invite pop-up was already live.

## 25 December 2026: Session 7, PUNT AI duel preview (Platform Updates "Session 7: PUNT AI duel preview")

- [x] A short PUNT AI preview of the match in the challenge dialog and on the duel accept panel (`src/components/duels/duel-preview.tsx`, `src/lib/duel-preview.ts`). It is the shared match write-up: same price (2 credits, or from the one monthly allowance), kept once opened, free for the Betway Premiership. Football only, follows the Admin > PUNT AI switch, starts no chat. Only the match goes to research, as before, so no legal copy changed.
- [x] First merged into `mvp/launch` (PR #856), which members don't get. Moved to `main` on its own and fitted to PUNT AI 1.4.0: price on the button, the top-up sheet when credits run out, whole lines in the short version, sources shown with the full text, and the challenge dialog has rounded corners on phones. No schema change; `20261225100000` (the Platform Updates row) was already applied.
- [x] Checked at phone size (390 and 320 wide) on a local copy with a stand-in database: price, paying with credits and with Pro, free PSL preview, expand and collapse, no credits and the top-up sheet, PUNT AI switched off, changing match while a preview opens.
- [x] PUNT AI guide 1.4.1 is filed in Admin > Internal documents (25 Dec 2026).
- [ ] The ten PUNT AI 1.4.0 quality questions in Admin > PUNT AI are not checked yet.
- [ ] Release pop-up, email and Newsroom article: drafted together with the PUNT AI 1.4.0 news, waiting for the owner's approval.

## 25 December 2026: Captains can delete a private Mini-League (Platform Updates "Mini-Leagues: captains can delete a private league, new leagues hide the member count")

- [x] "Delete this league" on the captain's league page (`src/components/leagues/delete-league.tsx`). The sheet says what goes and what stays; with other members in the league, the captain types its name first. Private leagues only, checked in the database (`delete_league`).
- [x] It closes for everyone at once and the other members are told in the app. They keep their picks, results and PuntPoints. An admin can restore it for 30 days (Admin > Growth > Leagues), then it is erased.
- [x] No member count until someone other than the captain joins: league list, league page, pick list, invite page, WhatsApp picture, share card, moved pools and Fantasy Arena. Members who left no longer count.
- [x] `/terms` and `/privacy` (EN and AF), `docs/legal-changelog.md`.
- [x] Owner said "Put it live" on 25 Dec 2026 at 22:48 SAST: `20261225204500_captain_delete_league.sql` applied, PR #874 merged.

## 25 December 2026: One Festive League (Platform Updates "Mini-Leagues: one Festive League, no new ones")

- [x] Owner, 25 Dec 2026: "Don't allow anyone to create any more festive leagues". A trigger on `leagues` refuses any new festive league, for members and admins (`20261225213000_one_festive_league.sql`). Drop the trigger to run one next year.
- [x] `festive_league_public()` finds the league by its key, so a private league can never take the public one's place on the join cards, the pop-up or the homepage.
- [x] The season choice is gone from the start-a-league form (every new league is ongoing), and the festive form is gone from Admin > Growth > Leagues.

## 25 December 2026: pinned guide updated (Platform Updates "Newsroom: pinned guide updated for December 2026")

- [x] "Your guide to Puntr" checked line by line against the live site and rewritten, with a "What's new in December" and a "Still to come" section. The owner approved the text and asked for Messages and the PUNT AI duel preview to be in it.
- [x] 13 pictures in the new look: `public/newsroom/guide-to-puntr-2.png` and `public/newsroom/sections/guide-*.png`.
- [x] New 58-second tour video without sound (`public/newsroom/puntr-guide-tour.mp4`), also shown on How it works (`src/lib/puntr-guide.ts`).
- [x] `20261225235900` updated the live article in place, 25 Dec 2026 at 23:34 SAST.
- [ ] Monday 28 December 2026 at 12:00 (owner: "YES"): the job `guide-arena-opens` (`20261226003000_guide_arena_opens.sql`) says Fantasy Arena is open once it is, names only the sports that are open, looks again every 5 minutes until 18:00, then removes itself. To put the old text back: `select private.guide_set_arena('{}');`.
- [ ] January: drop or replace the two December sections.

- [x] Fantasy Arena page, homepage, roadmap, How it works, Matchday Hub and Help Centre: Story Mode, Face-Off and rare cards (owner, 26 Dec 2026: all three open with the Arena on Monday 28 December at 12:00). Each says "Opens Monday 28 December" until then, and after that follows its own switch in Admin (`fantasy_open_extras`).

## 26 December 2026: every Puntr file kept in Admin (Platform Updates "Admin: every Puntr design, document, plan, audio and video file in Internal documents")

- [x] Owner, 26 Dec 2026: "As a project rule make sure all Puntr designs, documents, plans, audio and video files are uploaded to admin and all Fantasy Arena Story Mode comics must have the official Puntr logo as well."
- [x] Existing files copied into Admin > Platform > Internal documents (private, admins only), with an index in Plans and registers.
- [x] Both rules are in `CLAUDE.md`; naming and folders are in `docs/ADMIN_PORTAL.md`. The page now lists up to 500 files per folder (it stopped at 200, so later files would have been hidden). No bucket or access rule changed.

## 26 December 2026: legal pages for Fantasy Arena's opening day (Platform Updates "Legal pages: Fantasy Arena opening day")

- [x] `/terms`, `/privacy` and `/refunds` (EN and AF) checked line by line against the live rules and rewritten for the day the Arena opens: Arena Points, Story Mode, Face-Off, returned entries, monthly Pro credits, trading cards.
- [ ] The owner decides when they go live. On that day: merge, then apply `20261226030000_legal_fantasy_arena_opening.sql`.
- [ ] `[attorney review]` items in `docs/legal-changelog.md`.

## 26 December 2026: 1xBet's prices on match cards (Platform Updates "Match cards: 1xBet's prices, marked as an ad")

- [x] Owner, 26 Dec 2026: "Turn on 1xbet odds now and build the bookmaker ads", after "please ensure that we don't exceed the free tier limits".
- [x] "Bookmakers" part on upcoming football match cards: 1xBet's match-result prices and the read time, or a link; labelled "Ad", 18+, terms, helpline and the Curaçao note. Not for Pro members, members on a break or before 18+ is confirmed.
- [x] Free plan stops: credits checked first, 14 a day, nothing at 50 left. Three reads a day.
- [x] 10bet: tracking link, approved offer and banner (owner, 26 Dec 2026: "All the 10bet affiliate ad components can go live").
- [ ] 10bet: its written consent, or a feed, before any price of its is read.
- [x] The wider bookmaker ads (Platform Updates "Bookmaker ads: more places, and a new pop-up"), with the homepage, roadmap and How it works updates. Moved from 29 to 26 December by the owner.
- [ ] Hollywoodbets: approved adverts for its pop-up and the new spots.

## 26 December 2026: lighter admin document pages (Platform Updates "Admin: document pages list files without making a link for each")

- [x] Cause: Internal documents asked storage for 8 folders and then for a signed link per file, about 340 requests each time it opened and after every upload.
- [x] `20261226040000_admin_stored_files.sql`: one admin-only query, 50 names a page, with search and folder counts. Test: `supabase/tests/admin_stored_files.sql`.
- [x] Internal documents and the Fantasy Arena library use it and make a link only on Download. Partnerships reads the file names only when someone opens the list. ID checks makes its links in one request.
- [x] The settlement, live scores and fixture ticker timers wait while the tab is hidden, and settlement never starts a second read while one is waiting.
- [ ] Release: apply the migration first, then merge. Only when the database is healthy and the owner has agreed.

## 26 December 2026: lighter database (Platform Updates "Lighter database: jobs that rest when there is nothing to do")

- [x] Cause: four old matches with open picks and no verified result kept the results jobs working every two and five minutes, day and night, and other jobs called the site every minute with nothing to do.
- [x] `20261226051000_lighter_background_jobs.sql`: six frequent jobs ask the database first (`private.cron_has_work`) and still run in full twice an hour; two small indexes for the Parallel spend sums; the PFIE history ingest compares each distinct observation once and writes an audit row only when it changed something. Test: `supabase/tests/lighter_background_jobs.sql`.
- [x] Matches more than a day old with open picks are looked up every 35 minutes, not nonstop (`olderOpenPicksDue`). A run started by hand still looks at them at once.
- [x] To undo: point the six jobs back at `public.invoke_cron(<path>[, <timeout>])`; the paths are in the migration.
- [x] Release: migration applied and jobs checked on 26 December.
- [x] `20261226213000_market_price_retention.sql`: raw Polymarket readings are kept for seven days (the newest of each outcome always stays), cleared nightly from 30 December; one duplicate index dropped. Test: `supabase/tests/market_price_retention.sql`.
- [x] `20261226214500_market_price_repeats.sql`: from 30 December a Polymarket reading with the same prices as the last one updates that row instead of adding one. Test: `supabase/tests/market_price_repeats.sql`.
- [x] `20261226215500_market_price_compact.sql`: one compacting of that table on 6 January at 04:22 SAST, so the freed space counts towards the 500 MB limit.
- [x] Member pages: the sign-in service repeating itself no longer reloads the whole page (`src/lib/session-repeats.ts`), and parts of a page asking the same thing at the same moment share one request (`src/lib/shared-read.ts`). Nothing personal is kept or shared between members.
- [x] The fixture ticker asks for matches only where it shows (phones and tablets), and the notifications, prices and homepage match timers wait while the tab is hidden.
