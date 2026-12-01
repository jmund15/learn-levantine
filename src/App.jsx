import { Practice, Quiz } from "./quiz.jsx";
import { useRoute, useSettings } from "./store.js";
import { Category, Favorites, Grammar, Home, NotFound, Search, Sounds } from "./views.jsx";

const NAV = [
  { href: "#/", label: "Learn", icon: "📚", match: (r) => !r[0] || r[0] === "c" },
  { href: "#/sounds", label: "Sounds", icon: "👂", match: (r) => r[0] === "sounds" },
  { href: "#/grammar", label: "Grammar", icon: "📐", match: (r) => r[0] === "grammar" },
  { href: "#/practice", label: "Speak", icon: "🗣️", match: (r) => r[0] === "practice" },
  { href: "#/quiz", label: "Quiz", icon: "🎯", match: (r) => r[0] === "quiz" },
  { href: "#/favorites", label: "Saved", icon: "★", match: (r) => r[0] === "favorites" },
  { href: "#/search", label: "Search", icon: "🔍", match: (r) => r[0] === "search" },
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
    default:
      return <NotFound />;
  }
}

export default function App() {
  const route = useRoute();
  const [settings, setSettings] = useSettings();
  return (
    <>
      <header className="topbar">
        <a href="#/" className="brand">
          <span className="brand-ar" lang="ar">شامي</span> Learn Levantine
        </a>
        <label className="toggle" title="Show Arabic script next to the transliteration">
          <input
            type="checkbox"
            checked={settings.showArabic}
            onChange={(e) => setSettings({ ...settings, showArabic: e.target.checked })}
          />
          عربي
        </label>
      </header>
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <a key={n.href} href={n.href} className={n.match(route) ? "active" : ""} data-testid={`nav-${n.label}`}>
            <span className="nav-icon">{n.icon}</span>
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
