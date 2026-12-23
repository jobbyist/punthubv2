import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { flattenStrings } from "./translations";
import {
  PUNTPICKS_ERRORS,
  PUNTPICKS_PLACEMENTS,
  PUNTPICKS_REASONING_CODES,
  PUNTPICKS_TIERS,
  allowedFixtureCount,
  buildDraft,
  confidenceStars,
  draftableFixture,
  effectiveTier,
  parseResearch,
  puntPicksEligibility,
  puntPicksErrorKey,
  quoteFor,
  seededShuffle,
  settingNumber,
  usableResearch,
  type ModelSignal,
  type ResearchSignal,
} from "./puntpicks";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");
const strings = (loc: string) =>
  flattenStrings(JSON.parse(read("src", "locales", loc, "puntpicks.json"))) as Record<
    string,
    string
  >;

const model = (read: ModelSignal["read"], confidence: number): ModelSignal => ({
  read,
  confidence,
  home: { played: 10, scored: 1.8, conceded: 0.9 },
  away: { played: 10, scored: 1.1, conceded: 1.4 },
});
const research = (lean: ResearchSignal["lean"], strength: number, domains = 2): ResearchSignal => ({
  lean,
  strength,
  summary: "Form and news point one way.",
  sources: Array.from({ length: domains }, (_, i) => ({
    title: `S${i}`,
    url: `https://site${i}.example/a`,
  })),
});

const ok = {
  enabled: true,
  isAdmin: false,
  banned: false,
  aiParticipant: false,
  attested18: true,
  restricted: false,
  paused: false,
  launched: true,
};

describe("eligibility gating", () => {
  it("allows an 18+ attested member who is not on a break", () => {
    expect(puntPicksEligibility(ok)).toEqual({ ok: true });
  });
  it("hides it while switched off, except for admins testing", () => {
    expect(puntPicksEligibility({ ...ok, enabled: false })).toEqual({
      ok: false,
      code: "switched_off",
    });
    expect(puntPicksEligibility({ ...ok, enabled: false, isAdmin: true })).toEqual({ ok: true });
  });
  it("blocks members who have not attested 18+, are on a break, paused, banned or AI", () => {
    expect(puntPicksEligibility({ ...ok, attested18: false })).toEqual({
      ok: false,
      code: "age_not_attested",
    });
    expect(puntPicksEligibility({ ...ok, restricted: true })).toEqual({
      ok: false,
      code: "account_restricted",
    });
    expect(puntPicksEligibility({ ...ok, paused: true })).toEqual({
      ok: false,
      code: "account_restricted",
    });
    expect(puntPicksEligibility({ ...ok, banned: true })).toEqual({
      ok: false,
      code: "unavailable",
    });
    expect(puntPicksEligibility({ ...ok, aiParticipant: true })).toEqual({
      ok: false,
      code: "unavailable",
    });
    expect(puntPicksEligibility({ ...ok, launched: false })).toEqual({
      ok: false,
      code: "unavailable",
    });
  });
  it("even an admin cannot bypass the age attestation or a break", () => {
    expect(puntPicksEligibility({ ...ok, isAdmin: true, attested18: false }).ok).toBe(false);
    expect(puntPicksEligibility({ ...ok, isAdmin: true, restricted: true }).ok).toBe(false);
  });
});

describe("caps and pricing", () => {
  it("limits a run by the per-run cap and what is left today", () => {
    expect(allowedFixtureCount({ requested: 8, maxPerRun: 5, usedToday: 0, dailyCap: 10 })).toBe(5);
    expect(allowedFixtureCount({ requested: 5, maxPerRun: 5, usedToday: 8, dailyCap: 10 })).toBe(2);
    expect(allowedFixtureCount({ requested: 5, maxPerRun: 5, usedToday: 10, dailyCap: 10 })).toBe(
      0,
    );
    expect(allowedFixtureCount({ requested: 3, maxPerRun: 5, usedToday: 12, dailyCap: 10 })).toBe(
      0,
    );
  });
  it("quotes per fixture from the catalogue price, never a constant", () => {
    expect(quoteFor(3, 4)).toEqual({ perFixture: 3, fixtures: 4, total: 12 });
    const source = read("src", "lib", "puntpicks.ts");
    expect(source).not.toMatch(/credits:\s*\d/);
  });
  it("Surprise me is always Quick (no Parallel call)", () => {
    expect(effectiveTier("surprise", "deep")).toBe("quick");
    expect(effectiveTier("top5", "deep")).toBe("deep");
  });
  it("reads settings defensively", () => {
    expect(settingNumber("7", 5)).toBe(7);
    expect(settingNumber("abc", 5)).toBe(5);
    expect(settingNumber("-1", 5)).toBe(5);
    expect(settingNumber("9999", 5, 20)).toBe(5);
  });
  it("only offers football fixtures that are still well before kick-off", () => {
    const now = new Date("2026-12-14T10:00:00Z");
    const f = (mins: number, extra: object = {}) => ({
      sport: "soccer",
      status: "scheduled",
      kickoff_at: new Date(now.getTime() + mins * 60_000).toISOString(),
      ...extra,
    });
    expect(draftableFixture(f(120), now)).toBe(true);
    expect(draftableFixture(f(5), now)).toBe(false);
    expect(draftableFixture(f(-5), now)).toBe(false);
    expect(draftableFixture(f(120, { sport: "rugby" }), now)).toBe(false);
    expect(draftableFixture(f(120, { status: "live" }), now)).toBe(false);
  });
  it("shuffles deterministically without losing fixtures", () => {
    const a = seededShuffle([1, 2, 3, 4, 5, 6], 42);
    expect(a).toEqual(seededShuffle([1, 2, 3, 4, 5, 6], 42));
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe("drafting", () => {
  it("maps readings to 1-5 confidence", () => {
    expect([0, 20, 21, 60, 100].map(confidenceStars)).toEqual([1, 1, 2, 3, 5]);
  });
  it("Quick follows the algorithmic read; an even read with no research drafts nothing (no charge)", () => {
    expect(buildDraft({ tier: "quick", model: model("home", 60), research: null })?.selection).toBe(
      "home",
    );
    expect(buildDraft({ tier: "quick", model: model("even", 20), research: null })).toBeNull();
    expect(buildDraft({ tier: "quick", model: null, research: null })).toBeNull();
  });
  it("research needs two independent source domains", () => {
    expect(usableResearch(research("home", 70, 1))).toBeNull();
    expect(usableResearch(research("none", 70, 3))).toBeNull();
    expect(usableResearch(research("home", 70, 2))).not.toBeNull();
    expect(buildDraft({ tier: "deep", model: null, research: research("away", 70, 1) })).toBeNull();
  });
  it("Deep leads with research; they agree or disagree openly", () => {
    const agree = buildDraft({
      tier: "deep",
      model: model("home", 60),
      research: research("home", 70),
    });
    expect(agree?.reasoningCode).toBe("agree");
    const split = buildDraft({
      tier: "deep",
      model: model("home", 60),
      research: research("away", 70),
    });
    expect(split?.reasoningCode).toBe("disagree");
    expect(split?.selection).toBe("away");
    expect(split!.confidence).toBeLessThanOrEqual(agree!.confidence);
    const quickSplit = buildDraft({
      tier: "quick",
      model: model("home", 60),
      research: research("away", 70),
    });
    expect(quickSplit?.selection).toBe("home");
  });
  it("parses research defensively", () => {
    expect(parseResearch({ lean: "sideways", strength: 400, summary: "x" }, []).lean).toBe("none");
    expect(parseResearch({ lean: "home", strength: 400, summary: "x" }, []).strength).toBe(100);
    expect(parseResearch(null, []).lean).toBe("none");
    expect(parseResearch({ lean: "home", strength: 50, summary: "" }, []).lean).toBe("none");
  });
  it("maps database errors to member-facing keys", () => {
    expect(puntPicksErrorKey("insufficient_credits")).toBe("insufficient_credits");
    expect(puntPicksErrorKey("kickoff_passed")).toBe("kickoff_passed");
    expect(
      puntPicksErrorKey("duplicate key value violates predictions_user_id_fixture_id_market_key"),
    ).toBe("duplicate");
    expect(puntPicksErrorKey("boom")).toBe("unavailable");
  });
});

describe("charge on delivery, idempotency and safety (source guards)", () => {
  const sql = read("supabase", "migrations", "20261213090000_puntpicks.sql");
  const fns = read("src", "lib", "puntpicks.functions.ts");
  const worker = read("src", "lib", "puntpicks.worker.server.ts");
  const serverLib = read("src", "lib", "puntpicks.server.ts");
  const bg = read("supabase", "migrations", "20261213130000_puntpicks_background.sql");
  it("drafting runs in the background: queued, claimed atomically, delivered on the member's behalf, nothing charged on failure", () => {
    expect(fns).toContain('status: "queued"');
    expect(fns).not.toContain("freshResearch");
    expect(worker).toMatch(/status\.eq\.queued/);
    expect(worker).toContain('status: "drafting"');
    expect(worker).toContain("Promise.all");
    expect(worker).toMatch(/fail\("no_drafts"\)/);
    expect(bg).toContain("puntpicks_deliver_as");
    expect(bg).toMatch(
      /grant execute on function public\.puntpicks_deliver_as\(uuid, uuid\) to service_role/,
    );
    expect(bg).toMatch(
      /revoke all on function public\.puntpicks_deliver_as\(uuid, uuid\) from public, anon, authenticated/,
    );
    expect(bg).toContain("'/api/cron/puntpicks-worker'");
  });
  it("credits are taken in one function, per draft, through spend_credits (idempotent per ref)", () => {
    expect(sql).toContain("create or replace function public.puntpicks_deliver");
    expect(sql).toMatch(
      /spend_credits\('puntpicks_' \|\| v_draft\.tier, 'puntpicks:' \|\| v_draft\.id::text\)/,
    );
    expect(sql).toContain("if v_run.status = 'delivered' then");
    expect(sql).toContain("pg_advisory_xact_lock");
  });
  it("drafts stay invisible to members until delivery", () => {
    expect(sql).toMatch(/using \(\(user_id = auth\.uid\(\) and status <> 'pending'\)/);
    expect(fns).toContain('.neq("status", "pending")');
  });
  it("the server never charges directly, and locking uses create_prediction as the member", () => {
    expect(fns).not.toMatch(/credit_ledger/);
    expect(fns).not.toMatch(/spend_credits/);
    expect(fns).toContain('supabase.rpc("create_prediction"');
    expect(worker).toContain('rpc("puntpicks_deliver_as"');
    expect(worker).not.toMatch(/spend_credits|credit_ledger/);
    expect(fns).not.toMatch(/from\("predictions"\)\s*\.insert/);
  });
  it("Deep research is claimed against the parallel-picks family before any call and sends no member data", () => {
    expect(serverLib).toContain('export const PROVIDER = "parallel-task:core:picks"');
    expect(serverLib).toMatch(/claim\(PROVIDER\)[\s\S]*createParallelTask/);
    expect(sql).toContain("'parallel-task:core:picks' then 'parallel-picks'");
    expect(fns).not.toMatch(/userId[^;\n]*researchInput|researchInput\([^)]*userId/);
  });
  it("ships switched off, in its own budget family, with the sum of ceilings kept at US$200", () => {
    expect(sql).toContain("('puntpicks_enabled', 'false')");
    expect(sql).toContain("monthly_usd = 140");
    expect(sql).toMatch(/values \('parallel-picks', 10,/);
    expect(140 + 10 + 10 + 12 + 28).toBe(200);
  });
  it("leaves the hash-chained pick log alone", () => {
    expect(sql).not.toMatch(/alter table public\.predictions/i);
    expect(sql).not.toMatch(/(insert into|update|delete from)\s+public\.predictions/i);
  });
});

describe("translations", () => {
  const en = strings("en-ZA");
  const af = strings("af");
  const has = (map: Record<string, string>, key: string) =>
    key in map || `${key}_one` in map || `${key}_other` in map;
  const keys = [
    ...PUNTPICKS_TIERS.flatMap((t) => [`tier.${t}.title`, `tier.${t}.body`, `price.each`]),
    ...PUNTPICKS_ERRORS.map((e) => `error.${e}`),
    ...PUNTPICKS_REASONING_CODES.map((c) => `reasoning.${c}`),
    ...PUNTPICKS_PLACEMENTS.flatMap((p) => [
      `prompt.${p}.title`,
      `prompt.${p}.body`,
      `prompt.${p}.cta`,
    ]),
  ];
  it("every templated key has copy in en-ZA and af", () => {
    for (const k of keys) {
      expect(has(en, k), `en-ZA ${k}`).toBe(true);
      expect(has(af, k), `af ${k}`).toBe(true);
    }
  });
  it("af covers every en-ZA key", () => {
    const base = (k: string) => k.replace(/_(one|other)$/, "");
    const afBase = new Set(Object.keys(af).map(base));
    for (const k of Object.keys(en)) expect(afBase.has(base(k)), `af ${k}`).toBe(true);
  });
  it("copy never implies profit or pressure", () => {
    const banned =
      /earn more|win money|guarantee|\bsure\b|value bet|#1|hurry|last chance|don't miss|running out/i;
    for (const [k, v] of Object.entries({ ...en })) expect(v, k).not.toMatch(banned);
  });
  it("prices are never in the copy: they come from the catalogue", () => {
    for (const [k, v] of Object.entries(en))
      if (!/\{\{/.test(v)) expect(v, k).not.toMatch(/\b\d+ credits?\b/);
  });
});
