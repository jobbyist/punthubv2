/* Puntr service worker. Cache static assets only; never cache private or live data. */
const CACHE_PREFIX = "puntr-pwa";
const BUILD_VERSION = "__PUNTR_BUILD_VERSION__";
const CACHE_VERSION = BUILD_VERSION;
const STATIC_CACHE = CACHE_PREFIX + "-static-" + CACHE_VERSION;
const OFFLINE_URL = "/offline.html";
const NAVIGATION_TIMEOUT_MS = 15000;
const PRECACHE = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/brand/icon-192.png",
  "/brand/icon-512.png",
  "/brand/puntr-wordmark.png",
  "/brand/puntr-wordmark-dark.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/functions/") ||
    url.pathname.startsWith("/rest/") ||
    url.pathname.startsWith("/storage/") ||
    url.pathname¶»§q«^