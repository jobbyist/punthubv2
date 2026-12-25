/**
 * The caller's address, as reported by the host that received the request. Used for PayFast's source check, so it
 * must be a header that the caller cannot set.
 *
 * - Cloudflare Workers: only `cf-connecting-ip`. Cloudflare always sets it, while `x-forwarded-for` can carry a value
 *   the caller sent.
 * - Vercel: `x-real-ip` / `x-forwarded-for`, which Vercel's edge overwrites. `cf-connecting-ip` is ignored there,
 *   because on Vercel anyone can send it.
 */
export function onCloudflare(): boolean {
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

export function clientIp(headers: Headers, cloudflare = onCloudflare()): string | null {
  if (cloudflare) return headers.get("cf-connecting-ip")?.trim() || null;
  return (
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    null
  );
}
