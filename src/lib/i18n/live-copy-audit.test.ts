import { describe, expect, it } from "vitest";

import { buildResources } from "./index";
import { LIVE_COPY } from "./live-copy";

/**
 * Audit: any base (pre-launch) en-ZA string that talks about launch or Founding sign-ups as still to come must have a
 * go-live override in LIVE_COPY, or sit on the list below with the reason it stays true after midnight.
 */
const RISKY =
  /sign-ups are open|sign-ups open|opens? (on )?1 December|open on 1 December|picks open|from (the )?launch|at launch|launch(es)? (on|when)|before launch|go-live|goes live|go live|claim (your|a) founding|become a founding/i;

/** Keys that stay true (or are only shown) after go-live. Prefix match on `namespace:key.path`. */
const STAYS_TRUE: string[] = [
  "common:gate.", // launch gate card: only shown while the gate is closed
  "common:foundingBar.", // bar has its own closed text (usePhase)
  "common:foundingCounter.", // counter hides itself after launch
  "common:founding.", // counter strings, hidden after launch
  "founding:eyebrow", // /founding switches to closed.* itself
  "founding:body",
  "founding:cta",
  "founding:dates.",
  "founding:perks.f3", // "from 1 December 2026" is a fact about the credit schedule
  "founding:giveaway.",
  "founding:pass.",
  "founding:last.",
  "founding:fine",
  "founding:closed.",
  "home:hero.tagline", // overridden in live-copy.ts
  "home:hero.free", // home page uses hero.freeLive
  "home:hero.cta.join",
  "home:matchups.",
  "nav:",
  "auth:join.done.body", // join page uses join.done.bodyLive
  "auth:join.done.",
  "auth:join.plan.",
  "wallet:",
  "pricing:founding.", // pricing page has its own closed state in live-copy.ts
  "pricing:meta.",
  "pricing:faq.",
  "pricing:subtitle",
  "pricing:annualPass.",
  "pricing:payg.",
  "pricing:pro.",
  "feedback:", // survey keeps running for Founding Members until the draw closes
  "practice:", // Practice Mode stays open for Founding Members until the draw closes
  "about:sports.",
  "about:hero.",
  "about:launch.title",
  "about:launch.note",
  "roadmap:",
  "sports:", // week-after-launch targets stay true
  "duels:errors.", // error codes only shown when the feature is not open yet
  "slips:errors.",
  "tipster:errors.",
  "rewards:redeem.error.",
  "newsroom:",
  "pages:giveawayReferral.", // dates are fixed (go-live to 14 December)
  "security:email.why", // reserved Founding numbers can still be claimed after go-live
  "howitworks:steps.s2.b1", // "Football at launch" stays true
  "founding:meta.",
  "support:faq.",
  "insights:meta.",
  "howitworks:meta.", // head metadata is not switched at runtime
  "intel:confidencePending",
  "intel:algoPickPending",
  "intel:analysisPending",
];

function walk(o: unknown, path: string, out: [string, string][]) {
  if (typeof o === "string") out.push([path, o]);
  else if (o && typeof o === "object")
    for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k, out);
}

function get(o: unknown, path: string[]): unknown {
  return path.reduce<unknown>(
    (acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined),
    o,
  );
}

describe("go-live copy audit", () => {
  const base = buildResources()["en-ZA"] as Record<string, unknown>;
  const live = LIVE_COPY["en-ZA"] ?? {};

  it("covers every pre-launch string with an override or a documented reason", () => {
    const missing: string[] = [];
    for (const [ns, bundle] of Object.entries(base)) {
      if (ns === "admin") continue;
      const flat: [string, string][] = [];
      walk(bundle, "", flat);
      for (const [path, text] of flat) {
        if (!RISKY.test(text)) continue;
        const id = `${ns}:${path}`;
        if (STAYS_TRUE.some((p) => id.startsWith(p))) continue;
        if (typeof get(live[ns], path.split(".")) === "string") continue;
        missing.push(id);
      }
    }
    expect(missing).toEqual([]);
  });

  it("has an Afrikaans override for every English one", () => {
    const af = LIVE_COPY["af"] ?? {};
    const lacking: string[] = [];
    for (const [ns, bundle] of Object.entries(live)) {
      const flat: [string, string][] = [];
      walk(bundle, "", flat);
      for (const [path] of flat)
        if (typeof get(af[ns], path.split(".")) !== "string") lacking.push(`${ns}:${path}`);
    }
    expect(lacking).toEqual([]);
  });

  it("keeps placeholders intact in every override", () => {
    const ph = (s: string) => (s.match(/\{\{\w+\}\}|<\/?\d>/g) ?? []).sort().join(",");
    const bad: string[] = [];
    for (const lng of Object.keys(LIVE_COPY)) {
      const flat: [string, string, string][] = [];
      const lbase = buildResources()[lng] as Record<string, unknown> | undefined;
      for (const [ns, bundle] of Object.entries(LIVE_COPY[lng]!)) {
        const f: [string, string][] = [];
        walk(bundle, "", f);
        for (const [path, text] of f) {
          const orig = get(lbase?.[ns], path.split("."));
          if (typeof orig === "string") flat.push([`${lng}:${ns}:${path}`, orig, text]);
        }
      }
      for (const [id, orig, text] of flat) {
        const a = ph(orig)
          .split(",")
          .filter((x) => x.startsWith("{{") || /<\/?\d>/.test(x));
        const b = ph(text)
          .split(",")
          .filter((x) => x.startsWith("{{") || /<\/?\d>/.test(x));
        // Overrides may drop {{launch}}-style placeholders, but must not introduce ones the base lacks.
        if (b.some((x) => !a.includes(x))) bad.push(id);
      }
    }
    expect(bad).toEqual([]);
  });
});
