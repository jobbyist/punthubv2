import { supabase } from "@/integrations/supabase/client";

import type { LeagueCall } from "./league-what-if";
import type { LeagueSummary } from "./leagues-data";
import { currentWeekStart } from "./pick-data";
import { fetchMemberScores, fetchScoreFixtures } from "./score-mode";

export type WhatIfMatch = {
  id: string;
  home: string;
  away: string;
  started: boolean;
  calls: LeagueCall[];
};

/** A match older than this has finished; its result is on its way and nothing is left to wonder about. */
const IN_PLAY_MS = 3 * 3_600_000;

type Fixture = { id: string; home: string; away: string; kickoff_at: string };

/**
 * The match to wonder about: one under way that someone in the league called, else the viewer's next open call.
 * Other members' calls come only from sources that hide them until kick-off, so nothing is given away early.
 */
export async function fetchWhatIfMatches(
  league: LeagueSummary,
  userId: string,
): Promise<WhatIfMatch[]> {
  const now = Date.now();
  if (league.scoring_mode === "score") {
    const week = currentWeekStart();
    const [fixtures, scores] = await Promise.all([
      fetchScoreFixtures(league.id, week),
      fetchMemberScores(league.id, week),
    ]);
    const open = fixtures.filter((f) => f.status === "scheduled" || f.status === "live");
    const live = open.filter((f) => {
      const at = Date.parse(f.kickoff_at);
      return at <= now && at > now - IN_PLAY_MS;
    });
    const next = open.filter((f) => Date.parse(f.kickoff_at) > now && f.my_home !== null);
    return [
      ...live.map((f) => ({
        id: f.fixture_id,
        home: f.home,
        away: f.away,
        started: true,
        calls: scores
          .filter((s) => s.fixture_id === f.fixture_id)
          .map((s) => ({ userId: s.user_id, score: { home: s.home_goals, away: s.away_goals } })),
      })),
      ...next.map((f) => ({
        id: f.fixture_id,
        home: f.home,
        away: f.away,
        started: false,
        calls: [{ userId, score: { home: f.my_home!, away: f.my_away! } }],
      })),
    ].filter((m) => m.calls.length > 0);
  }

  const [{ data: members }, { data: inPlay }, { data: mine }] = await Promise.all([
    supabase
      .from("league_members")
      .select("user_id")
      .eq("league_id", league.id)
      .is("left_at", null)
      .limit(500),
    supabase
      .from("fixtures")
      .select("id, home, away, kickoff_at")
      .eq("sport", "soccer")
      .in("status", ["scheduled", "live"])
      .lte("kickoff_at", new Date(now).toISOString())
      .gt("kickoff_at", new Date(now - IN_PLAY_MS).toISOString())
      .limit(60),
    supabase
      .from("predictions")
      .select(
        "market, selection, reference_odds, fixture:fixtures!inner(id, home, away, kickoff_at, status)",
      )
      .eq("user_id", userId)
      .eq("fixture.status", "scheduled")
      .gt("fixture.kickoff_at", new Date(now).toISOString())
      .limit(50),
  ]);
  const ids = new Set((members ?? []).map((m) => m.user_id));
  const live = (inPlay ?? []) as Fixture[];
  const out: WhatIfMatch[] = [];
  if (live.length) {
    const { data: picks } = await supabase
      .from("visible_predictions")
      .select("user_id, fixture_id, market, selection, reference_odds")
      .in(
        "fixture_id",
        live.map((f) => f.id),
      )
      .limit(1000);
    for (const f of live) {
      const by = new Map<string, NonNullable<LeagueCall["picks"]>[number][]>();
      for (const p of picks ?? []) {
        if (p.fixture_id !== f.id || !p.user_id || !ids.has(p.user_id)) continue;
        by.set(p.user_id, [
          ...(by.get(p.user_id) ?? []),
          {
            market: p.market ?? "",
            selection: p.selection ?? "",
            referenceOdds: p.reference_odds === null ? null : Number(p.reference_odds),
          },
        ]);
      }
      if (by.size)
        out.push({
          ...f,
          started: true,
          calls: [...by.entries()].map(([id, list]) => ({ userId: id, picks: list })),
        });
    }
    // The match most of the league called comes first.
    out.sort((a, b) => b.calls.length - a.calls.length);
  }
  const own = (mine ?? []) as unknown as {
    market: string;
    selection: string;
    reference_odds: number | null;
    fixture: Fixture;
  }[];
  own.sort((a, b) => Date.parse(a.fixture.kickoff_at) - Date.parse(b.fixture.kickoff_at));
  const next = own[0]?.fixture;
  if (next)
    out.push({
      id: next.id,
      home: next.home,
      away: next.away,
      started: false,
      calls: [
        {
          userId,
          picks: own
            .filter((p) => p.fixture.id === next.id)
            .map((p) => ({
              market: p.market,
              selection: p.selection,
              referenceOdds: p.reference_odds === null ? null : Number(p.reference_odds),
            })),
        },
      ],
    });
  return out;
}
