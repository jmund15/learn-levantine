import { useEffect, useState } from "react";
import { Practice, Quiz } from "./quiz.jsx";
import { useRoute, useSettings } from "./store.js";
import { Category, Favorites, Grammar, Home, NotFound, Search, Settings, Sounds } from "./views.jsx";

const NAV = [
  { href: "#/", label: "Learn", icon: "📚", match: (r) => !r[0] || r[0] === "c" },
  { href: "#/sounds", label: "Sounds", icon: "👂", match: (r) => r[0] === "sounds" },
  { href: "#/grammar", label: "Grammar", icon: "📐", match: (r) => r[0] === "grammar" },
  { href: "#/practice", label: "Speak", icon: "🗣️", match: (r) => r[0] === "practice" },
  { href: "#/quiz", label: "Quiz", icon: "🎯", match: (r) => r[0] === "quiz" },
  { href: "#/favorites", label: "Saved", icon: "★", match: (r) => r[0] === "favorites" },
  { href: "#/search", label: "Search", icon: "🔍", match: (r) => r[0] === "search" },
  { href: "#/settings", label: "Settings", icon: "⚙️", match: (r) => r[0] === "settings" },
];

function View({ route }) {
  const [page, a, b] = route;
  switch (page) {
    case undefined:
      return <Home />;
    case "c":
      return <Category id={a} />;
    case "sounds":
      return <Sounds />;
    case "grammar":
      return <Grammar focus={a} />;
    case "quiz":
      return <Quiz mode={a} scope={b} />;
    case "practice":
      return <Practice scope={a} />;
    case "favorites":
      return <Favorites />;
    case "search":
      return <Search />;
    case "settings":
      return <Settings />;
    default:
      return <NotFound />;
  }
}

const systemDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches;

function useTheme(theme) {
  const [sysDark, setSysDark] = useState(systemDark);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const on = () => setSysDark(mq.matches);
    mq?.addEventListener("change", on);
    return () => mq?.removeEventListener("change", on);
  }, []);
  const dark = theme === "dark" || (theme === "auto" && sysDark);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") delete root.dataset.theme;
    else root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1b1815" : "#2f6b4f");
  }, [theme, dark]);
  return dark;
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return online;
}

export default function App() {
  const route = useRoute();
  const [settings, update] = useSettings();
  const dark = useTheme(settings.theme);
  const online = useOnline();
  return (
    <>
      <header className="topbar">
        <a href="#/" className="brand">
          <span className="brand-ar" lang="ar">
            شامي
          </span>{" "}
          Learn Levantine
        </a>
        <div className="top-actions">
          {!online && (
            <span className="offline-badge" title="You're offline. Saved pages and audio still work.">
              Offline
            </span>
          )}
          <label className="toggle" title="Show Arabic script next to the transliteration">
            <input
              type="checkbox"
              checked={settings.showArabic}
              onChange={(e) => update({ showArabic: e.target.checked })}
            />
            عربي
          </label>
          <button
            type="button"
            className="icon-btn"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            data-testid="theme-toggle"
            onClick={() => update({ theme: dark ? "light" : "dark" })}
          >
            {dark ? "☀️" : "🌙"}
          </button>
        </div>
      </header>
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <a
            key={n.href}
            href={n.href}
            className={n.match(route) ? "active" : ""}
            data-testid={`nav-${n.label}`}
            aria-label={n.label}
          >
            <span className="nav-icon" aria-hidden="true">
              {n.icon}
            </span>
            <span className="nav-label">{n.label}</span>
          </a>
        ))}
      </nav>
      <main className="main">
        <View route={route} />
      </main>
      <footer className="footer">
        Damascene Syrian Arabic (Shāmi) · audio by Microsoft neural TTS (ar-SY) · for travelers, not a substitute for
        current travel advice.
      </footer>
    </>
  );
}
