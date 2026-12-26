import { supabase } from "@/integrations/supabase/client";
import { forgetReads, sharedRead } from "@/lib/shared-read";

/** A member's favourites. Optional, private, used only to personalise their own Matchday card and shortcuts. */
export interface Favourites {
  sports: string[];
  competitions: string[];
  teams: string[];
}

export const EMPTY_FAVOURITES: Favourites = { sports: [], competitions: [], teams: [] };
export const FAVOURITE_SPORTS = [
  "soccer",
  "rugby",
  "basketball",
  "tennis",
  "cricket",
  "combat",
  "athletics",
  "horse-racing",
] as const;
export const MAX_FAVOURITES = 10;

/** Translation key under `common:sport` for a favourite sport. */
export const favouriteSportLabel = (sport: string) => (sport === "horse-racing" ? "racing" : sport);

/** Parts of a page asking at the same moment share one request; nothing is kept afterwards. */
export const fetchFavourites = (userId: string): Promise<Favourites> =>
  sharedRead(`favourites:${userId}`, () => readFavourites(userId));

/** A change was saved: the next read must not join one that started before it. */
export const forgetFavourites = () => forgetReads("favourites:");

async function readFavourites(userId: string): Promise<Favourites> {
  const [preferences, follows] = await Promise.all([
    supabase
      .from("member_preferences")
      .select("sports, competitions")
      .eq("user_id", userId)
      .maybeSingle(),
    // Followed teams are the only source of a member's teams.
    supabase.from("team_follows").select("team_name").eq("user_id", userId).eq("sport", "soccer"),
  ]);
  if (preferences.error) throw preferences.error;
  if (follows.error) throw follows.error;
  return {
    sports: preferences.data?.sports ?? [],
    competitions: preferences.data?.competitions ?? [],
    teams: (follows.data ?? []).map((row) => row.team_name),
  };
}

export async function saveFavourites(
  userId: string,
  f: Pick<Favourites, "sports" | "competitions">,
): Promise<void> {
  const clean = (xs: string[]) =>
    Array.from(new Set(xs.map((x) => x.trim()).filter(Boolean))).slice(0, MAX_FAVOURITES);
  const { error } = await supabase.from("member_preferences").upsert({
    user_id: userId,
    sports: clean(f.sports),
    competitions: clean(f.competitions),
  });
  forgetFavourites();
  if (error) throw error;
}

export function hasFavourites(f: Favourites | null | undefined): boolean {
  return !!f && f.competitions.length + f.teams.length > 0;
}

interface RankableFixture {
  home: string;
  away: string;
  competition: string;
  kickoff_at: string;
}

/**
 * Orders fixtures for the Matchday card: favourite teams first, then favourite competitions, then everything else
 * by kick-off. `competitionKey` maps a competition name to its key (PFIE key).
 */
export function rankForMember<T extends RankableFixture>(
  fixtures: T[],
  f: Favourites,
  competitionKey: (name: string) => string | null,
): { fixture: T; reason: "team" | "competition" | null }[] {
  const teams = new Set(f.teams.map((x) => x.toLowerCase()));
  const comps = new Set(f.competitions);
  return fixtures
    .map((fixture) => {
      const team = teams.has(fixture.home.toLowerCase()) || teams.has(fixture.away.toLowerCase());
      const key = competitionKey(fixture.competition);
      const comp = !!key && comps.has(key);
      return { fixture, reason: team ? ("team" as const) : comp ? ("competition" as const) : null };
    })
    .sort((a, b) => {
      const w = (r: string | null) => (r === "team" ? 0 : r === "competition" ? 1 : 2);
      return w(a.reason) - w(b.reason) || a.fixture.kickoff_at.localeCompare(b.fixture.kickoff_at);
    });
}
