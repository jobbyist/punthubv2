# Puntr Admin 2.0 — Repository Audit & Implementation Architecture

Status: approved planning baseline
Repository: `jobbyist/punthubv2`
Base: `main`
Approved decisions: full visual redesign; audit before retirement; comprehensive dashboard.
Scope of this document: repository audit, target architecture, migration sequence and verification contract. This document does not authorize merging or production deployment.

## 1. Executive summary

The current admin portal is feature-rich but its information architecture has not kept pace with the product. The main `/admin` route owns navigation, access presentation, tab composition and all content panels in one 19.5 KB route file. It exposes four broad navigation groups and more than 40 destinations. Several destinations are already compound workspaces, while other tools overlap in purpose without a shared navigation model.

The recommended approach is to introduce an Admin 2.0 application shell and route-addressable workspaces, then move existing capabilities into that structure incrementally. Reuse existing business logic and server functions. Do not rebuild working admin tools merely to make their UI look new. Do not delete a capability until its usage, dependencies, data ownership and replacement have been audited.

## 2. Repository audit — observed baseline

### 2.1 Stack and routing

- TanStack Start and TanStack Router; file-based routes are compiled into `src/routeTree.gen.ts`. The generated route tree must not be edited manually.
- React 19, TypeScript, Tailwind CSS 4, Radix UI and Lucide icons.
- Supabase is the application data layer; privileged admin reads/writes are implemented through TanStack server functions and database RPCs.
- The app router already enables intent preloading, 30-second freshness defaults, scroll restoration and view transitions.
- Existing UI primitives include a command dialog (`src/components/ui/command.tsx`), a complete sidebar primitive (`src/components/ui/sidebar.tsx`), sheets, dialogs, tabs, popovers and tooltips. These are suitable foundations for the new shell.
- Package scripts include `test` (Vitest), `typecheck:all`, `lint:all`, `build`, `i18n:check` and `a11y:contrast`. The current `lint` and `typecheck` scripts cover narrower file sets, so Admin 2.0 verification must use the full-project variants as well.

### 2.2 Current navigation and screen composition

`src/routes/admin.index.tsx` currently:
- Defines four groups: Overview, Community, Growth & partnerships, and Platform.
- Holds tab state locally, defaults to the System tab and renders all tab panels in the same route.
- Imports and composes the majority of admin feature components directly.
- Uses a mobile select menu and a desktop vertical TabsList rather than a persistent application navigation shell.
- Includes links to the separate Founding HQ and Dev workspace.

Current destinations are:

| Current group | Current destinations |
|---|---|
| Overview | System, Release control, Service Status, Analytics, API Usage, Platform Updates, Project Rules, Synthetic QA, PFIE Operations & Learning, PUNT AI, Action Log |
| Community | Users, Waitlist, Notifications, Emails, Reports, Feedback operations, Responsible Play |
| Growth & partnerships | Newsroom, Social Media, NPI, Campaigns, Marketing, Annual Pass, Affiliates, Endorsements, Mini-Leagues & Growth, Pop-ups, Draw, Bookmakers, Comparisons |
| Platform | Fixtures, Settlement, ID checks, Rewards, Quests, Logos/Branding, Translations, Internal documents, Mobile Apps |

Notable existing compounds and overlaps:
- Users renders both `MembersTab` and `UsersTab`, plus a Responsible Play reinstatement shortcut.
- Waitlist renders the NPI waitlist card and the early-access waitlist.
- Analytics includes Team Follows.
- PFIE Operations & Learning renders the PFIE Operations and PFIE Learning screens together.
- Notifications already combines in-app and web-push administration.
- System currently combines Live Scores, system health, API quotas, settings, data sync, scoring rules and recent PFIE runs.
- Marketing Command Centre already has its own nine-section navigation: Overview, Partners, Campaigns, Assets, Ambassadors, Email, SEO, Measurement and Operations.
- Founding HQ is a separate, independently guarded route at `/admin/founding-hq`.
- `/admin/fixtures` is a legacy redirect to `/admin`; the CSV import itself lives inside the Fixtures panel.

### 2.3 Existing data and operational capabilities

The repository already has substantial server-backed data suitable for a comprehensive dashboard:

| Domain | Existing source / capability | Dashboard use |
|---|---|---|
| Product analytics | `adminAnalyticsEnhanced` through `adminAnalytics`; totals, daily activity, tracking, active users, funnels, event categories, AI metrics and event health | Member growth, engagement, activation and product usage, with selected time range |
| Platform health | `adminSystemHealth`; API quota status, provider spend when available, configured-key presence, fixture counts, email outbox, content status and recent PFIE runs | Operational health and provider-budget indicators |
| PFIE operations | `adminPfieOperations`; seven-day job runs, failures, source observations, API usage/cost, scheduler state, standings snapshots and pending refreshes | Ingestion health, stale data, provider consumption and recovery queue |
| Settlement | `adminSettlementSla`; persisted settlement SLA summary and alert setting | Settlement latency, overdue work and 15–20 minute target monitoring |
| PFIE learning | `adminPfieLearning`; real activity, approved examples, quarantined examples, excluded examples, synthetic examples, verified forecast outcomes and pseudonymous aggregate signals | Learning pipeline readiness and data-governance status |
| PUNT AI | `adminPuntAiOverview` and existing quality/improvement/picks panels | Usage, completions, failures, response time, spend, feedback and quality |
| Marketing | Marketing Command Centre records, campaign attribution, tasks, integrations, assets and ambassador data | Campaign activity, acquisition attribution and work queue |
| Service status | Existing automated status plus admin manual overrides | Current public-service state and interventions |
| Administration | Action log and existing server-side audit writes | Recent consequential admin changes |

Important limitations to preserve in the dashboard:
- Marketing measurement explicitly states that paid-media spend, impressions and click totals remain manual until channel reporting APIs are connected. Do not display these as automatically measured or complete.
- First-party campaign attribution is recorded only after Analytics consent. Do not treat the absence of consented events as zero acquisition.
- Provider spend is unavailable where the relevant spend RPC/migration is absent or returns an error. Show “Unavailable” or “Not configured”, not zero.
- Environment-key checks reveal presence only. Never expose secret values or imply that a present key proves the integration is healthy.
- Cron dispatch success is not equivalent to PFIE ingestion success; the persisted PFIE job ledger remains the source of truth.
- Member analytics and PFIE learning signals must remain aggregate/pseudonymous in dashboard views.

### 2.4 Authorization and data integrity

Observed access model:
- The route uses `RequireMember` to require a signed-in profile and `useSession().isAdmin` to show admin content.
- `isAdmin` is derived from `profiles.role === 'admin'` and a non-banned profile. This is a presentation gate, not the security boundary.
- Existing server functions independently call the database `is_admin()` RPC. Several privileged server functions use a service-role client only after this check.
- Admin changes are written to `admin_actions` in the core admin platform functions; other domains have their own audited writes.
- Database RLS/RPC checks remain authoritative. UI-only authorization must never be introduced as a replacement.

Non-negotiable invariants:
1. Every privileged server function continues to authenticate the request and verify `is_admin()` server-side.
2. Service-role access is acquired only after the authorization check.
3. Admin actions remain auditable, including target, actor and meaningful change detail.
4. No browser client receives service-role credentials, secrets or raw provider tokens.
5. Preserve immutable settlement correction history and existing database-enforced workflows.
6. Keep member privacy, marketing consent and responsible-play restrictions intact.

### 2.5 PFIE and PUNT AI data-governance invariants

The PFIE learning screen documents the following rules, which must remain visible and enforced:
- Real, consented member activity is the primary behavioural learning source.
- Synthetic QA is secondary and diagnoses operational quality; it must not become a substitute for real member activity.
- Synthetic session route checks remain isolated in the QA dataset.
- Synthetic research evaluation labels remain isolated from behavioural training.
- Forecast research remains quarantined until the PFIE result pipeline verifies final scores using two independent canonical publisher identities.
- Synthetic predictions are never their own ground truth.
- The pipeline creates supervised data and evaluation corpora; it does not silently fine-tune or replace a language model.

Admin 2.0 must keep PFIE ingestion/football-data operations distinct from the PUNT AI product controls and learning/evaluation surfaces, while making their relationship understandable.

### 2.6 Existing tests and known test gap

- `src/lib/admin-tabs.test.ts` currently asserts that every navigation tab has a corresponding TabsContent panel and that there are no orphan panels.
- Existing domain tests cover selected admin logic and notifications, PFIE and other workflows.
- The current structural test is coupled to literal `TAB_GROUPS` and `TabsContent` markup in `admin.index.tsx`; it must be replaced with route/navigation registry tests when the shell is refactored.
- There is no confirmed dedicated Admin 2.0 end-to-end suite in the inspected paths. The project has a separate synthetic Playwright experiment configuration, which is not a substitute for admin access and workflow tests.
- The repository root inspected in this audit does not expose a `.github/workflows` directory. Confirm the active CI/build checks from repository settings or the applicable external pipeline before relying on automated checks.

### 2.7 Active repository coordination

At the time of this audit, the repository has other open pull requests touching product, analytics, PFIE, marketing and admin-adjacent capabilities. Admin 2.0 work must be rebased against the latest `main` before each implementation phase and must avoid duplicating or overwriting work in flight. In particular, re-check the current state of the open Fantasy Arena admin, analytics, PFIE settlement SLA and marketing-related PRs before touching those areas.

## 3. Target information architecture

The new shell will expose eight primary workspaces. Navigation labels are concise; page headings and descriptions provide context.

| Workspace | Primary responsibility | Existing capabilities to relocate/reuse |
|---|---|---|
| Dashboard | Cross-functional operational overview and action centre | Analytics summary, system health, PFIE/settlement summaries, PUNT AI metrics, growth summary, service status and action log highlights |
| Members & Community | Member lifecycle, access, moderation, communication and support | Members, user moderation, waitlists, notifications, push, email operations, reports, feedback, Responsible Play |
| Marketing & Growth | Acquisition, content distribution, campaigns, partnerships and retention offers | Marketing Command Centre, campaigns, newsroom, social media, NPI, ambassadors/affiliates, endorsements, annual pass, growth, pop-ups |
| Football Operations | Fixtures, canonical sports data, verification, standings and settlement | Fixtures, CSV import, PFIE operations, data sync, settlement, SLA and relevant provider quota detail |
| PUNT AI | Member-facing AI product operations, quality and learning governance | PUNT AI overview, PuntPicks controls, quality, improvements, PFIE learning, synthetic QA/evaluation |
| Product & Engagement | Product configuration and member engagement mechanics | Rewards, quests, practice draw, identity checks, branding/logos, translations, bookmaker directory/compliance and comparisons |
| Platform & Integrations | Reliability, integrations, releases, API budgets and technical controls | Service status, API usage, mobile apps, release control, platform updates, project rules, system configuration and provider health |
| Administration & Security | Governance, privileged changes, documentation and operational traceability | Action log, internal documents, admin access/security guidance and audit views |

Founding HQ remains a distinct destination with its existing purpose and access control. It may be linked from the new shell but should not be folded into general member or marketing records without a separate product decision.

### Workspace boundaries and consolidation rules

- Marketing Command Centre remains the canonical marketing operations system. Its internal nine-section navigation should be preserved initially and later visually aligned with the new shell. Do not create a second campaign, ambassador, attribution or integration register.
- Members and moderation may share one workspace but retain separate, clearly named member-directory, access-control and moderation views. Do not merge different server actions just because they appear together.
- Early-access waitlist and NPI audience/waitlist workflows must be distinguished in labels and filters. Their data and consent rules are not interchangeable.
- In-app notifications and web push remain one notification centre. Transactional email, member email and consented marketing email must retain their distinct audiences and send policies.
- Football Operations owns the verified football data lifecycle. PUNT AI owns the member-facing AI experience and learning/evaluation controls. Cross-links may connect related records without combining their authority.
- Rewards, quests, draw and other engagement mechanics share a workspace, but each retains its existing business rules and server functions.
- Bookmaker compliance and comparisons can be presented together as bookmaker ecosystem management, without conflating editorial comparisons with compliance records.
- System settings, API quota limits and scoring rules are high-impact controls. They belong in Platform & Integrations or Administration & Security, not on the dashboard as editable controls.

## 4. Route and component architecture

### 4.1 Route structure

Use TanStack file-based routing and let the router plugin regenerate `src/routeTree.gen.ts`.

Proposed route hierarchy:

```text
/admin                    Admin shell (authorization presentation + persistent navigation)
/admin/                   Dashboard (default landing page)
/admin/members            Members & Community
/admin/growth             Marketing & Growth
/admin/football           Football Operations
/admin/punt-ai            PUNT AI
/admin/product            Product & Engagement
/admin/platform           Platform & Integrations
/admin/security           Administration & Security
/admin/founding-hq        Existing independent Founding HQ route
```

Within workspaces, use route search state or child routes for high-value subviews where direct linking is useful. The initial migration should not create dozens of routes simply to mirror every current tab. The shell should support stable workspace URLs and optional section state, while the feature panels remain modular components.

Keep legacy routes and links working through redirects or compatibility handling. The current `/admin/fixtures` redirect should ultimately land on the Fixtures view inside Football Operations rather than the generic dashboard.

### 4.2 Suggested source layout

```text
src/routes/
  admin.tsx                    # parent shell route and shared outlet
  admin.index.tsx              # dashboard
  admin.members.tsx
  admin.growth.tsx
  admin.football.tsx
  admin.punt-ai.tsx
  admin.product.tsx
  admin.platform.tsx
  admin.security.tsx
  admin.founding-hq.tsx         # preserve separate route

src/components/admin/
  shell/
    admin-shell.tsx
    admin-sidebar.tsx
    admin-mobile-nav.tsx
    admin-command-menu.tsx
    admin-page-header.tsx
    admin-breadcrumbs.tsx
    admin-global-search.tsx
  dashboard/
    admin-dashboard.tsx
    dashboard-metric-card.tsx
    dashboard-section.tsx
    dashboard-action-centre.tsx
    dashboard-data-state.tsx
  workspaces/
    members-workspace.tsx
    growth-workspace.tsx
    football-workspace.tsx
    punt-ai-workspace.tsx
    product-workspace.tsx
    platform-workspace.tsx
    security-workspace.tsx
  shared/
    admin-data-table.tsx
    admin-filter-bar.tsx
    admin-status-badge.tsx
    admin-empty-state.tsx
    admin-confirm-action.tsx

src/lib/
  admin-navigation.ts           # typed navigation registry and legacy mappings
  admin-dashboard.functions.ts  # authorized dashboard summary if composition needs a server endpoint
  admin-dashboard.types.ts      # typed, explicitly sourced dashboard contracts
```

This is a target, not a mandate to create empty wrappers for every file. Existing domain components remain in place initially and are composed by workspace containers. Extract only the shared shell and genuinely reusable primitives. Avoid a large mechanical rename or a new state-management dependency.

### 4.3 Shell behaviour

Desktop:
- Collapsible, persistent left sidebar with workspace icons, labels, nested sections and active state.
- Clear Puntr admin identity and environment/context indicator.
- Global command/search entry point with keyboard shortcut, grouped results and direct navigation.
- Sticky page header with breadcrumb, title, concise description, contextual actions and last-refreshed status.
- Content area uses a restrained dark/neutral surface system with Puntr green accents, crisp typography, subtle borders, deliberate spacing and restrained gradients/glows.

Mobile:
- Compact top bar and accessible navigation sheet/drawer.
- No desktop sidebar compressed into a tiny select control.
- Touch-sized actions, responsive KPI grids and horizontally scrollable data tables with clear affordances.
- Search and current workspace remain discoverable without excessive scrolling.

Shared behaviour:
- Remember the last workspace only as a convenience; default to Dashboard for a new admin session.
- Direct URLs must restore the correct workspace.
- Use consistent loading, empty, error, stale and unavailable states.
- Standardise table search, sorting, pagination and filters where appropriate.
- Use detail drawers for inspect-first workflows and confirmation dialogs for consequential changes.
- Every action must communicate whether it is pending, successful or failed.
- Add visible refresh timestamps and distinguish live/realtime from manually refreshed data.
- Respect reduced-motion preferences, keyboard navigation, focus visibility and contrast requirements.

## 5. Comprehensive dashboard specification

The dashboard is a read-oriented command centre, not a second place to administer every setting. It should surface the highest-value signals and link to the canonical workspace for action.

### 5.1 Dashboard modules

1. **Business & member health**
   - Total members, recent registrations and active members for the selected period.
   - Activation/funnel indicators sourced from existing analytics.
   - Pro/subscription or revenue indicators only if a trusted, reconciled server-side source exists.
   - Clearly distinguish lifetime totals, period totals and active-user definitions.

2. **Football data operations**
   - Upcoming fixtures and verified-result coverage where available.
   - PFIE run health, failed job groups, latest successful ingestion, stale standings and pending refreshes.
   - Source observation acceptance/rejection summaries.
   - Settlement backlog, current SLA distribution and percentage meeting the 15–20 minute target.
   - Deep links to failed jobs, fixture review and settlement queues.

3. **PUNT AI**
   - Questions, completed/failed requests, average response time, feedback, usage and provider spend.
   - Learning corpus counts: approved real activity, quarantined forecast research, verified evaluation outcomes and excluded records.
   - Explicit provenance labels and a visible warning when any metric is unavailable.
   - Link to PUNT AI quality and PFIE learning controls.

4. **Marketing & growth**
   - Active campaigns, ambassador pipeline, tasks requiring action and consented attribution.
   - Channel spend/impressions/clicks only with an explicit source and freshness indicator.
   - Manual-reported figures must be visibly labelled as manual.
   - Deep link to the Marketing Command Centre's relevant section.

5. **Platform health**
   - Service status, backend/API health, provider quota runway, spend, failed jobs, email outbox and integration attention.
   - Separate configuration presence from actual provider health.
   - No green status when telemetry is missing or stale.

6. **Action centre**
   - Prioritised actionable items: failed PFIE jobs, stale standings, overdue settlements, failed outbox items, service degradation, integration failures, feedback/report queues and overdue internal tasks.
   - Each item includes severity, source timestamp, concise explanation and a direct action link.
   - Dismissal must not erase source records; where possible, resolve from the underlying workflow.

### 5.2 Data architecture

Start by reusing the existing authorized server functions and their established query semantics. Build a typed dashboard aggregation endpoint only where it materially reduces round trips or provides consistent cross-domain freshness. If a new endpoint is required:
- Authenticate with the existing Supabase middleware and call `is_admin()` before privileged reads.
- Return only the fields needed by the dashboard; do not return raw member records, secrets, tokens or provider payloads.
- Use bounded date windows and explicit aggregation definitions.
- Include `asOf`, source status and availability metadata for each module.
- Isolate failures by domain so a PFIE telemetry outage does not blank the whole dashboard.
- Do not silently coerce missing RPC results or provider spend into zero.
- Avoid duplicating existing aggregation SQL or changing established analytics definitions without a separate migration and tests.

Initial implementation should prefer existing data sources over new database schema. Any new SQL function or migration requires a demonstrated gap, explicit RLS/admin checks, migration tests and a rollback plan.

## 6. Retirement and consolidation audit

The approved retirement strategy is audit-first. No existing feature is removed merely because another screen appears to overlap.

For each existing destination/component, record:
- Current owner and purpose.
- Data tables, RPCs, server functions and migrations used.
- Entry points, links, notifications and scripts that invoke it.
- Whether the capability is unique, duplicated, partially duplicated or obsolete.
- Admin actions and audit records it creates.
- Current test coverage and operational risk.
- Proposed destination in Admin 2.0.
- Whether it can be composed unchanged, needs a UX refactor, can be consolidated, or is a retirement candidate.
- Replacement and compatibility/redirect plan before retirement.

Retirement gates:
1. Confirm the capability is unused or fully replaced.
2. Confirm no other feature, cron, support procedure or external link depends on it.
3. Confirm the replacement covers all actions and edge cases.
4. Preserve records, audit history and relevant documentation.
5. Add route redirects and update internal links.
6. Run tests and compare behaviour before removing the old implementation.
7. Retire in a separate, reviewable change.

Initial high-priority overlap audits:
- System vs API Usage vs Service Status.
- Analytics vs Marketing Measurement vs Signup Attribution.
- Campaigns tab vs Marketing Command Centre campaigns.
- Newsroom and Social Media vs Marketing Command Centre content/measurement.
- Members vs Users and the waitlist/NPI audience surfaces.
- PFIE Operations vs System health and data sync.
- PUNT AI overview vs PFIE learning and Synthetic QA.
- Rewards/Quests/Draw and any existing parallel engagement controls.
- Bookmakers vs Comparisons vs compliance controls.

## 7. Delivery phases

### Phase 0 — Audit and architecture (this document)
- Establish the current repository baseline.
- Inventory navigation, capabilities, data sources, access boundaries and overlaps.
- Define the route and component architecture.
- Define the dashboard source-of-truth contract and retirement gates.

### Phase 1 — Admin shell and navigation
- Add the shared parent route/layout and Admin 2.0 visual shell.
- Introduce the typed navigation registry, responsive sidebar/mobile drawer, breadcrumbs and command menu.
- Move existing panels into workspace containers without deleting features or changing their underlying business logic.
- Preserve legacy destinations and direct links.
- Keep Founding HQ independent.

### Phase 2 — Comprehensive dashboard
- Add source-backed KPI cards, operational modules and action centre.
- Add explicit freshness and unavailable states.
- Verify each metric against its source function/RPC and definition.
- Avoid speculative revenue, acquisition or provider-health metrics.

### Phase 3 — Members & Community and Marketing & Growth
- Consolidate navigation and shared visual patterns.
- Preserve distinct member, waitlist, consent, transactional email, push and responsible-play workflows.
- Reuse the existing Marketing Command Centre rather than creating duplicate records.

### Phase 4 — Football Operations and PUNT AI
- Make fixtures, verification, PFIE jobs, standings and settlement a coherent operational flow.
- Keep PUNT AI product controls distinct from PFIE ingestion and learning provenance.
- Preserve the real-member-primary and synthetic-QA-isolated policies.

### Phase 5 — Product, Platform and Administration
- Reorganise engagement controls, integrations, releases, quotas, configuration and audit/documentation tools.
- Add clear impact warnings and confirmations to high-risk controls.
- Retain server-side authorization and audit logging.

### Phase 6 — Retirement and cleanup
- Apply only audit-approved retirements.
- Add compatibility redirects and remove duplicate UI only after replacement verification.
- Update docs and navigation tests.

### Phase 7 — Verification and release
- Complete full test, typecheck, lint, build, accessibility and route verification.
- Run admin-specific authorization and critical workflow regression checks.
- Review preview deployment manually before any production release.
- Production deployment and merge remain gated by the agreed verification process and explicit release readiness.

## 8. Verification contract and acceptance criteria

### Navigation and routing
- Every workspace and subview has a stable direct URL.
- Browser back/forward, refresh, deep links and legacy redirects behave correctly.
- Mobile and desktop navigation remain accessible and responsive.
- No duplicate, orphaned or unreachable navigation entries.

### Security and privacy
- Non-admin signed-in users cannot access admin data or actions.
- Signed-out users receive the existing sign-in gate.
- Every privileged server function continues to verify `is_admin()`.
- Service-role usage remains server-only and follows authorization.
- No secrets, raw provider credentials or unnecessary member identifiers enter dashboard payloads.
- Consent and Responsible Play restrictions remain intact.

### Functional regression
- Member lookup, profile/access changes, moderation, reports, feedback and reinstatement.
- Waitlist and NPI workflows.
- In-app notification, push and email composition/dispatch policies.
- Campaigns, assets, ambassadors, affiliates, partnerships, attribution and marketing tasks.
- Fixtures, CSV import, PFIE sync, provenance, standings and recovery.
- Settlement queue, correction history and SLA alerts.
- PUNT AI controls, quality, feedback, spend and learning approval.
- Rewards, quests, identity, translations, branding, bookmaker compliance and comparisons.
- API quotas, service status, releases, platform updates, settings and action log.
- Founding HQ remains accessible only to authorised admins.

### Dashboard correctness
- Each metric has a named source, period, definition and freshness timestamp.
- Missing telemetry is unavailable, never silently zero or green.
- Manual marketing metrics are labelled as manual.
- Analytics consent and pseudonymisation remain respected.
- PFIE scheduler success is not presented as proof of successful data ingestion.
- Settlement SLA is computed from persisted records and not inferred from dashboard polling.
- Cross-domain module failures degrade independently.

### Engineering quality
- `bun run test`
- `bun run typecheck:all`
- `bun run lint:all`
- `bun run build`
- `bun run i18n:check`
- `bun run a11y:contrast`
- Add targeted route/navigation, server authorization, dashboard aggregation and workflow tests.
- Confirm generated route tree is regenerated by the build tooling and is not hand-edited.
- Review bundle size, query count, loading behaviour and responsive layouts.

### Release controls
- Work is delivered in small, logically separated PRs.
- No PR is merged until its required checks pass and the preview is reviewed.
- No production deployment occurs until the full agreed verification is complete.
- Any failed check, missing telemetry source or security regression blocks release until resolved.

## 9. Immediate implementation sequence

1. Rebase the Admin 2.0 work against the current `main` and re-check open PRs touching admin, analytics, PFIE, marketing and engagement.
2. Replace the current tab-centric route composition with a parent shell and typed navigation registry.
3. Move the existing feature panels into the eight workspace containers without deleting or changing their business logic.
4. Add route-level and navigation-registry tests to replace the source-text-coupled `admin-tabs.test.ts`.
5. Deliver the shell as a reviewable PR and verify navigation, access control, direct URLs, mobile layout and all existing workflows before beginning dashboard consolidation.

