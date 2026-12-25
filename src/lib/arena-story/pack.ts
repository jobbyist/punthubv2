/**
 * The shape of a Story Mode episode ("pack"). Packs live only in the private database: this repository is public,
 * so no episode, line or spoiler ever goes in it. `checkPack` runs on every episode before it is loaded.
 */

/** Shown only when every entry matches: a choice id, or "@result" ("win" | "loss"). "!x" means anything but x. */
export type When = Record<string, string[]>;

export interface StoryLine {
  /** Who speaks. Left out for the narrator. */
  name?: string;
  text: string;
  /** Media keys: a picture beside the line, a voice and a short animated scene (full version). */
  face?: string;
  voice?: string;
  clip?: string;
  when?: When;
}

export interface StoryOption {
  id: string;
  text: string;
  trust?: Record<string, number>;
  set?: Record<string, unknown>;
  /** What the other person says back, and how they take it. */
  reply: StoryLine;
  feel: { player: string; text: string };
}

/** Drawn backgrounds the app knows. A picture from the pack can go on top. */
export type StorySet = "tunnel" | "dressing" | "away" | "pitch";

interface SceneBase {
  /** The place, shown in the header. */
  place: string;
  set?: StorySet;
}

export interface PanelsScene extends SceneBase {
  kind: "panels";
  /** `voice` reads the caption out. */
  panels: {
    set?: StorySet;
    faces?: string[];
    caption?: string;
    voice?: string;
    line?: StoryLine;
  }[];
  button: string;
  next: string;
}

export interface TalkScene extends SceneBase {
  kind: "talk";
  art?: string;
  lines: StoryLine[];
  choice?: { id: string; options: StoryOption[] };
  next: string;
}

export interface SheetScene extends SceneBase {
  kind: "sheet";
  title: string;
  body: string;
  /** Reads the title and the body out. */
  voice?: string;
  players: string[];
  keeper: string;
  start: { out: string; captain: string };
  /** What the player left out does. */
  notes: Record<string, string>;
  button: string;
  next: string;
}

export interface CallResult {
  title: string;
  body: string;
  /** Its voice is the commentary on the whole result: title, body and this line. */
  after: StoryLine;
}

export interface MatchCall {
  id: string;
  name: string;
  hint: string;
  kind: "steady" | "brave" | "trust";
  /** How well the call reads the clue: 0 wrong, 1 fair, 2 right. */
  fit: 0 | 1 | 2;
  /** The player who acts: their trust counts on a "trust" call, their stat on any call. */
  player?: string;
  stat?: ArenaStat;
  yes: CallResult;
  no: CallResult;
  /** Used in place of the call when its player sits out. Same id. */
  alt?: Omit<MatchCall, "id" | "alt">;
}

export interface MatchMoment {
  id: string;
  minute: number;
  /** "attack": a good call scores. "defend": a bad call concedes. */
  side: "attack" | "defend";
  title: string;
  body: string;
  /** The commentator on the title and the body. */
  voice?: string;
  calls: MatchCall[];
  /** Played only when the score is level after the others. Always decides the match. */
  last?: true;
}

export interface MatchScene extends SceneBase {
  kind: "match";
  us: string;
  them: { name: string; crest?: string };
  moments: MatchMoment[];
  next: string;
}

export interface AfterScene extends SceneBase {
  kind: "after";
  title: { win: string; loss: string };
  art?: string;
  lines: StoryLine[];
  button: string;
  next: string;
}

export interface EndScene extends SceneBase {
  kind: "end";
  intro: string;
  /** A handwritten note: "sheet" lists the five you picked with their shirts. */
  note?: { title: string; rows: "sheet" | string[]; stamp?: string };
  title: string;
  body: string;
  /** Reads the intro, the title and the body out. */
  voice?: string;
  next?: { label: string; title: string; face?: string };
}

export type StoryScene = PanelsScene | TalkScene | SheetScene | MatchScene | AfterScene | EndScene;

/** A comic page is 794 x 1123 (A4). Every place and size is in those units. */
export interface ComicPanel {
  x: number;
  y: number;
  w: number;
  h: number;
  set?: StorySet;
  bg?: string;
  /** Pictures inside the panel: left, top and width, from the panel's own corner. */
  art?: { key: string; x: number; y: number; w: number }[];
  caption?: { text: string; at: "top" | "bottom" };
  bubble?: { text: string; x: number; y: number; w: number };
  shout?: { text: string; x: number; y: number; size: number; color: string; tilt?: number };
  /** The member's own score, or their own five on a sheet of paper. */
  own?: { kind: "score" | "sheet"; x: number; y: number; title: string };
  when?: When;
}
export interface Comic {
  cover: {
    title: [string, string];
    line: string;
    art: { key: string; x: number; y: number; w: number }[];
  };
  pages: ComicPanel[][];
}

export const ARENA_STATS = ["pace", "finishing", "passing", "nerve"] as const;
export type ArenaStat = (typeof ARENA_STATS)[number];

export interface StoryPack {
  v: 1;
  start: string;
  /** The order scenes are counted in: "Scene 2 of 6". */
  order: string[];
  cast: Record<string, { name: string; number?: number; face?: string }>;
  /** Where each player's trust starts, 0 to 4. */
  trust: Record<string, number>;
  /** Choices that must be made before the episode can finish. */
  required: string[];
  /** Files in the private "arena-story" storage. `full` files are never sent to the free version. */
  media: Record<string, { path: string; full?: true }>;
  award: { points: number; stamps: string[]; tiles: string[]; players: string[] };
  scenes: Record<string, StoryScene>;
  /** Drawn on the member's own device from the full version's pictures. */
  comic?: Comic;
}

const linesOf = (s: StoryScene): StoryLine[] => {
  switch (s.kind) {
    case "panels":
      return s.panels.flatMap((p) => p.line ?? []);
    case "talk":
      return [...s.lines, ...(s.choice?.options.map((o) => o.reply) ?? [])];
    case "after":
      return s.lines;
    case "match":
      return s.moments.flatMap((m) =>
        m.calls.flatMap((c) => [c, c.alt].flatMap((x) => (x ? [x.yes.after, x.no.after] : []))),
      );
    default:
      return [];
  }
};

/** Voices that read something other than a line: a caption, the team sheet, a match moment, the last scene. */
const readersOf = (s: StoryScene): (string | undefined)[] => {
  if (s.kind === "panels") return s.panels.map((p) => p.voice);
  if (s.kind === "match") return s.moments.map((m) => m.voice);
  return s.kind === "sheet" || s.kind === "end" ? [s.voice] : [];
};

/** Choices that must be made before the episode can finish: every one but the last call, which isn't always played. */
export function neededChoices(pack: StoryPack): string[] {
  return Object.values(pack.scenes).flatMap((s) => {
    if (s.kind === "talk") return s.choice ? [s.choice.id] : [];
    if (s.kind === "sheet") return ["out", "captain"];
    if (s.kind === "match") return s.moments.filter((m) => !m.last).map((m) => m.id);
    return [];
  });
}

/** Everything wrong with a pack, in plain words. An empty list means it can be loaded. */
export function checkPack(pack: StoryPack): string[] {
  const out: string[] = [];
  const bad = (ok: unknown, message: string) => {
    if (!ok) out.push(message);
  };
  const scenes = pack.scenes;
  const cast = (slug: string | undefined, where: string) =>
    bad(!slug || pack.cast[slug], `${where}: no cast member "${slug}"`);
  const media = (key: string | undefined, where: string, still = false) => {
    bad(!key || pack.media[key], `${where}: no file "${key}"`);
    if (still && key)
      bad(!pack.media[key]?.full, `${where}: "${key}" is missing in the free version`);
  };
  bad(scenes[pack.start], "start: no such scene");
  bad(
    [...pack.order].sort().join() === Object.keys(scenes).sort().join(),
    "order: every scene once",
  );
  const choices = new Set<string>();
  for (const [id, s] of Object.entries(scenes)) {
    if (s.kind !== "end") bad(scenes[s.next], `${id}: next scene "${s.next}" is missing`);
    if (s.kind === "talk" && s.choice) {
      choices.add(s.choice.id);
      bad(s.choice.options.length >= 2, `${id}: a choice needs two options`);
      for (const o of s.choice.options) {
        cast(o.feel.player, id);
        for (const p of Object.keys(o.trust ?? {})) cast(p, id);
      }
    }
    if (s.kind === "sheet") {
      choices.add("out").add("captain");
      bad(s.players.length === 6, `${id}: six players`);
      bad(s.players.includes(s.keeper), `${id}: the keeper is one of the six`);
      bad(s.start.out !== s.keeper && s.start.out !== s.start.captain, `${id}: opening sheet`);
      for (const p of s.players) {
        cast(p, id);
        bad(p === s.keeper || s.notes[p], `${id}: no note for "${p}"`);
        media(pack.cast[p]?.face, `cast ${p}`, true);
      }
    }
    if (s.kind === "match") {
      const last = s.moments.filter((m) => m.last);
      bad(last.length === 1 && s.moments.at(-1)?.last, `${id}: one last call, at the end`);
      bad(s.moments.length === 6, `${id}: five moments and a last call`);
      media(s.them.crest, id, true);
      for (const m of s.moments) {
        choices.add(m.id);
        bad(m.calls.length === 3, `${m.id}: three calls`);
        bad(
          m.calls
            .map((c) => c.fit)
            .sort()
            .join() === "0,1,2",
          `${m.id}: one right, one fair and one wrong call`,
        );
        for (const c of m.calls) {
          cast(c.player, m.id);
          bad(c.kind !== "trust" || c.player, `${m.id}: a trust call names a player`);
          bad(!c.player || c.alt, `${m.id}: "${c.id}" needs an alt for when ${c.player} sits out`);
          bad(!c.alt?.player, `${m.id}: the alt of "${c.id}" can't depend on a player`);
        }
      }
    }
    if ("art" in s) media(s.art, id, true);
    if (s.kind === "panels")
      for (const p of s.panels) for (const f of p.faces ?? []) media(f, id, true);
    if (s.kind === "end") media(s.next?.face, id, true);
    for (const v of [...linesOf(s).map((l) => l.voice), ...readersOf(s)]) {
      media(v, id);
      if (v) bad(pack.media[v]?.full, `${id}: voices belong to the full version`);
    }
    for (const l of linesOf(s)) {
      media(l.face, id, true);
      media(l.clip, id);
      if (l.clip)
        bad(pack.media[l.clip]?.full, `${id}: animated scenes belong to the full version`);
    }
  }
  const need = neededChoices(pack).sort();
  bad([...pack.required].sort().join() === need.join(), `required: should be ${need.join(", ")}`);
  for (const s of Object.values(scenes))
    for (const l of linesOf(s))
      for (const k of Object.keys(l.when ?? {}))
        bad(k === "@result" || choices.has(k), `when: no choice "${k}"`);
  if (pack.comic) {
    for (const a of pack.comic.cover.art) media(a.key, "comic cover");
    pack.comic.pages.forEach((page, i) => {
      for (const p of page) {
        for (const a of p.art ?? []) media(a.key, `comic page ${i + 2}`);
        for (const k of Object.keys(p.when ?? {}))
          bad(k === "@result" || choices.has(k), `comic page ${i + 2}: no choice "${k}"`);
        bad(
          p.x >= 0 && p.y >= 0 && p.x + p.w <= 794 && p.y + p.h <= 1075,
          `comic page ${i + 2}: a panel runs off the page or over its last line`,
        );
      }
    });
  }
  bad(
    Object.values(scenes).filter((s) => s.kind === "after").length === 1,
    "one scene after the match",
  );
  return out;
}

/** What a private file is, from its name. */
export type MediaKind = "picture" | "voice" | "clip";
export const mediaKind = (path: string): MediaKind =>
  /\.mp3$|\.m4a$/i.test(path) ? "voice" : /\.mp4$/i.test(path) ? "clip" : "picture";
