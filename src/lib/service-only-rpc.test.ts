import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// credit_access and credit_balance are revoked from signed-in members: calling it with their client returns an error
// that once showed every wallet as 0 in PUNT AI.
describe("credit reads", () => {
  it.each([
    "punt-ai.functions.ts",
    "punt-ai-member.functions.ts",
    "puntpicks.functions.ts",
    "past-meetings.functions.ts",
  ])("%s uses the service client", (file) => {
    const source = readFileSync(`src/lib/${file}`, "utf8");
    const callers = source.match(/readCreditAccess\(\w+/g) ?? [];
    expect(callers.length).toBeGreaterThan(0);
    expect(callers.every((call) => call.endsWith("(db"))).toBe(true);
  });
});
