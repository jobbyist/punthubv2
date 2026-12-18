import { saDayKey } from "@/lib/format";
import { competitionMeta } from "@/lib/match/competition-meta";

/**
 * PSL moments and big-club flags (strategy report, 13 Dec 2026: PSL-first positioning, derby moments).
 * The dates come from the campaign calendar: Derby Week runs 6 to 13 March 2027 (the Soweto derby is on
 * 13 March) and the PSL final round, with all eight fixtures, is on 22 May 2027. Flags only describe fixtures
 * that are already in the database; nothing here creates a fixture or claims one exists.
 */
export const PSL_DERBY_WEEK = { from: "2027-03-06", to: "2027-03-13" } as const;
export const PSL_FINALE_DAY = "2027-05-22";

export const BIG_CLUBS = ["Kaizer Chiefs", "Orlando Pirates", "Mamelodi Sundowns"] as const;
export type BigClub = (typeof BIG_CLUBS)[number];

export type PslFlag = "soweto-derby" | "big-club" | "derby-week" | "finale";

function bigClub(team: string): BigClub | null {
  const t = team.trim().toLowerCase();
  return BIG_CLUBS.find((c) => c.toLowerCase() === t) ?? null;
}

export function isPslCompetition(competition: string): boolean {
  return competitionMeta(competition).key === "psl";
}

/** Chiefs v Pirates, home or away, in any competition. */
export function isSowetoDerby(home: string, away: string): boolean {
  const pair = [bigClub(home), bigClub(away)];
  return pair.includes("Kaizer Chiefs") && pair.includes("Orlando Pirates");
}

/** Flags for one fixture, most important first. Empty for fixtures that need none. */
export function pslFlags(f: {
  competition: string;
  home: string;
  away: string;
  kickoff_at: string;
}): PslFlag[] {
  const out: PslFlag[] = [];
  const psl = isPslCompetition(f.competition);
  const day = saDayKey(f.kickoff_at);
  if (isSowetoDerby(f.home, f.away)) out.push("soweto-derby");
  if (isSowetoDerby(f.home, f.away) && day >= PSL_DERBY_WEEK.from && day <= PSL_DERBY_WEEK.to) {
    out.push("derby-week");
  }
  if (bigClub(f.home) || bigClub(f.away)) {
    if (!out.includes("soweto-derby")) out.push("big-club");
  }
  if (psl && day === PSL_FINALE_DAY) out.push("finale");
  return out;
}

/**
 * Orders fixtures within a day: PSL first, then the three big clubs, then kick-off. Competitions outside the
 * PSL keep their kick-off order, so this never hides or drops a fixture.
 */
export function pslFirst<
  T extends { competition: string; home: string; away: string; kickoff_at: string },
>(a: T, b: T): number {
  const rank = (f: T) =>
    (isPslCompetition(f.competition) ? 0 : 2) + (bigClub(f.home) || bigClub(f.away) ? 0 : 1);
  return rank(a) - rank(b) || Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at);
}

/** Sorts PSL fixtures first inside each South African calendar day; days stay in date order. */
export function pinPslFirst<
  T extends { competition: string; home: string; away: string; kickoff_at: string },
>(fixtures: T[]): T[] {
  return [...fixtures].sort((a, b) => {
    const da = saDayKey(a.kickoff_at);
    const db = saDayKey(b.kickoff_at);
    return da < db ? -1 : da > db ? 1 : pslFirst(a, b);
  });
}
