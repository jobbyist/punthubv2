# Personalized notification engine

## Delivery model
Server-side producers write one deduplicated event per member through `enqueue_personalized_notification`. The event ledger fans out into the existing in-app notification table, quota-aware Resend email outbox, and automated Web Push queue. Delivery rows are idempotent per event and channel.

## Automated event producers
- Pick settlement: an append-only `settlement_events` insert triggers a member-specific result notice. Only the verified server-side settlement record is trusted.
- Duel settlement: the existing `duel_notify` entry point now uses the same preference- and consent-aware pipeline.
- Followed-team matchday: a 15-minute database schedule checks verified upcoming fixtures against explicit `team_follows` rows and queues one reminder roughly three hours before kickoff. Stable event keys prevent duplicates.

## Member controls and safeguards
- Account settings allow members to enable/disable in-app and email delivery, choose categories, and set quiet hours and time zone.
- Browser push remains a separate explicit opt-in. It requires an active subscription and the latest `push_notifications` consent grant; withdrawing consent deletes device endpoints and the worker rechecks consent before sending.
- Marketing email and WhatsApp require marketing opt-in and the latest purpose-specific consent. WhatsApp remains unsupported until an approved provider and templates are configured.
- Quiet hours defer event scheduling and are rechecked by the email and push workers before delivery.
- Banned/deleted accounts are skipped. Destinations are restricted to safe internal paths. Event payloads contain only minimal identifiers and fixture outcomes.

## Workers and retry policy
- Email uses the existing `email-outbox` worker and shared Resend quota controls; personalized rows carry stable event keys and delivery-ledger reconciliation.
- `/api/cron/personalized-push` processes at most 20 queued events per invocation. It uses server-only VAPID secrets, rechecks account status, preferences and current consent, removes expired 404/410 endpoints, and retries transient/network/429/5xx failures with bounded exponential backoff (maximum four attempts).
- Supabase Realtime subscriptions deliver new in-app notices to the member bell. Scheduled notices become visible at their `published_at` time.

## Operations
- Cron authentication is fail-closed through the existing `CRON_SECRET` mechanism.
- Supabase pg_cron invokes the push worker every minute and the followed-team producer every 15 minutes.
- No marketing or WhatsApp delivery is enabled without the required consent/provider controls.
