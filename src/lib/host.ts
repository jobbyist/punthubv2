/**
 * What the host does for the app. Cloudflare Workers only runs WebAssembly that was part of the deploy, and reads slip
 * photos in a Worker of its own, so `cloudflare/worker.mjs` puts these here. On Vercel and in tests this is empty, and
 * the caller does the work itself.
 */
export interface Host {
  /** Draws the invite picture as PNG, ready compiled. */
  resvg?: WebAssembly.Module;
  /** Places the texts on the invite picture (satori), ready compiled. */
  layout?: WebAssembly.Module;
  /** Reads the text on a slip photo. */
  readSlip?: (image: Uint8Array) => Promise<string>;
}

export function host(): Host {
  return (globalThis as { __PUNTR_HOST__?: Host }).__PUNTR_HOST__ ?? {};
}
