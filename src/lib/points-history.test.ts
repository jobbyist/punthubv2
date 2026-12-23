import { describe, expect, it } from "vitest";

import af from "@/locales/af/rewards.json";
import en from "@/locales/en-ZA/rewards.json";

import { historyLabelKey, LEDGER_KINDS, LEDGER_RULES } from "./points-history";

const read = (source: unknown, key: string) =>
  key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], source);

describe("points history labels", () => {
  it.each(["en-ZA", "af"])("has copy for every ledger kind and rule in %s", (locale) => {
    const source = locale === "af" ? af : en;
    for (const kind of LEDGER_KINDS)
      expect(typeof read(source, `history.kind.${kind}`), kind).toBe("string");
    for (const rule of LEDGER_RULES)
      expect(typeof read(source, `history.rule.${rule}`), rule).toBe("string");
    expect(typeof read(source, "history.used")).toBe("string");
  });

  it("never returns a key without copy", () => {
    expect(historyLabelKey({ kind: "duel_stake", rule_code: null, points: -20 })).toBe(
      "history.kind.duel_stake",
    );
    expect(historyLabelKey({ kind: "award", rule_code: "weekly_top_1", points: 100 })).toBe(
      "history.rule.weekly_top_1",
    );
    expect(
      historyLabelKey({ kind: "reversal", rule_code: "referral_referrer", points: -50 }),
    ).toBe("history.kind.reversal");
    expect(historyLabelKey({ kind: "new_kind", rule_code: "new_rule", points: -5 })).toBe(
      "history.used",
    );
  });
});
