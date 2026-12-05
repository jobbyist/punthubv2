# Scope: December engagement update (Task A) and 14 December release (Task B)

Scoped 5 December 2026. Status: awaiting owner approval. Mirrors Admin > Platform Updates.


## Owner approval, 5 December 2026

Waves and Pro limits approved; pack names Starter, Standard, Season; receipts to be backfilled for past paid orders. WhatsApp share card skipped. Auto top-up and the teaser video deferred to 18 December 2026, 11:00 SAST. NO PUNT INTENDED is the weekly evergreen series, Vol. 1 on 18 December 2026; this replaces the monthly plan below.

Update, 5 December (later): Betslip Builder starts 5 December 12:00 SAST; NO PUNT INTENDED teaser and landing page on 11 December 11:15 SAST; auto top-up switch-on check on 18 December 11:00 SAST.

## Task A

### A1 /tools refresh + Tools in the Discover dock menu
Update copy for the live converter and PUNT AI (drop v1.0), remove AI Edge Finder cards, add live CTAs, add Tools under Discover on the bottom bar. Rec: read live/price state from flags and credit_prices so copy cannot drift.

### A2 Context-aware and analytics-driven UI; Explore Matchday
Rename hero CTA to Explore Matchday. One rules registry on top of user-context deciding what shows or hides per segment (guest, new member, active, credit holder, low balance, Pro, on a break). Rec: server-side member signals, impression/click tracking per rule, never hide legal or safety content.

### A3 Tipster Support verification incl. labelled AI tipsters
Live check: enabled, 0 tipster profiles, AI accounts explicitly excluded. Run an end-to-end test; let AI qualify on the same streak, odds and window rules; no ID check for AI (operator-attested); AI label at point of support; AI earnings never reach a person. Legal copy update [attorney review].

### A4 /discover CTAs for signed-in members
Home, post-pick success, empty states, match room, wallet, profile, header and dock. One shared tracked component with a placement property.

### A5 Personalised match cards and engagement components
For-you match rail from team follows and history, resume-your-match, streak progress, post-pick next step, credit balance prompt. Rules-based on first-party data, frequency capped, suppressed for members on a break. Report what shipped and why.

### A6 PAYG auto top-up (PayFast tokenisation)
Opt-in with threshold, pack, monthly cap and cancel. subscription_type 2 token plus ad hoc charge, idempotent crediting, charge lock, pause after 2 failures, off during breaks or exclusion, notice for every charge. Owner: enable ad hoc payments in PayFast; sandbox test. Cards only. [attorney review]

### A7 Purchase notifications, PDF receipts, billing history
Confirmed: 4 Dec credit order is paid but grant_credit_purchase sends nothing. Transactional outbox from the ITN for credits, Pro, Annual Pass and auto top-up: email with branded PDF receipt (not a tax invoice, not VAT registered), bell and push. Billing history in Wallet and Account. Backfill past paid orders.

### A8 Wallet pack names and non-refundable notice
prices.credits key is missing from the wallet namespace. Starter (25 credits) R25, Standard (65) R60, Season (140) R120; internal ids unchanged. Non-refundable wording must keep statutory rights and match /refunds and /terms. [attorney review]

### A9 Analytics capture, admin surfacing, personalisation
Event inventory and coverage test, re-verify 4 Dec audit defects, admin funnel for new events. Personalise only within analytics and learning consent.

### A10 Quick top-up drawer and CTAs
One Vaul drawer with global trigger: wallet, PUNT AI, slip converter, write-ups, tipster stats, low balance. Pack pre-selected by shortfall; returns the member to where they were.

### A11 AI participant activity and 50/50 weekly leaderboard
Live: 0 AI match picks. Shared cached research per fixture via PUNT AI/Parallel with 2+ sources, staggered runs, daily caps, kill switch, inside the $50 synthetic cap. Always labelled; excluded from rewards and human metrics. Leaderboard shows equal numbers of human and AI rows.

### A12 Preferred bookmaker in Account and directory
Reuse user_preferences.preferred_bookmaker. Account selector, Set as preferred on listings, analytics events. Offshore stays marked; no incentive for choosing.

## Task B (due 14 December 2026, high priority)

### B1 Betslip Builder with PUNT AI slip analysis

> Built 5 December 2026. Opens 14 December 00:00 SAST. 4 PAYG credits (10 a day) or Pro (2 a day, 30 a month), 2 a minute, 20 attempts a day, 30 minute cache, charged only on success, analyses kept 90 days.
Vaul drawer builder; one-tap analysis (4 credits or Pro fair use): slip summary, per-pick confidence, correlation and risk notes, sources; labelled Ad units. Proposed limits: max 10 legs, 2 a minute, PAYG 10 a day, Pro 2 a day and 30 a month, charge only on success, cache 30 min. Puntr never places bets.

### B2 Shareable match pick card for WhatsApp status
Branded 1080x1920 image after posting a pick, native share sheet with download fallback, short link and QR to the match pick, link preview image. A web app cannot post to status directly. No profit claims; 18+ and helpline on card.

### B3 NO PUNT INTENDED [Vol. 1]: brand system, rollout, 2027 calendar, teaser
Monthly digital multi-format publication, last Friday of each month from 29 January 2027. By 14 Dec: wordmark and visual system, rollout strategy and 2027 editorial calendar (PDF), social teaser video, announcement on /tools and /roadmap. Reconcile with the weekly evergreen plan of 1 December.

## Delivery waves (proposed)
1. 5-6 Dec: A7, A8, A1, A4, A12
2. 6-8 Dec: A10, A2, A5, A9
3. 8-10 Dec: A3, A11
4. A6: build 9-11 Dec, switch on after the PayFast sandbox test
5. 10-13 Dec: B1, B2, B3 pack, /tools and /roadmap entries

## AI cost notes (internal ledger estimates, not provider invoices)
- Parallel chat medium about US$0.05 a call, chat low about US$0.01, search about US$0.001.
- B1 analysis: about US$0.06 (R1.11 to R1.32). 4 credits earn about R3.43 to R4.00 before payment fees.
- Pro worst case already exceeds R99: 300 slip reads at US$0.05 is about R278; 600 PUNT AI answers at US$0.01 about R111. Recommend one weighted monthly Pro AI allowance.
- A11 estimate: US$6 to US$9 a month.

## Legal check [attorney review]
A blanket non-refundable statement cannot override ECT Act section 44 (7-day cooling-off, subject to section 42(2) exclusions) or Consumer Protection Act rules on prepaid credits (section 63).
