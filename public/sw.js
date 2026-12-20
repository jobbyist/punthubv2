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
    url.pathname.startsWith("/realtime/")
  )
    return;
  if (request.mode === "navigate") {
    // Network first, but a stalled connection must not leave an installed app on a blank screen: after
    // NAVIGATION_TIMEOUT_MS the branded offline page (with a retry link) is shown instead.
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("navigation timeout")), NAVIGATION_TIMEOUT_MS),
    );
    event.respondWith(
      Promise.race([fetch(request), timeout])
        .then(async (response) => {
          // A gateway failure (e.g. 502/503/522) is still a fulfilled fetch promise.
          // Treat server-side failures like an unavailable network so an installed PWA
          // can show its precached recovery screen instead of a blank proxy error page.
          if (response.status >= 500) {
            return (
              (await caches.match(OFFLINE_URL)) ||
              response
            );
          }
          return response;
        })
        .catch(
          async () =>
            (await caches.match(OFFLINE_URL)) ||
            new Response(
              "<!doctype html><html lang='en'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Puntr offline</title><body style='margin:0;background:#000;color:#fff;font:16px sans-serif;display:grid;min-height:100vh;place-items:center;text-align:center'><main><h1>You're offline.</h1><p>Reconnect to refresh live sports information.</p><a style='color:#4ade80' href='/'>Try again</a></main></body></html>",
              { headers: { "Content-Type": "text/html; charset=utf-8" } },
            ),
        ),
    );
    return;
  }
  const isStaticAsset =
    url.pathname.startsWith("/assets/") ||
    /\.(?:png|jpg|jpeg|webp|svg|woff2?|ttf|ico)$/.test(url.pathname) ||
    url.pathname === "/manifest.webmanifest";
  if (!isStaticAsset) return;
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && (response.type === "basic" || response.type === "cors")) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Puntr", body: event.data?.text() || "You have a new update." };
  }
  const title = typeof payload.title === "string" ? payload.title.slice(0, 120) : "Puntr";
  const body =
    typeof payload.body === "string"
      ? payload.body.slice(0, 220)
      : "There's a new update waiting for you.";
  const rawUrl = typeof payload.url === "string" ? payload.url : "/discover";
  let targetUrl = "/discover";
  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (
      parsed.origin === self.location.origin &&
      !parsed.pathname.startsWith("/auth/") &&
      !parsed.pathname.startsWith("/admin/")
    ) {
      targetUrl = parsed.pathname + parsed.search + parsed.hash;
    }
  } catch {
    // Keep the safe Predictions fallback.
  }
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/brand/icon-192.png",
      badge: "/puntr-icon-192.png",
      tag: typeof payload.tag === "string" ? payload.tag.slice(0, 100) : "puntr-update",
      data: { url: targetUrl },
      renotify: false,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url;
  let targetUrl = new URL("/discover", self.location.origin).href;
  try {
    const parsed = new URL(typeof rawUrl === "string" ? rawUrl : "/discover", self.location.origin);
    if (
      parsed.origin === self.location.origin &&
      !parsed.pathname.startsWith("/auth/") &&
      !parsed.pathname.startsWith("/admin/")
    ) {
      targetUrl = parsed.href;
    }
  } catch {
    // Keep the safe Predictions fallback.
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if ("focus" in client) {
          await client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })(),
  );
});
