import type { ArenaSport } from "@/lib/fantasy-rules";

/**
 * A card's pictures travel in one scrambled file, so what a browser can save does not open as a picture. It is a
 * deterrent, not a secret: nothing on a website can stop a screenshot.
 */
const KEY = Uint8Array.from({ length: 64 }, (_, i) => (i * 73 + 41) & 255);

export function unscramble(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) out[i] = bytes[i]! ^ KEY[i % 64]!;
  return out;
}

type Rgb = [number, number, number];
export interface CardHead {
  v: 1;
  sport: "football" | "rugby" | "basketball";
  accent: string;
  lo: Rgb;
  mid: Rgb;
  hi: Rgb;
  metal: Rgb;
  sizes: number[];
}

/** The order of the pictures in a file: front, background, foil map, back, and the two labels in one. */
export const PARTS = ["top", "bg", "mask", "back", "label"] as const;
export type CardPart = (typeof PARTS)[number];

/** The pictures for a browser without WebGL: the front and the back, straight on, each in two lights. */
export const FLAT_PARTS = ["front", "frontLit", "back", "backLit"] as const;

export function readPack(
  file: Uint8Array,
  count: number = PARTS.length,
): { head: CardHead; parts: Uint8Array<ArrayBuffer>[] } {
  const plain = unscramble(file);
  const length = plain.length < 4 ? Infinity : new DataView(plain.buffer).getUint32(0, true);
  if (4 + length > plain.length) throw new Error("This card file is cut short.");
  const head = JSON.parse(new TextDecoder().decode(plain.subarray(4, 4 + length))) as CardHead;
  if (head.v !== 1 || head.sizes.length !== count) throw new Error("Unknown card file.");
  let at = 4 + length;
  const parts = head.sizes.map((size) => plain.slice(at, (at += size)));
  if (at !== plain.length) throw new Error("This card file is cut short.");
  return { head, parts };
}

/** "007": three figures, as printed on the card. */
export const cardNumber = (n: number) => String(n).padStart(3, "0");
export const boostText = (boost: number) => `+${Number((boost * 100).toFixed(1))}%`;

export interface CardFacts {
  name: string;
  sport: ArenaSport;
  boost: number;
  edition: number;
  /** The holder's own number. Null for a card nobody is holding here: it then says how many were made. */
  number: number | null;
  holder: string | null;
}
