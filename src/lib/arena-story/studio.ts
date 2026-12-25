/**
 * What Admin's episode editor does to an episode: read and change one value anywhere in it, add and take away parts,
 * list who says what. The words themselves are only ever in the private database.
 */
import { neededChoices, type ComicPanel, type StoryLine, type StoryPack } from "./pack";
import { SAMPLE_PACK } from "./sample-pack";

export type Path = (string | number)[];
type Tree = Record<string | number, unknown>;

export const getAt = (root: unknown, path: Path): unknown =>
  path.reduce<unknown>((x, k) => (x as Tree | undefined)?.[k], root);

/** A copy with one value changed. `undefined` takes the value away; in a list the rest move up. */
export function setAt<T>(root: T, path: Path, value: unknown): T {
  const [key, ...rest] = path;
  if (key === undefined) return value as T;
  const copy = (Array.isArray(root) ? [...root] : { ...root }) as Tree;
  if (rest.length) copy[key] = setAt(copy[key] ?? {}, rest, value);
  else if (value !== undefined) copy[key] = value;
  else if (Array.isArray(copy)) copy.splice(Number(key), 1);
  else delete copy[key];
  return copy as T;
}

export type MediaKind = "picture" | "voice" | "clip";
export const mediaKind = (path: string): MediaKind =>
  /\.mp3$|\.m4a$/i.test(path) ? "voice" : /\.mp4$/i.test(path) ? "clip" : "picture";

/** The kind of file each field takes. */
export const MEDIA_FIELDS: Record<string, MediaKind> = {
  voice: "voice",
  clip: "clip",
  face: "picture",
  art: "picture",
  crest: "picture",
  key: "picture",
};

export const FIELD_LABELS: Record<string, string> = {
  after: "How people take it",
  alt: "Shown when that player sits out",
  art: "Picture",
  at: "Where",
  award: "What finishing gives",
  bg: "Background colour",
  body: "Text",
  bubble: "Speech bubble",
  button: "Button",
  calls: "Calls",
  caption: "Caption",
  cast: "Players",
  choice: "The coach's answer",
  clip: "Animated scene",
  club: "Club",
  color: "Colour",
  content: "Season",
  cover: "Cover",
  crest: "Crest",
  face: "Picture",
  faces: "Faces",
  feel: "Shown underneath",
  fit: "How good the call is",
  h: "Height",
  hint: "Hint",
  how: "How to unlock",
  id: "Name in the system",
  intro: "Opening words",
  keeper: "Goalkeeper",
  key: "Picture",
  kind: "Type",
  label: "Small heading",
  line: "Speech",
  lines: "Lines",
  locked: "Locked at first",
  minute: "Minute",
  moments: "Match moments",
  name: "Name",
  next: "What comes next",
  no: "If it fails",
  note: "Handwritten note",
  notes: "What the player left out does",
  number: "Shirt number",
  options: "Answers",
  own: "The member's own",
  pages: "Pages",
  panels: "Pictures",
  place: "Place",
  player: "Player",
  players: "Players",
  points: "Arena Points",
  reply: "What they say back",
  rows: "What is on it",
  set: "Background",
  shout: "Big word",
  side: "Attack or defend",
  size: "Size",
  slug: "Name in the system",
  squad: "Season squad",
  stamp: "Stamp on the note",
  stamps: "Stamps",
  start: "At first",
  stat: "Skill it uses",
  stats: "Skills",
  text: "Words",
  them: "The other side",
  tiles: "Wall tiles",
  tilt: "Tilt",
  title: "Title",
  trust: "Trust",
  us: "Name of your side",
  voice: "Voice",
  w: "Width",
  when: "Only shown when",
  win: "If they won",
  loss: "If they lost",
  x: "From the left",
  y: "From the top",
  yes: "If it works",
};

const SETS = {
  tunnel: "Tunnel",
  dressing: "Dressing room",
  away: "Away dressing room",
  pitch: "Pitch",
};
const STATS = { pace: "Pace", finishing: "Finishing", passing: "Passing", nerve: "Nerve" };

/** Fields with a fixed set of answers. */
export const CHOICE_FIELDS: Record<string, Record<string, string>> = {
  set: SETS,
  stat: STATS,
  side: { attack: "Your side attacks", defend: "Your side defends" },
  at: { top: "Top", bottom: "Bottom" },
  fit: { 0: "Wrong", 1: "Fair", 2: "Right" },
};
export const KIND_FIELDS = {
  call: { steady: "Steady", brave: "Brave", trust: "Trust a player" },
  own: { score: "Their score", sheet: "Their team sheet" },
} as const;

const result = { title: "Title", body: "What happens.", after: { text: "How people take it." } };
const LINE: Tree = {
  name: "Name",
  face: "",
  voice: "",
  clip: "",
  when: { "@result": ["win"] },
};
const PANEL: ComicPanel = { x: 40, y: 40, w: 714, h: 320, set: "tunnel" };

/** Parts that can be added to this place, with what they start as. An empty picture or sound waits for a file to be picked. */
export function extras(path: Path, value: unknown): Record<string, unknown> {
  const key = path.at(-1)!;
  const list = typeof key === "number" ? path.at(-2) : undefined;
  const v = value as Tree;
  let more: Tree = {};
  if (key === "line" || key === "reply" || (key === "after" && "text" in v) || list === "lines")
    more = LINE;
  else if (list === "panels")
    more = { set: "tunnel", caption: "Caption", voice: "", line: { text: "Words" }, faces: [] };
  else if (list === "moments") more = { voice: "" };
  else if (list === "calls")
    more = {
      alt: { name: "Name", hint: "Hint", kind: "steady", fit: v["fit"], yes: result, no: result },
    };
  else if (path[0] === "comic" && path[1] === "pages" && path.length === 4)
    more = {
      set: "tunnel",
      art: [],
      caption: { text: "Caption", at: "top" },
      bubble: { text: "Words", x: 20, y: 20, w: 240 },
      shout: { text: "GOAL!", x: 60, y: 60, size: 96, color: "#FFFFFF", tilt: -6 },
      own: { kind: "score", x: 26, y: 26, title: "Full time" },
      when: { "@result": ["win"] },
    };
  else if (path[0] === "scenes" && path.length === 2) {
    if (v["kind"] === "talk") more = { set: "dressing", art: "" };
    if (v["kind"] === "after") more = { set: "tunnel", art: "" };
    if (v["kind"] === "sheet") more = { voice: "" };
    if (v["kind"] === "end")
      more = { set: "away", voice: "", next: { label: "Next", title: "Title" } };
  } else if (path[0] === "squad" && path.length === 2)
    more = { art: "", locked: true, how: "How to unlock" };
  else if (list === undefined && path[0] === "cast" && path.length === 2)
    more = { number: 1, face: "" };
  else if (key === "them") more = { crest: "" };
  return Object.fromEntries(Object.entries(more).filter(([k]) => !(k in v)));
}

/** A free name: "answer", "answer-2", "answer-3". */
export const freeId = (wanted: string, taken: Iterable<string>) => {
  const used = new Set(taken);
  const base = wanted.replace(/-\d+$/, "");
  let id = wanted;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
};

/** Lists an admin may make longer or shorter. A match keeps its six moments and three calls. */
const GROWS: Record<string, () => unknown> = {
  lines: () => ({ name: "Name", text: "Words" }),
  panels: () => ({ set: "tunnel", caption: "Caption" }),
  options: () => ({
    id: "answer",
    text: "Answer",
    trust: {},
    reply: { name: "Name", text: "Words" },
    feel: { player: "", text: "Shown underneath" },
  }),
  art: () => ({ key: "", x: 0, y: 0, w: 300 }),
  faces: () => "",
  rows: () => "Name",
  stamps: () => "debut",
  tiles: () => "1",
  squad: () => ({
    slug: "player",
    name: "Name",
    club: "Club",
    number: 1,
    stats: { pace: 70, finishing: 70, passing: 70, nerve: 70 },
  }),
};
export const canGrow = (path: Path) =>
  (path[0] === "comic" && path[1] === "pages" && path.length <= 3) ||
  (path[0] === "award" && path[1] === "players") ||
  String(path.at(-1)) in GROWS;

export function newItem(path: Path, list: unknown[]): unknown {
  if (path[0] === "comic" && path[1] === "pages")
    return path.length === 2 ? [structuredClone(PANEL)] : structuredClone(PANEL);
  if (path[0] === "award" && path[1] === "players") return "";
  const made = GROWS[String(path.at(-1))]!();
  const named = (["id", "slug"] as const).find((k) => k in Object(made));
  if (named) {
    const item = made as Tree;
    item[named] = freeId(
      String(item[named]),
      list.map((x) => String((x as Tree)[named])),
    );
  }
  return made;
}

/** Puts a new conversation after a scene. */
export function addTalk(pack: StoryPack, after: string): StoryPack {
  const from = pack.scenes[after];
  if (!from || from.kind === "end") return pack;
  const id = freeId("talk", Object.keys(pack.scenes));
  return {
    ...pack,
    order: pack.order.flatMap((s) => (s === after ? [s, id] : [s])),
    scenes: {
      ...pack.scenes,
      [after]: { ...from, next: id },
      [id]: {
        kind: "talk",
        place: "Place",
        lines: [{ name: "Name", text: "Words" }],
        next: from.next,
      },
    },
  };
}
/** Takes a conversation or an opening away and joins up what is left. */
export function removeScene(pack: StoryPack, id: string): StoryPack {
  const gone = pack.scenes[id];
  if (!gone || (gone.kind !== "talk" && gone.kind !== "panels")) return pack;
  const { [id]: _, ...rest } = pack.scenes;
  return {
    ...pack,
    start: pack.start === id ? gone.next : pack.start,
    order: pack.order.filter((s) => s !== id),
    scenes: Object.fromEntries(
      Object.entries(rest).map(([k, s]) => [
        k,
        s.kind !== "end" && s.next === id ? { ...s, next: gone.next } : s,
      ]),
    ),
  };
}

/** The must-answer list follows from the scenes, so nobody types it. Files nothing uses any more are left out. */
export function tidy(pack: StoryPack): StoryPack {
  const used = new Set<string>();
  const walk = (x: unknown): void => {
    if (typeof x === "string") used.add(x);
    else if (x && typeof x === "object") Object.values(x).forEach(walk);
  };
  walk([pack.scenes, pack.cast, pack.comic]);
  return {
    ...pack,
    required: neededChoices(pack),
    media: Object.fromEntries(Object.entries(pack.media).filter(([k]) => used.has(k))),
  };
}

/**
 * Everything that can be heard, in the order of the episode, with where it lives: what people say, and what the
 * narrator and the match commentator read out.
 */
export function spoken(
  pack: StoryPack,
): { path: Path; scene: string; who: string; text: string; voice?: string | undefined }[] {
  const out: ReturnType<typeof spoken> = [];
  for (const id of pack.order) {
    const s = pack.scenes[id];
    if (!s) continue;
    const scene = s.place || id;
    const add = (path: Path, who: string, words: string[], voice: string | undefined) =>
      out.push({ path: ["scenes", id, ...path], scene, who, text: words.join(" "), voice });
    const say = (path: Path, l: StoryLine) => add(path, l.name ?? "Narrator", [l.text], l.voice);
    if (s.kind === "panels")
      s.panels.forEach((p, i) => {
        if (p.line) say(["panels", i, "line"], p.line);
        if (p.caption) add(["panels", i], "Narrator", [p.caption], p.voice);
      });
    if (s.kind === "talk" || s.kind === "after") s.lines.forEach((l, i) => say(["lines", i], l));
    if (s.kind === "talk")
      s.choice?.options.forEach((o, i) => say(["choice", "options", i, "reply"], o.reply));
    if (s.kind === "sheet") add([], "Narrator", [s.title, s.body], s.voice);
    if (s.kind === "match")
      s.moments.forEach((m, i) => {
        add(["moments", i], "Commentator", [m.title, m.body], m.voice);
        m.calls.forEach((c, k) => {
          for (const alt of [false, true])
            for (const y of ["yes", "no"] as const) {
              const r = (alt ? c.alt : c)?.[y];
              const at = ["moments", i, "calls", k, ...(alt ? ["alt"] : []), y, "after"];
              if (r) add(at, "Commentator", [r.title, r.body, r.after.text], r.after.voice);
            }
        });
      });
    if (s.kind === "end") add([], "Narrator", [s.intro, s.title, s.body], s.voice);
  }
  return out;
}

/** The sample episode without its files: every part in place, ready to write over. */
export function blankPack(): StoryPack {
  const files = new Set(["face", "faces", "voice", "clip", "art", "crest"]);
  const pack = JSON.parse(
    JSON.stringify(SAMPLE_PACK, (k, v) => (files.has(k) ? undefined : (v as unknown))),
  ) as StoryPack;
  const { comic: _, ...rest } = pack;
  return { ...rest, media: {}, award: { points: 160, stamps: [], tiles: [], players: [] } };
}

/** Choices for looking at the comic before anybody has played: the first answers and the right calls. */
export function exampleChoices(pack: StoryPack): Record<string, string> {
  return Object.fromEntries(
    Object.values(pack.scenes).flatMap((s): [string, string][] => {
      if (s.kind === "talk" && s.choice) return [[s.choice.id, s.choice.options[0]?.id ?? ""]];
      if (s.kind === "sheet")
        return [
          ["out", s.start.out],
          ["captain", s.start.captain],
        ];
      if (s.kind === "match")
        return s.moments.map((m) => [m.id, m.calls.find((c) => c.fit === 2)?.id ?? ""]);
      return [];
    }),
  );
}
