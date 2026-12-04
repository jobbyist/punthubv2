import { describe, expect, it } from "vitest";

import { documentMime, safeDocumentName, zipEntries } from "./internal-documents";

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

describe("zipEntries", () => {
  it("files by folder name, falls back and skips metadata", () => {
    const b = new Uint8Array([1]);
    const out = zipEntries(
      { "intake/legal/a.docx": b, "b.pdf": b, "__MACOSX/legal/x": b, "legal/": b, ".DS_Store": b },
      "other",
    );
    expect(out.map((e) => `${e.folder}/${e.name}`)).toEqual(["legal/a.docx", "other/b.pdf"]);
  });
});
