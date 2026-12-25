/** Fantasy Arena builds some keys from lists. Every entry needs words in English and Afrikaans. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ARENA_STATS } from "./arena-story/pack";
import { ARENA_BADGES, ARENA_ERRORS, REPORT_STATUSES } from "./fantasy-arena";
import { ARENA_POSITIONS, FEED_EVENTS } from "./fantasy-rules";
import { flattenStrings } from "./translations";

const read = (locale: string) =>
  flattenStrings(
    JSON.parse(
      readFileSync(
        join(import.meta.dirname, "..", "locales", locale, "fantasy-arena.json"),
        "utf8",
      ),
    ),
  );
const PROBLEMS = ["size", "keeper", "club", "budget", "captain"];
const KEYS = [
  ...ARENA_ERRORS.map((k) => `errors.${k}`),
  "errors.other",
  ...REPORT_STATUSES.map((k) => `report.status.${k}`),
  ...["added", "removed"].map((k) => `corrections.${k}`),
  ...["all", ...ARENA_POSITIONS].map((k) => `position.${k}`),
  ...FEED_EVENTS.map((k) => `event.${k}`),
  ...PROBLEMS.map((k) => `problem.${k}`),
  ...PROBLEMS.filter((k) => k !== "captain").map((k) => `cannot.${k}`),
  ...["league", "sprint", "cup"].map((k) => `round.name.${k}`),
  ...["home", "story", "faceoff", "squad", "table", "leagues", "cup", "badges", "how"].map(
    (k) => `tabs.${k}`,
  ),
  ...["squad", "captain", "lock", "watch", "table", "league", "sprint", "cup"].flatMap((k) => [
    `how.steps.${k}.title`,
    `how.steps.${k}.body`,
  ]),
  ...ARENA_BADGES.flatMap(({ key }) => [`badges.name.${key}`, `badges.how.${key}`]),
  ...["steady", "brave", "trust"].map((k) => `story.kind.${k}`),
  ...ARENA_STATS.flatMap((k) => [`story.stats.${k}.name`, `story.stats.${k}.body`]),
  "story.stamps.debut",
  ...["1", "2", "3"].map((k) => `cup.stage.${k}`),
  ...["open", "playing", "final"].map((k) => `cup.status.${k}`),
  ...["w", "d", "l", "wLong", "dLong", "lLong"].map((k) => `leagues.${k}`),
  ...[
    "goal",
    "clean_sheet",
    "start",
    "sixty",
    "assist",
    "saves",
    "yellow",
    "red",
    "own_goal",
    "captain",
  ].map((k) => `how.score.${k}`),
];

describe("Fantasy Arena copy", () => {
  const en = read("en-ZA");
  const af = read("af");
  it("has words for every listed key in both languages", () => {
    expect(KEYS.filter((k) => !en[k])).toEqual([]);
    expect(KEYS.filter((k) => !af[k])).toEqual([]);
  });
  it("has artwork for every badge", () => {
    const files = readdirSync(join(import.meta.dirname, "..", "..", "public", "fantasy"));
    expect(
      ARENA_BADGES.filter(({ key }) => !files.includes(`badge-${key.replaceAll("_", "-")}.webp`)),
    ).toEqual([]);
  });
  it("has a portrait file for every player", () => {
    const root = join(import.meta.dirname, "..", "..");
    const sql = readFileSync(
      join(root, "supabase/migrations/20261224020000_fantasy_arena_game.sql"),
      "utf8",
    );
    const slugs = [...sql.matchAll(/^\s+\('([a-z]+)', '[a-z-]+', '[^']+', '(?:GK|DEF|MID|FWD)'/gm)];
    const files = readdirSync(join(root, "public", "fantasy"));
    expect(slugs).toHaveLength(66);
    expect(slugs.filter(([, s]) => !files.includes(`player-${s}.webp`))).toEqual([]);
  });
  it("has the same keys in both languages", () => {
    expect(Object.keys(af).sort()).toEqual(Object.keys(en).sort());
  });
});
