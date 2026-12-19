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
  | { type: "img"; src: string; alt: string };

/** An image path served by puntr.co.za itself: one leading "/", no "//" or "..", a picture extension. */
export function isSameOriginImage(src: string): boolean {
  return /^\/[A-Za-z0-9_-][A-Za-z0-9/_.-]*\.(png|jpe?g|webp)$/i.test(src) && !/(\/\/|\.\.)/.test(src);
}

const IMAGE_BLOCK = /^!\[([^\]\n]*)\]\(([^)\s]+)\)$/;

/**
 * Body is plain text, never HTML. Blank lines separate blocks; a block starting "## " is a heading, a block
 * whose lines all start "- " is a bullet list, and a block that is only `![alt text](/newsroom/x.png)` is an
 * image (same-origin paths only, so an article never loads a third-party image, tracker or cookie). An image
 * with any other address stays as literal text. Owner rule (19 Dec 2026): Newsroom articles carry images
 * between their sections to make them easier to read.
 */
export function parseArticleBody(body: string): ArticleBlock[] {
  return body
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0)
    .map((b): ArticleBlock => {
      const img = IMAGE_BLOCK.exec(b);
      if (img && isSameOriginImage(img[2]!)) return { type: "img", src: img[2]!, alt: img[1]!.trim() };
      if (b.startsWith("## ")) return { type: "h2", text: b.slice(3).trim() };
      const lines = b.split("\n");
      if (lines.every((l) => l.startsWith("- "))) {
        return { type: "ul", items: lines.map((l) => l.slice(2).trim()) };
      }
      return { type: "p", text: lines.join(" ") };
    });
}
