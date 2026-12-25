/**
 * Reads the text on slip photos, for Puntr on Cloudflare only. It is a Worker of its own because the reader needs up to
 * about 85 MB and a Worker may use 128 MB in total: next to the whole site it did not fit. It has no public address;
 * only the site can call it (`services` in wrangler.jsonc). On Vercel src/lib/slips/ocr.server.ts does this work.
 */
import { gunzipSync } from "node:zlib";
import factory from "../node_modules/tesseract.js-core/tesseract-core-simd-lstm.js";
import program from "../node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm";
import language from "../public/ocr/eng.traineddata.gz";

let ready = null;

async function load() {
  // The reader looks up its own folder, which a Worker does not have. It never reads it.
  globalThis.__dirname ??= "/";
  const core = await factory({
    instantiateWasm(imports, done) {
      const instance = new WebAssembly.Instance(program, imports);
      done(instance);
      return instance.exports;
    },
  });
  core.FS.writeFile("eng.traineddata", gunzipSync(new Uint8Array(language)));
  const api = new core.TessBaseAPI();
  if (api.Init(null, "eng", 1) !== 0) throw new Error("ocr could not start");
  return { core, api };
}

export default {
  async fetch(request) {
    try {
      const image = new Uint8Array(await request.arrayBuffer());
      ready ??= load().catch((error) => {
        ready = null;
        throw error;
      });
      const { core, api } = await ready;
      core.FS.writeFile("/input", image);
      try {
        if (api.SetImageFile(1, 0) !== 0)
          return new Response("could not open the photo", { status: 422 });
        api.Recognize(null);
        return new Response(api.GetUTF8Text() ?? "");
      } finally {
        core.FS.unlink("/input");
      }
    } catch (error) {
      // Start afresh next time: a reader that failed halfway cannot be trusted.
      ready = null;
      console.error("slip photo could not be read", error instanceof Error ? error.message : error);
      return new Response("could not read the photo", { status: 500 });
    }
  },
};
