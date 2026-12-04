# Puntr Football Intelligence Engine (PFIE): Documentation v3

**Version** 3.0 · **Date** 4 December 2026 · **Owner** Puntr · **Classification** Internal

**Basis.** Written from the repository, the live database (read on 4 December 2026), the v1.0 blueprint (5 November) and the technical reference of 27 November. The v2.1 file was not available while writing, so check it for anything that must carry over.

**Labels.** [Live] verified in code or production data. [Planned] not built. [Decision] owner decision. [Confirm] open.

## 1. What changed in v3

- PUNT AI v1 requirements are decided [Decision]; the build waits for the owner's confirmation of the final plan.
- A new answer path, OpenRouter alongside Parallel, is planned: work starts 11 December, release 14 December 2026 [Planned].
- PFIE is planned to become PSIE, the Puntr Sports Intelligence Engine, after rugby and basketball are introduced [Planned].
- Provider routing has moved on since v1.0: PFIE fixtures and results run on Parallel. The v1.0 Firecrawl and Gemini design no longer describes them.

## 2. Principles that do not change

1. Code and independent sources decide sporting facts. A model never decides which version is true.
2. Member behaviour shows interest and preference. It is never proof of a result.
3. No personal data goes to an AI service.
4. Learning from member activity needs its own opt-in, and withdrawal deletes what was derived.
5. No odds comparison, no promise of profit, adults 18+ only, helpline 0800 006 008.

## 3. Current state (4 December 2026)

| Area | State |
|---|---|
| Fixtures | [Live] 374 rows in `public.fixtures`, all published by PFIE |
| Results history | [Live] 9,039 completed matches |
| League tables | [Live] 12 competitions stored. Latest syncs differ: Saudi Pro League 18 November, Liga Portugal 22 November, La Liga 30 November |
| PFIE runs, last 7 days | [Live] 1,021 runs, 758 without an error (74%). The most common error is a run with no verified result (99); some table runs fail on invalid model JSON or a team name missing from the page |
| Learning ingest | [Live] Ran 3 and 4 December without error |
| Learning examples | [Live] 261 approved real-activity, 32 approved synthetic, 100 excluded synthetic, 14 quarantined research |
| PUNT AI usage | [Live] No usage rows recorded yet |
| Open reliability work | Standings refresh reliability, verified history evidence backlog, full-time-to-settlement timing (all in progress in Platform Updates) |

An error-free run is not the same as a published fact, and 74% is not a data accuracy figure.

## 4. Architecture today

| Stage | How it works [Live] |
|---|---|
| Discovery | Parallel Search finds official and independent pages |
| Reading | Parallel Extract reads them |
| Structuring | Parallel Responses lists what each page states, with a quote |
| Validation | Code checks quote, team names, dates, arithmetic and status |
| Corroboration | Official site, or independent sources that agree. Disputes are not published |
| Publishing | Verified facts to `public.fixtures` and the standings read model; settlement grades from these |
| Audit | `pfie_runs` and `pfie_observations`, kept 60 days |

The 14 November section of `docs/PFIE_INTEGRATION.md` that mentions Gemini for standings is out of date: the current PFIE code creates no Gemini provider.

Coverage is football only: ten launch competitions, further competitions after launch.

## 5. Learning data

- [Live] Opt-in activity capture, a daily pseudonymising ingest, a governed example store, an approved training view and aggregated signals.
- [Live] Signals only change the order in which competitions refresh.
- [Live] There is no automatic training or fine-tuning of any model.
- [Planned] PUNT AI analytics and chat-learning data (section 7.3).
- [Planned] Versioned dataset snapshots, minimum participant thresholds, calibration (Brier score, log loss, reliability buckets).

## 6. PUNT AI today

[Live in code] A chat drawer that answers from Puntr's stored data (Gemini) and, for time-sensitive questions, from live web research (Parallel, trusted domains). Messages are scrubbed of likely identifiers; private account questions and odds questions are handled by rule. Current limits: Free 20 a day and 300 a month, Pro 40 a day and 600 a month; a live-web answer costs 2 credits for non-Pro members. The product still describes PUNT AI as planned.

## 7. PUNT AI v1 requirements

Status: [Decision] on 4 December 2026; [Planned] until the final plan is confirmed, built and tested.

### 7.1 Answering

| Topic | Requirement |
|---|---|
| Primary route | Parallel, with Parallel fallbacks |
| Emergency route | Gemini, only when every Parallel option has failed |
| Scope | Football only until a new sport is released. Each sport release must prompt the owner to update PUNT AI's scope |
| Voice | Casual South African, a little humour and sarcasm, confident about sport |
| Languages | English and Afrikaans. isiZulu around 14 December |
| Access | Signed in, 18+, not on a Responsible Play break. Pro, or credits. No free allowance for others; use it to offer Pro and Pay-As-You-Go |
| Charging | Show cost and balance and confirm before a 2-credit answer; charge only on success |
| Interface | Dismissible notch that opens PUNT AI chat |

Voice limits: humour is about football, never about a member, their losses or their betting. It drops completely when there are signs of gambling harm. Confidence never means certainty: no "sure" or "guaranteed".

### 7.2 History

History stays on the member's device for as long as the browser allows, and the member can delete it. [Confirm] Whether it survives closing the browser, and for how long.

### 7.3 Analytics and learning

[Decision] Capture PUNT AI analytics in Admin and as PFIE learning data, including chat history. Also capture ratings and prompts to buy credits or Pro.

Proposed controls [Confirm] [attorney review]:

| Data | Basis proposed |
|---|---|
| Operational ledger: route, cost, latency, success, credits | Needed to run and bill the service |
| Ratings and upgrade-prompt events | Analytics consent |
| Question and answer text | Only with the PFIE learning opt-in, scrubbed on the server, linked to a pseudonymous key, deleted on withdrawal or history deletion, kept no longer than 12 months |

Today's learning pipeline deliberately excludes free text. Storing chat text changes that and needs new privacy wording and a new consent notice version before it is switched on. Scrubbing reduces personal data but cannot guarantee removal.

### 7.4 Budgets

| Provider | PUNT AI budget [Decision] | Review |
|---|---|---|
| Parallel | US$50 a month | Weekly, on the owner's Claude weekly limit reset (Fridays from 11 December) |
| OpenRouter | US$10 a month, includes paid models | Same |

[Confirm] The live Parallel ceilings are $50 core, $50 newsroom, $35 shared reserve (which includes PUNT AI) and $50 synthetic QA, all under a shared $200 cumulative allowance to 31 March 2027. A separate $50 for PUNT AI needs its own budget family and a decision on whether the $200 allowance rises or another ceiling falls.

### 7.5 Safety

No betting tips, staking advice or odds. On signs of gambling harm, stop the banter, decline betting help and show 0800 006 008. Treat web pages and member text as untrusted. Never send account data to a provider.

## 8. Planned: OpenRouter and Parallel answer path

Start 11 December 2026; release 14 December 2026 [Planned].

| Layer | Role |
|---|---|
| OpenRouter | Main text generation, mixing free and paid models |
| Parallel | Deep research and analysis, feeding evidence to generation |
| Code | Routing, budgets, rate limits, citation and safety checks |
| Fallback | Parallel generation, then Gemini as the emergency route |

This replaces "Parallel primary" in section 7.1 as the main answer path once released.

### 8.1 Rate limiting and cost

- OpenRouter's published limits for `:free` models are 20 requests a minute and 50 a day, rising to 1,000 a day after 10 credits have been bought (checked 4 December 2026; re-check before release). The allowance is shared by the whole app, and free models can be withdrawn or throttled.
- Required: per-member limits, a global daily limit, a daily spend ceiling for each provider, model allow-list, timeouts, fallback order, cache, and an off switch in Admin.

### 8.2 Data rules before release

- Account settings must refuse providers that train on or publish prompts; require zero data retention where the model allows it. Several free models may not qualify, so test the allow-list with these settings on.
- OpenRouter is a new processor with onward model providers: privacy notice, cross-border wording and owner approval are needed [attorney review].

### 8.3 Release gate

Tests for routing, limits, charging, refusals and all three languages; native-speaker review of Afrikaans and isiZulu safety messages; live cost check; legal copy; pop-up notification and approved email.

## 9. PSIE: Puntr Sports Intelligence Engine

[Planned] Begins after rugby and basketball are introduced. PFIE keeps its name until then.

Purpose: a proprietary framework combining external verified ingestion with internal learning pathways, to give members sports intelligence and analysis worth paying for.

| Pathway | Contents |
|---|---|
| External verified ingestion | Official and trusted sources per sport, with source rights recorded, corroboration and provenance |
| Internal learning | Consented activity, picks graded against verified results, PUNT AI ratings and opted-in transcripts, evaluation datasets |
| Intelligence | Retrieval over verified facts, analysis with citations, calibration against outcomes |
| Delivery | PUNT AI, match pages and later partner products |

What is Puntr's own: the framework, verification metadata, identifiers, community data and evaluations. Third-party facts and model output carry other parties' terms [attorney review].

Gates for each sport: data provider and rights; entity model (basketball and rugby scoring, periods and tables differ from football); grading rules; validation tests; coverage page; PUNT AI scope update approved by the owner.

Gates for calling it PSIE: both sports live and graded correctly; one provenance model across sports; evaluation figures that support any quality claim; names updated in product, admin and documents.

## 10. Roadmap

| When | Item |
|---|---|
| Now | PFIE reliability backlog; confirm PUNT AI v1 plan |
| Before 11 December | Build and test PUNT AI v1 on Parallel; settle budget and chat-data decisions |
| 11 December | Start OpenRouter integration |
| 14 December | Release OpenRouter path; isiZulu |
| Weekly | Review AI spend and usage; adjust budgets |
| With rugby and basketball | Extend ingestion; prompt PUNT AI scope update |
| After both | Transition to PSIE |

The 11 to 14 December window is short for a new provider, a new language and consent changes. If it tightens, hold isiZulu or transcript capture rather than the safety and budget controls.

## 11. Open decisions

1. Final PUNT AI v1 plan.
2. Chat text capture: opt-in basis, retention and wording.
3. How long history stays on the device.
4. Parallel budget family and the $200 allowance.
5. Owner approval of OpenRouter as a processor.
6. Who reviews isiZulu and Afrikaans safety wording.
