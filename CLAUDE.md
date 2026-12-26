# Puntr: rules for every task

Repo: jobbyist/punthubv2. TanStack Start + Vite (React 19, Tailwind v4, shadcn/ui), built in Lovable, deployed to Vercel (project "punthubv2", domain puntr.co.za). Backend: Supabase. Puntr launched on Tuesday 1 December 2026. Founding Member sign-ups (first 100) ran from 2 November and are closed (owner decision, 13 Dec 2026): never invite visitors to become a Founding Member, claim a spot or join early access, and `/founding` redirects home. Existing Founding Members keep their numbered badges, credits and benefits. The paid pass is called "Annual Pass" (claim on `/pricing#annual-pass`). `LAUNCH_DATE` (default 2026-12-01) drives `/roadmap`; `FOUNDING_OPEN_DATE` (default 2026-11-02) drives the early-access email waves.

## Project Rules (primary guardrail)

- Before planning or building any task, read every active rule in Admin > Project Rules (`project_rules` table, `active = true`). Where a request conflicts with a rule, stop and ask the owner. Rules marked `guardrail` are never worked around. Add each new owner rule there as well as here (owner, 19 Dec 2026).
- Every AI feature pays for itself (owner rule, 24 Dec 2026): a feature that uses paid AI or data, or changes what Puntr Pro includes, goes through the platform economics first (real cost at a weak rand, price in credits, what it takes from the Pro allowance). Limits are enforced on the server from one shared allowance, never a separate cap per feature. At the limit, offer Pay-As-You-Go credits in the same place, price shown, no pressure.
- Show the owner the relevant designs and wait for approval before building them (owner rule, 24 Dec 2026).
- PUNT AI feature guide (owner rule, 24 Dec 2026): every PUNT AI release updates the versioned PDF guide in the same release and files it in Admin > Internal documents, earlier versions kept. Never commit the PDF: this repository is public. Add the edition as a row in `internal_guides` (slug `PUNT_AI_Feature_Guide`, never through a migration file): the server draws and files the PDF.
- Every Puntr file is kept in Admin (owner rule, 26 Dec 2026: "make sure all Puntr designs, documents, plans, audio and video files are uploaded to admin"). When a design, document, plan, picture, audio or video file is finished or changes status, file a copy in Admin > Platform > Internal documents in the same task. That page is private, admins only. Never file it in this repository or in a public bucket, because both are public. How to name and split files: `docs/ADMIN_PORTAL.md`, "Internal documents library". Leave out passwords, keys, bank and ID numbers, legal advice and members' personal details.
- Fantasy Arena Story Mode comics always carry the official Puntr logo (owner rule, 26 Dec 2026): "all Fantasy Arena Story Mode comics must have the official Puntr logo". This includes covers, pages, the print edition and share pictures.
- The community split counts members and Puntr's AI tipsters and always shows how many came from each (owner rule, 24 Dec 2026). AI picks stay off member leaderboards.
- Track every task in Admin > Platform Updates and keep `mvp.md` in step.
- Design for the whole platform (owner rule, 23 Dec 2026): plan every feature or screen against everything Puntr already does, so related features appear where members need them and the experience is one cohesive whole.

## Stack

- File routes live in `src/routes`. `src/routeTree.gen.ts` is generated: never edit it by hand.
- Server logic uses `createServerFn` or server routes. Authenticated server functions use the `requireSupabaseAuth` middleware in `src/integrations/supabase/auth-middleware.ts`.
- Admin and cron work uses `src/integrations/supabase/client.server.ts` (service role, server-only).
- Do not edit the auto-generated files in `src/integrations/supabase` except `types.ts` after a schema change.

## Lovable sync

- Never force-push, rebase, amend or squash pushed commits.
- All launch work happens on one branch, `mvp/launch`. Push after each task so Vercel builds a preview. `main` stays buildable.

## Database

- Every schema change is a new SQL file in `supabase/migrations` named `<UTC timestamp>_<slug>.sql`.
- RLS on every table. Regenerate `src/integrations/supabase/types.ts` after applying.

## Brand

- Montserrat (display, 700-800) + Inter (body). Ink #0D0D0D, primary green #16A34A (hover #1E9752), white background, 8px spacing grid.
- Rounded corners everywhere (owner rule, 19 Dec 2026: "Always use rounded corners as a design rule going forward"). Use the radius tokens (`rounded-lg`, `rounded-xl`, `rounded-2xl`, `card-surface`); never `rounded-none` or a square card, panel, banner or button. A bordered box without its own radius gets `--radius-lg` from `src/styles.css`.
- Feature pages (PuntPicks, PuntPoints, PUNT AI, Mini-Leagues, Duels, Tipster Support and any new feature) open with `FeatureHero` (`src/components/feature/feature-hero.tsx`) carrying the feature's own logo (`FeatureLogo` family in `src/components/feature/feature-logo.tsx`, PUNT AI uses `PuntAiLogo`), so every feature page has the same branded look (owner rule, 19 Dec 2026).
- **The new look is Puntr's visual design system for every page (owner, 23 Dec 2026).** Boards: `docs/design/new-look`. Build from the shared parts, never a one-off style:
  - Page: `bg-surface` with white `bg-card` cards, corners from the radius tokens (18px base), almost no shadow or outline. One big plain headline per page (`PageHeading`, `FeatureHero`), sentence case, no all-caps labels, no text under 12px.
  - `stage` (in `src/styles.css`) is the dark panel for the one moment that matters on a page: a live match, a score, the footer, the bottom navigation. It flips the tokens inside it, so shared parts work on it. `volt` (bright green) is used only on a stage. `mint` means "this is about you". `sun` marks leagues.
  - Buttons are 44px or taller, full rounded corners, one main action per section. Phone panels are bottom sheets (`ui/drawer`).
  - Navigation reads from `src/lib/nav.ts` only (header, menu, bottom navigation, footer). Add a page there once.
- Use the tokens in `src/styles.css`. No colours outside them (club and partner colours excepted).
- One graphic, one place (owner rule, 23 Dec 2026): don't use the same visual graphic on two unrelated pages. Logos and club crests are exempt.
- Motion graphics are part of the design language (owner rule, 23 Dec 2026): new pages and components carry purposeful, high quality motion, and respect reduced-motion settings.
- Plain language (owner rule, 23 Dec 2026): no overly technical wording on member-facing pages. Everything must be quick to read and understand.

## Copy

- Never imply profit: no "earn more", "win money", "sure", "guaranteed", "value bet", "#1".
- Never say Mini-Leagues have "no prizes" or "no prize" in any copy or comms (owner rule, 19 Dec 2026): Mini-League members can win the monthly voucher giveaway (a R250 OTT, Takealot or Mr D voucher, the winner picks; rules at `/terms#giveaway`). Say "free to play" or "no entry fee and no money" instead. The PSL Season League does not count for the giveaway, so its copy claims nothing about it.
- Brand line: "Predict smarter. Prove it." Campaign line: "Predict what's next. Prove your worth." (the early-access line "Get in early. Become a founding member." is retired, 13 Dec 2026).
- Keep 18+ and the 0800 006 008 helpline on every page.

## Launch scope

- Football (soccer) only at launch: Betway Premiership/PSL, EPL, UCL and more leagues as their league IDs are set. Sports roadmap (owner, confirmed 13 Dec 2026; target windows, which can move): basketball and rugby 5 January to 1 February 2027, horse racing 2 to 29 March, combat sports (boxing, MMA) 4 to 31 May, athletics 6 July to 2 August, cricket 7 September to 4 October, tennis 9 November to 6 December. The single source is `src/lib/roadmap.ts`, shown at `/roadmap`. A sport is switched on with `SPORTS_ENABLED` (e.g. `soccer,rugby`) once its data provider and grading work; horse racing needs its own data model. `/roadmap` shows a sport as live only when it is switched on and has competitions in `src/lib/sports/competitions.ts`. Switching a sport on is a code change too: in the same PR, mark it active in the sidebar (`src/lib/mock-data.ts`) and the mobile menu sports list, and add its predictions filter. Until then no page may claim coverage of it. PUNT AI covers football only: in every sport release, ask the owner to approve the PUNT AI scope update (owner, 4 December 2026).
- No cash prizes. No odds comparison: a match card may show a live partner bookmaker's own prices in a part labelled "Ad" (owner, 26 Dec 2026: "Turn on 1xbet odds now"), never ranked, never called best or value, and never used for a pick. See `docs/ODDS.md`.
- Odds (owner rules, 23 Dec 2026; see `docs/ODDS.md`): Puntr sets the odds on every pick, single or stacked. Polymarket is the default where its price is good enough, Puntr's own odds cover everything else, and the Betway Premiership always uses Puntr's own odds. Members never type odds. Their own odds count only when Puntr reads them from a slip photo in the Betslip Converter, at most 15% above Puntr's. Exact scores wait for the owner to confirm the market exists.
- Referrals have two separate parts (owner decision, 28 Nov 2026). (1) Invite PuntPoints: when a friend joins and posts a first pick, both earn PuntPoints, never cash. (2) Recurring Pro commission: members who refer a new paying Puntr Pro subscriber can earn 10–30% recurring commission on that subscription's revenue, under the referral programme terms. Commission is paid only on Pro subscription revenue, never on bets, bookmaker deposits, stakes or winnings, and never for a free sign-up. The page copy (`/referrals`, About, Pricing, Roadmap, Terms and Affiliate disclosure) already says this. Do not invent tiers, thresholds or payout dates: they come from the approved programme agreement, which is still pending. Never describe referral rewards as "no cash" without this distinction. Keep it out of partner (bookmaker) links, because bookmaker partners forbid incentivised sign-ups.
- Rewards: PuntPoints are a loyalty scheme redeemable only for vouchers, sponsored rewards and perks, never cash (owner decision, 29 Oct 2026). Betting vouchers are offered at launch: the owner switched `betting_vouchers_enabled` on in the live database on 29 Oct 2026 and is responsible for counsel's sign-off and a licensed partner's written agreement to fund them before any betting voucher is added to the catalogue (the switch alone lists nothing). They are a gambling promotion (labelled "Ad", 18+, "T&Cs apply", 0800 006 008, shown only to eligible members). Rewards are funded by sponsors, not by Puntr, unless the owner says otherwise.
- Payments: PayFast Pay-As-You-Go credit packs, monthly Puntr Pro and the Annual Pass are on sale, and credits and Pro features work from 4 December 2026 (owner decision, 4 December 2026; brought forward from 14 December). Never sell a benefit that isn't built. PUNT AI was switched on by the owner on 4 December 2026 (Admin > PUNT AI is the off switch); storing its chats is a condition of using it, accepted on first use (owner, 4 December 2026). PayFast notifications sign every posted field including empty ones (`pfItnSignature`); checkout signatures skip empty fields. Annual Pass hosted-link payments are confirmed by an admin in the Annual Pass tab, not automatically.

## Affiliates

- Links and creatives only for partners in the `affiliate_partners` registry with status 'live'. The registry is managed in the admin Affiliates tab (statuses: applied, info_requested, approved, live, paused, declined, terminated). As of 11 Nov 2026: Hollywoodbets (questionnaire due 20 Nov) and Yesplay.bet (approved); Supabets and Playbet pending. None is live yet.
- Partner terms to respect (Hollywoodbets): use only partner-issued links and approved creatives, never alter them; no marketing email/SMS about the partner without prior written consent; no incentivising sign-ups (no PuntPoints or rewards for registering through a partner link); no brand bidding or partner names in meta keywords; South Africa only.
- A bookmaker goes live only with a recorded provincial licence check.
- Every gambling creative is labelled "Ad" and carries 18+, "T&Cs apply" and 0800 006 008.
- Bookmaker ads feature prominently for every member without Pro (owner, 26 Dec 2026). Admin accounts always see them, with or without Pro, so the owner can check the live site; an admin's views and clicks are never counted. Spots and rules live in `src/lib/ads.ts`: live partners take equal turns; full-screen ads and the spots in `APPROVED_ONLY_SPOTS` show only wording or artwork the bookmaker approved, shown whole and unaltered; 1xBet stays off those spots (`HELD_PARTNERS`) until the owner says otherwise. None in Fantasy Arena, and no extra ones on Newsroom, league table, team or league pages, which are for Google ads.
- Write "10bet" (its brand rule), never "10Bet" or "10BET".
- No affiliate units for users who aren't 18+ attested or who are on a break.

## Privacy (POPIA)

- Collect the least. No tracker or non-essential cookie before consent.
- Never put personal information in a partner link.
- Never send personal data to Firecrawl, Gemini or any AI service.
- Record consent in `consent_records`.
- Never claim in the product or the policies something the product doesn't do.

## Language

- Every user-facing string goes through the i18n keys from P5. SA English spelling.
- STRICT: a member must never see a raw translation key (owner, 5 December 2026; it has happened repeatedly). (1) Add the key to `en-ZA` and `af` in the same commit as the code that uses it. (2) When you rename or remove a key, search every use of it, including keys built from templates (`t(`x.${name}`)`). (3) A list of keys used through a template lives in one exported constant with a test that checks every entry has copy (see `src/lib/plan-catalog.test.ts`); never copy the list into a second component. (4) Plan features and prices render only from `src/lib/plan-catalog.ts`. (5) `src/lib/translation-keys.test.ts` must pass; never weaken it.
- Rand amounts through `money()` and odds through `odds()` from `src/lib/format.ts`.
- The responsible-gambling message only through `<RgNotice />`.

## Releases are announced

- Every new feature or platform update that matters to members ships with (1) a pop-up notification (`notifications.popup_until`, inserted by the release migration or sent from Admin > Notifications) and (2) an email update (Admin > Emails, service update unless it is promotion). Show the owner a screenshot of every email, and get it approved, before it is sent.
- Images between paragraphs in emails (owner rule, 19 Dec 2026): every member email (release and service updates, campaigns, announcements, newsletters) carries images between its paragraphs to make it easier to read. In campaign and outbox email bodies, a paragraph that is only `![alt text](/newsroom/<file>.png)` (a puntr.co.za `.png` or `.jpg` path in `public/`; no WebP, which Outlook shows as broken) renders as a full-width image; write real alt text. Hand-built templates use the same `emailImage()` helper from `src/lib/email/founding-shared.ts`. Show the owner the screenshot with the images in place.
- A new system email gets a key in `src/lib/email/registry.ts` and passes `emailKey` when it sends, so Admin > Emails can manage it.

- Every release that sends members a service-update notification also gets a Newsroom article in the "Product development" category (`product`), with a cover image in `public/newsroom`, published with the release; the pop-up's "Take a look" button (`notifications.target_url`) links to it. Publishing creates its own bell notification: keep only the pop-up one (owner, 4 December 2026).

- Images between sections (owner rule, 19 Dec 2026): every Newsroom article written by hand or by a session (release notes, roundups, guides, campaign articles) carries images between its sections to make it easier to read, as well as its cover. Put a block that is only `![alt text](/newsroom/<file>.png)` (same-origin `.png`, `.jpg` or `.webp` in `public/newsroom`, 1200x630, square corners, 18+ line on any promotional image) after a section heading, roughly one per section, and write real alt text. Reusing an earlier release cover that still matches the copy is fine. `parseArticleBody` in `src/lib/newsroom-layout.ts` renders them. Section cards in the cover style are drawn by `scripts/newsroom-assets/section_card.py` from `specs.py` into `public/newsroom/sections` (every fact on a card comes from its article). Leave a blank line after each heading and around lists; the parser also copes with a heading written straight above its text and with `1.` numbered lists (19 Dec 2026). AI-written sports articles (owner, 19 Dec 2026: "add images too") get one card under each heading, at most four, from the fixed set in `public/newsroom/sections/auto` (`scripts/newsroom-assets/auto_specs.py`, chosen by `src/lib/content/images.ts`); those cards name only the competition and the kind of section, never a fact about a match, because the engine cannot draw an article's own card while it runs.

- Newsroom SEO (19 Dec 2026, `src/lib/newsroom-seo.ts`): the article page links the first mention of each team and competition to its Puntr page, adds NewsArticle data, related articles by shared tags, and `noindex` under 200 words (also left out of `/sitemap.xml`, `/news-sitemap.xml` keeps the last two days). Every article needs an SEO title up to 60 characters, a description of 70 to 160, 2 to 6 tags and at least 200 words; Admin > Newsroom shows the same "Search checks". Never change a published slug: the URL is what search engines index.

- After each major PUNT AI release, add a refreshed quality question set (new `release` value in `punt_ai_quality_checks`, by migration; owner, 5 December 2026). Before planning the next release, review the checked answers and notes from Admin > PUNT AI.

- NO PUNT INTENDED. magazine (owner, 19 Dec 2026): issues live in `npi_issues` and are managed in Admin > NO PUNT INTENDED (status Published + a future release time = scheduled). `src/content/npi` holds the seed copy and tests (every worked number is checked); `scripts/npi-assets/issues.py` draws the cover, share and section images into `public/npi`; `scripts/npi-assets/pdf.py` makes the print PDF. PDFs go only to the private `npi` bucket (email-gated, 10-minute signed links): never commit a PDF, because this repository is public. "Listen to this" plays `audio_url` (narration, planned with ElevenLabs) or the reader's device voice.

## Pages stay in step with releases

- Owner rule (25 Dec 2026): "update the How it works, the roadmap page and the homepage to align with recent & upcoming updates on Puntr". Every release that members can see updates all three in the same PR. What is new and what is coming live once, in `src/lib/puntr-updates.ts` (copy in the `updates` namespace, en-ZA and af): the homepage and `/roadmap` both read it, and dated items leave by themselves. A new tool also gets a `GUIDE_TOOLKIT` entry in `src/lib/puntr-guide.ts`; a changed rule, market or price also changes `howitworks.json`. List a feature as live only once it is, and as coming only when the owner has cleared it, with a date only when the date is confirmed.
- Owner rule (25 Dec 2026): "The Sports pages must also be updated when new league or sports coverage is added to Puntr". Adding a league: give it a phase in `SOCCER_PHASE` and a line in `COMPETITION_ADDED_ON` (`src/lib/sports/coverage.ts`), which puts it on `/sports/soccer` with a "New" label, then add it to `puntr-updates.ts` and check the "more than 25 leagues and cups" line on the homepage, How it works and `/roadmap`. Adding a sport: update its `/sports/<sport>` page, the club strip (`MARQUEE_BADGE_TEAMS`) and the homepage sample matches in the same PR. Sports pages never carry their own dates: they read the window from `src/lib/roadmap.ts`.
- Show the owner phone and desktop pictures of these pages before they go live.

## Legal pages stay aligned

- With every PR that changes what the platform collects, stores, shows, sends or promises, update the legal copy in the same PR: `/terms`, `/privacy`, `/cookies` (Privacy choices), `/affiliate-disclosure` and `/refunds`, plus the Supabase `notice_versions` rows (new version, new migration) and "Last updated". The attorney approves retroactively, so the PR must make the change easy to review.
- Add an entry to `docs/legal-changelog.md` (what changed, which pages, what counsel should look at). Mark anything uncertain `[attorney review]`. Never state something the product doesn't do, and never leave a claim the product no longer matches.
- Use `docs/legal-alignment.md` to find which page covers which feature. Say in the PR description what legal copy changed, or that nothing needed to.
- Do not enable a new sign-in provider, tracker, processor or paid product without saying so in the PR; the owner decides under their compliance policy.

## Before every commit

`bun run lint && bun run typecheck && bun run test && bun run build` must pass. Merging relies on these local checks, not GitHub Actions (owner decision, 4 December 2026): don't use or wait for GitHub Actions for code tasks. (`vite build` does not type-check: a missing import once shipped a site-wide 500.)
