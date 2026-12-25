// Puts Puntr's Cloudflare entry, its job list and the three WebAssembly programs next to the built server. Runs after
// the build in `bun run build:cloudflare`; the Vercel build never runs it.
import { copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const server = join(root, ".output", "server");
if (!existsSync(join(server, "index.mjs"))) {
  throw new Error("No Cloudflare server in .output/server. Run this through `bun run build:cloudflare`.");
}
const files = [
  ["cloudflare/worker.mjs", "worker.mjs"],
  ["cloudflare/cron.mjs", "cron.mjs"],
  ["node_modules/satori/layout.wasm", "layout.wasm"],
  ["public/og-assets/resvg.wasm", "resvg.wasm"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm", "tesseract.wasm"],
];
for (const [from, to] of files) copyFileSync(join(root, from), join(server, to));
console.info("[Cloudflare] entry, jobs and WebAssembly added to .output/server");
