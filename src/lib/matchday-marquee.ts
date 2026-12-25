/**
 * Which matches and leagues the member's homepage marquee shows (owner, 25 Dec 2026): only leagues with a match that
 * can still be picked, and never a match the member has already locked a pick on or whose picks have closed.
 */
import type { UpcomingFixture } from "@/lib/fixtures";
import { openFixtures } from "@/lib/quick-picks";
import { directoryCompetitions } from "@/lib/competitions/directory";
import type { CompetitionKey } from "@/lib/sports/competitions";
import { coverageKeyFor } from "@/lib/sports/coverage";

/** How far ahead the marquee looks: the same two weeks of fixtures the Matchday Hub shows. */
export const MARQUEE_DAYS = 14;
/** How long the locked pick stays on screen before the next match slides in. */
export const LOCKED_HOLD_MS = 2_200;
export const ALL_LEAGUES = "all";

export type LeagueFilter = CompetitionKey | typeof ALL_LEAGUES;

export interface MarqueeLeague {
  key: CompetitionKey;
  name: string;
}

/**
 * Matches the member can still pick, by kick-off. Matches that start together follow the league order used across
 * Puntr (Betway Premiership first).
 */
export function openForMember(
  fixtures: readonly UpcomingFixture[],
  now: Date,
  picked: ReadonlySet<string>,
): UpcomingFixture[] {
  const order = new Map(directoryCompetitions(now.getTime()).map((c, i) => [c.key, i]));
  const rank = (f: UpcomingFixture) => order.get(coverageKeyFor(f.competition)!) ?? order.size;
  return openFixtures([...fixtures], now)
    .filter((f) => !picked.has(f.id) && rank(f) < order.size)
    .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at) || rank(a) - rank(b));
}

/** Leagues with at least one of these matches, in Puntr's league order. */
export function leaguesWithFixtures(
  fixtures: readonly UpcomingFixture[],
  now: Date,
): MarqueeLeague[] {
  const live = new Set(fixtures.map((f) => coverageKeyFor(f.competition)));
  return directoryCompetitions(now.getTime())
    .filter((c) => live.has(c.key))
    .map(({ key, name }) => ({ key, name }));
}

export function inLeague(f: UpcomingFixture, filter: LeagueFilter): boolean {
  return filter === ALL_LEAGUES || coverageKeyFor(f.competition) === filter;
}

/** The first matches of every tab, so their odds are ready before the member gets to them. */
export function upNextIds(
  ranked: readonly UpcomingFixture[],
  leagues: readonly MarqueeLeague[],
  each = 2,
): string[] {
  const tabs: LeagueFilter[] = [ALL_LEAGUES, ...leagues.map((l) => l.key)];
  return [
    ...new Set(
      tabs.flatMap((tab) =>
        ranked
          .filter((f) => inLeague(f, tab))
          .slice(0, each)
          .map((f) => f.id),
      ),
    ),
  ];
}
