/// <reference path="./tesseract-core.d.ts" />
/**
 * Reads the text on a slip photo on Puntr's own server. No AI service sees the photo. Reading it here, and not on
 * the member's device, is what lets the odds count: the member never has a chance to change what was read.
 */
import { gunzipSync } from "node:zlib";

import { host } from "@/lib/host";

interface Api {
  Init(path: null, lang: string, mode: number): number;
  SetImageFile(orientation: number, angle: number): number;
  Recognize(monitor: null): number;
  GetUTF8Text(): string;
  End(): void;
}
interface Core {
  FS: { writeFile(path: string, data: Uint8Array): void; unlink(path: string): void };
  TessBaseAPI: new () => Api;
}

let ready: Promise<{ core: Core; api: Api }> | null = null;

async function load(assetOrigin: string) {
  // The reader is a CommonJS file that looks up its own folder; the bundled server has no such value. Its program is
  // built in, so the folder is never read.
  const scope = globalThis as { __dirname?: string };
  scope.__dirname ??= "/";
  const [{ default: factory }, res] = await Promise.all([
    import("tesseract.js-core/tesseract-core-simd-lstm.wasm.js") as Promise<{
      default: (options: object) => Promise<Core>;
    }>,
    fetch(new URL("/ocr/eng.traineddata.gz", assetOrigin), { signal: AbortSignal.timeout(10_000) }),
  ]);
  if (!res.ok) throw new Error(`ocr language data ${res.status}`);
  const packed = new Uint8Array(await res.arrayBuffer());
  // Some hosts unpack .gz files on the way out.
  const data = packed[0] === 0x1f && packed[1] === 0x8b ? gunzipSync(packed) : packed;
  const core = await factory({});
  core.FS.writeFile("eng.traineddata", data);
  const api = new core.TessBaseAPI();
  if (api.Init(null, "eng", 1) !== 0) throw new Error("ocr could not start");
  return { core, api };
}

export async function readSlipPhoto(image: Uint8Array, assetOrigin: string): Promise<string> {
  // On Cloudflare a Worker of its own reads the photo (cloudflare/slips.mjs).
  const { readSlip } = host();
  if (readSlip) return readSlip(image);
  ready ??= load(assetOrigin).catch((error: unknown) => {
    ready = null;
    throw error;
  });
  const { core, api } = await ready;
  core.FS.writeFile("/input", image);
  try {
    if (api.SetImageFile(1, 0) !== 0) throw new Error("ocr could not open the photo");
    api.Recognize(null);
    return api.GetUTF8Text() ?? "";
  } finally {
    core.FS.unlink("/input");
  }
}
