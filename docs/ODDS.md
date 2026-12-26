# Odds

Puntr sets the odds of every football pick (owner, 23 Dec 2026). Members never type odds.

1. **Polymarket** sets a market when its price is good enough: under an hour old, a gap of at most 6 points between
   buyers and sellers, at least US$10 waiting on each side, and home, draw and away adding up to 94 to 106%.
2. **Puntr's own odds** cover everything else: ratings from past results, a chance for every score from 0-0 to 10-10,
   and every market worked out from those scores. The **Betway Premiership always uses Puntr's own odds**.
3. **A bookmaker slip photo** Puntr reads itself. Its odds count when they are at most 15% above Puntr's; otherwise
   the pick takes Puntr's odds. Typed and pasted slips always take Puntr's odds.

Stacked Picks read the same score chances, so their price fits the single prices and allows for outcomes that affect
each other. A stacked pick has no slip odds.

| Part                  | Where                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| Model, prices, rules  | `src/lib/odds/engine` (`scorelines.ts`, `pricing.ts`, tests in `engine.test.ts`)                     |
| Job, every 15 minutes | `/api/cron/price-fixtures`, `job.server.ts`; writes `odds_ratings` and `fixture_odds`                |
| What screens read     | `fixture_prices()` through `src/lib/odds/prices.ts`                                                  |
| What locks a pick     | `private.lock_prediction`; `private.publish_slip` for slips; `compute_stacked_pick_price` for stacks |
| Slip readings         | `slip_readings` (no text, no personal details); one published slip per reading                       |
| Database tests        | `supabase/tests/puntr_odds.sql`                                                                      |

A Polymarket price older than two hours stops counting and Puntr's own price takes over. A match with no price takes no
pick (`no_price`). `predictions.reference_odds` holds Puntr's price and `odds_source` says `market`, `puntr` or `slip`.

**Backtest (2,360 matches the model had not seen; lower is better):** result 0.9817 against 1.0244 for the earlier model,
over/under 2.5 goals 0.6703 against 0.6732, both teams to score 0.6792 against 0.6914.

**Clubs with few results.** Puntr holds 6 Scottish and 9 Belgian top-flight results (24 Dec 2026), so league tables fill
in the matches it has no result for, at 0.55 of a real result. Measured on 1,391 matches with that league's results
removed: 1.0815 with nothing, 1.0243 with the table, 1.0124 with full results. A club with neither is treated as a
lower-division cup side. The job reports such matches as `thin`; if a top-flight club appears there, its spelling needs
adding to `SAME_CLUB` in `scorelines.ts`.

## Bookmaker prices on match cards (an ad, not Puntr's odds)

Owner, 26 Dec 2026: "Turn on 1xbet odds now" and "ensure that we don't exceed the free tier limits". A "Bookmakers" part
under each upcoming football match shows a live partner's match-result prices, linked with Puntr's own tracking link.
Picks never use them. Pro members, members on a break and anyone who hasn't confirmed 18+ don't see them. Admins always see them, Pro or not, to check the live site.

| Part         | Where                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| Job          | `/api/cron/sync-odds-api` at 07:15, 12:15 and 17:15; `src/lib/odds/odds-api.ts` (The Odds API, 1xBet)          |
| Stored in    | `market_odds` (closed to members, kept 14 days)                                                                |
| Members read | `/api/bookmaker-prices`, kept by the CDN for 10 minutes, so the database answers once for everyone. No polling |
| Card         | `src/components/odds/bookmaker-panel.tsx`; bookmakers and their order in `CARD_BOOKMAKERS`                     |
| Off switch   | Admin > Bookmaker compliance (row not enabled) or Admin > Affiliates (partner paused)                          |

**Free plan: 500 credits a month, 1 credit a league per read.** A run first asks how many credits are left (free) and
doesn't start without an answer. Each read claims its credit in `odds_api_claim()`: 14 a day at most, 434 in 31 days.
Reading stops at 50 credits left. Leagues with a match in the next 36 hours are read, the nearest kick-off first.

**Freshness.** A price disappears six hours after it was read, in the database and on an open page. Between about 23:15
and 07:15 cards show links without prices. The Betway Premiership isn't on The Odds API, so it always shows a link.

**10bet** shows once it is live in Admin > Affiliates, as a link. Its website may not be read without its written
consent (its terms, clause 9), so `10bet.co.za` stays switched off in the register. With that consent on file and the row
approved, the existing website job (`/api/cron/sync-odds`, Parallel) can read it. Its adapter must first be checked for
decimal or profit odds.

**Limits.** A doctored slip photo can gain at most 15%. Exact scores are not a market yet: add them here once the owner
confirms the market exists. Adding a sport needs its own prices first.
