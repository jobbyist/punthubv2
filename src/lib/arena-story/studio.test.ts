import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { playMatch, findScene } from "./engine";
import { checkPack } from "./pack";
import { SAMPLE_PACK } from "./sample-pack";
import {
  addTalk,
  blankPack,
  exampleChoices,
  extras,
  freeId,
  getAt,
  newItem,
  removeScene,
  setAt,
  spoken,
  tidy,
} from "./studio";

describe("the episode editor's changes", () => {
  it("changes one value and leaves the rest, and the original, alone", () => {
    const path = ["scenes", "talk", "lines", 0, "text"];
    const next = setAt(SAMPLE_PACK, path, "New words");
    expect(getAt(next, path)).toBe("New words");
    expect(getAt(SAMPLE_PACK, path)).toBe("Sample question?");
    expect(next.scenes["match"]).toBe(SAMPLE_PACK.scenes["match"]);
    expect(Array.isArray(getAt(next, ["scenes", "talk", "lines"]))).toBe(true);
  });
  it("takes a value away, and closes the gap in a list", () => {
    const voiceless = setAt(
      SAMPLE_PACK,
      ["scenes", "open", "panels", 0, "line", "voice"],
      undefined,
    );
    expect(getAt(voiceless, ["scenes", "open", "panels", 0, "line"])).not.toHaveProperty("voice");
    const two = setAt(SAMPLE_PACK, ["scenes", "open", "panels", 0], undefined);
    expect(getAt(two, ["scenes", "open", "panels"])).toHaveLength(2);
  });
  it("starts a new episode that already fits together, with no files", () => {
    const blank = blankPack();
    expect(blank.media).toEqual({});
    expect(checkPack(tidy(blank))).toEqual([]);
    expect(JSON.stringify(blank)).not.toContain('"voice"');
  });
  it("adds and takes out a conversation without breaking the chain", () => {
    const more = addTalk(SAMPLE_PACK, "talk");
    expect(more.order).toHaveLength(7);
    expect(checkPack(tidy(more))).toEqual([]);
    const id = more.order[2]!;
    expect(removeScene(more, id)).toEqual(SAMPLE_PACK);
    expect(checkPack(tidy(removeScene(SAMPLE_PACK, "talk")))).toEqual([]);
    expect(removeScene(SAMPLE_PACK, "match")).toBe(SAMPLE_PACK);
  });
  it("works out the must-answer list and drops files nothing uses", () => {
    const messy = {
      ...SAMPLE_PACK,
      required: [],
      media: { ...SAMPLE_PACK.media, unused: { path: "s1/unused.webp" } },
    };
    const clean = tidy(messy);
    expect([...clean.required].sort()).toEqual([...SAMPLE_PACK.required].sort());
    // The sample has a clip that no line plays.
    expect(Object.keys(clean.media).sort()).toEqual(["face", "voice"]);
  });
  it("lists everything that can be heard with a place that takes its voice", () => {
    const parts = spoken(SAMPLE_PACK);
    // 1 opening, 2 captions, 1 question, 2 replies, the team sheet, 6 moments and their (3 calls + 1 alt) x 2 results,
    // 2 after the match, the last scene
    expect(parts).toHaveLength(1 + 2 + 1 + 2 + 1 + 6 + 48 + 2 + 1);
    for (const p of parts) expect(getAt(SAMPLE_PACK, [...p.path, "voice"])).toBe(p.voice);
    expect(new Set(parts.map((p) => p.path.join("."))).size).toBe(parts.length);
    let pack = SAMPLE_PACK;
    for (const p of parts) pack = setAt(pack, [...p.path, "voice"], "voice");
    expect(checkPack(pack)).toEqual([]);
    expect(spoken(pack).every((p) => p.voice === "voice")).toBe(true);
    const { full: _, ...open } = pack.media["voice"]!;
    expect(checkPack(setAt(pack, ["media", "voice"], open)).join()).toContain("full version");
  });
  it("offers only parts that aren't there yet, and gives new answers their own name", () => {
    const line = getAt(SAMPLE_PACK, ["scenes", "open", "panels", 0, "line"]);
    const more = extras(["scenes", "open", "panels", 0, "line"], line);
    expect(more).not.toHaveProperty("voice");
    expect(more).toHaveProperty("clip");
    expect(freeId("talk", ["talk", "talk-2"])).toBe("talk-3");
    expect(newItem(["scenes", "talk", "choice", "options"], [{ id: "answer" }])).toMatchObject({
      id: "answer-2",
    });
  });
  it("picks choices that win, for looking at the comic", () => {
    const choices = exampleChoices(SAMPLE_PACK);
    const match = findScene(SAMPLE_PACK, "match")![1];
    const score = playMatch({ pack: SAMPLE_PACK, save: null, seed: 3, steps: {} }, match, choices);
    expect(score.us).toBeGreaterThan(score.them);
  });
});

describe("the Admin migration for Story Mode and Face-Off", () => {
  const sql = readFileSync(
    join(import.meta.dirname, "../../../supabase/migrations/20261225235000_arena_story_studio.sql"),
    "utf8",
  );
  const code = sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
  const fns = [
    ...code.matchAll(/create or replace function public\.(\w+)\([\s\S]*?\$\$([\s\S]*?)\$\$/g),
  ];

  it("checks for an admin first in every function, and closes each to visitors", () => {
    expect(fns).toHaveLength(15);
    for (const [, name, body] of fns) {
      expect(body, name).toMatch(
        /:= private\.arena_admin\(\);\s*begin|begin\s+perform private\.arena_admin\(\);/,
      );
      expect(code, name).toContain(`'${name}(`);
    }
    expect(code).toMatch(/revoke all on function public\.' \|\| f \|\| ' from public, anon/);
  });
  it("logs every change except saving a working copy", () => {
    const quiet = [
      "fantasy_admin_story",
      "fantasy_admin_story_pack",
      "fantasy_admin_story_draft",
      "fantasy_admin_story_files_in_use",
      "fantasy_admin_pilot_activity",
    ];
    for (const [, name, body] of fns)
      if (!quiet.includes(name!)) expect(body, name).toContain("private.log_admin_action(");
  });
  it("turns nothing on and keeps working copies away from members", () => {
    expect(code).not.toMatch(/fantasy_(story|faceoff)_enabled/);
    expect(code).toMatch(/fantasy_story_drafts enable row level security/);
    expect(code).toMatch(/revoke all on public\.fantasy_story_drafts from anon, authenticated/);
  });
});
