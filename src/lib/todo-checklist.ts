/**
 * The Matchday Hub TO DO checklist: what a member still has to do once the four Kickoff Quests are finished.
 * Items marked `quest` take their status from the quest tables (the points are the quest's own, nothing new);
 * items marked `signal` are derived from the member's own data and carry no points. Copy: quests.todo.item.<code>.
 */
export const TODO_ITEMS = [
  { code: "confirm_email", source: "quest", href: "/account/security" },
  { code: "complete_profile", source: "quest", href: "/account" },
  { code: "enable_mfa", source: "quest", href: "/account/security" },
  { code: "email_updates", source: "quest", href: "/account" },
  { code: "whatsapp_updates", source: "quest", href: "/account" },
  { code: "join_league", source: "signal", href: "/leagues" },
  { code: "three_picks", source: "signal", href: "/fixtures" },
  { code: "refer_friend", source: "quest", href: "/referrals" },
] as const;

export type TodoCode = (typeof TODO_ITEMS)[number]["code"];

/** Every code, in order. The translation test reads this, because the copy keys are built from it. */
export const TODO_CODES: readonly TodoCode[] = TODO_ITEMS.map((i) => i.code);

export const TODO_PICKS_TARGET = 3;

export interface TodoSignals {
  /** Verified quest codes. */
  verified: ReadonlySet<string>;
  /** Quest codes that exist, are active, are not "coming soon" and give points. A quest not listed is hidden. */
  liveQuests: ReadonlySet<string>;
  /** Mini-Leagues the member belongs to, or null while unknown. */
  leagueCount: number | null;
  /** Picks locked, or null while unknown. */
  pickCount: number | null;
  /** Points per quest code, for the badge. */
  questPoints: Readonly<Record<string, number>>;
}

export interface TodoRow {
  code: TodoCode;
  href: (typeof TODO_ITEMS)[number]["href"];
  done: boolean;
  points: number | null;
  /** For "three_picks": how far along (0 to TODO_PICKS_TARGET). */
  progress: number | null;
}

/**
 * Builds the checklist. A quest that is not live (inactive, "coming soon", unrewarded) is left out, so the list never
 * shows something the member cannot finish. Signal items wait for their data before they appear.
 */
export function buildTodoRows(s: TodoSignals): TodoRow[] {
  const rows: TodoRow[] = [];
  for (const item of TODO_ITEMS) {
    if (item.source === "quest") {
      if (!s.liveQuests.has(item.code)) continue;
      rows.push({
        code: item.code,
        href: item.href,
        done: s.verified.has(item.code),
        points: s.questPoints[item.code] ?? null,
        progress: null,
      });
    } else if (item.code === "join_league") {
      if (s.leagueCount === null) continue;
      rows.push({ code: item.code, href: item.href, done: s.leagueCount > 0, points: null, progress: null });
    } else {
      if (s.pickCount === null) continue;
      rows.push({
        code: item.code,
        href: item.href,
        done: s.pickCount >= TODO_PICKS_TARGET,
        points: null,
        progress: Math.min(s.pickCount, TODO_PICKS_TARGET),
      });
    }
  }
  return rows;
}

/** Open items first, in their defined order; finished ones sink to the bottom. */
export function sortTodoRows(rows: TodoRow[]): TodoRow[] {
  return [...rows.filter((r) => !r.done), ...rows.filter((r) => r.done)];
}
