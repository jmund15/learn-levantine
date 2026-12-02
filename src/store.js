import { useCallback, useEffect, useMemo, useState } from "react";
import { resolveKey } from "./data.js";

export function readStored(key, fallback) {
  return read(key, fallback);
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** useState persisted to localStorage, shared across components through a custom event. */
export function useStored(key, fallback) {
  const [value, setValue] = useState(() => read(key, fallback));

  useEffect(() => {
    const sync = (e) => {
      if (e.detail === key || e.key === key) setValue(read(key, fallback));
    };
    window.addEventListener("ll-store", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("ll-store", sync);
      window.removeEventListener("storage", sync);
    };
    // fallback is a literal at each call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (next) => {
      const resolved = typeof next === "function" ? next(read(key, fallback)) : next;
      localStorage.setItem(key, JSON.stringify(resolved));
      setValue(resolved);
      window.dispatchEvent(new CustomEvent("ll-store", { detail: key }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key]
  );

  return [value, set];
}

export function useFavorites() {
  const [stored, setFavs] = useStored("ll-favorites", []);
  // Keys saved before round 4 were "category/id"; map them to the current ids.
  const favs = useMemo(() => [...new Set(stored.map(resolveKey).filter(Boolean))], [stored]);
  const toggle = useCallback(
    (key) =>
      setFavs((raw) => {
        const f = [...new Set(raw.map(resolveKey).filter(Boolean))];
        return f.includes(key) ? f.filter((k) => k !== key) : [...f, key];
      }),
    [setFavs]
  );
  return { favs, isFav: (key) => favs.includes(key), toggle };
}

export const DEFAULT_SETTINGS = {
  showArabic: true,
  hideEnglish: false, // self-test: meanings blurred until tapped
  theme: "auto", // auto | light | dark
  playReplies: true, // "Play all" also plays the first reply
  showPhonetic: true, // "sounds like" line: MAR-ha-ba
  haptics: true, // short vibration on quiz answers (phones)
  newPerDay: 10, // new cards Review introduces per day
  reviewDir: "say", // say: meaning → say it · hear: audio → meaning · mix
};

/** Read settings outside React (haptics, audio). */
export function readSettings() {
  return { ...DEFAULT_SETTINGS, ...read("ll-settings", {}) };
}

export function useSettings() {
  const [stored, setStored] = useStored("ll-settings", DEFAULT_SETTINGS);
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  const update = useCallback((patch) => setStored((s) => ({ ...DEFAULT_SETTINGS, ...s, ...patch })), [setStored]);
  return [settings, update];
}

/** Clips the learner reported as sounding wrong, to send back for fixing. Stored as {ar, translit, en}. */
export function useAudioFlags() {
  const [flags, setFlags] = useStored("ll-audio-flags", []);
  const isFlagged = (ar) => flags.some((f) => f.ar === ar);
  const toggle = useCallback(
    (entry) => setFlags((f) => (f.some((x) => x.ar === entry.ar) ? f.filter((x) => x.ar !== entry.ar) : [...f, entry])),
    [setFlags]
  );
  return { flags, isFlagged, toggle, clear: () => setFlags([]) };
}

/** Short vibration on phones that support it (respects the setting). */
export function buzz(pattern) {
  if (readSettings().haptics && navigator.vibrate) navigator.vibrate(pattern);
}

/** Minimal hash router: "#/c/greetings" → ["c", "greetings"]. */
export function useRoute() {
  const parse = () => window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
