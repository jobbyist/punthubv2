# Legal alignment

Rule (also in `CLAUDE.md`): every PR that changes what Puntr collects, stores, shows, sends or promises updates the
legal pages in the same PR. The owner and counsel approve afterwards, so each change is logged in
`docs/legal-changelog.md`.

## Which page covers what

| Feature or change | Terms | Privacy | Privacy choices (cookies) | Other |
|---|---|---|---|---|
| New sign-in method, provider or password rule | §3 | §3 How you sign in, §6 processors, data table | Essential list if storage changes | `docs/auth-email.md` |
| Two-factor, email confirmation | §3 | §3, data table (security) | | |
| Betting slips (upload, OCR, AI reading, slip images) | §6 Betting slips | Data table "Betting slips", §6 processors (Gemini fallback) | | `docs/BETTING_SLIPS.md` |
| Live scores (display-only scores for matches in play; ESPN primary, API-Sports secondary and off) | None (on-screen "live, unofficial" disclaimer only) | None (no personal data; feed requests carry a league and a date) | None | `docs/legal-changelog.md` (13 Dec 2026) `[attorney review]` |
| Public fixture page (/match/:id for signed-out visitors: fixture details and aggregate human Match result percentages from 5 picks) | None | None (aggregate counts only, no usernames; nothing collected from visitors) | None | `docs/legal-changelog.md` (18 Dec 2026, Job 7) `[attorney review]` |
| PUNTR MODEL / PFIE match intelligence | None | PFIE learning row (public 1X2 picks aggregated only after current-version explicit consent; no identifiers or private picks in model snapshots); PUNT AI shared write-ups/PuntPicks research are source-cited and not chat content | None | `docs/legal-changelog.md` (20 Dec 2026); consent notice version `2026-12-20-pfie-match-model` `[attorney review]` |
| Mini-League share cards (invite and weekly standings image, drawn on-device, shared through the phone's share sheet) | None | None (no upload; usernames of the top 3 appear on the image the member chooses to share) | None | `docs/legal-changelog.md` (15 Dec 2026, addendum 3) `[attorney review]` |
| Optional live goal and full-time alerts (opt-in push, off by default, 6 a day) | None | `/privacy` (Live goal and full-time alerts row) | None | `docs/legal-changelog.md` (13 Dec 2026) `[attorney review]` |
| PuntPicks (PUNT AI drafts picks; runs, drafts, assisted tag; Parallel research for Deep) | PUNT AI clause (PuntPicks paragraph) | PUNT AI data section (runs, drafts, shared research) | None (no new cookie or tracker) | `/refunds` (credits on delivery); `docs/PARALLEL_ARCHITECTURE.md` (parallel-picks family) |
| Public leagues (PSL Season League; ranked table readable by signed-out visitors) and free PSL PUNT AI previews | Mini-Leagues clause (public leagues), PUNT AI clause (free PSL previews) | Data table row "Public leagues" | None | `docs/legal-changelog.md` (19 Dec 2026) `[attorney review]` |
| Captains deleting a private Mini-League (closed at once, members told in the app, kept 30 days for a restore, then erased) | Mini-Leagues clause (deleting a private league) | Data table row "Mini-Leagues" (retention) | None | `docs/legal-changelog.md` (25 Dec 2026, delete a league) `[attorney review]` |
| Simple score Mini-Leagues (score guesses per match, league-only, editable until kick-off, shown to the league after kick-off) | Mini-Leagues clause (Simple score leagues) | Data table row "Simple score league guesses"; data export | None | `docs/legal-changelog.md` (19 Dec 2026, Simple score) `[attorney review]` |
| PSL hub league logo, third-party PSL headlines (headline, site, date, link only) and league statistics (attack and defence, top scorers, awards, past champions) | §13 Intellectual Property, "League logos, headlines and statistics" paragraph | None (no member data; the headline job sends only a fixed search to the research provider) | None | `docs/legal-changelog.md` (19 Dec 2026) `[attorney review]` |
| Fantasy Arena (daily rounds, sprints, cups, Arena Points, head to heads in a Mini-League, corrections, reports) | §4 Fantasy Arena paragraph | Data table row "Fantasy Arena"; data export | None | `docs/legal-changelog.md` (24 to 28 Dec 2026) `[attorney review]` |
| Story Mode and Face-Off (credits, free entries, returned entries, quick lines) | §4 Story Mode and Face-Off paragraphs, §10 monthly credits | Data table row "Fantasy Arena"; data export | None | `/refunds` "Credits used in Fantasy Arena"; `docs/legal-changelog.md` (28 Dec 2026) `[attorney review]` |
| Trading cards (unlocked with Arena Points; 5% boost in daily rounds; shown on profiles) | §4 Trading cards paragraph | Data table row "Fantasy Arena"; data export | None | `docs/legal-changelog.md` (28 Dec 2026) `[attorney review]` |
| Direct messages (opt-in, reports, blocks, automatic pause, 90-day deletion) | §14 Messages paragraph | Data table row "Direct messages"; data export | None | `docs/legal-changelog.md` (25 and 28 Dec 2026) `[attorney review]` |
| PUNT AI preview of a match inside a duel | §6 Community Duels, §10 PUNT AI | PUNT AI data section | None | `docs/legal-changelog.md` (28 Dec 2026) |
| New data field on a profile or table | | Data table in §2 | | `docs/privacy/README.md` data map |
| New processor or third-party service | §5 payment processing | §6 processors and payment data table | Cookies if it sets any | PayFast by Network current; Ozow planned, not integrated |
| New cookie, localStorage or sessionStorage key | | §10 | Essential or optional list | `docs/legal-alignment.md` storage list |
| Emails, WhatsApp or SMS the platform sends | | §4 marketing | | `docs/launch-notify.md` |
| New-account support notification | | §2 internal signup notifications | | Supabase Auth trigger → `email_outbox` → Resend → `support@puntr.co.za` |
| Picks, grading, corrections, hiding | §9 | §5 public record | | `/how-it-works#grading` |
| Invites and referrals | §7 | Data table (invites) | | `docs/growth.md` |
| Sign-up attribution (campaign tags, short links, device type) | | Data table "Campaign attribution for new accounts" | `puntr:touch` (sessionStorage) | `docs/legal-changelog.md` 18 Dec 2026; `signup_attribution`, `/go/CODE` |
| Human-only measurement (WAP, activation, retention, daily funnel snapshots; admin only) | None | None (derived from data already held; closest cover is the legitimate-interest row on measuring campaigns) | None | `docs/legal-changelog.md` 18 Dec 2026 `[attorney review]` |
| Brand Ambassador applications | | Data table (applications), §6 processors (Resend/Supabase) | | `partners@puntr.co.za` via Resend |
| Points, rewards, prizes | §6, §8 | | | |
| Tipster Support (unlock, support plans, copied picks, notes) | §6 Tipster Support | Data table "Tipster Support" | | `docs/tipster-support.md` |
| Pay-As-You-Go, Puntr Pro, Annual Pass and any payment | §5 and §10 | Payment data table and §6 processors | | `/refunds`, `/pricing`, PayFast by Network |
| Partner links, ads | §5 | §10 | Affiliate tracking switch | `/affiliate-disclosure` |

## Browser storage in use (keep `/cookies` in step)

- Cookies: `puntr_consent` (180 days), `puntr_lang` (1 year).
- localStorage: Supabase session (`sb-…-auth-token`), `puntr:ref`, `puntr:pending-picks` (24 hours or kick-off), `puntr:security-prompt` (3-day snooze).
- sessionStorage: `puntr:claim:<user id>`.
- The full list, item by item, is on `/cookies` (checked against the code on 26 Dec 2026).
- Optional, behind consent: analytics events and affiliate click tracking.

## Processors and recipients

Supabase (database, sign-in, Realtime to admins; Ireland), Vercel (hosting), Resend via the Lovable email gateway (transactional email and partner application delivery), PayFast by Network (current payment processor; South Africa), and Google only when a member chooses Google sign-in. Ozow is planned but not yet integrated.way
(email), Google (only when a member chooses Google sign-in), API-Sports (fixtures and results; no personal data).
X/Twitter sign-in is **not** enabled (decision, 29 October 2026).

- Partner dashboard (`/partner`), match-data authorisation register and quarantine: `/privacy` (business partners paragraph). Intelligence distribution rights not established `[attorney review]`.
