import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SAMPLE_PACK } from "@/lib/arena-story/sample-pack";
import { mediaKind } from "@/lib/arena-story/studio";

import { StoryFields, type StoryFieldsContext } from "./story-fields";

const ctx: StoryFieldsContext = {
  root: SAMPLE_PACK,
  change: () => undefined,
  upload: () => Promise.resolve(),
  files: Object.entries(SAMPLE_PACK.media).map(([key, m]) => ({ key, kind: mediaKind(m.path) })),
  players: Object.fromEntries(Object.entries(SAMPLE_PACK.cast).map(([k, p]) => [k, p.name])),
  scenes: { talk: "Scene 2", sheet: "Scene 3" },
  choices: { answer: ["warm", "cold"] },
};
const draw = (path: (string | number)[]) =>
  renderToStaticMarkup(<StoryFields path={path} ctx={ctx} />);

describe("the episode editor's fields", () => {
  it("draws every scene, and every word in it can be changed", () => {
    for (const id of SAMPLE_PACK.order) expect(draw(["scenes", id]).length).toBeGreaterThan(200);
    const match = draw(["scenes", "match"]);
    expect(match).toContain("Moment m1");
    expect(match).toContain("Sample after.");
    expect(match.match(/<textarea/g)!.length).toBeGreaterThan(90);
  });
  it("gives each kind of file its own list", () => {
    const line = draw(["scenes", "open", "panels", 0, "line"]);
    expect(line).toMatch(/<option value="voice" selected="">/);
    expect(line).not.toContain('value="face"');
    expect(line).toContain("Animated scene");
  });
  it("shows conditions in words", () => {
    const after = draw(["scenes", "after"]);
    expect(after).toContain("The result");
    expect(after).toContain(">won<");
  });
  it("labels every field", () => {
    const html = draw(["scenes", "talk"]);
    const ids = [...html.matchAll(/<(?:input|select|textarea)[^>]* id="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(ids.length).toBeGreaterThan(10);
    for (const id of ids) expect(html).toContain(`for="${id}"`);
  });
  it("never shows a system word such as undefined or [object Object]", () => {
    for (const k of ["scenes", "cast", "trust", "award"])
      expect(draw([k])).not.toMatch(/undefined|\[object/);
  });
});
