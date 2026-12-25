/** Turns model text into clean chat formatting: real bold and italics, never a stray asterisk or hashtag. */
export type Segment = { text: string; bold?: boolean; italic?: boolean };

/**
 * An answer opens with one short plain line, then a blank line. That line becomes its headline; an answer written
 * without one (older chats) is shown as it is.
 */
export function answerHeadline(value: string): { headline: string | null; body: string } {
  const m = /^\s*([^\n]{8,90}?)\s*\n\s*\n([\s\S]+)$/.exec(value.replace(/\r/g, ""));
  if (!m || /^\s*([•*+-]\s|\d+[.)]\s)/.test(m[1]!)) return { headline: null, body: value };
  return { headline: m[1]!.replace(/[*#_]/g, "").trim(), body: m[2]! };
}

export function formatAnswer(value: string): Segment[][] {
  return value
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((raw) => {
      const heading = /^\s{0,3}#{1,6}\s+/.test(raw);
      let line = raw.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\s*[*+-]\s+/, "• ");
      if (/^\s*([*_-]\s*){3,}$/.test(line)) line = "";
      const segments: Segment[] = [];
      const pattern =
        /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|__(.+?)__|\*([^*\n]+?)\*|(?<![\w/])_([^_\n]+?)_(?!\w)/g;
      let last = 0;
      for (const m of line.matchAll(pattern)) {
        if (m.index > last) segments.push({ text: line.slice(last, m.index) });
        if (m[1]) segments.push({ text: m[1], bold: true, italic: true });
        else if (m[2] ?? m[3]) segments.push({ text: (m[2] ?? m[3])!, bold: true });
        else segments.push({ text: (m[4] ?? m[5])!, italic: true });
        last = m.index + m[0].length;
      }
      if (last < line.length) segments.push({ text: line.slice(last) });
      return segments
        .map((s) => ({
          ...s,
          ...(heading ? { bold: true } : {}),
          text: s.text.replace(/[*#]/g, ""),
        }))
        .filter((s) => s.text);
    });
}
