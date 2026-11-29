# Personalized notification engine — implementation notes

## Architecture

The personalized engine is event-driven and separate from editorial broadcasts. Server-side producers call the service-role-only `enqueue_personalized_notification` RPC with a stable per-user event key. The RPC deduplicates events and fans them out according to each member's channel/category preferences and recorded consent.

- In-app notices are recipient-scoped rows in the existing `notifications` table and retain the existing member read-state model.
- Email is queued in the existing `email_outbox`; the existing quota-aware Resend worker remains the sender.
- Push intent is recorded in `notification_channel_deliveries`. A dedicated bounded push worker is a follow-on implementation step; the existing admin campaign sender is not repurposed for automated events.
- WhatsApp is deliberately marked `unsupported` until a provider, approved templates, verified destination-number source and consent-safe sender are configured. No WhatsApp messages are sent by this migration.

## Preferences and safeguards

Each member has independent in-app, push, email and WhatsApp switches, a category allowlist and quiet-hour/time-zone fields. Push requires the existing explicit `push_notifications` consent and an active device subscription. Marketing email/WhatsApp additionally require the existing marketing opt-in and the latest corresponding consent-ledger grant. The RPC rejects unsafe external/admin/auth/API destinations, skips banned or missing accounts, and is idempotent by `(user_id,event_key)`.

The first migration does not infer behavioural triggers or send newsroom articles to all members. Event producers must be added only for high-value user-context events (account/security, followed-team matchday events, relevant pick/settlement lifecycle, and user-requested product activity). Quiet-hour scheduling and push delivery execution are explicit next steps, not claimed as complete.

## Rollout sequence

1. Add preferences, event ledger, channel delivery ledger and the trusted enqueue RPC.
2. Add event producers for verified domain events, with stable dedupe keys and payload minimisation.
3. Add the push queue worker with bounded batches, retry/backoff, expired-subscription cleanup and delivery-state reconciliation.
4. Add a preference UI and quiet-hour scheduling, preserving explicit push and WhatsApp consent.
5. Add WhatsApp only after provider and template approval, phone verification and a separate consent review.
6. Validate delivery, suppression, dedupe, withdrawal, retention and realtime behaviour before enabling production automation.
