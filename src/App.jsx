import { useEffect, useState } from "react";
import { stopAll, usePlayer } from "./audio.js";
import { allItems, translitByAr } from "./data.js";
import { Quiz, Review } from "./quiz.jsx";
import { deckStats, useSrs } from "./srs.js";
import { useRoute, useSettings } from "./store.js";
import { Category, Culture, Essentials, Favorites, Grammar, Home, More, NotFound, Search, Settings, Sounds } from "./views.jsx";

// Phones show the "primary" tabs in a bottom bar plus "More"; wide screens show every tab at the top.
const MORE_PAGES = ["culture", "sounds", "grammar", "search", "settings", "more"];
const NAV = [
  { href: "#/", label: "Learn", icon: "📚", primary: true, match: (r) => !r[0] || r[0] === "c" || r[0] === "essentials" },
  { href: "#/review", label: "Review", icon: "🧠", primary: true, badge: true, match: (r) => r[0] === "review" || r[0] === "practice" },
  { href: "#/quiz", label: "Quiz", icon: "🎯", primary: true, match: (r) => r[0] === "quiz" },
  { href: "#/favorites", label: "Saved", icon: "★", primary: true, match: (r) => r[0] === "favorites" },
  { href: "#/culture", label: "Culture", icon: "🤝", match: (r) => r[0] === "culture" },
  { href: "#/sounds", label: "Sounds", icon: "👂", match: (r) => r[0] === "sounds" },
  { href: "#/grammar", label: "Grammar", icon: "📐", match: (r) => r[0] === "grammar" },
  { href: "#/search", label: "Search", icon: "🔍", match: (r) => r[0] === "search" },
  { href: "#/settings", label: "Settings", icon: "⚙️", match: (r) => r[0] === "settings" },
  { href: "#/more", label: "More", icon: "☰", phoneOnly: true, match: (r) => MORE_PAGES.includes(r[0]) },
];

function View({ route }) {
  const [page, a, b] = route;
  switch (page) {
    case undefined:
      return <Home />;
    case "c":
      return <Category id={a} focus={b} />;
    case "essentials":
      return <Essentials />;
    case "culture":
      return <Culture focus={a} />;
    case "sounds":
      return <Sounds />;
    case "grammar":
      return <Grammar focus={a} />;
    case "quiz":
      return <Quiz mode={a} scope={b} />;
    case "review":
    case "practice": // old links
      return <Review scope={a} />;
    case "favorites":
      return <Favorites />;
    case "search":
      return <Search />;
    case "settings":
      return <Settings />;
    case "more":
      return <More />;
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

/** Floating bar while "Listen to all" runs, so it can be stopped from anywhere on a long page. */
function NowPlaying() {
  const { playingText, sequencing } = usePlayer();
  if (!sequencing) return null;
  return (
    <div className="now-playing" role="status" data-testid="now-playing">
      <span className="np-dot" aria-hidden="true" />
      <span className="np-text">{(playingText && translitByAr.get(playingText)) || "Listening…"}</span>
      <button type="button" className="btn small rec-on" onClick={stopAll} data-testid="np-stop">
        ⏹ Stop
      </button>
    </div>
  );
}

/** Cards waiting in Review (due + learning), shown on the Review tab. */
function DueBadge() {
  const { cards } = useSrs();
  const st = deckStats(allItems, cards);
  const n = st.due + st.learning;
  if (!n) return null;
  return (
    <span className="badge" data-testid="due-badge">
      {n > 99 ? "99+" : n}
    </span>
  );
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
          <a href="#/search" className="icon-btn phone-only" aria-label="Search" title="Search" data-testid="header-search">
            🔍
          </a>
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
            className={[n.match(route) ? "active" : "", n.primary ? "" : n.phoneOnly ? "phone-only" : "secondary"]
              .filter(Boolean)
              .join(" ")}
            data-testid={`nav-${n.label}`}
            aria-label={n.label}
          >
            <span className="nav-icon" aria-hidden="true">
              {n.icon}
              {n.badge && <DueBadge />}
            </span>
            <span className="nav-label">{n.label}</span>
          </a>
        ))}
      </nav>
      <main className="main">
        <View route={route} />
      </main>
      <NowPlaying />
      <footer className="footer">
        Damascene Syrian Arabic (Shāmi) · audio by Microsoft neural TTS (ar-SY) · for travelers, not a substitute for
        current travel advice.
      </footer>
    </>
  );
}
