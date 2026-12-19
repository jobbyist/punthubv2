/**
 * Betway Premiership reference data for the PSL hub: league champions since the PSL era began (1996/97), the
 * 2025/26 PSL Awards and a dated top-scorer snapshot. Checked against the sources named on each list (19 Dec 2026).
 * Award and section labels are i18n keys in `competitions.json` (`pslStats.awards.*`); see `PSL_AWARD_KEYS`.
 */

export interface PslChampion {
  season: string;
  club: string;
}

/** Every PSL-era champion, oldest first. Source: RSSSF South Africa champions list and the official PSL site. */
export const PSL_CHAMPIONS: readonly PslChampion[] = [
  { season: "1996/97", club: "Manning Rangers" },
  { season: "1997/98", club: "Mamelodi Sundowns" },
  { season: "1998/99", club: "Mamelodi Sundowns" },
  { season: "1999/00", club: "Mamelodi Sundowns" },
  { season: "2000/01", club: "Orlando Pirates" },
  { season: "2001/02", club: "Santos" },
  { season: "2002/03", club: "Orlando Pirates" },
  { season: "2003/04", club: "Kaizer Chiefs" },
  { season: "2004/05", club: "Kaizer Chiefs" },
  { season: "2005/06", club: "Mamelodi Sundowns" },
  { season: "2006/07", club: "Mamelodi Sundowns" },
  { season: "2007/08", club: "SuperSport United" },
  { season: "2008/09", club: "SuperSport United" },
  { season: "2009/10", club: "SuperSport United" },
  { season: "2010/11", club: "Orlando Pirates" },
  { season: "2011/12", club: "Orlando Pirates" },
  { season: "2012/13", club: "Kaizer Chiefs" },
  { season: "2013/14", club: "Mamelodi Sundowns" },
  { season: "2014/15", club: "Kaizer Chiefs" },
  { season: "2015/16", club: "Mamelodi Sundowns" },
  { season: "2016/17", club: "Bidvest Wits" },
  { season: "2017/18", club: "Mamelodi Sundowns" },
  { season: "2018/19", club: "Mamelodi Sundowns" },
  { season: "2019/20", club: "Mamelodi Sundowns" },
  { season: "2020/21", club: "Mamelodi Sundowns" },
  { season: "2021/22", club: "Mamelodi Sundowns" },
  { season: "2022/23", club: "Mamelodi Sundowns" },
  { season: "2023/24", club: "Mamelodi Sundowns" },
  { season: "2024/25", club: "Mamelodi Sundowns" },
  { season: "2025/26", club: "Orlando Pirates" },
];

export const PSL_CHAMPIONS_SOURCE = {
  name: "RSSSF",
  url: "https://www.rsssf.org/tablesz/zafchamp.html",
};

/** PSL-era titles per club, most first (ties by most recent title). */
export function titlesByClub(
  champions: readonly PslChampion[] = PSL_CHAMPIONS,
): { club: string; titles: number; last: string }[] {
  const byClub = new Map<string, { club: string; titles: number; last: string }>();
  for (const c of champions) {
    const row = byClub.get(c.club) ?? { club: c.club, titles: 0, last: c.season };
    row.titles += 1;
    if (c.season > row.last) row.last = c.season;
    byClub.set(c.club, row);
  }
  return [...byClub.values()].sort((a, b) => b.titles - a.titles || b.last.localeCompare(a.last));
}

/** The longest run of consecutive titles by one club. */
export function longestRun(champions: readonly PslChampion[] = PSL_CHAMPIONS): {
  club: string;
  seasons: number;
  from: string;
  to: string;
} {
  let best = { club: "", seasons: 0, from: "", to: "" };
  let run = { club: "", seasons: 0, from: "", to: "" };
  for (const c of champions) {
    run =
      c.club === run.club
        ? { ...run, seasons: run.seasons + 1, to: c.season }
        : { club: c.club, seasons: 1, from: c.season, to: c.season };
    if (run.seasons > best.seasons) best = run;
  }
  return best;
}

/** Keys of the 2025/26 award rows; each has copy at `competitions:pslStats.awards.<key>` in every language. */
export const PSL_AWARD_KEYS = [
  "footballer",
  "playersPlayer",
  "topScorer",
  "coach",
  "goalkeeper",
  "defender",
  "midfielder",
  "young",
] as const;
export type PslAwardKey = (typeof PSL_AWARD_KEYS)[number];

export interface PslAward {
  key: PslAwardKey;
  winner: string;
  club: string;
  note?: string;
}

/** 2025/26 PSL Awards (27 July 2026). Source: the official PSL site. */
export const PSL_AWARDS_2025_26: readonly PslAward[] = [
  { key: "footballer", winner: "Relebohile Mofokeng", club: "Orlando Pirates" },
  { key: "playersPlayer", winner: "Relebohile Mofokeng", club: "Orlando Pirates" },
  { key: "topScorer", winner: "Sede Junior Dion", club: "Golden Arrows", note: "14" },
  { key: "coach", winner: "Abdeslam Ouaddou", club: "Orlando Pirates" },
  { key: "goalkeeper", winner: "Sipho Chaine", club: "Orlando Pirates" },
  { key: "defender", winner: "Lebone Seema", club: "Orlando Pirates" },
  { key: "midfielder", winner: "Oswin Appollis", club: "Orlando Pirates" },
  { key: "young", winner: "Relebohile Mofokeng", club: "Orlando Pirates" },
];

export const PSL_AWARDS_SOURCE = {
  name: "psl.co.za",
  url: "https://www.psl.co.za/news/article/5615284-mofokeng-scoops-top-honours-at-the-20",
};

export interface PslScorer {
  rank: number;
  player: string;
  club: string;
  goals: number;
}

/**
 * 2026/27 Betway Premiership top scorers, read from the official PSL tournament page on 16 Dec 2026. A snapshot:
 * update `asOf` with the rows (the page says how current it is).
 */
export const PSL_TOP_SCORERS = {
  asOf: "2026-12-16",
  source: { name: "psl.co.za", url: "https://www.psl.co.za/tournament/betway-premiership" },
  rows: [
    { rank: 1, player: "Thandolwenkosi Ngwenya", club: "AmaZulu FC", goals: 9 },
    { rank: 2, player: "Iqraam Rayners", club: "Mamelodi Sundowns", goals: 7 },
    { rank: 3, player: "Victor Letsoalo", club: "TS Galaxy", goals: 6 },
    { rank: 3, player: "Nqaba Xulu", club: "Richards Bay", goals: 6 },
    { rank: 5, player: "Tshepang Moremi", club: "Orlando Pirates", goals: 5 },
    { rank: 6, player: "Tashreeq Matthews", club: "Mamelodi Sundowns", goals: 4 },
    { rank: 6, player: "Khetukuthula Ndlovu", club: "Kruger United", goals: 4 },
    { rank: 6, player: "Vincent Pule", club: "Siwelele", goals: 4 },
    { rank: 6, player: "Boitumelo Radiopane", club: "Orlando Pirates", goals: 4 },
    { rank: 6, player: "Mvelo Zikakayo", club: "Milford FC", goals: 4 },
  ] as readonly PslScorer[],
};
