# Bookmaker campaign attribution and reporting: proposed plan (prompt 4)

4 December 2026. **For review. Nothing in this plan is built yet.**

## 1. What exists today

| Piece | State |
|---|---|
| `affiliate_ad_events` + `record_ad_event` | Impression, click, dismiss by partner, creative, placement. Consent-gated, no visitor id, 90-day retention. Live partners only |
| `campaign_events` + `log_application_event` | Consented first-party events with random visitor id, session id, user id when signed in, five UTM fields. 14 months |
| `src/lib/campaign.ts` | UTM kept per browser tab, last click wins |
| `marketing_campaigns`, `marketing_campaign_metrics`, `marketing_links` | Puntr's own marketing; admin-only RLS. No partner column. Metrics are typed in by hand. No code found that increments link clicks |
| Admin > Marketing > Measurement | UTM builder and a 30-day summary built in the browser from at most 5 000 events |
| `affiliate_partners`, `affiliate_creatives` | Operator registry and approved creatives |

Queried 4 December: the ad ledger holds interstitial (79 impressions, 71 dismissals), teams-grid (14), bookmakers-list (7), newsroom (3) impressions and 1 homepage click. `signup_completed`: 14 events, 4 with UTM, 6 with a user id. These counts are not filtered for internal traffic.

## 2. Coverage against the brief

| Requirement | Today | Needed |
|---|---|---|
| Directory impressions, profile views | List units only; profile views only as page views | `directory` and `profile` impressions in the ledger |
| Featured and sponsored placements, sponsored content | Products not built | Placement ids when built |
| Banner impressions | Missing on the home banner | Add |
| Outbound clicks | Ad units yes; profile sign-up box only as an app event | Record both in the ledger |
| Unique outbound visitors | Not possible | Visitor key (decision 1) |
| Duplicate protection, bot filtering | Flood cap only | Idempotency key, server-side user-agent check (not stored) |
| Registration attribution, first and last touch, window | Tab-only last touch | Consented first/last touch, stored at sign-up |
| Operator-confirmed conversions | None | Import table |
| PDF/CSV monthly reports | None | Build |
| Admin audit log | No audit table found | Build |

## 3. Proposed design (extends existing tables)

1. `marketing_campaigns`: add `partner_id` (null = Puntr's own) and `code` (unique, used as `utm_campaign`). No second campaign table.
2. `affiliate_ad_events`: add `campaign_id`, `event_key` (unique), `visitor_day` (hash of the consent id, partner and Johannesburg date). Placements stay as text ids; sold bookings get a `partner_placements` table (partner, campaign, placement, start, end).
3. `partner_daily_stats`: daily rollup by Johannesburg date, partner, campaign, placement: impressions, clicks, unique clicks. No identifiers, so it can be kept after raw rows are purged.
4. `signup_attribution`: one row per user: first and last touch (UTM, campaign, time). Written only with Analytics consent. Admin reads aggregates only; deleted with the account.
5. `partner_conversions`: operator-supplied totals (period, campaign or sub-ID, registrations, qualified, revenue share amount, source file, who imported). Always labelled "Operator-confirmed". Never derived from clicks.
6. `admin_audit_log`: actor, action, partner, time for imports, exports, report generation and campaign changes.
7. Reports: one function that requires a `partner_id` and returns only that operator's rows. Admin generates and sends PDF/CSV. No operator logins at this stage, so no external access to isolate. A monthly job on the 1st creates drafts; nothing is emailed automatically.
8. Dashboard: new "Partners" section in the existing Marketing tab, in its own component. Filters: operator, campaign, placement, date. CTR = clicks / impressions; shown as "n/a" with no impressions. Registration counts under 5 are shown as "fewer than 5" in operator reports.

Two labels on every figure: **Puntr-measured** (consenting browsers only) or **Operator-confirmed**.

## 4. Depends on the operator

- Sub-IDs: only through separate partner-issued links per campaign. Puntr never edits a partner link (Hollywoodbets terms).
- Postbacks or webhooks: per-user click ids are **not** proposed. They would send an identifier to the operator and need a separate privacy review.
- Registration, qualified customer and revenue data: operator export or aggregate feed.
- No rewards for registering through a partner link.

## 5. Migrations and risks

| Risk | Mitigation |
|---|---|
| `visitor_day` changes the "no device id" statement on `/privacy` and `/cookies` | Same-PR legal update, new notice version, daily rotation |
| Persisting first touch is new storage | Only after Analytics consent; clear on withdrawal; legal update |
| Changing `record_ad_event` can break live ads | Add parameters in a new function; keep the old signature |
| 90-day raw retention versus monthly and yearly reporting | Rollup without identifiers |
| Consent means undercounting | State it in every report |
| Internal and test traffic inflating figures | Exclude synthetic QA; flag admin sessions; report from a stated start date |
| New dependency for PDF (`pdf-lib`) | Server-side only |

Migrations: additive only (new columns nullable, new tables with RLS, no deletes). Existing rows stay valid. Rollback: hide the section; old function remains.

## 6. Build order and acceptance

1. Migrations, new ledger function, missing impressions and profile clicks (covers the pending instrumentation task).
2. Attribution capture and `signup_attribution`.
3. Partners dashboard, rollup, audit log.
4. PDF/CSV, monthly drafts, conversion import.

Tests use a test operator flagged as test and excluded from live totals: impression and click counts, duplicate rejection, UTM and sign-up attribution, window expiry, no cross-operator rows, report totals equal ledger totals, PDF/CSV open correctly, phone and desktop layout.

## 7. Decisions needed

1. Daily rotating visitor key for unique clicks? (Recommended.)
2. Attribution window: 30 days for first and last touch? (Recommended, configurable.)
3. Reports sent by an admin, no operator logins? (Recommended.)
4. Add `pdf-lib`?
