import { describe, expect, it } from "vitest";

import { extractionRequest } from "./extract";

describe("extraction prompt for structured feeds", () => {
  it("treats every line of an ESPN scoreboard feed as part of the named competition", () => {
    const r = extractionRequest({ competition: "Bafana Bafana friendlies", from: "2026-12-01", to: "2026-12-12", today: "2026-12-12", sources: [] });
    expect(r.system).toContain("# ESPN scoreboard");
    expect(r.system).toContain("every line of it belongs to the named competition");
  });
});
