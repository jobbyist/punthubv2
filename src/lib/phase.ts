/**
 * Launch phases, derived from fixed dates so site copy changes by itself at go-live (no deploy, no manual switch).
 * Owner decisions, 30 Nov 2026:
 * - Go-live is midnight SAST at the start of 1 Dec 2026; Founding Member sign-ups close then.
 * - Puntr Pro, Pay-As-You-Go credits (Wallet) and the AI betslip reads are open from 4 Dec 2026 (owner decision,
 *   4 Dec: brought forward from 14 Dec).
 * - The prize draw closes 23:59 SAST on 14 Dec 2026 and winners are announced on 15 Dec.
 * - Annual Pass reservations stay open to every member until 23:59 SAST on 31 Dec 2026.
 * The database enforces its own copies of these dates (mvp_open, profiles_assign_founding, claim_annual_pass, draw run).
 */
import { useEffect, useState } from "react";

import { DEFAULT_LAUNCH_AT } from "@/lib/launch-gate";

export const GO_LIVE_AT = DEFAULT_LAUNCH_AT;
export const PAID_FEATURES_AT = "2026-12-04T00:00:00+02:00";
export const GIVEAWAY_CLOSES_AT = "2026-12-14T23:59:59+02:00";
export const ANNUAL_PASS_CLOSES_AT = "2026-12-31T23:59:59+02:00";
/** Founding Member credits: 30 on the 1st of every month at 00:00 SAST, from 1 Dec 2026. */
export const FOUNDING_MONTHLY_CREDITS = 30;

export interface Phase {
  /** Go-live has happened: Founding sign-ups are closed. */
  launched: boolean;
  /** Pro, Wallet credits and AI features are open. */
  paidLive: boolean;
  giveawayOpen: boolean;
  annualPassOpen: boolean;
}

export function phaseAt(now: number): Phase {
  return {
    launched: now >= Date.parse(GO_LIVE_AT),
    paidLive: now >= Date.parse(PAID_FEATURES_AT),
    giveawayOpen: now <= Date.parse(GIVEAWAY_CLOSES_AT),
    annualPassOpen: now <= Date.parse(ANNUAL_PASS_CLOSES_AT),
  };
}

/**
 * Server and first client render use the pre-launch state so hydration matches; the real phase is set after mount
 * and re-checked every 15 seconds, so an open tab flips at midnight without a reload.
 */
export function usePhase(): Phase {
  const [phase, setPhase] = useState<Phase>(() => ({
    ...phaseAt(0),
    paidLive: phaseAt(Date.now()).paidLive,
  }));
  useEffect(() => {
    const tick = () =>
      setPhase((p) => {
        const n = phaseAt(Date.now());
        return p.launched === n.launched &&
          p.paidLive === n.paidLive &&
          p.giveawayOpen === n.giveawayOpen &&
          p.annualPassOpen === n.annualPassOpen
          ? p
          : n;
      });
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return phase;
}
