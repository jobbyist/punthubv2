# Media kit: minimum instrumentation plan (PROPOSED, awaiting owner approval)

From the read-only audience audit of 4 December 2026. Nothing below is implemented.

| # | Change | Where | Schema change |
| - | ------ | ----- | ------------- |
| 1 | Keep the partner id on bookmaker clicks: record profile CTA clicks through `recordAdEvent` with placement `bookmaker-profile` | `bookmaker-detail.tsx` | No |
| 2 | Record 50%-visible impressions for the homepage banner, directory cards and profile CTA | `affiliate.tsx`, `ads-provider.tsx`, `bookmaker-detail.tsx` | No |
| 3 | Add a non-identifying session key, host environment and bot flag to ad events; skip synthetic QA and internal devices | `record_ad_event`, `affiliate_ad_events` | Yes |
| 4 | Operator report (directory impressions, profile views, clicks, CTR) by SAST day, with CSV export | new admin RPC, Affiliates tab | Yes (function) |
| 5 | Exclude AI and admin accounts from `admin_analytics`; review `founding_spots_taken` (owner decision) | SQL functions | Yes (functions) |
| 6 | Stop the second onboarding write through `log_campaign_event_v2`, or de-duplicate in reporting; check the Campaigns tab first | `analytics.ts` | No |
| 7 | Record sign-up completion server-side for accurate registration attribution, honouring consent | auth flow | Possibly |

Requirements for the release: update `/privacy`, `/cookies`, notice version and `docs/legal-changelog.md`; counsel to review bundled consent on the banner and use of aggregates in advertiser reporting. `[attorney review]`

Operator-side (later): click id pass-through, registration and CPA postbacks or monthly aggregates. No personal information in partner links.

Publish figures only after 30 complete days of clean data.
