# PFIE multi-source Match Card model

## Purpose

Replace the Match Card's goals-only heuristic with a versioned, deterministic model that combines independently verified PFIE facts with structured, source-cited football research. The output is a probability distribution, expected-goals estimate, algorithmic read and evidence-strength confidence score.

Model version: `puntr-match-v2.0.0`.

## Data sources and precedence

1. **PFIE verified results** — `completed_matches` supplies completed scores for rolling form, goals for/against and head-to-head. Only matches before the fixture kick-off are eligible; duplicates are removed.
2. **PFIE standings** — `league_standings` supplies current points-per-game strength, provided the latest sync is no older than seven days.
3. **PUNT AI Match Write-ups** — the pipeline reads only the shared, stored English match write-up in `punt_ai_writeups`, and only while its research timestamp is no older than 36 hours. It never reads PUNT AI chat messages, private prompts, user history or member profile data.
4. **Structured research extraction** — a quota-guarded Parallel call converts the write-up into typed xG, injury/availability, lineup, team-news and tactical features. Every extracted claim must reference an index in the write-up's verified source list. URLs are revalidated against PUNT AI's verified-domain allowlist. Unsupported or uncited claims are discarded.
5. **PuntPicks research consensus** — the shared `puntpicks_research` signal is used only while fresh (36 hours), with a supported Home / Draw / Away lean, strength score and at least two verified source domains. It is blended at a maximum 5% weight.
6. **Consented human consensus** — public match-result picks are aggregated only for members with active `pfie_learning` consent under the current `2026-12-20-pfie-match-model` notice version and `profiles.is_ai_participant = false`. One latest 1X2 pick per member is counted. No user IDs, pick reasoning, stake, odds or private picks are persisted in model features.
7. **Polymarket** — only complete, fresh, eligible 1X2 prediction-market quotes from the PFIE Polymarket provider are used. They remain a separate source class and are never conflated with bookmaker odds.

Synthetic accounts and synthetic telemetry are excluded from human consensus. The model does not ingest PUNT AI conversations, private messages, account attributes, payment information or stake data.

## Feature and scoring method

- Recent team scoring and concession rates use up to ten verified prior matches with recency weighting.
- Opponent strength uses points per game relative to the competition average.
- Head-to-head uses up to five verified previous meetings and has a deliberately small influence.
- Source-backed xG is blended with historical goals only when both teams have at least a three-match sample. The xG component contributes 60% of that team's goal estimate.
- Source-backed shots-on-target and big-chance averages apply small, capped expected-goals adjustments only when the sample covers at least three matches; possession is displayed as context, not treated as a direct scoring guarantee.
- Explicitly reported key-starter absences and doubtful players apply capped, small expected-goals penalties. Unknown player importance is not scored.
- Line-ups, formations, team news and tactical style are retained as sourced context. A tactical probability adjustment is applied only when a verified source explicitly reports a matchup edge.
- A fresh PuntPicks research lean can blend up to 5% into the outcome distribution, scaled by its source-backed strength score.
- Aggregated opted-in human consensus can blend up to 10% into the outcome distribution when at least 15 unique consenting members have made a valid 1X2 pick.
- A complete eligible Polymarket 1X2 distribution can blend 15% into the model distribution. Partial or stale quote sets are ignored.
- A Poisson score matrix converts expected goals into Home / Draw / Away probabilities. The three probabilities are normalized to 100%.

The initial home adjustment is 1.06. The fixed coefficients are versioned code, not live-learned weights. No automatic fine-tuning or model-weight mutation occurs.

## Confidence

The confidence score is **evidence strength, not the probability of winning**. It combines 65% feature coverage and 35% separation between the highest and second-highest outcome probabilities, with additional penalties for stale result/research data.

Coverage components are Results (16%), Opponent strength (8%), xG (13%), Performance metrics (8%), Team news (13%), Line-ups (8%), H2H (5%), Consented consensus (8%), PuntPicks research (8%), Market (8%) and Tactics (5%). Missing features reduce coverage; the model does not fabricate them to raise the score.

## Ingestion and storage

- Vercel Cron: `GET /api/cron/pfie-match-model-ingest`, hourly.
- Protected by `CRON_SECRET`.
- Disabled unless `PFIE_MATCH_MODEL_ENABLED=true`.
- Processes scheduled football fixtures in the next seven days, up to 40 per run.
- Reuses unchanged write-up extraction results; at most two new write-up extractions are attempted per run.
- The model stores versioned feature snapshots, evidence provenance, predictions, run metadata and an evaluation ledger in service-role-only PFIE tables.
- The Match Card reads the latest versioned prediction through an authenticated server function. Raw picks and write-up text are not returned to the client.

## Model evaluation and governance

Predictions are immutable, versioned outputs tied to a feature snapshot. The evaluation table is reserved for independently verified PFIE final-result labels and Brier/log-loss reporting. Candidate coefficient changes require a holdout backtest, calibration review and a new model version; no live self-modifying model is permitted.

## Known coverage limits

- The pipeline does not currently call a separate paid injuries/lineups/xG API. It uses only such metrics when a current PUNT AI write-up reports them with a verified source.
- A match without an existing current write-up still receives a PFIE history/standings model if it has at least three verified prior results per team; missing research features lower confidence.
- No prediction is emitted if either team has fewer than three verified prior results.
- If a source is absent, stale or cannot be corroborated, the relevant feature remains null and is not guessed.
