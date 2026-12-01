// Offline support for Learn Levantine.
// - Page navigations: network first, fall back to the cached page.
// - Built assets (hashed file names) and icons: cache first.
// - Audio: cache first; anything played online is kept for offline use.
const SHELL_CACHE = "ll-shell-v2";
const AUDIO_CACHE = "ll-audio-v2"; // must match src/offline.js. v2: voice changed to Laith (round 3)

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((c) => c.addAll(["./", "./manifest.webmanifest", "./icon.svg", "./icon-192.png"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL_CACHE, AUDIO_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put("./", res.clone());
    return res;
  } catch {
    return (await cache.match("./")) || Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  // Media elements send Range requests; always cache and serve the full file.
  const key = new Request(request.url);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(key);
  if (res.ok && res.status === 200) cache.put(key, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.includes("/audio/") && url.pathname.endsWith(".mp3")) {
    event.respondWith(cacheFirst(request, AUDIO_CACHE));
  } else if (url.pathname.includes("/assets/") || /\.(svg|webmanifest|png)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
});
