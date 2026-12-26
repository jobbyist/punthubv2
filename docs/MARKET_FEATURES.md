# Market Moves, Beat the market and Puntr v the market

Three features that read the Polymarket prices Puntr already collects for its odds (owner approved the plan and screens,
26 Dec 2026). They add no data source and no paid service. **None of them trades, places orders, holds a wallet or
takes a stake**, and Terms section 15 depends on that.

| Feature            | Page                  | Switch               | What it does                                                                |
| ------------------ | --------------------- | -------------------- | --------------------------------------------------------------------------- |
| Market Moves       | `/market-moves`       | `market_moves_state` | How each match's chances have shifted, next to Puntr's model; alerts        |
| Beat the market    | `/beat-the-market`    | `beat_market_state`  | Did the chance for your pick go up between locking it and kick-off?         |
| Puntr v the market | `/puntr-v-the-market` | `market_week_state`  | Every week: the market, Puntr's model and the community on the same matches |

Each switch is `off`, `admins` or `on`, in Admin > Market features. The database checks it in every function, so the
screens only choose what to draw.

## Rules

- **A price point** is stored only when two checks in a row sit at least half a point from the last stored one, on the
  same side. The first point is where prices opened. A shift is listed from 2 points.
- **Alerts**: 2, 3 or 5 points, for followed teams or every match. At most three a day, none in quiet hours, on a break,
  or in the last 15 minutes. Sent through the notification engine (category `matchday`).
- **A call** is a soccer pick whose odds came from the market, compared with the market's last price in the hour before
  kick-off. Points are the change in chance. The final score plays no part. Picks count from the day the feature first
  opens to everyone.
- **The board** is monthly, needs five calls and ranks by average. The members' board opens once five members qualify.
  AI tipsters have their own list and never take a member's place.
- **The week** runs Tuesday to Monday. A match counts when it finished, had a market price in the hour before kick-off
  and at least one community pick. A community level at the top has no call. Fewer than five matches is no story.
- The community is always shown as members and AI tipsters, counted apart.
- Polymarket's logo is shown with its prices, except on Puntr v the market, where it is named in text only: that series
  may carry a sponsor (`market_week_sponsor`), and Polymarket is not one. A bookmaker can't sponsor it.
- No bookmaker banner is shown on these three pages, so nobody reads one as their sponsor.
- `market_pro_required` makes alerts and the breakdown Pro only. It is off, and turning it on is the owner's decision.

## Load

Everything here is built to stay light on the database.

- Prices are stored on change, not on every check. There is no new price job: `priceFixtures()` calls `market_tick` once
  at the end of its own run, and a failure there never touches the odds.
- What is the same for every reader comes from `/api/market`, one copy kept by the CDN (2 to 10 minutes). Only a
  member's own rows and an admin's preview ask the database.
- The menu asks which features are open only when it opens. Nothing polls.
- `market_close_week` also clears price points 60 days after kick-off and alert records after 30 days.

## Where things are

| Part                  | Where                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Database              | `supabase/migrations/20261229060000_market_features.sql`, tests in `supabase/tests/market_features.sql`                  |
| Rules for the screens | `src/lib/market` (`moves.ts`, `beat.ts`, `week.ts`, `share.ts`)                                                          |
| Screens               | `src/components/market`, the three routes, `market` namespace in en-ZA and af                                            |
| Weekly story          | `/api/cron/market-week`, Tuesdays 09:00 SAST: `week-article.ts` writes a Newsroom **draft** from the numbers, with no AI |

Member data (alert choices, alerts sent, calls) is in the data export and deleted with the account.
