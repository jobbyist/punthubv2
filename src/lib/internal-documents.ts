/** Dedicated categories for Fantasy Arena 3.0 source material. Stored under fantasy-arena/<category>. */
export const FANTASY_ARENA_DOCUMENT_CATEGORIES = [
  { id: "feature-guide", label: "Feature guide & product requirements" },
  { id: "product-specs", label: "Product specifications" },
  { id: "design", label: "Design references & UI mock-ups" },
  { id: "marketing", label: "Marketing & launch creatives" },
  { id: "commercial", label: "Commercial & partnerships" },
  { id: "technical", label: "Technical documentation" },
  { id: "other", label: "Other project files" },
] as const;

/** Folders in the private internal documents bucket, in the order the admin tab shows them. */
export const DOCUMENT_FOLDERS = [
  { id: "partner-pack", label: "Send to partners", note: "Approved for sharing with operators." },
  { id: "confidential", label: "Commercial (confidential)", note: "Never send outside Puntr." },
  { id: "reports", label: "Reports and audits", note: "Internal findings and data." },
  { id: "plans", label: "Plans and registers", note: "Implementation plans and open items." },
  { id: "legal", label: "Legal and contracts", note: "Signed and draft agreements." },
  { id: "pfie", label: "PFIE", note: "Football intelligence engine documents." },
  { id: "design", label: "Design and marketing", note: "Mock-ups, content plans, creatives." },
  { id: "other", label: "Other", note: "Everything else." },
] as const;

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  txt: "text/plain",
  md: "text/markdown",
  html: "text/html",
  htm: "text/html",
  csv: "text/csv",
  json: "application/json",
  zip: "application/zip",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** The storage type for a file name; browsers often leave Markdown, CSV and ZIP types blank or odd. */
export function documentMime(name: string): string | null {
  return MIME[name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

export function safeDocumentName(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .slice(-120) || "document"
  );
}

export type ZipEntry = { name: string; folder: string; bytes: Uint8Array };

/**
 * Files from an unpacked ZIP, filed by the first path segment that names a known folder; anything else goes
 * to `fallback`. Directory entries, hidden files and macOS metadata are skipped.
 */
export function zipEntries(files: Record<string, Uint8Array>, fallback: string): ZipEntry[] {
  const known = new Set<string>(DOCUMENT_FOLDERS.map((f) => f.id));
  return Object.entries(files).flatMap(([path, bytes]) => {
    const parts = path.split("/");
    const name = parts.pop() ?? "";
    if (!name || name.startsWith(".") || parts.includes("__MACOSX")) return [];
    return [{ name, bytes, folder: parts.find((p) => known.has(p)) ?? fallback }];
  });
}
