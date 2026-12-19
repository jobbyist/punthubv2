/**
 * NO PUNT INTENDED. magazine issues (19 Dec 2026). Each volume lives in `src/content/npi/vol-<n>.ts` as plain data, so
 * the web page, the "Listen to this" reader and the PDF all render the same words. Text fields allow the Newsroom
 * inline syntax only (`**bold**` and `[label](/internal-path)`, see `newsroom-inline.ts`), never HTML.
 */
import { isNpiFeature, type NpiFeatureKey } from "@/lib/npi-features";

export type NpiBlock =
  | { type: "p"; text: string }
  | { type: "h3"; text: string }
  | { type: "list"; ordered?: boolean; items: string[] }
  | { type: "table"; caption: string; head: string[]; rows: string[][] }
  | { type: "quote"; text: string }
  | { type: "callout"; tone: "key" | "myth" | "try" | "care"; title: string; items: string[] }
  | { type: "image"; src: string; alt: string }
  /** A card for a Puntr feature, placed between paragraphs. `text` is this issue's own line for it. */
  | { type: "feature"; feature: NpiFeatureKey; text?: string };

export interface NpiSection {
  /** Anchor id, also used for the audio reader's "now reading" highlight. */
  id: string;
  kicker: string;
  title: string;
  standfirst?: string;
  blocks: NpiBlock[];
}

export interface NpiQuizItem {
  question: string;
  answer: string;
}

export interface NpiIssue {
  volume: number;
  slug: string;
  title: string;
  subtitle: string;
  pillar: string;
  /** ISO time the issue went live (SAST). */
  publishedAt: string;
  byline: string;
  /** Portrait magazine cover (1200x1600) and the 1200x630 share image, both in `public/npi`. */
  cover: string;
  coverAlt: string;
  shareImage: string;
  /** Filled in once the PDF is in the private `npi` storage bucket. */
  pdfPath: string;
  /** Pre-recorded narration, when there is one (Google Chirp 3 HD). Without it the page reads aloud in the browser. */
  audioUrl: string | null;
  seoTitle: string;
  seoDescription: string;
  editorNote: string[];
  sections: NpiSection[];
  quiz: NpiQuizItem[];
  glossary: { term: string; meaning: string }[];
  next: { volume: number; title: string; body: string };
}

/** Strips `**` and link syntax so text can be spoken or printed plainly. */
export function plainText(text: string): string {
  return text.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, "$1").replace(/\*\*([^*\n]+)\*\*/g, "$1");
}

/** Every sentence of an issue in reading order, grouped by section, for the "Listen to this" reader. */
export function issueScript(issue: NpiIssue): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [
    {
      id: "intro",
      text: `NO PUNT INTENDED. Volume ${issue.volume}. ${issue.title}. ${issue.subtitle} ${issue.editorNote.join(" ")}`,
    },
  ];
  for (const s of issue.sections) {
    const parts = [s.kicker + ".", s.title + ".", s.standfirst ?? ""];
    for (const b of s.blocks) {
      if (b.type === "p" || b.type === "h3" || b.type === "quote") parts.push(b.text);
      else if (b.type === "list") parts.push(b.items.join(". "));
      else if (b.type === "callout") parts.push(`${b.title}. ${b.items.join(". ")}`);
      else if (b.type === "table")
        parts.push(`${b.caption}. ${b.rows.map((r) => r.join(", ")).join(". ")}.`);
    }
    out.push({ id: s.id, text: plainText(parts.filter(Boolean).join(" ")).replace(/\.\.+/g, ".") });
  }
  return out;
}

/** Words in the issue body, for the reading time. */
export function issueWords(issue: NpiIssue): number {
  return issueScript(issue)
    .map((p) => p.text.split(/\s+/).filter(Boolean).length)
    .reduce((a, b) => a + b, 0);
}

export function readingMinutes(issue: NpiIssue): number {
  return Math.max(1, Math.round(issueWords(issue) / 220));
}

/** Implied probability of a decimal price, in percent. Used by the content tests to check every worked number. */
export function implied(odds: number): number {
  return 100 / odds;
}

/** Where an issue lives on the site. */
export const npiIssuePath = (slug: string) => `/no-punt-intended/${slug}`;

export type NpiStatus = "draft" | "published" | "archived";
export const NPI_STATUSES: readonly NpiStatus[] = ["draft", "published", "archived"];

/** A row of `npi_issues`. `content` is the NpiIssue object; the columns win where both have a value. */
export interface NpiIssueRow {
  id: string;
  volume: number;
  slug: string;
  title: string;
  status: NpiStatus;
  published_at: string;
  pdf_path: string | null;
  audio_url: string | null;
  content: unknown;
  updated_at?: string;
}

export const NPI_ISSUE_COLUMNS =
  "id, volume, slug, title, status, published_at, pdf_path, audio_url, content, updated_at";

/** Live when published and its date has passed; a future date means scheduled. */
export function isIssueLive(
  row: Pick<NpiIssueRow, "status" | "published_at">,
  now = Date.now(),
): boolean {
  return row.status === "published" && Date.parse(row.published_at) <= now;
}

const str = (v: unknown): v is string => typeof v === "string";
const strs = (v: unknown): v is string[] => Array.isArray(v) && v.every(str);
type Loose = {
  [
    K in
      | "type"
      | "text"
      | "items"
      | "caption"
      | "head"
      | "rows"
      | "tone"
      | "title"
      | "src"
      | "alt"
      | "id"
      | "kicker"
      | "blocks"
      | "editorNote"
      | "sections"
      | "quiz"
      | "glossary"
      | "next"
      | "volume"
      | "body"
      | "feature"
  ]?: unknown;
};
const BLOCK_TYPES = new Set(["p", "h3", "list", "table", "quote", "callout", "image", "feature"]);
const TONES = new Set(["key", "myth", "try", "care"]);

function blockError(b: unknown, where: string): string | null {
  if (!b || typeof b !== "object") return `${where}: not an object`;
  const o = b as Loose;
  if (!str(o.type) || !BLOCK_TYPES.has(o.type)) return `${where}: unknown type`;
  switch (o.type) {
    case "p":
    case "h3":
    case "quote":
      return str(o.text) && o.text.trim() ? null : `${where}: text is missing`;
    case "list":
      return strs(o.items) && o.items.length ? null : `${where}: items are missing`;
    case "table":
      return str(o.caption) && strs(o.head) && Array.isArray(o.rows) && o.rows.every(strs)
        ? null
        : `${where}: table needs caption, head and rows`;
    case "callout":
      return str(o.tone) && TONES.has(o.tone) && str(o.title) && strs(o.items)
        ? null
        : `${where}: callout needs tone (key, myth, try or care), title and items`;
    case "image":
      return str(o.src) &&
        /^\/[A-Za-z0-9/._-]+\.(png|jpe?g|webp)$/.test(o.src) &&
        str(o.alt) &&
        o.alt.trim()
        ? null
        : `${where}: image needs a site path (.png, .jpg or .webp) and alt text`;
    case "feature":
      if (!isNpiFeature(o.feature))
        return `${where}: feature must be one of the Puntr feature keys`;
      return o.text === undefined || (str(o.text) && o.text.trim().length <= 200)
        ? null
        : `${where}: feature text must be 200 characters or fewer`;
  }
  return null;
}

/**
 * Checks content edited in Admin > NO PUNT INTENDED before it is saved, so a typo can never break the page.
 * Returns the first problem in plain words, or null.
 */
export function issueContentError(content: unknown): string | null {
  if (!content || typeof content !== "object") return "Content must be a JSON object.";
  const c = content as Loose;
  const raw = content as Record<string, unknown>;
  for (const k of [
    "subtitle",
    "pillar",
    "byline",
    "cover",
    "coverAlt",
    "shareImage",
    "seoTitle",
    "seoDescription",
  ])
    if (!str(raw[k]) || !(raw[k] as string).trim()) return `"${k}" is missing.`;
  for (const k of ["cover", "shareImage"])
    if (!/^\/[A-Za-z0-9/._-]+\.(png|jpe?g)$/.test(raw[k] as string))
      return `"${k}" must be a site path to a .png or .jpg.`;
  if (!strs(c.editorNote) || !c.editorNote.length)
    return `"editorNote" needs at least one paragraph.`;
  if (!Array.isArray(c.sections) || !c.sections.length)
    return `"sections" needs at least one section.`;
  const ids = new Set<string>();
  for (const [i, s] of (c.sections as unknown[]).entries()) {
    const o = (s ?? {}) as Loose;
    const where = `Section ${i + 1}`;
    if (!str(o.id) || !/^[a-z0-9-]{2,40}$/.test(o.id))
      return `${where}: id must be lower-case letters, numbers and dashes.`;
    if (ids.has(o.id)) return `${where}: id "${o.id}" is used twice.`;
    ids.add(o.id);
    if (!str(o.kicker) || !str(o.title)) return `${where}: kicker and title are needed.`;
    if (!Array.isArray(o.blocks) || !o.blocks.length) return `${where}: blocks are missing.`;
    for (const [j, b] of (o.blocks as unknown[]).entries()) {
      const e = blockError(b, `${where}, block ${j + 1}`);
      if (e) return e;
    }
  }
  if (
    !Array.isArray(c.quiz) ||
    !c.quiz.every((q) => q && str((q as NpiQuizItem).question) && str((q as NpiQuizItem).answer))
  )
    return `"quiz" must be a list of { question, answer }.`;
  if (
    !Array.isArray(c.glossary) ||
    !c.glossary.every(
      (g) => g && str((g as { term: unknown }).term) && str((g as { meaning: unknown }).meaning),
    )
  )
    return `"glossary" must be a list of { term, meaning }.`;
  const n = c.next as Loose | undefined;
  if (!n || typeof n.volume !== "number" || !str(n.title) || !str(n.body))
    return `"next" needs volume, title and body.`;
  return null;
}

/** The fields kept in the `content` column (the rest are columns of their own). */
export function contentOf(
  issue: NpiIssue,
): Omit<NpiIssue, "volume" | "slug" | "title" | "pdfPath" | "audioUrl" | "publishedAt"> {
  const {
    volume: _v,
    slug: _s,
    title: _t,
    pdfPath: _p,
    audioUrl: _a,
    publishedAt: _d,
    ...rest
  } = issue;
  return rest;
}

/** Builds the issue the page renders from a database row. Throws on content that fails `issueContentError`. */
export function issueFromRow(row: NpiIssueRow): NpiIssue & { id: string; status: NpiStatus } {
  const err = issueContentError(row.content);
  if (err) throw new Error(`npi issue ${row.slug}: ${err}`);
  const c = row.content as ReturnType<typeof contentOf>;
  return {
    ...c,
    id: row.id,
    status: row.status,
    volume: row.volume,
    slug: row.slug,
    title: row.title,
    publishedAt: row.published_at,
    pdfPath: row.pdf_path ?? "",
    audioUrl: row.audio_url,
  };
}
