/**
 * Pictures for the release article, the email and the weekly story of Market Moves, Beat the market and Puntr v the
 * market. The clubs, prices and scores are made up and marked as examples.
 *
 *   bun scripts/newsroom-assets/market-features.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import satori from "satori";

const INK = "#0D0D0D";
const PITCH = "#0C100D";
const RAISED = "#1A211C";
const LINE = "#2C362F";
const VOLT = "#4ADE80";
const GREEN = "#00702F";
const MINT = "#C9F2D6";
const PAGE = "#F0F5F1";

type Style = Record<string, unknown>;
type Node = { type: string; props: Record<string, unknown> };
const el = (style: Style, ...children: (Node | string | false)[]): Node => ({
  type: "div",
  props: {
    style: { display: "flex", boxSizing: "border-box", ...style },
    children: children.filter(Boolean),
  },
});
const col = (style: Style, ...c: (Node | string | false)[]) =>
  el({ flexDirection: "column", ...style }, ...c);
const text = (value: string, style: Style) => el(style, value);
const head = (value: string, size: number, color: string, style: Style = {}) =>
  text(value, { fontFamily: "Montserrat", fontWeight: 800, fontSize: size, color, ...style });

const data = (path: string) => `data:image/png;base64,${readFileSync(path).toString("base64")}`;
const wordmark = (dark: boolean): Node => ({
  type: "img",
  props: {
    src: data(`public/brand/puntr-wordmark${dark ? "-dark" : ""}.png`),
    style: { height: 46, width: 146, objectFit: "contain", objectPosition: "left" },
  },
});

/** One picture: words on the left, the thing itself on the right. */
function frame(o: {
  dark?: boolean;
  lines: [string, string];
  sub: string;
  art: Node;
  note?: string;
}): Node {
  const dark = o.dark ?? false;
  return el(
    {
      width: 1200,
      height: 630,
      padding: "46px 64px 38px",
      backgroundColor: dark ? PITCH : PAGE,
      fontFamily: "Inter",
      flexDirection: "column",
      justifyContent: "space-between",
    },
    el({ height: 48 }, wordmark(dark)),
    el(
      { justifyContent: "space-between", alignItems: "center", flexGrow: 1 },
      col(
        { width: 500 },
        head(o.lines[0], 56, dark ? "#fff" : INK, { lineHeight: 1.12, letterSpacing: -1.5 }),
        head(o.lines[1], 56, dark ? VOLT : GREEN, { lineHeight: 1.12, letterSpacing: -1.5 }),
        text(o.sub, {
          marginTop: 22,
          fontSize: 28,
          lineHeight: 1.42,
          color: dark ? "#D5DDD6" : "#333A35",
        }),
      ),
      col({ width: 520 }, o.art),
    ),
    el(
      { justifyContent: "space-between", fontSize: 22, color: dark ? "#A9B4AB" : "#4D5561" },
      text("18+ only. Free helpline: 0800 006 008.", {}),
      text(o.note ?? "An example, with made-up clubs", {}),
    ),
  );
}

const panel = (dark: boolean, ...c: Node[]) =>
  col({ backgroundColor: dark ? RAISED : "#fff", borderRadius: 32, padding: 32 }, ...c);

/** The page's own bar: a hollow dot for where it was, a full one for where it is. */
function track(from: number, to: number, low: number, dark: boolean): Node {
  const at = (v: number) => ((v - low) / 30) * 380;
  const run = dark ? VOLT : GREEN;
  return el(
    { alignItems: "center", fontSize: 20, color: dark ? "#A9B4AB" : "#4D5561" },
    text(`${low}%`, { width: 52 }),
    el(
      { position: "relative", width: 380, height: 40, alignItems: "center" },
      el({ width: 380, height: 10, borderRadius: 5, backgroundColor: dark ? LINE : "#E4EBE5" }),
      el({
        position: "absolute",
        left: at(from),
        top: 15,
        width: at(to) - at(from),
        height: 10,
        backgroundColor: run,
      }),
      el({
        position: "absolute",
        left: at(from) - 13,
        top: 7,
        width: 26,
        height: 26,
        borderRadius: 13,
        border: `5px solid ${run}`,
        backgroundColor: dark ? RAISED : "#fff",
      }),
      el({
        position: "absolute",
        left: at(to) - 16,
        top: 4,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: run,
      }),
    ),
  );
}

function chart(): Node {
  const v = [42, 42, 41.6, 41.6, 42.4, 43, 43, 43.6, 44.2, 44.2, 45];
  const x = (i: number) => 8 + (i * 424) / (v.length - 1);
  const y = (q: number) => 176 - ((q - 41) / 4.4) * 160;
  let d = `M${x(0)} ${y(v[0]!)}`;
  v.slice(1).forEach((q, i) => {
    d += `H${x(i + 1)}V${y(q)}`;
  });
  return {
    type: "svg",
    props: {
      width: 456,
      height: 190,
      viewBox: "0 0 456 190",
      children: [
        { type: "path", props: { d: `${d}V188H8Z`, fill: VOLT, fillOpacity: 0.14 } },
        { type: "path", props: { d, fill: "none", stroke: VOLT, strokeWidth: 6 } },
        { type: "circle", props: { cx: x(v.length - 1), cy: y(45), r: 13, fill: VOLT } },
      ],
    },
  };
}

const pill = (value: string, on: boolean) =>
  text(value, {
    height: 58,
    padding: "0 22px",
    borderRadius: 29,
    whiteSpace: "nowrap",
    alignItems: "center",
    fontSize: 24,
    fontWeight: 600,
    backgroundColor: on ? INK : "#fff",
    color: on ? "#fff" : INK,
    border: `2px solid ${on ? INK : "#DDE4DD"}`,
  });

function dots(name: string, right: number, order: number[], dark: boolean): Node {
  const on = dark ? VOLT : GREEN;
  return col(
    { gap: 12 },
    el(
      { justifyContent: "space-between", alignItems: "center" },
      text(name, { fontSize: 26, fontWeight: 600, color: dark ? "#fff" : INK }),
      head(String(right), 36, dark ? "#fff" : INK),
    ),
    el(
      { gap: 10 },
      ...order.map((hit) =>
        el({
          width: 36,
          height: 36,
          borderRadius: 18,
          border: `4px solid ${hit ? on : dark ? "#5B665E" : "#B9C4BB"}`,
          backgroundColor: hit ? on : "transparent",
        }),
      ),
    ),
  );
}
const week = (dark: boolean) =>
  panel(
    dark,
    col(
      { gap: 26 },
      dots("The market", 7, [1, 1, 1, 0, 1, 0, 1, 1, 1, 0], dark),
      dots("Puntr model", 6, [1, 1, 0, 0, 1, 1, 1, 0, 1, 0], dark),
      dots("Community", 6, [1, 0, 1, 1, 0, 1, 1, 0, 1, 0], dark),
    ),
  );

function bars(): Node {
  const v = [2, 5, -1, 4, -2, 3, 3];
  return el(
    { height: 210, alignItems: "flex-start", gap: 14 },
    ...v.map((n) =>
      col(
        {
          width: 52,
          alignItems: "center",
          marginTop: n > 0 ? 134 - n * 20 - 32 : 136,
        },
        n > 0 && text(`+${n}`, { fontSize: 22, fontWeight: 600, height: 32, color: INK }),
        el({
          width: 52,
          height: Math.abs(n) * 20,
          borderRadius: 12,
          backgroundColor: n > 0 ? GREEN : "#8A958C",
        }),
        n < 0 && text(`−${-n}`, { fontSize: 22, fontWeight: 600, marginTop: 4, color: INK }),
      ),
    ),
  );
}

const PICTURES: Record<string, Node> = {
  "market-features": frame({
    dark: true,
    lines: ["Can you beat", "the market?"],
    sub: "Three new ways to see what the market thinks of a match, and to test your own call.",
    art: panel(
      true,
      text("Marula Stars to win", { fontSize: 28, fontWeight: 600, color: "#fff" }),
      head("42% to 45%", 48, VOLT, { marginTop: 4, marginBottom: 16, letterSpacing: -1 }),
      chart(),
    ),
  }),
  "puntr-v-the-market": frame({
    dark: true,
    lines: ["Who called", "the week?"],
    sub: "The market, Puntr's model and the community, on the same matches. Every Tuesday.",
    art: week(true),
    note: "An example week",
  }),
  "sections/market-moves": frame({
    lines: ["See the odds", "shift."],
    sub: "Where the chance started, and where it is now. Before kick-off.",
    art: panel(
      false,
      text("Marula Stars v Savanna Town", { fontSize: 22, color: "#4D5561" }),
      el(
        { justifyContent: "space-between", alignItems: "center", margin: "6px 0 14px" },
        text("Marula Stars to win", { fontSize: 28, fontWeight: 700, color: INK }),
        text("Up 3", {
          backgroundColor: MINT,
          color: "#06240F",
          fontSize: 22,
          fontWeight: 700,
          borderRadius: 14,
          padding: "6px 14px",
        }),
      ),
      track(42, 45, 30, false),
      el(
        { justifyContent: "space-between", marginTop: 8, fontSize: 24, color: "#4D5561" },
        text("Was 42%", {}),
        text("Now 45%", { fontWeight: 700, color: INK }),
      ),
      el(
        { gap: 14, marginTop: 24 },
        ...(
          [
            ["Puntr model", "45%"],
            ["Community", "6 of 7 picks"],
          ] as const
        ).map(([k, val]) =>
          col(
            { flexGrow: 1, backgroundColor: "#F3F7F4", borderRadius: 20, padding: "16px 20px" },
            text(k, { fontSize: 20, color: "#4D5561" }),
            text(val, { fontSize: 26, fontWeight: 700, color: INK, marginTop: 2 }),
          ),
        ),
      ),
    ),
  }),
  "sections/market-alerts": frame({
    lines: ["Get told when", "it moves."],
    sub: "Pick how big a move matters to you. At most three alerts a day.",
    note: " ",
    art: panel(
      false,
      text("How big a move", { fontSize: 26, fontWeight: 700, color: INK }),
      el(
        { gap: 12, marginTop: 16 },
        pill("2 points", false),
        pill("3 points", true),
        pill("5 points", false),
      ),
      text("Which matches", { fontSize: 26, fontWeight: 700, color: INK, marginTop: 34 }),
      el({ gap: 12, marginTop: 16 }, pill("Teams I follow", true), pill("Every match", false)),
    ),
  }),
  "sections/beat-the-market": frame({
    lines: ["Spot it before", "the market does."],
    sub: "Pick at 42%, kick off at 45%: you were 3 points ahead, whatever the score.",
    note: "An example record",
    art: panel(
      false,
      text("Your last 7 calls", { fontSize: 26, fontWeight: 700, color: INK, marginBottom: 14 }),
      bars(),
      el(
        { gap: 44, marginTop: 20 },
        ...(
          [
            ["5 of 7", "ahead of the market"],
            ["+2.0", "points a call"],
          ] as const
        ).map(([k, val]) =>
          col({}, head(k, 38, INK), text(val, { fontSize: 22, color: "#4D5561" })),
        ),
      ),
    ),
  }),
  "sections/puntr-v-the-market": frame({
    lines: ["Three opinions,", "one score."],
    sub: "One dot for each match. A full dot is a result called right.",
    art: week(false),
    note: "An example week",
  }),
};

const font = (family: string, weight: number) => ({
  name: family,
  weight: weight as 400,
  style: "normal" as const,
  data: readFileSync(
    `node_modules/@fontsource/${family.toLowerCase()}/files/${family.toLowerCase()}-latin-${weight}-normal.woff`,
  ),
});
const fonts = [font("Montserrat", 800), font("Inter", 400), font("Inter", 600), font("Inter", 700)];
await initWasm(readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm"));
mkdirSync("public/newsroom/sections", { recursive: true });
for (const [name, node] of Object.entries(PICTURES)) {
  const svg = await satori(node as never, { width: 1200, height: 630, fonts });
  writeFileSync(`public/newsroom/${name}.png`, new Resvg(svg).render().asPng());
  console.log(name);
}
