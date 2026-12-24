/**
 * Past meetings found by PUNT AI. The model only reads pages; this file decides what may be shown. A meeting is kept
 * only when two different sites print its score next to its date, so nothing invented can get through.
 */
export type PastMeeting = {
  /** YYYY-MM-DD */
  date: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  competition: string;
};

export type MeetingSource = { title: string; url: string; domain: string };
export type MeetingPage = MeetingSource & { text: string };

export const MAX_MEETINGS = 5;
/** Fewer than this is not sold. */
export const MIN_MEETINGS = 2;
/** How close to its date a score must be printed, in characters. */
const NEAR = 260;

const norm = (s: string) => s.trim().toLowerCase();

/** The same key the database checks: both names in lower case, in alphabetical order. */
export function pairKey(a: string, b: string): string {
  const [x, y] = [norm(a), norm(b)];
  return x < y ? `${x}|${y}` : `${y}|${x}`;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** Where `text` prints this date, in the ways football sites write one. */
export function datePositions(text: string, date: string): number[] {
  const [y, m, d] = date.split("-") as [string, string, string];
  const day = `0?${Number(d)}`;
  const month = `0?${Number(m)}`;
  const year = `(?:${y}|${y.slice(2)})`;
  const name = `${MONTHS[Number(m) - 1]}[a-z]*\\.?`;
  const patterns = [
    `${y}[-/.]${month}[-/.]${day}`,
    `${day}[-/.]${month}[-/.]${year}`,
    `${month}/${day}/${year}`,
    `${day}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${name},?\\s+'?${year}`,
    `${name}\\s+${day}(?:st|nd|rd|th)?,?\\s+'?${year}`,
  ];
  return patterns.flatMap((p) =>
    [...text.matchAll(new RegExp(`(?<!\\d)${p}(?!\\d)`, "gi"))].map((hit) => hit.index),
  );
}

/** True when the page prints the score, either way round, close to the date. */
export function pageConfirms(text: string, m: PastMeeting): boolean {
  const { homeScore: h, awayScore: a } = m;
  const sep = "\\s*(?:-|–|:)\\s*";
  const score = new RegExp(`(?<![\\d:-])(?:${h}${sep}${a}|${a}${sep}${h})(?![\\d:-])`);
  // Sites in other time zones print a late kick-off a day either side.
  const days = [0, -1, 1].map((d) =>
    new Date(Date.parse(m.date) + d * 86_400_000).toISOString().slice(0, 10),
  );
  return days.some((day) =>
    datePositions(text, day).some((at) =>
      score.test(text.slice(Math.max(0, at - NEAR), at + NEAR)),
    ),
  );
}

/** Reads the model's reply into meetings between exactly these two teams, before today. */
export function readMeetings(raw: string, home: string, away: string, today: string) {
  let list: unknown;
  try {
    list = (JSON.parse(raw) as { meetings?: unknown }).meetings;
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const name = (v: unknown) => [home, away].find((t) => norm(t) === norm(String(v ?? "")));
  const goals = (v: unknown) =>
    typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 20 ? v : null;
  return (list as Record<string, unknown>[]).flatMap((m): PastMeeting[] => {
    const date = String(m?.["date"] ?? "");
    const h = name(m?.["home"]);
    const a = name(m?.["away"]);
    const hs = goals(m?.["homeScore"]);
    const as = goals(m?.["awayScore"]);
    const real =
      /^(19|20)\d\d-\d\d-\d\d$/.test(date) &&
      !Number.isNaN(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date;
    if (!real || date >= today || !h || !a || h === a || hs === null || as === null) return [];
    const competition = String(m?.["competition"] ?? "").slice(0, 60);
    return [{ date, home: h, away: a, homeScore: hs, awayScore: as, competition }];
  });
}

/** espn.com, africa.espn.com and espn.co.uk are one publisher, so they count as one source. */
export function publisherOf(domain: string): string {
  const parts = domain.toLowerCase().split(".");
  parts.pop();
  if (parts.length > 1 && /^(co|com|org|net)$/.test(parts.at(-1)!)) parts.pop();
  return parts.at(-1) ?? domain;
}

/** Keeps the last five meetings that two different sites confirm, and lists the sites that did. */
export function confirmMeetings(candidates: PastMeeting[], pages: MeetingPage[]) {
  const used = new Map<string, MeetingSource>();
  const byDate = new Map<string, PastMeeting>();
  for (const m of [...candidates].sort((p, q) => q.date.localeCompare(p.date))) {
    if (byDate.has(m.date) || byDate.size === MAX_MEETINGS) continue;
    const backing = pages.filter((p) => pageConfirms(p.text, m));
    if (new Set(backing.map((p) => publisherOf(p.domain))).size < 2) continue;
    byDate.set(m.date, m);
    for (const { title, url, domain } of backing) used.set(url, { title, url, domain });
  }
  return { meetings: [...byDate.values()], sources: [...used.values()] };
}

/** Wins for each side and draws, from today's home team's point of view. */
export function tally(meetings: PastMeeting[], home: string) {
  const out = { home: 0, draw: 0, away: 0 };
  for (const m of meetings) {
    if (m.homeScore === m.awayScore) out.draw++;
    else if (m.homeScore > m.awayScore === (norm(m.home) === norm(home))) out.home++;
    else out.away++;
  }
  return out;
}
