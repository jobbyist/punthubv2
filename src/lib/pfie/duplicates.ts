import { normaliseTeam } from "./teams";

export interface FixtureIdentity {
  id: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
  status: string;
}

export interface DuplicateGroup {
  /** The same match stored more than once under different spellings. Oldest-finished row first. */
  fixtures: FixtureIdentity[];
  home: string;
  away: string;
}

/** Kick-off times for one match can differ between sources; two stored rows within this window are one match. */
const WINDOW_MS = 12 * 60 * 60 * 1000;

/**
 * Finds fixtures that are the same match stored twice: same competition, same canonical home and away team
 * (see `normaliseTeam`), kick-offs within 12 hours. Never merges rows by itself: stored picks are hash-chained,
 * so a person (or a reviewed migration) decides which row stays.
 */
export function findDuplicateFixtures(rows: readonly FixtureIdentity[]): DuplicateGroup[] {
  const buckets = new Map<string, FixtureIdentity[]>();
  for (const row of rows) {
    const key = `${row.competition}|${normaliseTeam(row.home)}|${normaliseTeam(row.away)}`;
    const list = buckets.get(key);
    if (list) list.push(row);
    else buckets.set(key, [row]);
  }
  const groups: DuplicateGroup[] = [];
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt));
    let current: FixtureIdentity[] = [sorted[0]!];
    const flush = () => {
      if (current.length > 1)
        groups.push({ fixtures: current, home: current[0]!.home, away: current[0]!.away });
    };
    for (const row of sorted.slice(1)) {
      const last = current[current.length - 1]!;
      if (Date.parse(row.kickoffAt) - Date.parse(last.kickoffAt) <= WINDOW_MS) current.push(row);
      else {
        flush();
        current = [row];
      }
    }
    flush();
  }
  return groups.sort(
    (a, b) => Date.parse(b.fixtures[0]!.kickoffAt) - Date.parse(a.fixtures[0]!.kickoffAt),
  );
}
