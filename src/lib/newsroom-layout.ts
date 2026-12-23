/** Cover shown on cards and article pages: the editor's image, or the cover drawn from the article. */
export function coverSrc(a: { slug: string; cover_image_url: string | null }): string {
  return a.cover_image_url || `/api/newsroom-cover/${a.slug}`;
}

/** At most this many ad units between the paragraphs of one article. */
const MAX_BREAKS = 3;
const FIRST = 3;
const EVERY = 5;

/**
 * Block indices that get an ad unit before them: after the third block, then every fifth, never directly under
 * a heading or an article image and never as the last thing in the text. Short articles get one, before their last block.
 */
export function articleAdBreaks(blocks: { type: string }[]): number[] {
  const breaks: number[] = [];
  let next = FIRST;
  for (let i = 1; i < blocks.length && breaks.length < MAX_BREAKS; i++) {
    if (i < next || blocks[i - 1]!.type === "h2" || blocks[i - 1]!.type === "img") continue;
    breaks.push(i);
    next = i + EVERY;
  }
  if (!breaks.length && blocks.length > 1 && blocks[blocks.length - 2]!.type !== "h2")
    breaks.push(blocks.length - 1);
  return breaks;
}

export type ArticleBlock =
  | { type: "h2"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[]; start: number }
  | { type: "img"; src: string; alt: string };

/** An image path served by puntr.co.za itself: one leading "/", no "//" or "..", a picture extension. */
export function isSameOriginImage(src: string): boolean {
  return (
    /^\/[A-Za-z0-9_-][A-Za-z0-9/_.-]*\.(png|jpe?g|webp)$/i.test(src) && !/(\/\/|\.\.)/.test(src)
  );
}

const IMAGE_BLOCK = /^!\[([^\]\n]*)\]\(([^)\s]+)\)$/;
const NUMBERED = /^(\d{1,2})[.)] +/;

type LineKind = "h2" | "ul" | "ol" | "img" | "p";

function lineKind(line: string): LineKind {
  if (line.startsWith("## ")) return "h2";
  if (line.startsWith("- ")) return "ul";
  if (NUMBERED.test(line)) return "ol";
  const img = IMAGE_BLOCK.exec(line);
  if (img && isSameOriginImage(img[2]!)) return "img";
  return "p";
}

/**
 * Body is plain text, never HTML. Blank lines separate blocks, and inside a block each line starts a new
 * piece when its kind changes: a line starting "## " is a heading, lines starting "- " are a bullet list,
 * lines starting "1. " (or "1) ") are a numbered list, a line that is only `![alt text](/newsroom/x.png)` is
 * an image (same-origin paths only, so an article never loads a third-party image, tracker or cookie) and
 * other lines run together into a paragraph. So a heading written straight above its text, with no blank
 * line, still renders as a heading followed by a paragraph (19 Dec 2026: several release articles showed
 * their text inside the heading). An image with any other address stays as literal text. Owner rule
 * (19 Dec 2026): Newsroom articles carry images between their sections to make them easier to read.
 */
export function parseArticleBody(body: string): ArticleBlock[] {
  const out: ArticleBlock[] = [];
  for (const block of body.split(/\n{2,}/)) {
    let run: { kind: LineKind; lines: string[] } | null = null;
    const flush = () => {
      if (!run) return;
      const { kind, lines } = run;
      if (kind === "ul") out.push({ type: "ul", items: lines.map((l) => l.slice(2).trim()) });
      else if (kind === "ol")
        out.push({
          type: "ol",
          start: Number(NUMBERED.exec(lines[0]!)![1]),
          items: lines.map((l) => l.replace(NUMBERED, "").trim()),
        });
      else out.push({ type: "p", text: lines.join(" ") });
      run = null;
    };
    for (const raw of block.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const kind = lineKind(line);
      if (kind === "h2" || kind === "img") {
        flush();
        if (kind === "h2") out.push({ type: "h2", text: line.slice(3).trim() });
        else {
          const m = IMAGE_BLOCK.exec(line)!;
          out.push({ type: "img", src: m[2]!, alt: m[1]!.trim() });
        }
        continue;
      }
      if (run && run.kind === kind) run.lines.push(line);
      else {
        flush();
        run = { kind, lines: [line] };
      }
    }
    flush();
  }
  return out;
}
