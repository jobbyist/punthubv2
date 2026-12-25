import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { currentUtm } from "@/lib/campaign";
import { SITE } from "@/lib/referral";
import type { ScoringMode } from "@/lib/score-mode";

export interface LeagueSummary {
  id: string;
  name: string;
  slug: string;
  invite_code: string;
  season_key: string;
  max_members: number;
  owner_id: string;
  members: number;
  scoring_mode: ScoringMode;
  competitions: string[] | null;
  starts_at: string;
  /** Set for leagues Puntr runs (Festive, PSL season). Their captain is an admin and can't delete them. */
  public_key: string | null;
}

/**
 * A new league shows no member count: the number appears once someone other than the captain has joined (owner,
 * 25 Dec 2026). `members` counts the captain.
 */
export function showsMemberCount(members: number): boolean {
  return members > 1;
}

export interface LeagueRow {
  user_id: string;
  username: string;
  avatar_url: string | null;
  picks_settled: number;
  correct: number;
  points: number;
  accuracy: number;
  ranked: boolean;
}

export interface LeaguePreview {
  name: string;
  captain: string;
  members: number;
  /** Where a moved pool ran before ("puntr" for an ordinary league). */
  origin?: string | null;
  /** Size the captain expects for a moved pool. */
  expected?: number | null;
  /** True when the league was created through "Bring your pool over". */
  moved?: boolean | null;
}

export const LEAGUE_CODE = /^[A-HJ-NP-Z2-9]{7}$/;

/**
 * Mini-League limits. The server reads them from Admin > Growth > Leagues (`league_limits()`); these defaults match the
 * owner's decisions of 19 Dec 2026 and are shown only until the server answers.
 */
export interface LeagueLimits {
  maxMemberships: number;
  maxCaptained: number;
  defaultMaxMembers: number;
  bonusMaxLeagues: number;
  /** Private leagues the signed-in member is in (public leagues never count). Null when signed out. */
  membershipsUsed: number | null;
  captainedUsed: number | null;
}

export const DEFAULT_LEAGUE_LIMITS: LeagueLimits = {
  maxMemberships: 10,
  maxCaptained: 5,
  defaultMaxMembers: 100,
  bonusMaxLeagues: 3,
  membershipsUsed: null,
  captainedUsed: null,
};

export async function fetchLeagueLimits(): Promise<LeagueLimits> {
  const { data, error } = await supabase.rpc("league_limits");
  if (error) throw error;
  const row = (data ?? [])[0] as
    | {
        max_memberships: number;
        max_captained: number;
        default_max_members: number;
        bonus_max_leagues: number;
        memberships_used: number | null;
        captained_used: number | null;
      }
    | undefined;
  if (!row) return DEFAULT_LEAGUE_LIMITS;
  return {
    maxMemberships: row.max_memberships,
    maxCaptained: row.max_captained,
    defaultMaxMembers: row.default_max_members,
    bonusMaxLeagues: row.bonus_max_leagues,
    membershipsUsed: row.memberships_used,
    captainedUsed: row.captained_used,
  };
}

/** Error keys that mean a member hit a limit, and the `limit` value sent with `league_limit_hit`. */
export const LEAGUE_LIMIT_EVENTS = {
  limit: "memberships",
  captainLimit: "captained",
  full: "league_full",
  dailyCreate: "daily_create",
  dailyJoin: "daily_join",
} as const;

/** Records that a member hit a league limit (consent-gated like every event). */
export function trackLeagueLimitHit(errorKey: string, action: "create" | "join") {
  const limit = LEAGUE_LIMIT_EVENTS[errorKey as keyof typeof LEAGUE_LIMIT_EVENTS];
  if (limit) trackEvent("league_limit_hit", { limit, action });
}

/** Size band sent with `league_size_bucket` when standings are viewed. */
export function leagueSizeBucket(members: number): string {
  if (members <= 3) return "1-3";
  if (members <= 9) return "4-9";
  if (members <= 29) return "10-29";
  if (members <= 99) return "30-99";
  return "100+";
}
export const POINTS_PER_CORRECT = 3;
export const UPSET_BONUS = 1;
export const UPSET_ODDS = 2.5;
export const MIN_PICKS_TO_RANK = 3;
/** A league unlocks weekly PuntPoints bonuses once this many members rank in a week. */
export const LEAGUE_BONUS_MIN_MEMBERS = 4;

/** Seasons a captain can pick. `ongoing` has no end date. */
export const LEAGUE_SEASONS = ["ongoing", "festive-2026"] as const;
export type LeagueSeason = (typeof LEAGUE_SEASONS)[number];

export function leagueInviteUrl(code: string): string {
  return `${SITE}/l/${encodeURIComponent(code)}`;
}

/** WhatsApp text carries only the league name and the link, never personal details. */
export function leagueShareText(name: string, code: string): string {
  return `Join my Mini-League "${name}" on Puntr. Free, 18+, picks lock at kick-off. ${leagueInviteUrl(code)}`;
}

/** Link printed on a share card and sent with it. UTM tags are plain campaign labels, never personal data. */
export function leagueCardUrl(code: string, kind: "invite" | "standings"): string {
  const campaign = kind === "invite" ? "mini_league_invite_card" : "mini_league_standings_card";
  return `${leagueInviteUrl(code)}?utm_source=whatsapp&utm_medium=share_card&utm_campaign=${campaign}`;
}

/** Text sent with an invite card: league name and link only. */
export function leagueInviteCardText(name: string, code: string): string {
  return `Join my Mini-League "${name}" on Puntr. Free, 18+, picks lock at kick-off. ${leagueCardUrl(code, "invite")}`;
}

/** Text sent with a standings card: the league name and the link only. Usernames stay on the image. */
export function leagueStandingsShareText(name: string, code: string): string {
  return `Where "${name}" stands this week on Puntr. Join free, 18+. ${leagueCardUrl(code, "standings")}`;
}

/** Every suffix `leagueErrorKey` can return. Each needs copy under `errors.` in the leagues namespace. */
export const LEAGUE_ERROR_KEYS = [
  "signin",
  "age",
  "break",
  "limit",
  "captainLimit",
  "dailyCreate",
  "dailyJoin",
  "full",
  "notFound",
  "ai",
  "captain",
  "publicLeague",
  "gone",
  "scoreClosed",
  "competitions",
  "scoringLocked",
  "kickedOff",
  "noScoreLeague",
  "generic",
] as const;

/** Translation key suffix for an error raised by the league functions. */
export function leagueErrorKey(message: string): string {
  const m = message.toLowerCase();
  // Coded errors from the league functions (19 Dec 2026). Matched first and exactly.
  if (m.includes("limit_memberships")) return "limit";
  if (m.includes("limit_captained")) return "captainLimit";
  if (m.includes("limit_daily_create")) return "dailyCreate";
  if (m.includes("limit_daily_join")) return "dailyJoin";
  if (m.includes("league_full")) return "full";
  if (m.includes("public_league")) return "publicLeague";
  if (m.includes("league_not_found")) return "gone";
  if (m.includes("sign in")) return "signin";
  if (m.includes("18+")) return "age";
  if (m.includes("break")) return "break";
  // Messages from before the coded errors, kept while an older app version is cached.
  if (m.includes("you can be in up to")) return "limit";
  if (m.includes("full")) return "full";
  if (m.includes("not found")) return "notFound";
  if (m.includes("ai profiles")) return "ai";
  if (m.includes("captain")) return "captain";
  if (m.includes("simple score opens")) return "scoreClosed";
  if (m.includes("1 to 3 competitions")) return "competitions";
  if (m.includes("scoring is locked")) return "scoringLocked";
  if (m.includes("kicked off")) return "kickedOff";
  if (m.includes("no simple score league")) return "noScoreLeague";
  return "generic";
}

export async function fetchMyLeagues(): Promise<LeagueSummary[]> {
  const { data, error } = await supabase
    .from("leagues")
    .select(
      "id, name, slug, invite_code, season_key, max_members, owner_id, scoring_mode, competitions, starts_at, public_key, league_members(count)",
    )
    .is("archived_at", null)
    // Members who left don't count.
    .is("league_members.left_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((l) => {
    const { league_members, ...rest } = l as typeof l & { league_members: { count: number }[] };
    return {
      ...rest,
      scoring_mode: rest.scoring_mode === "score" ? "score" : "markets",
      members: league_members?.[0]?.count ?? 0,
    } as LeagueSummary;
  });
}

export async function fetchLeague(id: string): Promise<LeagueSummary | null> {
  const all = await fetchMyLeagues();
  return all.find((l) => l.id === id) ?? null;
}

export async function fetchStandings(leagueId: string, weekStart?: string): Promise<LeagueRow[]> {
  const { data, error } = await supabase.rpc("league_standings", {
    p_league: leagueId,
    ...(weekStart ? { p_week: weekStart } : {}),
  });
  if (error) throw error;
  return (data ?? []) as LeagueRow[];
}

export async function fetchLeaguePreview(code: string): Promise<LeaguePreview | null> {
  const { data, error } = await supabase.rpc("league_preview", { p_code: code });
  if (error) throw error;
  return ((data ?? [])[0] as LeaguePreview | undefined) ?? null;
}

export async function createLeague(
  name: string,
  season: LeagueSeason,
  mode: ScoringMode = "markets",
  competitions?: string[],
): Promise<string> {
  const { data, error } = await supabase.rpc("create_league", {
    p_name: name,
    p_season: season,
    ...(mode === "score" ? { p_scoring_mode: mode, p_competitions: competitions ?? [] } : {}),
  });
  if (error) throw error;
  return (data as unknown as { id: string }).id;
}

/**
 * Joins with the campaign tags this tab remembers (public ad tags only), so the invite can be counted. `ref` is the
 * referral code from a member's personal link, so the league can credit them (it identifies no one).
 */
export async function joinLeague(code: string, ref?: string | null): Promise<string> {
  const { data, error } = await supabase.rpc("join_league", {
    p_code: code,
    p_utm: currentUtm(),
    ...(ref ? { p_ref: ref } : {}),
  });
  if (error) throw error;
  return data as string;
}

export async function leaveLeague(id: string): Promise<void> {
  const { error } = await supabase.rpc("leave_league", { p_league: id });
  if (error) throw error;
}

/**
 * Deletes a private league its captain started. It closes for every member at once and they are told in the app;
 * picks, results and PuntPoints stay. Returns how many other members were told.
 */
export async function deleteLeague(id: string): Promise<number> {
  const { data, error } = await supabase.rpc("delete_league", { p_league: id });
  if (error) throw error;
  return data ?? 0;
}

export async function regenerateInvite(id: string): Promise<string> {
  const { data, error } = await supabase.rpc("regenerate_invite", { p_league: id });
  if (error) throw error;
  return data as string;
}

/** Monday of the current week in South Africa, as YYYY-MM-DD. */
export function currentWeekStart(now: Date = new Date()): string {
  const sast = new Date(now.getTime() + 2 * 3600_000);
  const day = (sast.getUTCDay() + 6) % 7;
  sast.setUTCDate(sast.getUTCDate() - day);
  return sast.toISOString().slice(0, 10);
}
