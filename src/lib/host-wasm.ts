/**
 * WebAssembly programs that the host has already compiled. Cloudflare Workers only runs modules that were part of the
 * deploy, so `cloudflare/worker.mjs` puts them here. On Vercel and in tests this is empty, and the caller compiles its
 * own copy as before.
 */
export interface HostWasm {
  /** Draws the invite picture as PNG. */
  resvg?: WebAssembly.Module;
  /** Places the texts on the invite picture (satori). */
  layout?: WebAssembly.Module;
  /** Reads slip photos. */
  tesseract?: WebAssembly.Module;
}

export function hostWasm(): HostWasm {
  return (globalThis as { __PUNTR_WASM__?: HostWasm }).__PUNTR_WASM__ ?? {};
}
