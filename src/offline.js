import { allAudioUrls } from "./audio.js";

// Must match AUDIO_CACHE in public/sw.js.
const AUDIO_CACHE = "ll-audio-v1";

export function offlineSupported() {
  return typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;
}

export function registerServiceWorker() {
  if (!offlineSupported() || !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

/** How many audio files are already cached on this device. */
export async function audioCacheCount() {
  if (!offlineSupported()) return 0;
  const cache = await caches.open(AUDIO_CACHE);
  return (await cache.keys()).length;
}

/** Fetch and cache every MP3. Calls onProgress(done, total). Skips files already cached. */
export async function downloadAllAudio(onProgress) {
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  const cache = await caches.open(AUDIO_CACHE);
  const urls = allAudioUrls().map((u) => new URL(u, window.location.href).href);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = urls.filter((u) => !have.has(u));
  let done = urls.length - todo.length;
  onProgress(done, urls.length);
  let failed = 0;
  const worker = async () => {
    while (todo.length) {
      const url = todo.pop();
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await cache.put(url, res);
      } catch {
        failed++;
      }
      onProgress(++done, urls.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (failed) throw new Error(`${failed} files failed; try again on a better connection`);
}
