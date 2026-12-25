import { describe, expect, it } from "vitest";

import {
  documentMime,
  FANTASY_ARENA_DOCUMENT_CATEGORIES,
  safeDocumentName,
  zipEntries,
} from "./internal-documents";

describe("internal documents", () => {
  it("defines unique Fantasy Arena project-library categories", () => {
    const ids = FANTASY_ARENA_DOCUMENT_CATEGORIES.map((category) => category.id);
    expect(ids).toContain("feature-guide");
    expect(ids).toContain("design");
    expect(ids).toContain("marketing");
    expect(new Set(ids).size).toBe(ids.length);
  });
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
