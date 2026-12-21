# PFIE Polymarket discovery operations

The Polymarket discovery worker queries active, non-closed soccer events through Gamma using the `soccer` event tag. It parses the event's embedded markets whether Gamma returns them as an array or as a JSON-encoded string.

The worker does not use `start_date_min` to select upcoming fixtures. Gamma's event/market `startDate` is not a reliable substitute for the scheduled sports kickoff. Instead, the adapter extracts `gameStartTime` from any embedded market (or the event-level sports timing fields) and applies PFIE's kickoff window after parsing.

The adapter supports both Polymarket asset families:
- CTF v1: `clobTokenIds` / token IDs.
- Protocol v2: `positionIds` / position IDs.

When Gamma omits `version`, the adapter infers a version only if exactly one asset-ID family is present. If both are present without an explicit version, it skips the market rather than guessing.

The first order-book cron checks whether any active order-book markets exist. If none exist and no discovery run has completed in the prior six hours, it starts and records a discovery run before retrying the CLOB snapshot. This prevents a first-deployment order-book run from being reported as a successful empty refresh simply because the six-hour discovery schedule has not fired yet.

A run with no active markets after discovery is recorded as partial with a diagnostic message. It does not create synthetic observations or placeholder odds.


## Targeted 14-day coverage audit

Manual admin discovery uses the confirmed Gamma series IDs for Premier League (`10188`), La Liga (`10193`) and Saudi Professional League (`10361`). Competitions without a confirmed series mapping retain the soccer-tag feed fallback. The preview reports root-level Gamma events scanned, matched fixture events, events that lack supported full-time 1X2 markets, and fixtures for which no matching active Gamma event was found in the selected series/feed and kickoff window. “No Gamma event” is a current discovery result, not a permanent assertion that Polymarket will never list that fixture. Discovery never creates placeholder odds.
