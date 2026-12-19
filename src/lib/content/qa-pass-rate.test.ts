/**
 * Newsroom QA pass rate (19 Dec 2026). From 4 to 19 Dec only 11 of 46 generated articles were published. These tests
 * pin the fixes: equivalent number and quote spellings match, rewrites fit Parallel's 20,000-character limit, a run
 * with no story saves nothing, Breaking News searches the day's beat, and the copy is checked for plain language.
 * Invented numbers, quotes and claims must still fail.
 */
import { describe, expect, it } from "vitest";

import { modelsForContentSlot, readContentEnv } from "./config";
import { runContentJob, type PipelineDeps } from "./pipeline";
import {
  articleRequest,
  PARALLEL_MAX_INPUT_CHARS,
  revisionRequest,
  reviewRequest,
  sourcesBlock,
} from "./prompt";
import { rankHits, sportsBrief, stripBoilerplate, toSource } from "./research";
import { fakeExtract, fakeLlm, fakeSearch, memoryStore, SAMPLE_HITS, sampleDraft } from "./testing";
import type { LlmRequest, ResearchSource } from "./types";
import {
  canonicalNumbers,
  numberTokens,
  quoteInSource,
  readability,
  readabilityProblems,
  validateDraft,
} from "./validate";

const noSleep = async () => undefined;

function sources(): ResearchSource[] {
  return rankHits(SAMPLE_HITS, 6).map((hit, i) => toSource(i + 1, hit, null));
}

function deps(overrides: Partial<PipelineDeps> = {}): PipelineDeps {
  const env = readContentEnv({ PARALLEL_API_KEY: "p-key-123456", FIRECRAWL_API_KEY: "f" });
  return {
    store: memoryStore(),
    // As the cron route sets it: Parallel Medium, then Parallel Low.
    env: { ...env, models: modelsForContentSlot(env.models) },
    search: fakeSearch(),
    extract: fakeExtract(),
    llm: fakeLlm(),
    now: () => new Date("2026-11-14T04:00:00Z"),
    sleep: noSleep,
    ...overrides,
  };
}

const size = (r: LlmRequest) => r.system.length + r.prompt.length;

function bigSources(): ResearchSource[] {
  return Array.from({ length: 6 }, (_, i) => ({
    index: i + 1,
    url: `https://site${i}.example/news/story`,
    domain: `site${i}.example`,
    title: `Story ${i}`,
    publishedAt: "2026-12-18",
    text: `Source ${i} opening line about the match. `.repeat(60).slice(0, 2_000),
    via: "extract" as const,
  }));
}

describe("number and quote matching", () => {
  it("treats equivalent spellings of a number as the same number", () => {
    expect(canonicalNumbers("the 2025/26 season")).toBe("the 2025-26 season");
    expect(canonicalNumbers("the 2025-2026 season")).toBe("the 2025-26 season");
    expect(canonicalNumbers("won 2 - 1, 61.0% possession, 1,500 fans")).toBe(
      "won 2-1, 61% possession, 1500 fans",
    );
    expect(canonicalNumbers("3.05 xG")).toBe("3.05 xG");
    expect(numberTokens("in 2025/26 they won 3:1")).toEqual(["2025-26", "3-1"]);
  });
  it("accepts a source number written another way but still blocks an invented one", () => {
    const list = sources();
    list[0] = {
      ...list[0]!,
      text: `${list[0]!.text} They had 61% of the ball in the 2025/26 season.`,
    };
    const draft = sampleDraft();
    draft.body += "\n\nSundowns had 61.0% of the ball in the 2025-26 season.";
    const ok = validateDraft({ draft, kind: "sports", sources: list, recentTitles: [] });
    expect(ok.issues.map((i) => i.code)).not.toContain("number_not_in_sources");

    draft.body += "\n\nThey had 63.3% of the ball against Chiefs.";
    const bad = validateDraft({ draft, kind: "sports", sources: list, recentTitles: [] });
    expect(bad.issues.map((i) => i.code)).toContain("number_not_in_sources");
  });
  it("matches a quote that differs only in punctuation, and checks each part of an ellipsis quote", () => {
    const page =
      "Coach Miguel Cardoso said: the team showed character, in a difficult second half.";
    expect(quoteInSource("the team showed character in a difficult second half", page)).toBe(true);
    expect(quoteInSource("Miguel Cardoso said ... showed character, in a difficult", page)).toBe(
      true,
    );
    expect(quoteInSource("showed character ... in a terrible second half", page)).toBe(false);
    expect(quoteInSource("the team showed real character", page)).toBe(false);
    expect(quoteInSource("second half ... Coach Miguel Cardoso", page)).toBe(false); // wrong order
  });
});

describe("plain language", () => {
  it("passes short, plain sentences and flags long, dense ones", () => {
    expect(readabilityProblems(sampleDraft().body)).toEqual([]);
    const dense = Array.from(
      { length: 6 },
      () =>
        "On those comparative figures, the considerably higher expected-goals accumulation demonstrates that the " +
        "organisational characteristics underpinning their attacking productivity are not necessarily indicative of " +
        "sustainable competitive superiority across the remainder of the domestic season.",
    ).join(" ");
    const r = readability(dense);
    expect(r.averageWords).toBeGreaterThan(25);
    expect(readabilityProblems(dense).length).toBeGreaterThan(0);
    const draft = sampleDraft();
    draft.body = `${draft.body}\n\n${dense}\n\n${dense}\n\n${dense}`;
    const report = validateDraft({ draft, kind: "sports", sources: sources(), recentTitles: [] });
    const hard = report.issues.find((i) => i.code === "hard_to_read");
    expect(hard?.critical).toBe(false);
  });
  it("tells the writer to use plain language", () => {
    const req = articleRequest({
      kind: "sports",
      beat: "Betway Premiership",
      today: "2026-12-19",
      sources: sources(),
      recentTitles: [],
      slot: "intelligence",
    });
    expect(req.system).toContain("Plain language");
    expect(req.system).toContain("Never use any form of the word 'guarantee'");
    expect(req.system).toContain("Use double quotation marks ONLY around words copied exactly");
  });
});

describe("Parallel request size", () => {
  it("keeps the article, rewrite and review requests under 20,000 characters", () => {
    const list = bigSources();
    const original = articleRequest({
      kind: "sports",
      beat: "Editorial Analysis: Betway Premiership",
      today: "2026-12-19",
      sources: list,
      recentTitles: Array.from({ length: 10 }, (_, i) => `An earlier article title number ${i}`),
      slot: "editorial",
    });
    expect(size(original)).toBeLessThan(PARALLEL_MAX_INPUT_CHARS);
    const longDraft = sampleDraft({ body: "Sundowns won again. ".repeat(500) });
    const problems = Array.from({ length: 20 }, (_, i) => `"${i}" appears in no source`);
    const revision = revisionRequest(original, longDraft, problems, list);
    expect(size(revision)).toBeLessThan(PARALLEL_MAX_INPUT_CHARS);
    expect(revision.prompt).toContain("failed these checks");
    expect(revision.prompt).toContain('<source n="6"');
    expect(size(reviewRequest(longDraft, list, "editorial"))).toBeLessThan(
      PARALLEL_MAX_INPUT_CHARS,
    );
  });
  it("shares the room between sources without dropping one or changing its words", () => {
    const list = bigSources();
    const block = sourcesBlock(list, 6_000);
    expect(block.length).toBeLessThanOrEqual(6_000);
    for (const s of list) {
      expect(block).toContain(`<source n="${s.index}"`);
      expect(block).toContain(s.text.slice(0, 200));
    }
    expect(sourcesBlock(list)).toContain(list[0]!.text);
  });
});

describe("research", () => {
  it("searches the day's international beat for Breaking News", () => {
    // Day numbers rotate Betway Premiership, EPL, UCL, South African football.
    const epl = sportsBrief(1, new Date("2026-12-18T04:00:00Z"), "breaking");
    expect(epl.beat).toBe("Breaking News: English Premier League");
    expect(epl.queries.some((q) => q.includes("premierleague.com"))).toBe(true);
    const ucl = sportsBrief(2, new Date("2026-12-19T04:00:00Z"), "breaking");
    expect(ucl.queries.some((q) => q.includes("uefa.com"))).toBe(true);
    const psl = sportsBrief(0, new Date("2026-12-17T04:00:00Z"), "breaking");
    expect(psl.queries.some((q) => q.includes("psl.co.za"))).toBe(true);
  });
  it("drops page menus and buttons but keeps sentences and short lines with numbers", () => {
    const page = [
      "Home",
      "[Fixtures](/fixtures)",
      "Subscribe to our newsletter",
      "Sundowns 3-0 Polokwane",
      "Mamelodi Sundowns beat Polokwane City at Loftus Versfeld on Saturday afternoon.",
      "Share",
    ].join("\n");
    expect(stripBoilerplate(page)).toBe(
      "Sundowns 3-0 Polokwane\nMamelodi Sundowns beat Polokwane City at Loftus Versfeld on Saturday afternoon.",
    );
  });
});

describe("pipeline", () => {
  it("saves nothing and does not retry when the research holds no story", async () => {
    const d = deps({
      llm: fakeLlm(() =>
        JSON.stringify(
          sampleDraft({
            title: "NO_SUPPORTED_STORY",
            body: "The sources hold no current development.",
            claims: [],
          }),
        ),
      ),
    });
    const store = d.store as ReturnType<typeof memoryStore>;
    const out = await runContentJob(d, { trigger: "cron", slot: "breaking" });
    expect(out.status).toBe("no_supported_story");
    expect(store.articles).toHaveLength(0);
    expect([...store.jobs.values()][0]?.status).toBe("skipped");
    // A skipped job is not claimed again by the 20- and 40-minute retries.
    expect((await runContentJob(d, { trigger: "cron", slot: "breaking" })).status).toBe(
      "already_ran",
    );
  });
  it("makes a second, cheaper rewrite when the first one helped, then publishes the fixed draft", async () => {
    const twoBad = sampleDraft();
    twoBad.body += "\n\nA crowd of 45000 watched. The gate was 31000.";
    const oneBad = sampleDraft();
    oneBad.body += "\n\nA crowd of 45000 watched.";
    const llm = fakeLlm((model, r) => {
      if (r.system.startsWith("You are an independent fact checker")) return '{"unsupported":[]}';
      if (!r.prompt.includes("failed these checks")) return JSON.stringify(twoBad);
      return JSON.stringify(model === "parallel-low" ? sampleDraft() : oneBad);
    });
    const d = deps({ llm });
    const out = await runContentJob(d, { trigger: "cron" });
    expect(llm.calls).toEqual([
      { model: "parallel-medium", review: false },
      { model: "parallel-medium", review: false },
      { model: "parallel-low", review: false },
      { model: "parallel-medium", review: true },
    ]);
    // Low made the last rewrite, so the article must also reach the score threshold: it does (100).
    expect(out.status).toBe("published");
  });
  it("keeps the earlier draft when a rewrite is worse", async () => {
    const oneBad = sampleDraft();
    oneBad.body += "\n\nA crowd of 45000 watched.";
    const worse = sampleDraft();
    worse.body += "\n\nA crowd of 45000 watched. The gate was 31000. Tickets cost 120.";
    const llm = fakeLlm((_m, r) => {
      if (r.system.startsWith("You are an independent fact checker")) return '{"unsupported":[]}';
      return JSON.stringify(r.prompt.includes("failed these checks") ? worse : oneBad);
    });
    const d = deps({ llm });
    const store = d.store as ReturnType<typeof memoryStore>;
    const out = await runContentJob(d, { trigger: "cron" });
    expect(out.status).toBe("queued_for_review");
    expect(llm.calls).toHaveLength(2);
    expect(store.logs.some((l) => l.message.includes("was no better"))).toBe(true);
  });
});
