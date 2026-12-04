# Strategic partner programme: implementation plan (prompt 6)

Status: **approved 4 December 2026; phases 1 to 3 built (PR #566). Phase 4 not built.** The sections below record the plan as proposed.

## What exists today (inspected 4 December 2026)

- **PFIE facts:** `fixtures`, `league_standings`, `team_results`. Written only by PFIE sync jobs after code validation (`src/lib/pfie/corroborate.ts`): official source, or two independent publishers; disputed and single-source facts stay in `pfie_runs` / `pfie_observations`.
- **PFIE learning (authoritative):** `pfie_user_activity_events` to `pfie_learning_examples` to the approved view `pfie_training_dataset`. `source_kind` is limited to synthetic session, synthetic research and real activity event.
- **Partnership data:** `affiliate_partners`, `partnership_profiles` (tiers: none, standard, featured, strategic), documents, campaigns, revenue, `admin_partner_report`, `admin_audit_log` (PR #564). Admin only; no operator sign-in exists.

## Integration point

Contributed data must not be written to `pfie_observations`, `fixtures` or the learning tables by a partner. Proposed path:

1. Partner server route (authenticated per provider, HTTPS, per-key rate limit) writes to a **separate quarantine** in a non-exposed schema.
2. A server job checks authorisation, fields, format, duplicates and agreement with verified facts, then scores the batch.
3. Only if "normalisation and validation" is granted, an adapter presents accepted outcome statements to corroboration as one publisher with a new tier `partner`, which **never verifies alone** and never counts as official. Prices and odds never pass.
4. Learning use needs the separate training permission: a new `source_kind = 'partner_data'`, inserted `quarantined`, approved by an admin, and removable by authorisation ID.

## Proposed schema (not created)

| Table | Purpose | Key rules |
|---|---|---|
| `data_authorizations` | Register: partner, provider, original source, categories, fields, purposes, one boolean per permission (ingest, normalise, train, evaluate, combine, derive, commercial, retain after termination, redistribute), territory, effective and expiry dates, agreement document and version, status (not_requested, requested, legal_review, pending_signature, authorized, active_integration, suspended, expired, revoked), revoked_at and reason | All permissions default false; `authorized` requires a signed agreement document; admin only; audited |
| `private.partner_data_batches`, `private.partner_data_records` | Quarantine with provider, source, authorisation version, received and event times, content hash, data class, validation result, quality score | Insert only through a function that re-checks an active, unexpired, unrevoked authorisation and permitted fields; unique hash |
| `partner_users` | Operator user to one partner, role, invited and disabled dates | One partner per user |
| `partner_entitlements` | Feature switches by tier and contract dates | Expire automatically |
| `creative_requests` | Partner, campaign, brief, dimensions, formats, included or chargeable, quote, status, delivery date, files, usage rights | Files in the private bucket |
| `partner_interactions` | Meetings, communications, reviews, action items | Business contact data only |

`partnership_profiles.tier` becomes standard, featured, sponsored, strategic_data (existing `strategic` rows map to sponsored). `strategic_data` is allowed only while an authorisation is authorised or active.

## Partner dashboard isolation

Route `/partner`, invitation only, two-step sign-in required. Every read goes through a function that derives the partner from `auth.uid()`; no function accepts a partner ID from an operator. No operator policy on any base table. Sports intelligence is served from a view containing only cleared fields. Registration counts stay masked below five.

## Phases

1. Register, tier change, creative requests, interactions (admin only).
2. Partner sign-in and dashboard (analytics and reports first, intelligence after rights clearance).
3. Quarantine ingestion and quality reports, tested with Puntr-made files only.
4. Corroboration adapter and learning permission, after the first signed authorisation.

## Acceptance tests (rolled back or local)

Operator A cannot read B through any function, table or file; expired, disabled or single-factor users get nothing; ingestion refused for every status except active_integration, outside dates, or with unlisted fields; revocation stops the next batch and excludes derived examples; every stored record traces to provider, authorisation version and batch; duplicates rejected; a partner statement alone never publishes or settles a fixture; odds never enter observations; member learning pipeline output unchanged.

## Dependencies and decisions needed

- Owner: review this plan; confirm the tier mapping and the Sponsored Partner price (the earlier R8 500 "Strategic Partner" pilot is the obvious candidate, not yet confirmed).
- Legal review: authorisation agreement, treatment of trained models after termination, POPIA notice for operator users. [attorney review]
- **Rights check before distributing intelligence:** current PFIE facts are extracted from official and publisher websites. Giving statistics or insights to a bookmaker commercially may need rights those sites do not grant. [attorney review]
- Bookmakers often license match data from vendors that forbid passing it on; each authorisation needs the upstream consent.
- No partner has offered data; no feed format or credentials exist.
