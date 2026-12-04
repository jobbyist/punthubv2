import type { PuntAiMatch } from "@/lib/punt-ai-events";

/** Failures that cost nothing and are worth asking again. */
export const PUNT_AI_RETRYABLE = ["unavailable", "no_sources", "rate_limited"];

export type FormPart = { text: string; form?: ("W" | "D" | "L")[] };

/** Splits out form runs such as "W D L W W" so they can be shown as chips. */
export function splitForm(value: string): FormPart[] {
  const parts: FormPart[] = [];
  let last = 0;
  for (const m of value.matchAll(/(?<![\w])[WDL](?:[ -]?[WDL]){3,9}(?![\w])/g)) {
    if (m.index > last) parts.push({ text: value.slice(last, m.index) });
    parts.push({ text: m[0], form: m[0].replace(/[ -]/g, "").split("") as ("W" | "D" | "L")[] });
    last = m.index + m[0].length;
  }
  if (last < value.length) parts.push({ text: value.slice(last) });
  return parts;
}

/** The most recently used match threads in this browser, newest first. */
export function matchThreads(
  messages: { match?: PuntAiMatch | undefined }[],
  limit = 4,
): PuntAiMatch[] {
  const seen = new Map<string, PuntAiMatch>();
  for (let i = messages.length - 1; i >= 0 && seen.size < limit; i--) {
    const match = messages[i]?.match;
    if (match && !seen.has(match.id)) seen.set(match.id, match);
  }
  return [...seen.values()];
}

/** Greedy line wrapping for the share card. */
export function wrapLines(text: string, fits: (line: string) => boolean, max: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/[*#_]/g, "").split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && !fits(next)) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines.length > max ? [...lines.slice(0, max - 1), `${lines[max - 1]} …`] : lines;
}
