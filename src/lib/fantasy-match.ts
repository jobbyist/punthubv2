import type { ArenaSport } from "@/lib/fantasy-rules";
import { simulateMatch, type SimResult } from "@/lib/fantasy-simulation";
import { simulateBasketball } from "@/lib/fantasy-simulation-basketball";
import type { MatchInput } from "@/lib/fantasy-simulation-kit";
import { simulateRugby } from "@/lib/fantasy-simulation-rugby";

/** Plays a match with the engine of its sport. */
export function playArenaMatch(sport: ArenaSport, input: MatchInput): SimResult {
  if (sport === "rugby") return simulateRugby(input);
  if (sport === "basketball") return simulateBasketball(input);
  return simulateMatch(input);
}
