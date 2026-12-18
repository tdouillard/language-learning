/* Service worker: caches the app shell only (the page, built assets, kit scripts, icons).
   Never touches cross-origin requests (Supabase, Hub, model downloads), non-GET requests, /config.js or /auth/. */
const CACHE = "learnings-shell-v3";
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"];
const CACHEABLE_PREFIXES = ["/assets/", "/vendor/"];
const CACHEABLE_FILES = ["/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"];

/* The page that registers the worker loads its scripts before the worker controls it, so those requests never reach
   `fetch` below. Cache what index.html references now, or a first visit followed by going offline would not start. */
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  const html = await (await cache.match("/"))?.text();
  const assets = [...(html ?? "").matchAll(/(?:src|href)="(\/(?:assets|vendor)\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all(assets.map((url) => cache.add(url).catch(() => { /* one missing asset must not fail the install */ })));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, fallbackKey) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(fallbackKey, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(fallbackKey, { ignoreVary: true });
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/auth/") || url.pathname === "/config.js") return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, "/"));
  } else if (CACHEABLE_PREFIXES.some((p) => url.pathname.startsWith(p)) || CACHEABLE_FILES.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
