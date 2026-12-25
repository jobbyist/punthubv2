/**
 * Link preview picture (og:image) for a Mini-League invite, so a pool shared on WhatsApp shows the pool's name on
 * Puntr's card. Rendered on the server from public facts the invite page already shows (league name, captain's
 * username, member count). Nothing else about members is drawn. Brand tokens only; 18+ and the helpline on every card.
 *
 * Fonts and the PNG encoder (resvg, WebAssembly) are served from `/og-assets` on Puntr's own domain and cached for
 * the life of the server instance.
 */
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { host } from "@/lib/host";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const INK = "#0D0D0D";
const GREEN = "#16A34A";
const WHITE = "#FFFFFF";
const MUTED = "rgba(255,255,255,0.68)";

export interface LeagueCardFacts {
  name: string;
  captain: string;
  members: number;
  expected: number | null;
  moved: boolean;
}

type Node = { type: string; props: Record<string, unknown> };

function el(type: string, style: Record<string, unknown>, children?: unknown): Node {
  return { type, props: { style, children } };
}

/** Keeps a long name on the card. */
export function clip(text: string, max: number): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** The words on the card, kept apart from drawing so they can be tested. English: crawlers send no locale. */
export function cardText(f: LeagueCardFacts): {
  kicker: string;
  name: string;
  sub: string;
  promise: string;
} {
  const captain = clip(f.captain, 24);
  return {
    kicker: f.moved ? "OUR POOL HAS MOVED TO PUNTR" : "YOU'RE INVITED TO A MINI-LEAGUE",
    name: clip(f.name, 30),
    // No count while only the captain is in: it shows once someone joins.
    sub:
      f.members <= 1
        ? `Captain @${captain}`
        : f.moved && f.expected
          ? `Captain @${captain} · ${f.members} of about ${f.expected} joined`
          : `Captain @${captain} · ${f.members} members so far`,
    promise: "Free to play · Picks lock at kick-off · Every result checked",
  };
}

function tree(f: LeagueCardFacts): Node {
  const t = cardText(f);
  return el(
    "div",
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      backgroundColor: INK,
      padding: "64px 72px",
      fontFamily: "Inter",
      color: WHITE,
      borderLeft: `16px solid ${GREEN}`,
    },
    [
      el("div", { display: "flex", flexDirection: "column" }, [
        el(
          "div",
          {
            display: "flex",
            fontSize: 26,
            letterSpacing: 4,
            color: "#4ADE80",
            fontFamily: "Montserrat",
          },
          t.kicker,
        ),
        el(
          "div",
          {
            display: "flex",
            marginTop: 24,
            width: 1040,
            fontSize: t.name.length > 18 ? 72 : 96,
            lineHeight: 1,
            fontFamily: "Montserrat",
            letterSpacing: -2,
          },
          t.name,
        ),
        el("div", { display: "flex", marginTop: 28, fontSize: 32, color: MUTED }, t.sub),
      ]),
      el("div", { display: "flex", flexDirection: "column" }, [
        el(
          "div",
          {
            display: "flex",
            alignSelf: "flex-start",
            backgroundColor: GREEN,
            color: WHITE,
            padding: "16px 24px",
            fontSize: 28,
          },
          t.promise,
        ),
        el(
          "div",
          {
            display: "flex",
            justifyContent: "space-between",
            marginTop: 28,
            fontSize: 24,
            color: MUTED,
          },
          [
            el(
              "div",
              { display: "flex", fontFamily: "Montserrat", color: WHITE, fontSize: 32 },
              "Puntr",
            ),
            el("div", { display: "flex" }, "18+ only · Helpline 0800 006 008"),
          ],
        ),
      ]),
    ],
  );
}

let assets: Promise<{ montserrat: ArrayBuffer; inter: ArrayBuffer }> | null = null;
let wasmReady: Promise<void> | null = null;
let layoutReady: Promise<typeof import("satori").default> | null = null;

/** The normal build of satori compiles its own layout program; on Cloudflare it has to be given the ready one. */
function layoutEngine() {
  const layout = host().layout;
  layoutReady ??= (
    layout
      ? import("satori/standalone").then(async (m) => {
          await m.init(layout);
          return m.default;
        })
      : import("satori").then((m) => m.default)
  ).catch((e: unknown) => {
    layoutReady = null;
    throw e;
  });
  return layoutReady;
}

async function load(origin: string) {
  if (!wasmReady) {
    // Bytes, not a streamed Response: some hosts serve .wasm without the application/wasm type. A failed fetch
    // can be retried; initWasm runs once per instance, and "Already initialized" after a retry counts as ready.
    // Cloudflare refuses to compile WebAssembly while running, so there the host hands over the ready module.
    const ready = host().resvg;
    const source: Promise<ArrayBuffer | WebAssembly.Module> = ready
      ? Promise.resolve(ready)
      : fetch(`${origin}/og-assets/resvg.wasm`).then((r) => {
          if (!r.ok) throw new Error(`resvg.wasm ${r.status}`);
          return r.arrayBuffer();
        });
    wasmReady = source
      .then((wasm) =>
        initWasm(wasm).catch((e: unknown) => {
          if (e instanceof Error && /already initiali[sz]ed/i.test(e.message)) return;
          throw e;
        }),
      )
      .catch((e: unknown) => {
        wasmReady = null;
        throw e;
      });
  }
  if (!assets) {
    assets = Promise.all([
      fetch(`${origin}/og-assets/montserrat-800.woff`).then((r) => r.arrayBuffer()),
      fetch(`${origin}/og-assets/inter-500.woff`).then((r) => r.arrayBuffer()),
    ])
      .then(([montserrat, inter]) => ({ montserrat, inter }))
      .catch((e: unknown) => {
        assets = null;
        throw e;
      });
  }
  const [fonts] = await Promise.all([assets, wasmReady]);
  return fonts;
}

/** PNG bytes of the invite card. `origin` is the site the assets are fetched from. */
export async function renderLeagueCard(f: LeagueCardFacts, origin: string): Promise<Uint8Array> {
  const fonts = await load(origin);
  const satori = await layoutEngine();
  const svg = await satori(tree(f) as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: [
      { name: "Montserrat", data: fonts.montserrat, weight: 800, style: "normal" },
      { name: "Inter", data: fonts.inter, weight: 500, style: "normal" },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: OG_WIDTH } }).render().asPng();
  return png;
}
