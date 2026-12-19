/**
 * Inline formatting for Newsroom article text. Bodies stay plain text (never HTML): this only recognises
 * `[label](/internal-path)` links and `**bold**` runs, and returns tokens that the page renders as React nodes.
 * Links must be site-relative paths, so an article can never link off-site or run a `javascript:` URL;
 * anything else is left as the literal text.
 */
export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "link"; text: string; href: string };

const INLINE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*/g;

/** A same-site path: starts with one "/" (not "//"), no backslashes, no whitespace. Hash fragments allowed. */
export function isInternalPath(href: string): boolean {
  return /^\/(?!\/)[A-Za-z0-9\-._~/?=&#%+]*$/.test(href) && !href.includes("\\");
}

export function parseInline(input: string): InlineToken[] {
  const out: InlineToken[] = [];
  let last = 0;
  for (const m of input.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ type: "text", text: input.slice(last, idx) });
    if (m[1] !== undefined && m[2] !== undefined) {
      if (isInternalPath(m[2])) out.push({ type: "link", text: m[1], href: m[2] });
      else out.push({ type: "text", text: m[0] });
    } else if (m[3] !== undefined) {
      out.push({ type: "strong", text: m[3] });
    }
    last = idx + m[0].length;
  }
  if (last < input.length) out.push({ type: "text", text: input.slice(last) });
  // Merge neighbouring text tokens so callers render the fewest nodes.
  return out.reduce<InlineToken[]>((acc, t) => {
    const prev = acc[acc.length - 1];
    if (t.type === "text" && prev?.type === "text") prev.text += t.text;
    else acc.push({ ...t });
    return acc;
  }, []);
}

/** The text without link and bold markup, for excerpts, alt text and share previews. */
export function stripInline(input: string): string {
  return parseInline(input)
    .map((t) => t.text)
    .join("");
}
