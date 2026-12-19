import type { LiveState } from "@/lib/live-scores/core";

export type HomeFixturePhase = "live" | "upcoming" | "finished";

/**
 * Which of the three homepage states a fixture is in. A finished live feed means "full time, awaiting the verified
 * result"; an in-play feed, an expected-but-missing feed or a live fixture row means "live"; otherwise "upcoming".
 * Display only: it never decides anything about a pick.
 */
export function homeFixturePhase(
  fixtureStatus: string,
  display: { kind: "score"; state: LiveState } | { kind: "none" } | null,
): HomeFixturePhase {
  if (display?.kind === "score" && display.state === "finished") return "finished";
  if (fixtureStatus === "live" || display !== null) return "live";
  return "upcoming";
}
