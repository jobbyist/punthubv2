/** A made-up episode for tests and for starting a new one in Admin. It has nothing to do with the real story, which
    never goes in this repository. */
import type { MatchCall, MatchMoment, StoryPack } from "./pack";

const line = (text: string) => ({ name: "Sample", text });
const result = (title: string) => ({ title, body: "Sample body.", after: line("Sample after.") });
const call = (id: string, fit: 0 | 1 | 2, extra: Partial<MatchCall> = {}): MatchCall => ({
  id,
  name: `Call ${id}`,
  hint: "Sample hint.",
  kind: "steady",
  fit,
  yes: result("It came off"),
  no: result("It did not"),
  ...extra,
});
const alt = (fit: 0 | 1 | 2) => {
  const { id: _, ...rest } = call("x", fit, { name: "Somebody else" });
  return rest;
};
const moment = (id: string, side: "attack" | "defend", minute: number): MatchMoment => ({
  id,
  minute,
  side,
  title: `Moment ${id}`,
  body: "Sample clue.",
  calls: [
    call("a", 2, { kind: "trust", player: "p2", stat: "finishing", alt: alt(2) }),
    call("b", 1, { kind: "brave" }),
    call("c", 0),
  ],
});

export const SAMPLE_PACK: StoryPack = {
  v: 1,
  start: "open",
  order: ["open", "talk", "sheet", "match", "after", "end"],
  cast: Object.fromEntries(
    ["p1", "p2", "p3", "p4", "p5", "p6"].map((slug, i) => [
      slug,
      { name: `Player ${i + 1}`, number: i + 1, face: "face" },
    ]),
  ),
  trust: { p1: 2, p2: 2, p3: 2, p4: 2, p5: 2, p6: 2 },
  required: ["answer", "captain", "m1", "m2", "m3", "m4", "m5", "out"],
  media: {
    face: { path: "sample/face.webp" },
    voice: { path: "sample/voice.mp3", full: true },
    clip: { path: "sample/clip.mp4", full: true },
  },
  award: { points: 160, stamps: ["debut"], tiles: ["1"], players: ["p7"] },
  scenes: {
    open: {
      kind: "panels",
      place: "Sample place",
      set: "tunnel",
      panels: [
        { set: "tunnel", line: { ...line("Sample welcome."), voice: "voice" } },
        { set: "dressing", caption: "Sample caption." },
        { faces: ["face", "face"], caption: "Sample faces." },
      ],
      button: "Go in",
      next: "talk",
    },
    talk: {
      kind: "talk",
      place: "Sample room",
      set: "dressing",
      art: "face",
      lines: [line("Sample question?")],
      choice: {
        id: "answer",
        options: [
          {
            id: "warm",
            text: "Sample warm answer",
            trust: { p2: 2 },
            set: { warm: true },
            reply: line("Sample thanks."),
            feel: { player: "p2", text: "Player 2 trusts you more" },
          },
          {
            id: "cold",
            text: "Sample cold answer",
            trust: { p2: -1 },
            reply: line("Sample silence."),
            feel: { player: "p2", text: "Player 2 trusts you less" },
          },
        ],
      },
      next: "sheet",
    },
    sheet: {
      kind: "sheet",
      place: "Sample sheet",
      title: "Who sits out?",
      body: "Sample body.",
      players: ["p1", "p2", "p3", "p4", "p5", "p6"],
      keeper: "p1",
      start: { out: "p6", captain: "p2" },
      notes: { p2: "Note 2.", p3: "Note 3.", p4: "Note 4.", p5: "Note 5.", p6: "Note 6." },
      button: "Hand it in",
      next: "match",
    },
    match: {
      kind: "match",
      place: "Sample ground",
      set: "pitch",
      us: "Your five",
      them: { name: "Rivals", crest: "face" },
      moments: [
        moment("m1", "attack", 8),
        moment("m2", "defend", 21),
        moment("m3", "defend", 34),
        moment("m4", "attack", 47),
        moment("m5", "defend", 58),
        { ...moment("m6", "attack", 60), last: true },
      ],
      next: "after",
    },
    after: {
      kind: "after",
      place: "Sample tunnel",
      title: { win: "You won", loss: "You lost" },
      lines: [
        { ...line("Sample win line."), when: { "@result": ["win"] } },
        { ...line("Sample loss line."), when: { "@result": ["loss"] } },
      ],
      button: "One more thing",
      next: "end",
    },
    end: {
      kind: "end",
      place: "Sample end",
      intro: "Sample intro.",
      note: { title: "Sample note", rows: "sheet", stamp: "Sample stamp" },
      title: "Sample title.",
      body: "Sample body.",
      next: { label: "Next, episode 2", title: "Sample next" },
    },
  },
  comic: {
    cover: {
      title: ["Sample", "Comic"],
      line: "Sample line.",
      art: [{ key: "face", x: 49, y: 408, w: 695 }],
    },
    pages: [
      [
        {
          x: 40,
          y: 40,
          w: 714,
          h: 320,
          set: "tunnel",
          caption: { text: "Sample caption.", at: "top" },
          bubble: { text: "Sample speech from {captain}.", x: 430, y: 90, w: 250 },
        },
        {
          x: 40,
          y: 380,
          w: 714,
          h: 300,
          shout: { text: "GOAL!", x: 60, y: 80, size: 116, color: "#fff" },
          when: { "@result": ["win"] },
        },
        { x: 40, y: 700, w: 714, h: 360, own: { kind: "sheet", x: 60, y: 30, title: "Your five" } },
      ],
    ],
  },
};
