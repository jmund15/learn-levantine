import { useCallback, useEffect, useState } from "react";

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
  const [favs, setFavs] = useStored("ll-favorites", []);
  const toggle = useCallback(
    (key) => setFavs((f) => (f.includes(key) ? f.filter((k) => k !== key) : [...f, key])),
    [setFavs]
  );
  return { favs, isFav: (key) => favs.includes(key), toggle };
}

export function useSettings() {
  return useStored("ll-settings", { showArabic: true });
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
