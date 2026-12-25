/**
 * How an episode plays. Everything follows from the episode, the run's seed and the choices made, so a saved run
 * opens on exactly the same score. Nothing here can win anything: no PuntPoints, credits or prize depend on it.
 */
import type { MatchCall, MatchMoment, MatchScene, StoryPack, StoryScene, When } from "./pack";

/** Choice id to option id. The team sheet always uses these two names. */
export type Choices = Record<string, string> & { out?: string; captain?: string };

export interface StoryRun {
  id: string;
  episode_id: string;
  number: number;
  title: string;
  mode: "free" | "full";
  seed: number;
  status: "playing" | "finished";
  scene: string | null;
  choices: Choices;
  result: { us: number; them: number } | null;
  pack: StoryPack;
  /** Steps bought with Arena Points: player, stat, steps (0 to 5). */
  steps: Record<string, Record<string, number>>;
  save: { facts: Record<string, unknown>; trust: Record<string, number> } | null;
}

export const TRUST_MAX = 4;
/** Tuned with the trial matches in engine.test.ts. The swing is always smaller than a good reading of the clue. */
export const TUNING = {
  fit: 2,
  /** Trust above the middle helps a little; without it, handing the moment over is a gamble. */
  trusted: 0.25,
  doubted: 1,
  step: 0.05,
  momentum: 0.15,
  swing: 0.8,
  pass: 1.85,
} as const;

/** The same number every time for the same run and moment: from -1 up to, not including, 1. */
export function swing(seed: number, key: string): number {
  let h = seed | 0;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 0x80000000 - 1;
}

export function matches(when: When | undefined, choices: Choices, result?: "win" | "loss") {
  return Object.entries(when ?? {}).every(([key, options]) => {
    const value = key === "@result" ? result : choices[key];
    if (value === undefined) return false;
    const not = options.filter((o) => o.startsWith("!")).map((o) => o.slice(1));
    const yes = options.filter((o) => !o.startsWith("!"));
    return !not.includes(value) && (yes.length === 0 || yes.includes(value));
  });
}

/** Trust now: where it started (or what an earlier episode left), plus the answers given so far. */
export function trustNow(run: Pick<StoryRun, "pack" | "save">, choices: Choices) {
  const trust: Record<string, number> = { ...run.pack.trust };
  for (const p of Object.keys(trust)) trust[p] = run.save?.trust[p] ?? trust[p]!;
  for (const scene of Object.values(run.pack.scenes))
    if (scene.kind === "talk" && scene.choice) {
      const chosen = scene.choice.options.find((o) => o.id === choices[scene.choice!.id]);
      for (const [p, n] of Object.entries(chosen?.trust ?? {})) trust[p] = (trust[p] ?? 0) + n;
    }
  for (const p of Object.keys(trust)) trust[p] = Math.max(0, Math.min(TRUST_MAX, trust[p]!));
  return trust;
}

/** The call as it reads tonight: when its player sits out, somebody else steps in. */
export function callTonight(call: MatchCall, choices: Choices): MatchCall {
  return call.player && call.alt && choices.out === call.player
    ? { ...call.alt, id: call.id }
    : call;
}

export interface Played {
  moment: MatchMoment;
  call: MatchCall;
  /** The call came off: a goal in attack, a stop in defence. */
  good: boolean;
  us: number;
  them: number;
}

export interface MatchState {
  played: Played[];
  us: number;
  them: number;
  /** The moment waiting for a call, or null when the match is over. */
  now: MatchMoment | null;
  good: number;
}

export function playMatch(
  run: Pick<StoryRun, "pack" | "save" | "seed" | "steps">,
  scene: MatchScene,
  choices: Choices,
): MatchState {
  const trust = trustNow(run, choices);
  const played: Played[] = [];
  let us = 0;
  let them = 0;
  let momentum = 0;
  let good = 0;
  for (const moment of scene.moments) {
    if (moment.last && us !== them) break;
    const picked = moment.calls.find((c) => c.id === choices[moment.id]);
    if (!picked) return { played, us, them, now: moment, good };
    const call = callTonight(picked, choices);
    let score = call.fit * TUNING.fit + momentum * TUNING.momentum;
    if (call.kind === "trust" && call.player) {
      const t = (trust[call.player] ?? 2) - 2;
      score += t * (t > 0 ? TUNING.trusted : TUNING.doubted);
    }
    if (call.player && call.stat) score += (run.steps[call.player]?.[call.stat] ?? 0) * TUNING.step;
    score += swing(run.seed, moment.id) * TUNING.swing;
    const ok = score >= TUNING.pass;
    momentum = Math.max(-2, Math.min(2, momentum + (ok ? 1 : -1)));
    if (ok) good++;
    if (moment.side === "attack" && ok) us++;
    // The last call always decides it: miss it and they score.
    if ((moment.side === "defend" || moment.last) && !ok) them++;
    if (moment.last && moment.side === "defend" && ok) us++;
    played.push({ moment, call, good: ok, us, them });
  }
  return { played, us, them, now: null, good };
}

export const findScene = <K extends StoryScene["kind"]>(pack: StoryPack, kind: K) =>
  Object.entries(pack.scenes).find(([, s]) => s.kind === kind) as
    [string, Extract<StoryScene, { kind: K }>] | undefined;

export function resultOf(run: StoryRun, choices: Choices) {
  const match = findScene(run.pack, "match")?.[1];
  if (!match) return null;
  const state = playMatch(run, match, choices);
  return state.now ? null : state;
}

/** Fills {captain}, {out}, {us} and {them} in the episode's own words. */
export function fill(
  text: string,
  pack: StoryPack,
  choices: Choices,
  score?: { us: number; them: number } | null,
) {
  return text.replace(/\{(captain|out|us|them)\}/g, (_, key: string) => {
    if (key === "us" || key === "them") return String(score?.[key] ?? 0);
    return pack.cast[choices[key] ?? ""]?.name ?? "";
  });
}
