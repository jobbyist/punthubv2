/** Small pure helpers for Admin > Fantasy Arena, kept apart from the screen so they can be tested. */

/** "2026-12-28T19:00" from a date field, read as South African time. Null when it is not a full date and time. */
export function fromSast(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const at = new Date(`${value}:00+02:00`);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

/** The same moment written for a date field. South Africa is always two hours ahead of UTC. */
export const toSast = (iso: string): string =>
  new Date(new Date(iso).getTime() + 2 * 3_600_000).toISOString().slice(0, 16);

/** The badges the database accepts (public.fantasy_admin_set_badge), with their names in the Arena. */
export const ARENA_ADMIN_BADGES = [
  ["debut", "Debut"],
  ["squad_goals", "Squad Goals"],
  ["centurion", "Centurion"],
  ["ton_up", "Ton-Up"],
  ["half_century", "Half Century"],
  ["grand_master", "Grand Master"],
  ["streak_master", "Streak Master"],
  ["tactician", "Tactician"],
  ["captains_call", "Captain's Call"],
  ["survivor", "Survivor"],
  ["arena_legend", "Arena Legend"],
  ["triple_threat", "Triple Threat"],
] as const;

export interface ArenaHistoryRow {
  id: number;
  action: string;
  target: string | null;
  member: string | null;
  detail: Record<string, unknown> | null;
  at: string;
  by: string | null;
}

const LINES: Record<string, (h: ArenaHistoryRow, d: Record<string, unknown>) => string> = {
  fantasy_contest_changed: (h, d) => `${h.target === "cup" ? "Cup" : "Sprints"} ${onOff(d)}`,
  fantasy_tests_cleared: (h) => `Test results cleared: ${sport(h.target)}`,
  fantasy_season_started: (h, d) =>
    `New season: ${sport(h.target)}, season ${String(d["season"] ?? "")}`,
  fantasy_round_moved: (_, d) =>
    `Moved: ${contest(d)}${d["rest"] ? " and the rounds after it" : ""}`,
  fantasy_round_cancelled: (_, d) => `Called off: ${contest(d)}`,
  fantasy_member_blocked: (h, d) => `${who(h)} ${d["on"] ? "kept out" : "let back in"}`,
  fantasy_squad_removed: (h) => `Squad removed: ${who(h)}, ${sport(h.target)}`,
  fantasy_badge_changed: (h, d) =>
    `Badge ${d["on"] ? "given to" : "taken back from"} ${who(h)}: ${ARENA_ADMIN_BADGES.find(([k]) => k === h.target)?.[1] ?? h.target ?? ""}`,
  fantasy_league_changed: (_, d) => `Arena in a Mini-League ${onOff(d)}`,
  fantasy_message_sent: (_, d) =>
    `Message sent to ${String(d["members"] ?? 0)}: ${String(d["title"] ?? "")}`,
  fantasy_club_changed: (h) => `Club changed: ${h.target ?? ""}`,
  fantasy_player_changed: (h) => `Player changed: ${h.target ?? ""}`,
  fantasy_cards_state_changed: (_, d) =>
    `Cards: ${{ off: "off", admins: "admins only", on: "open" }[String(d["to"])] ?? "changed"}`,
  fantasy_card_changed: (h) => `Card changed: ${h.target ?? ""}`,
  fantasy_card_holder_changed: (h, d) =>
    `Card ${d["on"] ? "given to" : "taken back from"} ${who(h)}: ${h.target ?? ""}`,
  fantasy_arena_open_changed: (_, d) =>
    d["open"] ? "Opened to every member" : "Closed to every member",
  fantasy_paused_changed: (_, d) => `Football ${d["paused"] ? "paused" : "started"}`,
  fantasy_sport_changed: (h, d) =>
    `${sport(h.target)}: ${{ off: "off", admins: "admins only", on: "open" }[String(d["to"])] ?? "changed"}`,
};
const onOff = (d: Record<string, unknown>) => (d["on"] ? "on" : "off");
const who = (h: ArenaHistoryRow) => (h.member ? `@${h.member}` : "A deleted member");
const sport = (s: unknown) =>
  s === "rugby" ? "Rugby" : s === "basketball" ? "Basketball" : "Football";
const contest = (d: Record<string, unknown>) =>
  `${sport(d["sport"])} ${d["kind"] === "league" ? "round" : String(d["kind"] ?? "")} ${String(d["number"] ?? "")}`;

/** One change in plain words. An action nobody described here still shows, by its own name. */
export function historyLine(h: ArenaHistoryRow): string {
  const line = LINES[h.action];
  if (line) return line(h, h.detail ?? {});
  const name = h.action.replace(/^fantasy_/, "").replace(/_/g, " ");
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}${h.member ? `: @${h.member}` : ""}`;
}
