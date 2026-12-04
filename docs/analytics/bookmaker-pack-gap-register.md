# Bookmaker partnership pack: gap register

Owner instruction (4 Dec 2026): record gaps after each prompt; address them all after prompt 6. 40 open as of 4 December; the Status column shows what has changed since.

## Prompt 1: analytics and audience audit

| ID | Severity | Area | Gap | Status |
|---|---|---|---|---|
| G1-01 | High | Tracking | affiliate_partner_click loses partner_id (property allow-list). | Open |
| G1-02 | High | Tracking | Profile clicks and homepage banner impressions are missing from the ad ledger (see G2-05). | Open |
| G1-03 | High | Data integrity | admin_analytics counts 50 AI accounts; public founding_spots_taken() returned 71, consistent with counting them. Needs owner decision. | Open |
| G1-04 | Medium | Data integrity | Onboarding events are written twice for signed-in members. | Open |
| G1-05 | Medium | Measurement | No device, browser, geography, referrer or gender data. | Open |
| G1-06 | Medium | Measurement | Page views and sessions exist only from 1 Dec; first full 30-day window is 1 to 30 Dec. | Open |
| G1-07 | Medium | Measurement | Ad ledger has no internal or bot exclusion and no de-duplication; no publishable click-through rate. | Open |
| G1-08 | Medium | Privacy | One consent 'accept' bundles analytics, affiliate tracking and PFIE learning. [attorney review] | Open |
| G1-09 | Medium | Measurement | No external operator registrations or CPA conversion reconciliation. | Open |
| G1-10 | Low | Measurement | Two visitor IDs produced 53% of page views in 1 to 3 Dec; audience is too small for media-kit claims. | Open |

## Prompt 2: directory and advertising inventory audit

| ID | Severity | Area | Gap | Status |
|---|---|---|---|---|
| G2-01 | High | Compliance | 1xBet is live with a Curacao licence and no South African provincial licence, against the rule that a bookmaker goes live only with a recorded provincial licence check. The offshore warning shows only on its profile, not on banners, cards, text links or the interstitial. [attorney review] | Open: owner keeps 1xBet live (4 Dec); licence note now on every unit; SA authorisation evidence not recorded |
| G2-02 | High | Compliance | Profile sign-up box (P13) checks only a session 18+ click. It does not check Puntr Pro, profile attestation or 'on a break', so a member on a break can see it. | Fixed 4 Dec |
| G2-03 | High | Compliance | No partner-approved creative is active. Live units use Puntr-written copy, 'New customers' terms and Puntr-held logos. Confirm this is allowed, especially under Hollywoodbets' approved-creative terms. | Open: owner to update partner creatives 4 Dec; disclosure wording corrected |
| G2-04 | High | Tracking | The global banner records every page as 'homepage'. Placement reporting is unreliable, including the single click reported in the prompt 1 audit, which cannot be attributed to the home page. | Open |
| G2-05 | High | Tracking | No impression tracking on the partner banner (P01 to P04). Profile box clicks are missing from the ad ledger. | Open |
| G2-06 | High | Inventory | In-page slot selection is a fixed hash of placement and position, so a given slot keeps showing the same partner while the live list is unchanged (the interstitial does rotate). Share of voice cannot be sold or promised fairly. | Open |
| G2-07 | Medium | Placement | Match and fixtures pages show the partner banner twice. | Open |
| G2-08 | Medium | Placement | Partner banner appears on legal, privacy, pricing and support pages. Decide whether gambling ads belong there. | Open |
| G2-09 | Medium | Licensing | All 46 internal permission rows are 'pending_review'. No listing has a completed internal licence review. | Open |
| G2-10 | Medium | Data | Permission table (46) and directory (44) differ, including website domains for some operators. Playbet is in the registry and permission table but has no listing (profile URL returns 404). | Open |
| G2-11 | Medium | Data | Registry inconsistencies: YesPlay has a go-live date while 'approved' without a link; Hollywoodbets has no licence note. | Open |
| G2-12 | Medium | Brand assets | 36 of 44 cards showed initials in the audit browser. Brandfetch fallback appears blocked by hotlink rules (verify in a normal browser). No logo permission is recorded for any operator, including the home logo wall. | Open |
| G2-13 | Medium | Brand assets | Admin brand-logo records have codes and names swapped (for example code 'parallel-ai' is named Hollywoodbets). | Open |
| G2-14 | Medium | SEO | Sitemap lists /bookmakers but none of the 44 profile pages. | Open |
| G2-15 | Medium | Commercial | No rate card, inventory booking, insertion-order or agreement record exists for paid placements. | Open |
| G2-16 | Low | Directory | Profiles show the website as plain text; there is no tracked official-site link for non-partners. | Open |
| G2-17 | Low | Directory | Default order uses third-party popularity (Semrush, October 2026, top 20); it needs a refresh schedule and an on-page statement that order is not paid. | Open |

## Prompt 3: partnership programme and rate card

| ID | Severity | Area | Gap | Status |
|---|---|---|---|---|
| G3-01 | High | Commercial | Featured, reserved, homepage, section, sponsored article, landing page, fair display rotation and partner report products are priced but not built. | Open |
| G3-02 | High | Legal | Advertising Terms are a draft: attorney approval, registered entity details and VAT status needed. [attorney review] | Closed 4 Dec: owner decided no attorney approval needed; company details added; not VAT registered |
| G3-03 | High | Licensing | Confirm whether affiliate or revenue-share income needs provincial board registration or approval. [attorney review] | Closed 4 Dec: owner decision that no approval is needed |
| G3-04 | Medium | Legal copy | Update /affiliate-disclosure and /terms when featured, sponsorship or sponsored content go live; publish the editorial independence policy. | Open |
| G3-05 | Medium | Commercial | No insertion order or order template, booking record or invoice process. | Open |
| G3-06 | Medium | Process | partners@puntr.co.za handling, quarterly listing checks and the proposed five-day correction response are not set up or verified. | Open |
| G3-07 | Medium | Commercial | Existing accepted affiliate programme terms are not yet reconciled with the new framework. | Open |
| G3-08 | Medium | Regulatory | Monitor DTIC advertising norms and draft Online Gambling Policy before terms longer than the pilot. [attorney review] | Open |
| G3-09 | Low | Pricing | Labour cost, hours and list prices are assumptions awaiting owner confirmation. | Labour cost confirmed 4 Dec |

## Correction to prompt 1

The one recorded 'homepage' banner click (1xBet) may have happened on any page: the global banner labels every page 'homepage' (G2-04).

## Prompt 4: attribution and reporting (plan in `bookmaker-attribution-plan.md`, awaiting review)

| ID | Gap | Status |
|---|---|---|
| G4-01 | No unique outbound visitor measure: ad ledger has no visitor key | Open |
| G4-02 | No campaign or operator link between marketing campaigns and the ad ledger | Open |
| G4-03 | No stored first/last touch or attribution window for registrations | Open |
| G4-04 | No operator-confirmed conversion import; no operator data feed agreed | Open |
| G4-05 | No per-operator PDF/CSV or monthly report | Open |
| G4-06 | No admin audit log; no bot or duplicate-event filtering beyond flood caps | Open |
| G4-07 | Marketing link click counts are not incremented by any code found; Measurement summary is capped at 5 000 events | Open |
