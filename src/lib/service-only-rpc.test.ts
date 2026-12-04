import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// credit_balance is revoked from signed-in members: calling it with their client returns an error
// that once showed every wallet as 0 in PUNT AI.
describe("credit_balance calls", () => {
  it.each(["punt-ai.functions.ts", "punt-ai-member.functions.ts"])(
    "%s uses the service client",
    (file) => {
      const source = readFileSync(`src/lib/${file}`, "utf8");
      const callers = source.match(/(\w+(?:\.\w+)?)\.rpc\("credit_balance"/g) ?? [];
      expect(callers.length).toBeGreaterThan(0);
      expect(callers.every((call) => call.startsWith("db."))).toBe(true);
    },
  );
});
