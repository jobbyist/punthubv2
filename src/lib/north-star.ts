/**
 * North Star targets and helpers (strategy report 13 Dec 2026, sections 4.4, 4.5 and 7).
 * North Star: Weekly Active Predictors (WAP) = human accounts (AI profiles and admins excluded) with
 * 3+ picks in a Monday to Sunday SAST week. The database computes the numbers (`admin_north_star_panel`);
 * this file holds the targets and the gate rule so the panel and its tests share one source.
 */

export const NORTH_STAR_GATE_DATE = "2027-03-13";
export const NORTH_STAR_GATE = { scale: 250, rethink: 75, w4: 25 } as const;

/** Phase 1 (14 Dec 2026 to 12 Jan 2027) targets, humans only. */
export const PHASE_1_TARGETS = {
  wap: 40,
  cumulativeSignups: 150,
  activationPct: 35,
  privateLeagues: 10,
  pushSubscribers: 30,
  w1Pct: 35,
} as const;

/** Standing targets from the KPI tree (report 4.5). */
export const STANDING_TARGETS = { inLeaguePct: 60, w1Pct: 40, w4Pct: 25 } as const;

export type GateOutcome = "scale" | "iterate" | "rethink";

/** The 13 Mar 2027 decision rule: 250+ WAP with W4 of 25%+ scales; 75 to 249 iterates; under 75 rethinks the format. */
export function gateOutcome(wap: number, w4Pct: number | null): GateOutcome {
  if (wap >= NORTH_STAR_GATE.scale && w4Pct !== null && w4Pct >= NORTH_STAR_GATE.w4) return "scale";
  if (wap >= NORTH_STAR_GATE.rethink) return "iterate";
  return "rethink";
}

export function pct(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
}

export function daysToGate(today: Date): number {
  const gate = new Date(`${NORTH_STAR_GATE_DATE}T00:00:00+02:00`).getTime();
  return Math.max(0, Math.ceil((gate - today.getTime()) / 86_400_000));
}
