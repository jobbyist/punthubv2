/** Rugby and basketball in the Arena: the engines, the shape of a five, and the players in the migration. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { arenaScore, forSport } from "./fantasy-arena";
import { playArenaMatch } from "./fantasy-match";
import {
  addProblem,
  ARENA_SPORTS,
  eventPoints,
  MATCH_LENGTH,
  placePlayers,
  SCORE_WORTH,
  slotOf,
  SPOT_SLOTS,
  squadProblem,
  type ArenaPosition,
  type ArenaSport,
  type SquadPlayer,
} from "./fantasy-rules";
import type { SimPlayer } from "./fantasy-simulation";

const root = join(import.meta.dirname, "..", "..");
const sql = readFileSync(
  join(root, "supabase/migrations/20261225230000_fantasy_arena_rugby_basketball.sql"),
  "utf8",
);
/** Every new player as the migration writes them: slug, club, name, position, price. */
const PLAYERS = [
  ...sql.matchAll(/'((?:rg|bk)-[a-z-]+)', '([a-z-]+)', '((?:[^']|'')+)', '([A-Z0-9]{2})', (\d+)/g),
].map(([, slug, club, name, position, price]) => ({
  slug: slug!,
  club: club!,
  name: name!,
  position: position as ArenaPosition,
  price: Number(price),
  rating: 62 + (Number(price) - 10) / 0.7,
}));
const of = (sport: ArenaSport) =>
  PLAYERS.filter((p) => p.slug.startsWith(sport === "rugby" ? "rg-" : "bk-"));
const clubsOf = (sport: ArenaSport) => [...new Set(of(sport).map((p) => p.club))];

describe("the clubs and players", () => {
  it("has six rugby clubs of ten and six basketball clubs of eight, no slug twice", () => {
    expect(of("rugby")).toHaveLength(60);
    expect(of("basketball")).toHaveLength(48);
    expect(new Set(PLAYERS.map((p) => p.slug)).size).toBe(108);
    for (const [sport, size] of [
      ["rugby", 10],
      ["basketball", 8],
    ] as const)
      expect(clubsOf(sport).map((c) => of(sport).filter((p) => p.club === c).length)).toEqual(
        Array(6).fill(size),
      );
  });
  it("has a crest for every club", () => {
    const files = readdirSync(join(root, "public", "fantasy"));
    const clubs = [...clubsOf("rugby"), ...clubsOf("basketball")];
    expect(clubs.filter((c) => !files.includes(`club-${c}.webp`))).toEqual([]);
  });
});

describe.each(["rugby", "basketball"] as const)("the %s engine", (sport) => {
  const [home, away] = clubsOf(sport) as [string, string];
  const players: SimPlayer[] = of(sport).filter((p) => p.club === home || p.club === away);
  const play = (seed: string, squad = players) =>
    playArenaMatch(sport, { seed, home, away, players: squad });

  it("gives the same match for the same seed, whatever order the players arrive in", () => {
    expect(play("a")).toEqual(play("a"));
    expect(play("a", [...players].reverse())).toEqual(play("a"));
    expect(play("a")).not.toEqual(play("b"));
  });

  it("keeps score, points and events in step over 200 matches", () => {
    const position = new Map(players.map((p) => [p.slug, p.position]));
    const club = new Map(players.map((p) => [p.slug, p.club]));
    let scored = 0;
    for (let i = 0; i < 200; i += 1) {
      const r = play(`seed-${i}`);
      const total = (c: string) =>
        r.events.reduce((sum, e) => sum + (e.c === c ? (SCORE_WORTH[e.t] ?? 0) : 0), 0);
      expect([total(home), total(away)]).toEqual([r.home, r.away]);
      for (const e of r.events) {
        expect(e.m >= 0 && e.m <= MATCH_LENGTH[sport]).toBe(true);
        expect(e.c).toBe(club.get(e.p));
        expect(e.v).toBe(eventPoints(e.t, position.get(e.p)!, sport));
      }
      if (sport === "basketball") expect(r.home).not.toBe(r.away);
      scored += r.home + r.away;
    }
    const [low, high] = sport === "rugby" ? [38, 56] : [145, 170];
    expect(scored / 200).toBeGreaterThan(low);
    expect(scored / 200).toBeLessThan(high);
  });
});

describe("the five of each sport", () => {
  const p = (slug: string, position: ArenaPosition, club = slug, price = 20): SquadPlayer => ({
    slug,
    club,
    position,
    price,
  });
  const rugby = [p("1", "PR"), p("2", "LK"), p("3", "FL"), p("4", "FH"), p("5", "WG")];
  const basketball = [p("1", "CT"), p("2", "FW"), p("3", "FW"), p("4", "GD"), p("5", "GD")];

  it("takes two forwards, two backs and one of either in rugby", () => {
    expect(squadProblem(rugby, "1", "rugby")).toBeNull();
    expect(squadProblem([...rugby.slice(0, 4), p("5", "HK")], "1", "rugby")).toBe("rugby");
    expect(squadProblem([p("9", "FB"), p("8", "SH"), ...rugby.slice(2)], "4", "rugby")).toBe(
      "rugby",
    );
    expect(addProblem(rugby.slice(0, 3), p("6", "HK"), "rugby")).toBe("rugby_forward");
    expect(addProblem(rugby, p("6", "SH"), "rugby")).toBe("size");
  });
  it("takes two guards, two forwards and a centre in basketball", () => {
    expect(squadProblem(basketball, "1", "basketball")).toBeNull();
    expect(squadProblem([p("9", "GD"), ...basketball.slice(1)], "4", "basketball")).toBe(
      "basketball",
    );
    expect(addProblem(basketball, p("6", "CT"), "basketball")).toBe("basketball_centre");
  });
  it("moves a rugby forward out of the open place when a back needs it", () => {
    const three = placePlayers([rugby[3]!, rugby[4]!, p("6", "CE")], "rugby");
    expect(three.map((x) => x?.slug ?? null)).toEqual([null, null, "6", "4", "5"]);
    const all = placePlayers(rugby, "rugby");
    expect(all.every(Boolean)).toBe(true);
    all.forEach((x, i) => {
      const spot = SPOT_SLOTS.rugby[i];
      if (spot !== "any") expect(slotOf(x!.position)).toBe(spot);
    });
  });
  it("can be built within the budget from the real players", () => {
    for (const sport of ["rugby", "basketball"] as const) {
      const squad: SquadPlayer[] = [];
      for (const x of [...of(sport)].sort((a, b) => a.price - b.price))
        if (squad.length < 5 && !addProblem(squad, x, sport)) squad.push(x);
      expect(squadProblem(squad, squad[0]!.slug, sport)).toBeNull();
    }
  });
});

describe("what the pages send and show", () => {
  it("never names football to the database, so it works before and after the other sports arrive", () => {
    expect(forSport("soccer")).toBeUndefined();
    expect(forSport("soccer", { p_season: 1 })).toEqual({ p_season: 1 });
    expect(forSport("rugby", { p_season: 1 })).toEqual({ p_season: 1, p_sport: "rugby" });
  });
  it("shows one decimal in basketball only", () => {
    expect(ARENA_SPORTS.map((s) => arenaScore(12, s))).toEqual(["12", "12", "12.0"]);
  });
});
