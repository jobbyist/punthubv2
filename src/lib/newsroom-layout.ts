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
 * a heading and never as the last thing in the text. Short articles get one, before their last block.
 */
export function articleAdBreaks(blocks: { type: string }[]): number[] {
  const breaks: number[] = [];
  let next = FIRST;
  for (let i = 1; i < blocks.length && breaks.length < MAX_BREAKS; i++) {
    if (i < next || blocks[i - 1]!.type === "h2") continue;
    breaks.push(i);
    next = i + EVERY;
  }
  if (!breaks.length && blocks.length > 1 && blocks[blocks.length - 2]!.type !== "h2")
    breaks.push(blocks.length - 1);
  return breaks;
}
