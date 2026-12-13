/**
 * Planning for the 30-minute AI community job (api.cron.ai-community-pulse.ts): pure functions, so the daily
 * caps, waking hours and "human posts first" order are unit-tested.
 */
export const PULSE_FIRST_HOUR = 6;
export const PULSE_END_HOUR = 23;
export const MAX_REPLIES_PER_RUN = 4;
export const MAX_DUEL_NOTES_PER_RUN = 2;

/** Generic messages the AI duel seeders used; the pulse writer replaces them with a persona's own note. */
export const DEFAULT_AI_DUEL_MESSAGES = [
  "AI-generated picks · simulated community challenge",
  "AI participant challenge · free-to-play",
  "AI-generated challenge · simulated opponent",
] as const;

/** Half-hour runs left today from this one (inclusive), between 06:00 and 23:00 SAST. 0 outside those hours. */
export function runsLeftToday(hourSast: number, minuteSast: number): number {
  if (hourSast < PULSE_FIRST_HOUR || hourSast >= PULSE_END_HOUR) return 0;
  return (PULSE_END_HOUR - hourSast) * 2 - (minuteSast >= 30 ? 1 : 0);
}

/** This run's share of what is left of a daily cap. */
export function shareThisRun(cap: number, doneToday: number, runsLeft: number): number {
  if (runsLeft <= 0) return 0;
  return Math.ceil(Math.max(0, cap - doneToday) / runsLeft);
}

export interface PersonaHours {
  start: number;
  end: number;
}

/** A persona's posting window in SAST hours, from `posting_hours_sast` ({start, end}); all day when unset. */
export function postingHours(persona: Record<string, unknown>): PersonaHours {
  const raw = persona["posting_hours_sast"];
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const r = raw as Record<string, unknown>;
    const start = Number(r["start"]);
    const end = Number(r["end"]);
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end <= 24 && start < end)
      return { start, end };
  }
  return { start: PULSE_FIRST_HOUR, end: PULSE_END_HOUR };
}

export function isAwake(persona: Record<string, unknown>, hourSast: number): boolean {
  const { start, end } = postingHours(persona);
  return hourSast >= start && hourSast < end;
}

export interface ThreadCandidate {
  id: string;
  authorId: string;
  humanAuthor: boolean;
  replies: number;
  aiRepliers: Set<string>;
  createdAt: string;
}

/**
 * Reply targets in order: threads by members before threads by AI participants, then the threads with the fewest
 * replies, then the newest. Older posts are included, so earlier threads get replies too (with today's time).
 */
export function orderReplyTargets(threads: ThreadCandidate[]): ThreadCandidate[] {
  return [...threads].sort(
    (a, b) =>
      Number(b.humanAuthor) - Number(a.humanAuthor) ||
      a.replies - b.replies ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

/** Pairs each target with an awake persona who did not write it and has not replied to it yet. */
export function assignRepliers<P extends { key: string; profileId: string }>(
  targets: ThreadCandidate[],
  personas: P[],
  limit: number,
): { target: ThreadCandidate; persona: P }[] {
  const used = new Set<string>();
  const out: { target: ThreadCandidate; persona: P }[] = [];
  for (const target of targets) {
    if (out.length >= limit) break;
    const persona = personas.find(
      (p) => !used.has(p.key) && p.profileId !== target.authorId && !target.aiRepliers.has(p.key),
    );
    if (!persona) continue;
    used.add(persona.key);
    out.push({ target, persona });
  }
  return out;
}
