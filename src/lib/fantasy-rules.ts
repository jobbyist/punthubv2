/**
 * Fantasy Arena soccer rules, from the owner's feature guide (5 December 2026) on the approved squad of five.
 * The engine, the How to play page and the squad builder all read these numbers. Change SOCCER_RULES_VERSION with them.
 * The database checks the squad rules again (private.fantasy_check_squad): keep the two in step.
 */
export const SOCCER_RULES_VERSION = "soccer-2026.2";

export type ArenaPosition = "GK" | "DEF" | "MID" | "FWD";
export const ARENA_POSITIONS: readonly ArenaPosition[] = ["GK", "DEF", "MID", "FWD"];

export const SQUAD_SIZE = 5;
export const SQUAD_BUDGET = 100;
export const MAX_PER_CLUB = 2;
export const CAPTAIN_MULTIPLIER = 2;

export const SCORING = {
  start: 1,
  /** Added at 60 minutes, so 60 minutes or more is worth 2 in total. */
  sixty: 1,
  goal: { GK: 6, DEF: 6, MID: 5, FWD: 4 } as Record<ArenaPosition, number>,
  assist: 3,
  clean_sheet: { GK: 4, DEF: 4, MID: 1, FWD: 0 } as Record<ArenaPosition, number>,
  /** For every three saves. */
  saves: 1,
  yellow: -1,
  red: -3,
  own_goal: -2,
} as const;

export type ArenaEventType =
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

/** What one event is worth to a player in that position. */
export function eventPoints(type: ArenaEventType, position: ArenaPosition): number {
  if (type === "off") return 0;
  if (type === "goal" || type === "clean_sheet") return SCORING[type][position];
  return SCORING[type];
}

/** Events shown in the match feed. The others only move points. */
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

export interface SquadPlayer {
  slug: string;
  club: string;
  position: ArenaPosition;
  price: number;
}

export type SquadProblem = "size" | "keeper" | "club" | "budget" | "captain";

/** The first thing wrong with a squad, or null when it can be saved. */
export function squadProblem(players: SquadPlayer[], captain: string | null): SquadProblem | null {
  if (new Set(players.map((p) => p.slug)).size !== SQUAD_SIZE || players.length !== SQUAD_SIZE)
    return "size";
  if (players.filter((p) => p.position === "GK").length !== 1) return "keeper";
  if (players.some((p) => players.filter((q) => q.club === p.club).length > MAX_PER_CLUB))
    return "club";
  if (players.reduce((sum, p) => sum + p.price, 0) > SQUAD_BUDGET) return "budget";
  if (!captain || !players.some((p) => p.slug === captain)) return "captain";
  return null;
}

/** Why a player cannot be added now, or null when they can. */
export function addProblem(squad: SquadPlayer[], player: SquadPlayer): SquadProblem | null {
  const isKeeper = player.position === "GK";
  const same = squad.filter((p) => (p.position === "GK") === isKeeper).length;
  if (same >= (isKeeper ? 1 : SQUAD_SIZE - 1)) return isKeeper ? "keeper" : "size";
  if (squad.filter((p) => p.club === player.club).length >= MAX_PER_CLUB) return "club";
  if (squad.reduce((sum, p) => sum + p.price, 0) + player.price > SQUAD_BUDGET) return "budget";
  return null;
}
