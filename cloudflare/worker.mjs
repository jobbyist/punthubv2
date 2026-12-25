/**
 * Puntr's entry on Cloudflare Workers. It wraps the server that the normal build makes, and adds what Cloudflare does
 * differently: ready-compiled WebAssembly, slip photos read by a second Worker (slips.mjs), video in parts and
 * scheduled jobs. `scripts/assemble-cloudflare.mjs` copies this file next to the built server, which is why it imports
 * files that are not in this folder. Vercel never loads it.
 */
import { env as settings } from "cloudflare:workers";
import app from "./index.mjs";
import { runScheduled } from "./cron.mjs";
import { isVideo, partOf } from "./parts.mjs";
import layout from "./layout.wasm";
import resvg from "./resvg.wasm";

async function readSlip(image) {
  const response = await settings.SLIPS.fetch("https://slips/", { method: "POST", body: image });
  if (!response.ok) throw new Error(`slip reader ${response.status}: ${await response.text()}`);
  return response.text();
}

globalThis.__PUNTR_HOST__ = { layout, resvg, readSlip };

export default {
  fetch: async (request, env, ctx) =>
    isVideo(request.url)
      ? partOf(await env.ASSETS.fetch(request), request.headers.get("range"))
      : app.fetch(request, env, ctx),
  scheduled: (controller, env, ctx) => {
    ctx.waitUntil(runScheduled(controller.cron, env, (request) => app.fetch(request, env, ctx)));
  },
};
