# Engagement notifications (Job 9, Platform Updates 1190, 13 December 2026)

Goal: raise engagement with the features Puntr already has. No feature is sold that is not built. Nothing here was sent to members; the three emails are drafts and live alerts ship OFF.

## What already existed (audit)
- Email: `src/lib/email/registry.ts` (Admin > Emails: wording and provider per key), `email_outbox` (priority, `not_before`, claim and release without using an attempt), a shared `resend` quota (Puntr cap 99 a day, 3,000 a month) with Brevo overflow, onboarding automations (`first_pick` day 2, `follow_teams`, `your_record`...).
- In-app and push: `notifications` (+ `popup_until`, `target_url`), `notification_preferences` (in_app, push, email, categories, quiet hours), `enqueue_personalized_notification` (consent, preference, category and quiet-hours aware), `/api/cron/personalized-push`, `push_subscriptions`, consent purpose `push_notifications`.
- Live scores: `live_scores` poller every minute, kill switch, `liveStaleAlert` admin alert.

## Moments (`src/lib/engagement/moments.ts`)
| Moment | Trigger (data we hold) | Channels | Status |
|---|---|---|---|
| First pick | joined, profile done, no pick (day 2) | email, in-app | live (onboarding) |
| Pick lock reminder | open pick kicks off in ~60 min | push, in-app | later |
| Graded pick | verified result only | in-app, push | live |
| Goal / full time | ungraded pick or followed team, opt-in | push, in-app | **built, OFF** |
| PuntPicks drafts ready | drafts delivered | in-app, push | later |
| Streak at risk | active streak, no pick today | push, in-app | later |
| Weekly digest | Mondays | email (marketing opt-in) | **draft** |
| Lapsed | 21 days no pick, once | email (marketing opt-in) | **draft** |

High-frequency nudges use in-app and push; email only for weekly or milestone moments.

## Live goal and full-time alerts
- Opt-in: Account > Notifications, default off. Consent purpose `live_score_alerts` (`consent_records`, source `account`, notice `2026-12-13-live-alerts`) is recorded first; then `notification_preferences.live_score_alerts` turns on. Needs push on.
- Admin switch `live_score_settings.alerts_enabled` (Admin > System), starts OFF, needs live scores on.
- Job `runLiveAlerts` (`src/lib/live-scores/alerts.server.ts`) runs after each poll. First sight of a fixture only records state. One alert per goal (`live:goal:<fixture>:<score>`) and per full time. Cap 6 a day per member (SAST day). Members in quiet hours are skipped, not delayed. Only 18+ attested members not on a break. Matching: ungraded pick on the fixture, or followed team name equal to the fixture's home or away name.
- Wording (EN and AF, `account.liveAlerts.*`): "Goal (live, unofficial): ...", "Full time (live, unofficial)", with 18+ and 0800 006 008. Never says a pick won or lost; a test checks this. Grading, PFIE settlement and the pick log are untouched.

## Email limits (looked up 13 Dec 2026)
| | Resend Free | Brevo Free |
|---|---|---|
| Per day | 100 (UTC day) | 300 (resets daily, no roll-over) |
| Per month | 3,000 (sent and received, each recipient counts) | none stated |
| Contacts | 1,000 marketing contacts | 100,000 stored; 2,000 unique contacts in automations |
| Rate | 10 requests a second per team | not published |
| Over the limit | refused (429) | transactional: up to 1,000 held in a retry queue; campaigns send 300 a day, rest needs requeue |
Sources: resend.com/docs/knowledge-base/account-quotas-and-limits, resend.com/pricing, help.brevo.com/hc/en-us/articles/208580669.
Usage now: Resend 85 on 12 Dec and 76 so far on 13 Dec against Puntr's cap of 99, so the lower ceiling already binds on busy days.

## Send budget design (`src/lib/engagement/budget.ts`, cron `email-outbox`)
- Design for Resend's 100 a day. Puntr cap 99. Counter: `content_api_usage` (provider `resend`).
- Admin alert at 80 percent (`email_budget`, deduped per day), cleared when usage falls.
- Priority: auth 0, transactional 1, service 3, digest 5, marketing 7. The cron sorts by priority and classes only `kind = marketing` rows as digest (priority below 7) or marketing; every other row is service. Marketing may use up to 49 of 99, digest 79, service and transactional the rest; auth is never held back by Puntr.
- Deferral: an email over its class share is released without using an attempt and sent the next day. Nothing is dropped. Brevo (300 a day) takes overflow as before.
- Rules: service emails only to members whose email notifications are on; digests and win-back are marketing (consent-gated, 18+, not on a break); no marketing email about bookmaker partners.
- Batching a weekly digest of ~100 members takes the whole Resend day, so send it in waves (about 40 a day) or route it to Brevo; decide when the audience grows.

## Pending owner approval (nothing sent)
1. Screenshots in `docs/engagement-email-drafts/` (1 live alerts update, 2 weekly digest, 3 win-back). Drafts exist in Admin > Emails.
2. Newsroom article `live-goal-alerts` is a DRAFT with cover `public/newsroom/live-goal-alerts.png`. Publishing creates its own bell notification; the pop-up is that notification, so no second pop-up row is inserted.
3. Switch on `alerts_enabled` only after approval. Release pop-up: publish the article (its `target_url` is `/newsroom/live-goal-alerts`).
4. PUNT AI scope: not affected (football only, no PUNT AI change).
5. Legal: Privacy row and `notice_versions` 2026-12-13-live-alerts `[attorney review]`.
6. Note: the shared marketing layout shows "Win 10 in a row" under Tipster Support; consider rewording to "Reach a 10-pick streak".
