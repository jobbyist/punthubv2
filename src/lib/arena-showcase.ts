import type { ArenaSport } from "@/lib/fantasy-rules";

/** What the public Fantasy Arena page shows of each sport. Pictures are in public/fantasy. */
export interface ArenaShowcase {
  /** The daily round, South African time. Same as private.fantasy_make_season. */
  daily: string;
  /** The portrait on the sport's panel. */
  face: string;
  clubs: readonly (readonly [slug: string, name: string])[];
  players: readonly (readonly [portrait: string, name: string, club: string])[];
}

export const ARENA_SHOWCASE: Record<ArenaSport, ArenaShowcase> = {
  soccer: {
    daily: "19:00",
    face: "mokoena",
    clubs: [
      ["soweto-sparks", "Soweto Sparks"],
      ["cape-tide", "Cape Tide"],
      ["durban-surge", "Durban Surge"],
      ["pretoria-union", "Pretoria Union"],
      ["gqeberha-gulls", "Gqeberha Gulls"],
      ["polokwane-peaks", "Polokwane Peaks"],
    ],
    players: [
      ["radebe", "Radebe", "Soweto Sparks"],
      ["naidoo", "Naidoo", "Durban Surge"],
      ["botha", "Botha", "Gqeberha Gulls"],
      ["mokoena", "Mokoena", "Polokwane Peaks"],
      ["vanwyk", "Van Wyk", "Cape Tide"],
      ["mahlaba", "Mahlaba", "Pretoria Union"],
    ],
  },
  rugby: {
    daily: "18:00",
    face: "rg-masombuka",
    clubs: [
      ["scrum-society", "Scrum Society"],
      ["karoo-thorns", "Karoo Thorns"],
      ["highveld-anvils", "Highveld Anvils"],
      ["berg-breakers", "Berg Breakers"],
      ["kimberley-diggers", "Kimberley Diggers"],
      ["wild-coast-wreckers", "Wild Coast Wreckers"],
    ],
    players: [
      ["rg-molehe", "Molehe", "Kimberley Diggers"],
      ["rg-lamprecht", "Lamprecht", "Scrum Society"],
      ["rg-coetsee", "Coetsee", "Wild Coast Wreckers"],
      ["rg-fynn", "Fynn", "Berg Breakers"],
      ["rg-theron", "Theron", "Karoo Thorns"],
      ["rg-masombuka", "Masombuka", "Highveld Anvils"],
    ],
  },
  basketball: {
    daily: "21:00",
    face: "bk-daniels",
    clubs: [
      ["joburg-buckets", "Joburg Buckets"],
      ["cape-crossovers", "Cape Crossovers"],
      ["durban-fastbreak", "Durban Fastbreak"],
      ["tshwane-skyhooks", "Tshwane Skyhooks"],
      ["bloem-rebounds", "Bloem Rebounds"],
      ["mbombela-swish", "Mbombela Swish"],
    ],
    players: [
      ["bk-motaung", "Motaung", "Joburg Buckets"],
      ["bk-januarie", "Januarie", "Tshwane Skyhooks"],
      ["bk-cebekhulu", "Cebekhulu", "Durban Fastbreak"],
      ["bk-lotter", "Lotter", "Bloem Rebounds"],
      ["bk-mnguni", "Mnguni", "Mbombela Swish"],
      ["bk-daniels", "Daniels", "Cape Crossovers"],
    ],
  },
};

/** The three portraits at the top of the page: left, right and the one in front. */
export const ARENA_HERO = ["rg-molehe", "bk-motaung", "radebe"] as const;

/** The owner opens the Arena on Monday 28 December 2026. The page gives that day until it is over. */
export const ARENA_OPENS_AT = "2026-12-28T12:00:00+02:00";
const OPENING_DAY_ENDS = Date.parse("2026-12-29T00:00:00+02:00");
export const beforeOpening = (now = Date.now()) => now < OPENING_DAY_ENDS;
