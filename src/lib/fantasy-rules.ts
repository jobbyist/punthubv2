/**
 * Fantasy Arena rules. Football comes from the owner's feature guide (5 December 2026) on the approved squad of five;
 * rugby and basketball from the boards he approved on 25 December 2026. The engines, the How to play page and the squad
 * builder all read these numbers. Change a sport's rules version with its numbers.
 * The database checks the squad rules again (private.fantasy_check_squad): keep the two in step.
 */
export const SOCCER_RULES_VERSION = "soccer-2026.2";
export const RUGBY_RULES_VERSION = "rugby-2026.1";
export const BASKETBALL_RULES_VERSION = "basketball-2026.1";

export type ArenaSport = "soccer" | "rugby" | "basketball";
export const ARENA_SPORTS: readonly ArenaSport[] = ["soccer", "rugby", "basketball"];

export type SoccerPosition = "GK" | "DEF" | "MID" | "FWD";
export type RugbyPosition = "PR" | "HK" | "LK" | "FL" | "N8" | "SH" | "FH" | "CE" | "WG" | "FB";
export type BasketballPosition = "GD" | "FW" | "CT";
export type ArenaPosition = SoccerPosition | RugbyPosition | BasketballPosition;
/** Football positions, in the order the builder and the scoring table show them. */
export const ARENA_POSITIONS: readonly SoccerPosition[] = ["GK", "DEF", "MID", "FWD"];
export const RUGBY_POSITIONS: readonly RugbyPosition[] = [
  "PR",
  "HK",
  "LK",
  "FL",
  "N8",
  "SH",
  "FH",
  "CE",
  "WG",
  "FB",
];
export const BASKETBALL_POSITIONS: readonly BasketballPosition[] = ["GD", "FW", "CT"];

/** The part of a five that a position fills. Same as private.fantasy_slot. */
export type ArenaSlot = "keeper" | "outfield" | "forward" | "back" | "guard" | "centre";
const SLOT: Record<ArenaPosition, ArenaSlot> = {
  GK: "keeper",
  DEF: "outfield",
  MID: "outfield",
  FWD: "outfield",
  PR: "forward",
  HK: "forward",
  LK: "forward",
  FL: "forward",
  N8: "forward",
  SH: "back",
  FH: "back",
  CE: "back",
  WG: "back",
  FB: "back",
  GD: "guard",
  FW: "forward",
  CT: "centre",
};
export const slotOf = (position: ArenaPosition): ArenaSlot => SLOT[position];

/** The five places of each sport, in drawing order. "any" is rugby's fifth place: a forward or a back. */
export const SPOT_SLOTS: Record<ArenaSport, readonly (ArenaSlot | "any")[]> = {
  soccer: ["outfield", "outfield", "outfield", "outfield", "keeper"],
  rugby: ["forward", "forward", "any", "back", "back"],
  basketball: ["centre", "forward", "forward", "guard", "guard"],
};

/** The match clock of each sport: minutes in football and rugby, steps of ten seconds in basketball. Same as private.fantasy_length. */
export const MATCH_LENGTH: Record<ArenaSport, number> = { soccer: 90, rugby: 80, basketball: 240 };
/** Clock steps in one quarter, and in one minute, of basketball. */
export const QUARTER = 60;
export const STEPS_A_MINUTE = 6;

export const SQUAD_SIZE = 5;
export const SQUAD_BUDGET = 100;
export const MAX_PER_CLUB = 2;
export const CAPTAIN_MULTIPLIER = 2;

export const SCORING = {
  start: 1,
  /** Added at 60 minutes, so 60 minutes or more is worth 2 in total. */
  sixty: 1,
  goal: { GK: 6, DEF: 6, MID: 5, FWD: 4 } as Record<SoccerPosition, number>,
  assist: 3,
  clean_sheet: { GK: 4, DEF: 4, MID: 1, FWD: 0 } as Record<SoccerPosition, number>,
  /** For every three saves. */
  saves: 1,
  yellow: -1,
  red: -3,
  own_goal: -2,
} as const;

/** Rugby scoring, in the order the approved board lists it. */
export const RUGBY_SCORING = {
  try: 15,
  /** Setting up a try. */
  assist: 9,
  won_back: 4,
  penalty: 3,
  drop_goal: 3,
  conversion: 2,
  tackle: 1,
  /** Every ten metres carried. */
  metres: 1,
  yellow: -5,
  red: -10,
} as const;

/** Basketball scoring. A basket is worth its points, and a three-pointer half a point more. */
export const BASKETBALL_SCORING = {
  point: 1,
  three_extra: 0.5,
  steal: 3,
  block: 3,
  assist: 1.5,
  rebound: 1.2,
  lost: -1,
} as const;

type SoccerEvent =
  | "start"
  | "sixty"
  | "goal"
  | "assist"
  | "clean_sheet"
  | "saves"
  | "yellow"
  | "red"
  | "own_goal"
  | "off";
export type RugbyEvent = keyof typeof RUGBY_SCORING | "off";
export type BasketballEvent =
  "two" | "three" | "free_throw" | "steal" | "block" | "assist" | "rebound" | "lost";
export type ArenaEventType = SoccerEvent | RugbyEvent | BasketballEvent;

const BASKETBALL_EVENTS: Record<BasketballEvent, number> = {
  two: 2 * BASKETBALL_SCORING.point,
  three: 3 * BASKETBALL_SCORING.point + BASKETBALL_SCORING.three_extra,
  free_throw: BASKETBALL_SCORING.point,
  steal: BASKETBALL_SCORING.steal,
  block: BASKETBALL_SCORING.block,
  assist: BASKETBALL_SCORING.assist,
  rebound: BASKETBALL_SCORING.rebound,
  lost: BASKETBALL_SCORING.lost,
};

/** What one event is worth to a player in that position. */
export function eventPoints(
  type: ArenaEventType,
  position: ArenaPosition,
  sport: ArenaSport = "soccer",
): number {
  if (type === "off") return 0;
  if (sport === "rugby") return RUGBY_SCORING[type as keyof typeof RUGBY_SCORING] ?? 0;
  if (sport === "basketball") return BASKETBALL_EVENTS[type as BasketballEvent] ?? 0;
  if (type === "goal" || type === "clean_sheet") return SCORING[type][position as SoccerPosition];
  return (SCORING as unknown as Record<string, number>)[type] ?? 0;
}

/** What a scoring play puts on the scoreboard, own goals aside. Same as private.fantasy_worth. */
export const SCORE_WORTH: Partial<Record<ArenaEventType, number>> = {
  goal: 1,
  own_goal: 1,
  try: 5,
  conversion: 2,
  penalty: 3,
  drop_goal: 3,
  two: 2,
  three: 3,
  free_throw: 1,
};

/** Football events shown in the match feed. The others only move points. */
export const FEED_EVENTS: readonly ArenaEventType[] = [
  "goal",
  "assist",
  "own_goal",
  "saves",
  "yellow",
  "red",
  "off",
  "clean_sheet",
];
/** The feed of each sport. Tackles and metres only move points: there are too many to read. */
export const SPORT_FEED: Record<ArenaSport, readonly ArenaEventType[]> = {
  soccer: FEED_EVENTS,
  rugby: [
    "try",
    "assist",
    "conversion",
    "penalty",
    "drop_goal",
    "won_back",
    "yellow",
    "red",
    "off",
  ],
  basketball: ["two", "three", "free_throw", "assist", "rebound", "steal", "block", "lost"],
};

export interface SquadPlayer {
  slug: string;
  club: string;
  position: ArenaPosition;
  price: number;
}

/** "rugby" and "basketball" mean the five does not have that sport's shape. */
export type SquadProblem =
  "size" | "keeper" | "club" | "budget" | "captain" | "rugby" | "basketball";
/** Why a player cannot be added: the squad problems, or the part of the five that is already full. */
export type AddProblem = Exclude<SquadProblem, "captain"> | `${ArenaSport}_${ArenaSlot}`;

/** The most a five can hold of each part. */
const SLOT_LIMIT: Record<ArenaSport, Partial<Record<ArenaSlot, number>>> = {
  soccer: { keeper: 1, outfield: 4 },
  rugby: { forward: 3, back: 3 },
  basketball: { guard: 2, forward: 2, centre: 1 },
};
const inSlot = (squad: SquadPlayer[], slot: ArenaSlot) =>
  squad.filter((p) => slotOf(p.position) === slot).length;

/** The first thing wrong with a squad, or null when it can be saved. */
export function squadProblem(
  players: SquadPlayer[],
  captain: string | null,
  sport: ArenaSport = "soccer",
): SquadProblem | null {
  const five =
    players.length === SQUAD_SIZE && new Set(players.map((p) => p.slug)).size === SQUAD_SIZE;
  if (sport === "soccer") {
    if (!five) return "size";
    if (inSlot(players, "keeper") !== 1) return "keeper";
  } else if (
    !five ||
    Object.entries(SLOT_LIMIT[sport]).some(
      ([slot, limit]) => inSlot(players, slot as ArenaSlot) > limit,
    )
  )
    return sport;
  if (players.some((p) => players.filter((q) => q.club === p.club).length > MAX_PER_CLUB))
    return "club";
  if (players.reduce((sum, p) => sum + p.price, 0) > SQUAD_BUDGET) return "budget";
  if (!captain || !players.some((p) => p.slug === captain)) return "captain";
  return null;
}

/** Why a player cannot be added now, or null when they can. */
export function addProblem(
  squad: SquadPlayer[],
  player: SquadPlayer,
  sport: ArenaSport = "soccer",
): AddProblem | null {
  const slot = slotOf(player.position);
  if (inSlot(squad, slot) >= (SLOT_LIMIT[sport][slot] ?? 0)) {
    if (sport !== "soccer") return `${sport}_${slot}`;
    return slot === "keeper" ? "keeper" : "size";
  }
  if (sport !== "soccer" && squad.length >= SQUAD_SIZE) return "size";
  if (squad.filter((p) => p.club === player.club).length >= MAX_PER_CLUB) return "club";
  if (squad.reduce((sum, p) => sum + p.price, 0) + player.price > SQUAD_BUDGET) return "budget";
  return null;
}

/**
 * Puts players on the five places of a sport. A player goes to a place made for their part of the five before rugby's
 * open place. Players who fit nowhere are left out.
 */
export function placePlayers<T extends { position: ArenaPosition }>(
  players: T[],
  sport: ArenaSport = "soccer",
): (T | null)[] {
  const spots: (T | null)[] = SPOT_SLOTS[sport].map(() => null);
  for (const p of players) {
    const free = (slot: ArenaSlot | "any") =>
      SPOT_SLOTS[sport].findIndex((s, i) => s === slot && !spots[i]);
    const own = free(slotOf(p.position));
    const at = own >= 0 ? own : free("any");
    if (at >= 0) spots[at] = p;
  }
  return spots;
}
