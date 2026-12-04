import { describe, expect, it } from "vitest";

import { documentMime, safeDocumentName } from "./internal-documents";

describe("internal documents", () => {
  it("derives the storage type from the extension", () => {
    expect(documentMime("Plan.MD")).toBe("text/markdown");
    expect(documentMime("run.exe")).toBeNull();
  });
  it("keeps names readable and path safe", () => {
    expect(safeDocumentName("Rate card (v2).pdf")).toBe("Rate_card_v2_.pdf");
    expect(safeDocumentName("a/b.pdf")).toBe("a_b.pdf");
  });
});
