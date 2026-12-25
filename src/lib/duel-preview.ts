/**
 * The short PUNT AI preview shown before a member creates or accepts a duel. It is the shared match write-up
 * (one per fixture and language, same price and same allowance as the full write-up), cut down to a few lines.
 * No new data goes to any AI service: the server only ever receives the fixture id.
 */

/** Roughly four lines on a phone. */
export const DUEL_PREVIEW_CHARS = 420;

/** Error codes the preview explains to the member. Every one has copy in `punt-ai:writeup.error`. */
export const DUEL_PREVIEW_ERRORS = [
  "insufficient_credits",
  "fair_use_reached",
  "rate_limited",
  "no_sources",
  "unavailable",
] as const;

/** Codes that mean "nothing to offer here", so the preview stays out of the way instead of showing an error. */
export const DUEL_PREVIEW_HIDDEN = ["switched_off", "account_restricted", "not_available"] as const;

const balanced = (text: string) => (text.match(/\*\*/g)?.length ?? 0) % 2 === 0;

/** A cut never leaves half a bold marker or a dangling single star behind. */
function tidy(text: string): string {
  let out = text.trimEnd();
  if (!balanced(out)) out = out.replace(/\*\*(?!.*\*\*)/s, "");
  const singles = out.replace(/\*\*/g, "").match(/\*/g)?.length ?? 0;
  if (singles % 2 === 1) out = out.replace(/\*(?!.*\*)/s, "");
  return out.trimEnd();
}

/**
 * The opening of a write-up: whole paragraphs while they fit, otherwise cut at the last full sentence (or word)
 * before `max`. `cut` is true when something was left out.
 */
export function previewExcerpt(
  answer: string,
  max: number = DUEL_PREVIEW_CHARS,
): { text: string; cut: boolean } {
  const clean = answer.replace(/\r/g, "").trim();
  if (clean.length <= max) return { text: clean, cut: false };
  const paragraphs = clean.split(/\n{2,}/);
  let text = "";
  for (const paragraph of paragraphs) {
    const next = text ? `${text}\n\n${paragraph}` : paragraph;
    if (next.length > max) break;
    text = next;
  }
  if (text) return { text: tidy(text), cut: true };
  // The first paragraph alone is longer than the limit.
  const head = clean.slice(0, max);
  const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (sentence > max * 0.4) return { text: tidy(head.slice(0, sentence + 1)), cut: true };
  const word = head.lastIndexOf(" ");
  return { text: `${tidy(head.slice(0, word > 0 ? word : max))}…`, cut: true };
}
