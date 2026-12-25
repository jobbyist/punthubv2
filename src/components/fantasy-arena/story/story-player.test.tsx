import i18next from "i18next";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { beforeAll, describe, expect, it } from "vitest";

import { playMatch, findScene, type Choices, type StoryRun } from "@/lib/arena-story/engine";
import { startLabel } from "@/lib/arena-story/data";
import { mediaKind } from "@/lib/arena-story/pack";
import { SAMPLE_PACK } from "@/lib/arena-story/sample-pack";
import { setAt, spoken } from "@/lib/arena-story/studio";
import en from "@/locales/en-ZA/fantasy-arena.json";

import { StoryPlayer } from "./story-player";

const i18n = i18next.createInstance();
beforeAll(async () => {
  await i18n.use(initReactI18next).init({
    lng: "en-ZA",
    resources: { "en-ZA": { "fantasy-arena": en } },
    interpolation: { escapeValue: false },
  });
});

const all: Choices = {
  answer: "warm",
  out: "p6",
  captain: "p2",
  m1: "a",
  m2: "a",
  m3: "a",
  m4: "a",
  m5: "a",
};
const run = (scene: string, choices: Choices = {}, more: Partial<StoryRun> = {}): StoryRun => ({
  id: "run",
  episode_id: "ep",
  number: 1,
  title: "Sample episode",
  mode: "free",
  seed: 7,
  status: "playing",
  scene,
  choices,
  result: null,
  pack: SAMPLE_PACK,
  steps: {},
  save: null,
  ...more,
});
const show = (r: StoryRun, urls: Record<string, string> = {}) =>
  renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <StoryPlayer
        run={r}
        urls={urls}
        onSave={async () => undefined}
        onFinish={async () => ({ first: true })}
        onClose={() => undefined}
        endActions={() => <button type="button">Share</button>}
      />
    </I18nextProvider>,
  );

describe("Story Mode player", () => {
  it("draws every scene without any pictures, and never shows a raw key", () => {
    for (const scene of SAMPLE_PACK.order) {
      const html = show(run(scene, all));
      expect(html, scene).toContain(`Scene ${SAMPLE_PACK.order.indexOf(scene) + 1} of 6`);
      expect(html, scene).not.toMatch(/story\.[a-z]/i);
      expect(html, scene).not.toContain("undefined");
    }
  });
  it("offers voices only when the link is there", () => {
    expect(show(run("open"))).not.toContain("Hear Sample");
    expect(show(run("open", {}, { mode: "full" }), { voice: "https://x/v.mp3" })).toContain(
      "Hear Sample",
    );
  });
  it("lets captions, the team sheet, match calls and the last scene be heard", () => {
    const link = { voice: "https://x/v.mp3" };
    let pack = SAMPLE_PACK;
    for (const p of spoken(pack)) pack = setAt(pack, [...p.path, "voice"], "voice");
    const heard = (scene: string, choices: Choices = {}) =>
      show(run(scene, choices, { mode: "full", pack }), link).match(/Hear [^"]+/g);
    expect(heard("open")).toHaveLength(3);
    expect(heard("sheet")).toEqual(["Hear the narrator"]);
    expect(heard("match", { out: "p6", captain: "p2" })).toEqual(["Hear the commentator"]);
    expect(heard("end", all)).toEqual(["Hear the narrator"]);
  });
  it("knows a sound from an animated scene by its file", () => {
    expect(mediaKind("s1/extra.mp3")).toBe("voice");
    expect(mediaKind("s1/extra.mp4")).toBe("clip");
    const [id, scene] = findScene(SAMPLE_PACK, "talk")!;
    const pack = {
      ...setAt(SAMPLE_PACK, ["scenes", id, "lines", 0, "clip"], "extra"),
      media: { extra: { path: "s1/extra.mp3", full: true } },
    };
    expect(scene.lines.length).toBeGreaterThan(0);
    const link = { extra: "https://x/extra" };
    expect(show(run(id, {}, { mode: "full", pack }), link)).not.toContain("<video");
    const film = { ...pack, media: { extra: { path: "s1/extra.mp4", full: true } } };
    expect(show(run(id, {}, { mode: "full", pack: film }), link)).toContain("<video");
  });
  it("offers to turn the voices on at the start of a full episode only", () => {
    expect(show(run("open", {}, { mode: "full" }))).toContain("Turn the voices on");
    expect(show(run("open"))).not.toContain("Turn the voices on");
    expect(show(run("end", all, { mode: "full" }))).not.toContain("Turn the voices on");
  });
  it("puts the price on the button whenever starting takes credits, also half way through", () => {
    expect(startLabel("full", false, true)).toBe("story.full.button");
    expect(startLabel("full", false, false)).toBe("story.full.button");
    expect(startLabel("full", true, true)).toBe("story.carryOnButton");
    expect(startLabel("full", true, false)).toBe("story.full.ownedButton");
    expect(startLabel("free", false, true)).toBe("story.carryOnButton");
    expect(startLabel("free", false, false)).toBe("story.free.button");
    expect(en.story.full.button_other).toContain("{{count}}");
  });
  it("promises no animated scenes: a member pays for voices and the comic", () => {
    expect(en.story.full.body).not.toMatch(/animat/i);
  });
  it("shows three calls before a choice and none after", () => {
    const asking = show(run("match", { out: "p6", captain: "p2" }));
    expect(asking.match(/Sample hint/g)).toHaveLength(3);
    expect(show(run("match", { ...all }))).not.toContain("Sample hint");
  });
  it("opens a saved match on the same score", () => {
    const match = findScene(SAMPLE_PACK, "match")![1];
    const choices: Choices = { out: "p6", captain: "p2", m1: "a", m2: "c" };
    const state = playMatch(run("match"), match, choices);
    expect(state).toMatchObject({ us: 1, them: 1 });
    expect(show(run("match", choices))).toContain("1 to you, 1 to them");
  });
  it("lists the five that played, without the one who sat out", () => {
    const html = show(run("end", all));
    expect(html).toContain("Player 5");
    expect(html).not.toContain("Player 6");
  });
  it("opens a finished run on the result", () => {
    expect(show(run("match", all, { status: "finished" }))).toContain("You won");
  });
});
