/**
 * The daily content run: schedule -> topic -> research -> extraction -> consolidation -> Parallel writing/revision/review -> quality gate -> publish or queue -> audit log.
 *
 * Guarantees:
 * - One job per key (idempotent). A second call for the same day stops at the lock.
 * - Every run that starts ends with a job row in `succeeded`, `failed` or `skipped`, and a log trail. No silent exits.
 * - Parallel-authored drafts may publish with QA warnings when automatic publishing is enabled; warnings remain attached for owner review.
 * - If research or every model fails, nothing is written to the newsroom and what is already published stays.
 */
import { sastDate } from "@/lib/sast";

import { missingCredentials, type ContentEnv } from "./config";
import { modelQuotaOptions } from "./usage";
import { ProviderError } from "./http";
import { competitionFor, withSectionImages } from "./images";
import { AllModelsFailed, createModelRouter } from "./model-router";
import { articleRequest, parseReview, reviewRequest, revisionRequest } from "./prompt";
import { projectSources, rankHits, sportsBrief, toSource } from "./research";
import { dailyJobKey, kindForDay, sastDayNumber } from "./schedule";
import type {
  ArticleDraft,
  ContentKind,
  ContentStore,
  ExtractProvider,
  JobTrigger,
  LlmProvider,
  QualityReport,
  ResearchSource,
  SearchProvider,
} from "./types";
import {
  parseDraft,
  readabilityProblems,
  readingMinutes,
  slugFor,
  validateDraft,
} from "./validate";

export interface PipelineDeps {
  store: ContentStore;
  env: ContentEnv;
  search: SearchProvider | null;
  extract: ExtractProvider | null;
  llm: LlmProvider | null;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  /** Tells the owner about every scheduled article (and failed runs). Optional; never blocks the run. */
  notify?: (event: ContentNotice) => Promise<void>;
}

export type ContentNotice =
  | {
      kind: "article";
      title: string;
      slug: string;
      published: boolean;
      passed: boolean;
      score: number;
      issues: string[];
    }
  | { kind: "failure"; error: string; attempt: number };

export interface RunOptions {
  trigger: JobTrigger;
  kind?: ContentKind;
  /** Manual rerun: takes over a failed or stuck job for the same key. */
  force?: boolean;
  /** Runs everything except saving the article. */
  dry?: boolean;
  /** Moves the sports beat on by this many places (several sports articles on one day). */
  beatOffset?: number;
  slot?: "breaking" | "editorial" | "intelligence";
}

export type RunOutcome =
  | {
      ok: true;
      status: "published" | "queued_for_review" | "dry_run";
      jobId: string;
      kind: ContentKind;
      model: string;
      quality: QualityReport;
      articleId?: string;
    }
  | { ok: true; status: "disabled" | "already_ran"; kind?: ContentKind }
  | { ok: true; status: "no_supported_story"; jobId: string; kind: ContentKind }
  | { ok: false; status: "failed"; jobId: string; kind: ContentKind; error: string };

class StageError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "StageError";
  }
}

const MIN_SOURCE_CHARS = 200;
/** Up to two rewrites: the first by the writing model, the second by Parallel Low to stay inside the US$12 newsroom budget. */
const MAX_REVISIONS = 2;
/** A rewrite takes about 50 seconds and the review that follows about 15; start one only with this much time left. */
const REVISION_MIN_BUDGET_MS = 75_000;
const REVIEW_MIN_BUDGET_MS = 20_000;
/** The writer's answer when the research holds no current story (Breaking News). */
const NO_STORY_TITLE = "NO_SUPPORTED_STORY";

/** Orders drafts: fewer critical problems first, then the higher score. */
function better(a: QualityReport, b: QualityReport): boolean {
  const ca = a.issues.filter((i) => i.critical).length;
  const cb = b.issues.filter((i) => i.critical).length;
  return ca < cb || (ca === cb && a.score > b.score);
}

/** What a rewrite is asked to fix: every critical problem, plus plain-language problems. */
function problemsToFix(report: QualityReport): string[] {
  return report.issues
    .filter((i) => i.critical || i.code === "hard_to_read" || i.code === "few_paragraphs")
    .map((i) => (i.code === "hard_to_read" ? `hard to read: ${i.detail}` : i.detail));
}
const SEARCH_RESULTS = 12;
const PAGES_TO_READ = 4;

export async function runContentJob(deps: PipelineDeps, options: RunOptions): Promise<RunOutcome> {
  const now = deps.now ?? (() => new Date());
  const started = now();
  const { store, env } = deps;
  const settings = await store.settings();

  if (options.trigger === "cron" && !settings.enabled) return { ok: true, status: "disabled" };

  const updates = await store.pendingProjectUpdates(5);
  const choice = options.kind
    ? { kind: options.kind, reason: "chosen for this run" }
    : options.slot
      ? { kind: "sports" as const, reason: `scheduled ${options.slot} editorial slot` }
      : kindForDay(settings, updates.length > 0, started);
  const kind = choice.kind;

  // The schedule and a forced rerun share the day's key; any other manual run gets its own.
  const jobKey =
    options.trigger === "cron" || options.force
      ? dailyJobKey(started, options.slot)
      : `manual:${started.toISOString()}`;
  const job = await store.claimJob({
    jobKey,
    kind,
    trigger: options.trigger,
    force: options.force === true,
  });
  if (!job) return { ok: true, status: "already_ran", kind };

  const log = (stage: string, level: "info" | "warn" | "error", message: string, data?: unknown) =>
    store.log(job.id, stage, level, message, data).catch(() => undefined);
  const budgetLeft = () => env.runBudgetMs - (now().getTime() - started.getTime());
  const checkBudget = (stage: string) => {
    if (budgetLeft() <= 0)
      throw new StageError("time_budget_exceeded", `out of time before ${stage}`);
  };

  try {
    await log("schedule", "info", `${kind} article (${choice.reason}), attempt ${job.attempt}`);
    if (env.refusedModels.length > 0)
      await log(
        "schedule",
        "warn",
        "models refused because they are not on the approved model list",
        env.refusedModels,
      );

    const missing = missingCredentials(env, kind);
    if (missing.length > 0 || !deps.llm || (kind === "sports" && !deps.search))
      throw new StageError(
        "pending_credentials",
        `missing: ${missing.join(", ") || "provider not configured"}`,
      );
    if (kind === "development" && updates.length === 0)
      throw new StageError("no_project_updates", "no approved project update is waiting");

    // Research.
    let sources: ResearchSource[];
    let beat = "Puntr";
    if (kind === "development") {
      sources = projectSources(updates);
      await log("research", "info", `${sources.length} approved project update(s)`);
    } else {
      const brief = sportsBrief(
        sastDayNumber(started) + (options.beatOffset ?? 0),
        started,
        options.slot,
      );
      beat = brief.beat;
      await log("topic", "info", `beat: ${beat}`, brief.queries);
      sources = await research(deps, brief, log, options.slot);
    }
    checkBudget("writing");

    // Writing, through the Parallel-first editorial model router.
    const usage = await store.usageToday().catch(() => ({}) as Record<string, number>);
    const quota = modelQuotaOptions(env.models, usage, env.dailyRequestCap);
    const router = createModelRouter(deps.llm, {
      models: env.models,
      ...quota,
      ...(deps.sleep ? { sleep: deps.sleep } : {}),
      onAttempt: async (a) => {
        if (a.outcome === "skipped_cap" || a.outcome === "refused_not_free") {
          await log("model", "warn", `${a.model}: ${a.outcome}`, a.detail);
          return;
        }
        const effort = /^parallel-(low|medium|high)$/.exec(a.model)?.[1];
        const provider = effort ? `parallel-chat:${effort}` : `gemini:${a.model}`;
        await store
          .countUsage(provider, a.outcome === "ok" ? "ok" : "error")
          .catch(() => undefined);
        if (a.outcome !== "ok")
          await log("model", "warn", `${a.model} failed: ${a.outcome}`, a.detail);
      },
    });

    const recent = await store.recentTitles(30);
    const request = articleRequest({
      kind,
      beat,
      today: sastDate(started),
      sources,
      recentTitles: recent.map((r) => r.title).slice(0, 10),
      ...(options.slot ? { slot: options.slot } : {}),
    });

    let written = await router.generate(request);
    let draft = parseDraft(written.text);
    if (!draft) {
      await log(
        "writing",
        "warn",
        `${written.model} returned an answer that is not a valid article; one more try`,
      );
      checkBudget("second writing attempt");
      const other = env.models.find((m) => m !== written.model);
      written = await router.generate(request, other);
      draft = parseDraft(written.text);
    }
    if (!draft)
      throw new StageError(
        "invalid_generated_content",
        "the model's answer was not a valid article twice",
      );
    await log("writing", "info", `draft by ${written.model}: "${draft.title}"`);

    // Writer gave up: the research holds no current story. Nothing is saved, so the review queue is not filled with
    // notes saying there is no story (7 of 15 Breaking News runs, 5 to 19 Dec 2026).
    if (
      draft.title.trim() === NO_STORY_TITLE ||
      (draft.claims.length === 0 && draft.body.length < 900)
    ) {
      await log("writing", "warn", "no supported story in the research; nothing saved", draft.body);
      await store.finishJob(job.id, {
        status: "skipped",
        model: written.model,
        error: "no_supported_story: the research held no current story to report",
      });
      return { ok: true, status: "no_supported_story", jobId: job.id, kind };
    }

    // Up to two rewrites while the draft fails a critical check (too short, a claim not in its source, ...) or is
    // hard to read. A rewrite is kept only when it is better than the draft it replaces.
    const gate = (d: ArticleDraft) =>
      validateDraft({
        draft: d,
        kind,
        sources,
        recentTitles: recent.map((r) => r.title),
        reviewerUnsupported: [],
        ...(options.slot ? { slot: options.slot } : {}),
      });
    let current = gate(draft);
    for (let round = 1; round <= MAX_REVISIONS; round++) {
      const problems = problemsToFix(current);
      if (problems.length === 0) break;
      // A second rewrite only when the first one helped and few problems are left.
      if (round > 1 && current.critical && problems.length > 4) break;
      if (budgetLeft() <= REVISION_MIN_BUDGET_MS) {
        await log("revision", "warn", "no time left for a rewrite", problems);
        break;
      }
      const revisionModel = round === 1 ? written.model : "parallel-low";
      await log(
        "revision",
        "info",
        `round ${round}: asking ${revisionModel} to fix ${problems.length} problem(s)`,
        problems,
      );
      try {
        const revised = await router.generate(
          revisionRequest(request, draft, problems, sources),
          revisionModel,
        );
        const revisedDraft = parseDraft(revised.text);
        if (!revisedDraft) {
          await log("revision", "warn", "the rewrite was not a valid article; keeping the draft");
          break;
        }
        const revisedReport = gate(revisedDraft);
        if (!better(revisedReport, current)) {
          await log(
            "revision",
            "warn",
            `rewrite by ${revised.model} was no better (score ${revisedReport.score}); keeping the draft`,
          );
          break;
        }
        draft = revisedDraft;
        written = revised;
        current = revisedReport;
        await log(
          "revision",
          "info",
          `revised by ${revised.model}: "${revisedDraft.title}" (score ${revisedReport.score})`,
        );
      } catch (error) {
        await log("revision", "warn", "revision did not run", describe(error));
        break;
      }
    }

    // Re-check after the optional revision. A draft that still has critical evidence failures is
    // sent to the editorial queue without spending another model call on an independent review.
    const preReviewQuality = validateDraft({
      draft,
      kind,
      sources,
      recentTitles: recent.map((r) => r.title),
      reviewerUnsupported: [],
      ...(options.slot ? { slot: options.slot } : {}),
    });

    // A separate Parallel review pass checks only drafts that have cleared critical deterministic checks.
    let reviewerUnsupported: string[] = [];
    let reviewRan = false;
    if (preReviewQuality.critical) {
      const problems = preReviewQuality.issues.filter((i) => i.critical).map((i) => i.detail);
      await log(
        "review",
        "warn",
        "independent review skipped: draft still has critical QA issues",
        problems,
      );
    } else if (budgetLeft() > REVIEW_MIN_BUDGET_MS) {
      try {
        // The fact check always prefers Medium, also when Parallel Low made the last rewrite.
        const review = await router.generate(
          reviewRequest(draft, sources, options.slot),
          "parallel-medium",
        );
        const parsed = parseReview(review.text);
        if (parsed) {
          reviewerUnsupported = parsed;
          reviewRan = true;
          await log(
            "review",
            "info",
            `${review.model} flagged ${parsed.length} statement(s)`,
            parsed,
          );
        } else {
          await log("review", "warn", "review answer could not be read");
        }
      } catch (error) {
        await log("review", "warn", "independent review did not run", describe(error));
      }
    } else {
      await log("review", "warn", "independent review skipped: not enough time left in this run");
    }

    // Quality gate.
    const quality = validateDraft({
      draft,
      kind,
      sources,
      recentTitles: recent.map((r) => r.title),
      reviewerUnsupported,
      ...(options.slot ? { slot: options.slot } : {}),
    });
    await log(
      "quality",
      quality.critical ? "warn" : "info",
      `score ${quality.score}${readabilityProblems(draft.body).length === 0 ? ", plain language" : ""}`,
      quality.issues,
    );

    // `enabled` guards publishing for every trigger: a manual run while the engine is off can only ever produce a review-queue article.
    const passed = reviewRan && !quality.critical && quality.score >= settings.minQuality;
    // Parallel-authored articles may publish below the score threshold, as requested, but never
    // bypass a critical evidence failure or the independent review. Those drafts remain in REVIEW.
    const publish =
      settings.enabled &&
      settings.autoPublish &&
      reviewRan &&
      !quality.critical &&
      (passed || written.model === "parallel-medium");

    if (options.dry) {
      await store.finishJob(job.id, {
        status: "succeeded",
        model: written.model,
        report: { dry: true, quality, reviewRan, published: false },
      });
      return { ok: true, status: "dry_run", jobId: job.id, kind, model: written.model, quality };
    }

    const cited = [...new Set(draft.claims.map((c) => c.source))];
    // Owner rule (19 Dec 2026): images between sections on every Newsroom article. Sports articles get section
    // cards from the fixed set; development updates are about Puntr itself and get none from it.
    const body =
      kind === "sports"
        ? withSectionImages(draft.body, {
            competition: competitionFor(beat, `${draft.title}\n${draft.body}`),
            reviewed: reviewRan,
          })
        : draft.body;
    const saved = await store.saveArticle({
      jobId: job.id,
      article: {
        slug: `${slugFor(draft.title, sastDate(started))}${options.slot ? `-${options.slot}` : ""}`,
        title: draft.title,
        excerpt: draft.excerpt,
        body,
        category:
          options.slot === "breaking"
            ? "breaking"
            : options.slot === "editorial"
              ? "editorial"
              : options.slot === "intelligence"
                ? "intelligence"
                : kind === "sports"
                  ? "sports"
                  : "product",
        tags: draft.tags.slice(0, 6).map((t) => t.toLowerCase()),
        seoTitle: draft.seoTitle.slice(0, 60),
        seoDescription: draft.seoDescription.slice(0, 160),
        readingMinutes: readingMinutes(draft.body),
        status: publish ? "PUBLISHED" : "REVIEW",
        aiModel: written.model,
        qualityScore: quality.score,
        qualityIssues: quality.issues,
      },
      sources,
      usedSourceIndexes: cited,
      projectUpdateIds: kind === "development" ? updates.map((u) => u.id) : [],
    });
    if (settings.nextKindOverride) await store.clearKindOverride().catch(() => undefined);

    await log("publish", "info", publish ? "published" : "queued for editorial review", {
      reviewRan,
      passed,
      qualityScore: quality.score,
      publishedWithQaWarnings: publish && !passed,
      model: written.model,
    });
    await store.finishJob(job.id, {
      status: "succeeded",
      articleId: saved.id,
      model: written.model,
      report: { quality, reviewRan, published: publish, sources: sources.length },
    });
    if (deps.notify)
      await deps
        .notify({
          kind: "article",
          title: draft.title,
          slug: slugFor(draft.title, sastDate(started)),
          published: publish,
          passed,
          score: quality.score,
          issues: quality.issues.map(
            (i) => `${i.critical ? "CRITICAL " : ""}${i.code}: ${i.detail}`,
          ),
        })
        .catch(() => undefined);
    return {
      ok: true,
      status: publish ? "published" : "queued_for_review",
      jobId: job.id,
      kind,
      model: written.model,
      quality,
      articleId: saved.id,
    };
  } catch (error) {
    const message = describe(error);
    await log("failure", "error", message);
    await store.finishJob(job.id, { status: "failed", error: message }).catch(() => undefined);
    if (deps.notify && options.trigger === "cron")
      await deps
        .notify({ kind: "failure", error: message, attempt: job.attempt })
        .catch(() => undefined);
    return { ok: false, status: "failed", jobId: job.id, kind, error: message };
  }
}

async function research(
  deps: PipelineDeps,
  brief: { objective: string; queries: string[] },
  log: (
    stage: string,
    level: "info" | "warn" | "error",
    message: string,
    data?: unknown,
  ) => Promise<void>,
  slot?: "breaking" | "editorial" | "intelligence",
): Promise<ResearchSource[]> {
  const { store, search, extract } = deps;
  if (!search) throw new StageError("pending_credentials", "search provider not configured");

  let hits;
  try {
    hits = await search.search({
      objective: brief.objective,
      queries: brief.queries,
      maxResults: SEARCH_RESULTS,
    });
    await store.countUsage(search.name, "ok").catch(() => undefined);
  } catch (error) {
    await store.countUsage(search.name, "error").catch(() => undefined);
    throw new StageError("research_failed", `search failed: ${describe(error)}`);
  }
  const ranked = rankHits(hits, PAGES_TO_READ + 2, slot);
  await log(
    "research",
    "info",
    `${hits.length} result(s), ${ranked.length} kept`,
    ranked.map((h) => h.url),
  );

  // Read the best pages in full. A page that cannot be read falls back to the search excerpt (graceful degradation).
  const pages = await Promise.all(
    ranked.map(async (hit, i) => {
      if (!extract || i >= PAGES_TO_READ) return null;
      try {
        const page = await extract.extract(hit.url);
        await store.countUsage(extract.name, "ok").catch(() => undefined);
        return page;
      } catch (error) {
        await store.countUsage(extract.name, "error").catch(() => undefined);
        await log(
          "extraction",
          "warn",
          `could not read ${hit.url}; using the search excerpt`,
          describe(error),
        );
        return null;
      }
    }),
  );
  if (!extract)
    await log(
      "extraction",
      "warn",
      "no extraction provider configured; using search excerpts only",
    );

  const sources = ranked
    .map((hit, i) => toSource(0, hit, pages[i] ?? null))
    .filter((s) => s.text.length >= MIN_SOURCE_CHARS)
    .map((s, i) => ({ ...s, index: i + 1 }));
  const domains = new Set(sources.map((s) => s.domain));
  const minimumDomains = slot === "editorial" || slot === "intelligence" ? 3 : 2;
  if (sources.length < minimumDomains || domains.size < minimumDomains)
    throw new StageError(
      "insufficient_research",
      `${sources.length} usable source(s) from ${domains.size} site(s); at least ${minimumDomains} independent sites are needed for ${slot ?? "this article"}`,
    );
  await log("consolidation", "info", `${sources.length} source(s) from ${domains.size} site(s)`);
  return sources;
}

function describe(error: unknown): string {
  if (error instanceof StageError) return `${error.code}: ${error.message}`;
  if (error instanceof AllModelsFailed) return `all_models_failed: ${error.message}`;
  if (error instanceof ProviderError) return error.message;
  if (error instanceof Error) return `unexpected: ${error.message.slice(0, 200)}`;
  return "unexpected error";
}
