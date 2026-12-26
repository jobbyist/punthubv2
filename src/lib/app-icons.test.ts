import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

/** Opens a PNG for real: a cut-off file throws or comes up short. */
function openPng(path: string): { width: number; height: number } {
  const file = readFileSync(path);
  expect(file.subarray(1, 4).toString("latin1")).toBe("PNG");
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = CHANNELS[file[25]!];
  if (!channels) throw new Error(`${path}: ${file[25]} is not a PNG colour type`);
  const pixels: Buffer[] = [];
  let last = "";
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at);
    last = file.subarray(at + 4, at + 8).toString("latin1");
    if (last === "IDAT") pixels.push(file.subarray(at + 8, at + 8 + size));
    at += 12 + size;
  }
  expect(last).toBe("IEND");
  const row = Math.ceil((width * channels * file[24]!) / 8) + 1;
  expect(inflateSync(Buffer.concat(pixels)).length).toBe(row * height);
  return { width, height };
}

describe("app icons", () => {
  const { icons } = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")) as {
    icons: { src: string; sizes: string }[];
  };
  it.each([...icons, { src: "/brand/apple-touch-icon.png", sizes: "180x180" }])(
    "$src opens at $sizes",
    ({ src, sizes }) => {
      const { width, height } = openPng(`public${src}`);
      expect(`${width}x${height}`).toBe(sizes);
    },
  );
});
