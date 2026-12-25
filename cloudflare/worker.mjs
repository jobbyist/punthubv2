/**
 * Puntr's entry on Cloudflare Workers. It wraps the server that the normal build makes, and adds the two things
 * Cloudflare does differently: ready-compiled WebAssembly and scheduled jobs. `scripts/assemble-cloudflare.mjs` copies
 * this file next to the built server, which is why it imports files that are not in this folder. Vercel never loads it.
 */
import app from "./index.mjs";
import { runScheduled } from "./cron.mjs";
import layout from "./layout.wasm";
import resvg from "./resvg.wasm";
import tesseract from "./tesseract.wasm";

globalThis.__PUNTR_WASM__ = { layout, resvg, tesseract };

export default {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  scheduled: (controller, env, ctx) => {
    ctx.waitUntil(runScheduled(controller.cron, env, (request) => app.fetch(request, env, ctx)));
  },
};
