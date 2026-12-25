import { describe, expect, it } from "vitest";

import {
  addProblem,
  SCORING,
  squadProblem,
  type ArenaPosition,
  type SoccerPosition,
  type SquadPlayer,
} from "./fantasy-rules";
import { simulateMatch, type SimPlayer } from "./fantasy-simulation";

const LINE: ArenaPosition[] = [
  "GK",
  "DEF",
  "DEF",
  "DEF",
  "DEF",
  "MID",
  "MID",
  "MID",
  "FWD",
  "FWD",
  "FWD",
];
const side = (club: string, rating: number): SimPlayer[] =>
  LINE.map((position, i) => ({ slug: `${club}-${i}`, club, position, rating: rating + (i % 5) }));
const players = [...side("home", 72), ...side("away", 72)];
const play = (seed: string, squad = players) =>
  simulateMatch({ seed, home: "home", away: "away", players: squad });

describe("Arena match engine", () => {
  it("gives the same match for the same seed, whatever order the players arrive in", () => {
    expect(play("a")).toEqual(play("a"));
    expect(play("a", [...players].reverse())).toEqual(play("a"));
    expect(play("a")).not.toEqual(play("b"));
  });

  it("keeps score, points and events in step over 400 matches", () => {
    let goals = 0;
    for (let i = 0; i < 400; i += 1) {
      const r = play(`seed-${i}`);
      const count = (t: string, c: string) => r.events.filter((e) => e.t === t && e.c === c).length;
      expect(r.home).toBe(count("goal", "home") + count("own_goal", "away"));
      expect(r.away).toBe(count("goal", "away") + count("own_goal", "home"));
      expect(r.events.every((e) => e.m >= 0 && e.m <= 90)).toBe(true);
      expect(count("clean_sheet", "home") > 0).toBe(r.away === 0);
      const position = new Map(players.map((p) => [p.slug, p.position]));
      for (const e of r.events)
        if (e.t === "goal") expect(e.v).toBe(SCORING.goal[position.get(e.p) as SoccerPosition]);
      for (const gone of r.events.filter((e) => e.t === "off" || e.t === "red"))
        expect(
          r.events.some((e) => e.p === gone.p && ["goal", "assist"].includes(e.t) && e.m >= gone.m),
        ).toBe(false);
      goals += r.home + r.away;
    }
    expect(goals / 400).toBeGreaterThan(2);
    expect(goals / 400).toBeLessThan(4.5);
  });

  it("favours the stronger club without deciding every match", () => {
    const squad = [...side("home", 80), ...side("away", 68)];
    let wins = 0;
    for (let i = 0; i < 300; i += 1) {
      const r = play(`s-${i}`, squad);
      if (r.home > r.away) wins += 1;
    }
    expect(wins).toBeGreaterThan(165);
    expect(wins).toBeLessThan(285);
  });

  it("needs two clubs with players", () => {
    expect(() => simulateMatch({ seed: "x", home: "home", away: "none", players })).toThrow(
      "Both clubs",
    );
  });
});

describe("squad rules", () => {
  const p = (slug: string, club: string, position: ArenaPosition, price = 20): SquadPlayer => ({
    slug,
    club,
    position,
    price,
  });
  const five = [
    p("k", "a", "GK"),
    p("1", "a", "DEF"),
    p("2", "b", "MID"),
    p("3", "b", "FWD"),
    p("4", "c", "FWD"),
  ];
  it("accepts one keeper and four outfield inside the budget", () => {
    expect(squadProblem(five, "4")).toBeNull();
  });
  it("names what is wrong", () => {
    expect(squadProblem(five.slice(1), "4")).toBe("size");
    expect(squadProblem([p("k", "a", "MID"), ...five.slice(1)], "4")).toBe("keeper");
    expect(squadProblem([...five.slice(0, 4), p("4", "b", "FWD")], "4")).toBe("club");
    expect(squadProblem([...five.slice(0, 4), p("4", "c", "FWD", 21)], "4")).toBe("budget");
    expect(squadProblem(five, null)).toBe("captain");
    expect(squadProblem(five, "zz")).toBe("captain");
  });
  it("stops an addition that would break a rule", () => {
    expect(addProblem(five.slice(0, 4), p("k2", "c", "GK"))).toBe("keeper");
    expect(addProblem(five.slice(0, 4), p("5", "b", "FWD"))).toBe("club");
    expect(addProblem(five.slice(0, 4), p("5", "c", "FWD", 30))).toBe("budget");
    expect(addProblem(five, p("5", "c", "FWD", 1))).toBe("size");
    expect(addProblem(five.slice(0, 4), p("5", "c", "FWD"))).toBeNull();
  });
});
