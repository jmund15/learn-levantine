import { useEffect, useMemo, useState } from "react";
import { playSequence, stopAll, usePlayer } from "./audio.js";
import { AudioButtons, Arabic, Line, PhraseCard } from "./components.jsx";
import { allItems, categories, categoryById, fold, grammar, itemByKey, sounds, uniqueItems } from "./data.js";
import {
  audioCacheCount,
  canInstall,
  downloadAllAudio,
  offlineSupported,
  onInstallChange,
  promptInstall,
} from "./offline.js";
import { useAudioFlags, useFavorites, useLearned, useSettings, useStored } from "./store.js";

const isWide = () => typeof window !== "undefined" && window.matchMedia?.("(min-width: 761px)").matches;

function Progress({ done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <span className="progress" title={`${done} of ${total} learned`}>
      <span className="progress-bar" style={{ width: `${pct}%` }} />
    </span>
  );
}

function phraseOfTheDay() {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const pool = uniqueItems.filter((i) => i.translit.includes(" ") || i.replies);
  return pool[(day * 7919) % pool.length];
}

export function Home() {
  const { favs } = useFavorites();
  const { learned } = useLearned();
  const [lastTopic] = useStored("ll-last-topic", null);
  const today = phraseOfTheDay();
  const last = lastTopic && categoryById.get(lastTopic);
  return (
    <div>
      {last && (
        <a className="continue" href={`#/c/${last.id}`} data-testid="continue">
          <span className="tile-icon">{last.icon}</span>
          <span>
            <span className="muted small-text">Continue</span>
            <br />
            <b>{last.title}</b>
          </span>
          <span className="continue-arrow">→</span>
        </a>
      )}
      <section className="hero">
        <h1>
          Speak Syrian Arabic <Arabic>شو الأخبار؟</Arabic>
        </h1>
        <p>
          Everyday spoken Damascene (Shāmi) for travelers. Every phrase has normal 🔊 and slow 🐢 audio, and a
          “sounds like” spelling. Tap a phrase for replies, other forms, word by word, and to record yourself.
        </p>
        <div className="hero-actions">
          <a className="btn primary" href="#/c/start-here">
            Start here
          </a>
          <a className="btn" href="#/sounds">
            How it sounds
          </a>
          <a className="btn" href="#/practice">
            Speak practice
          </a>
          <a className="btn" href="#/quiz">
            Quiz
          </a>
        </div>
      </section>

      {today && (
        <section className="today">
          <h2 className="section-title">Phrase of the day</h2>
          <PhraseCard item={today} showCategory />
        </section>
      )}

      <h2 className="section-title">
        Topics <span className="muted small-text">· {learned.size} of {allItems.length} learned</span>
      </h2>
      <div className="grid">
        {categories.map((c) => {
          const items = c.sections.flatMap((s) => s.items);
          const done = items.filter((i) => learned.has(`${c.id}/${i.id}`)).length;
          return (
            <a key={c.id} className="tile" href={`#/c/${c.id}`} data-testid="category-tile">
              <span className="tile-icon">{c.icon}</span>
              <span className="tile-title">{c.title}</span>
              <span className="tile-blurb">{c.blurb}</span>
              <span className="tile-count">
                {done ? `${done}/${items.length} learned` : `${items.length} phrases`}
              </span>
              <Progress done={done} total={items.length} />
            </a>
          );
        })}
        <a className="tile alt" href="#/sounds">
          <span className="tile-icon">👂</span>
          <span className="tile-title">{sounds.title}</span>
          <span className="tile-blurb">Throat sounds, the four Syrian sound shifts, stress.</span>
        </a>
        <a className="tile alt" href="#/grammar">
          <span className="tile-icon">📐</span>
          <span className="tile-title">Grammar Notes</span>
          <span className="tile-blurb">{grammar.notes.length} short notes on how spoken Syrian works.</span>
        </a>
        <a className="tile alt" href="#/favorites">
          <span className="tile-icon">★</span>
          <span className="tile-title">Favorites</span>
          <span className="tile-blurb">{favs.length ? `${favs.length} saved` : "Star phrases to collect them here."}</span>
        </a>
      </div>
    </div>
  );
}

function Tips({ tips }) {
  if (!tips?.length) return null;
  return (
    <ul className="tips">
      {tips.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

/** Texts for "Play all": each phrase, then (optionally) its first reply. */
function sequenceFor(items, withReplies) {
  return items.flatMap((i) => (withReplies && i.replies?.[0]?.ar ? [i, i.replies[0]] : [i]));
}

function PlayAll({ items, label = "Play all", testid, album }) {
  const { sequencing } = usePlayer();
  const [settings] = useSettings();
  const [mine, setMine] = useState(false);
  useEffect(() => {
    if (!sequencing) setMine(false);
  }, [sequencing]);
  if (sequencing && mine) {
    return (
      <button type="button" className="btn small rec-on" onClick={stopAll} data-testid="stop-all">
        ⏹ Stop
      </button>
    );
  }
  return (
    <button
      type="button"
      className="btn small"
      data-testid={testid}
      onClick={() => {
        setMine(true);
        const seq = sequenceFor(items, settings.playReplies);
        playSequence(
          seq.map((x) => x.ar),
          { titles: seq.map((x) => (x.en ? `${x.translit} · ${x.en}` : x.translit)), album }
        );
      }}
    >
      ▶ {label}
    </button>
  );
}

export function Category({ id }) {
  const cat = categoryById.get(id);
  const { learned } = useLearned();
  const [, setLastTopic] = useStored("ll-last-topic", null);
  useEffect(() => () => stopAll(), [id]);
  useEffect(() => {
    if (cat) setLastTopic(cat.id);
  }, [cat, setLastTopic]);
  if (!cat) return <NotFound />;
  const idx = categories.indexOf(cat);
  const next = categories[idx + 1];
  const itemsOf = (s) => s.items.map((it) => itemByKey.get(`${cat.id}/${it.id}`));
  const all = cat.sections.flatMap(itemsOf);
  const done = all.filter((i) => learned.has(i.key)).length;
  return (
    <div>
      <h1 className="page-title">
        <span>{cat.icon}</span> {cat.title}
      </h1>
      <details className="about" open={isWide()}>
        <summary>About this topic{cat.tips?.length ? " · tips" : ""}</summary>
        <p className="intro">{cat.intro}</p>
        <Tips tips={cat.tips} />
      </details>
      <div className="page-actions topic-actions">
        <PlayAll items={all} label="Listen to all" testid="play-all" album={cat.title} />
        <a className="btn small" href={`#/practice/${cat.id}`}>
          🗣️ Speak practice
        </a>
        <a className="btn small" href={`#/quiz/listen/${cat.id}`}>
          🎧 Listening quiz
        </a>
        <span className="muted small-text progress-label">
          {done}/{all.length} learned <Progress done={done} total={all.length} />
        </span>
      </div>
      {cat.sections.length > 2 && (
        <nav className="toc" aria-label="Sections">
          {cat.sections.map((s, i) => (
            <button
              type="button"
              key={s.title}
              onClick={() => document.getElementById(`sec-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              {s.title}
            </button>
          ))}
        </nav>
      )}
      {cat.sections.map((s, i) => (
        <section key={s.title} id={`sec-${i}`} className="phrase-section">
          <div className="section-head">
            <h2 className="section-title">{s.title}</h2>
            <PlayAll items={itemsOf(s)} label="Play section" album={cat.title} />
          </div>
          {s.note && <p className="section-note">{s.note}</p>}
          {itemsOf(s).map((it) => (
            <PhraseCard key={it.key} item={it} />
          ))}
        </section>
      ))}
      {next && (
        <a className="next-link" href={`#/c/${next.id}`}>
          Next: {next.icon} {next.title} →
        </a>
      )}
    </div>
  );
}

export function Sounds() {
  const { about, shifts, lengthStress, symbols, compare, phoneticKey } = sounds;
  return (
    <div>
      <h1 className="page-title">👂 {sounds.title}</h1>
      <p className="intro">{sounds.intro}</p>

      <section className="panel" id="phonetic-key">
        <h2>{phoneticKey.title}</h2>
        {phoneticKey.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>

      <section className="panel">
        <h2>{about.title}</h2>
        {about.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>

      <h2 className="section-title">Sounds English doesn't have</h2>
      <div className="symbol-grid">
        {symbols.map((s) => (
          <section key={s.symbol} className="panel symbol">
            <div className="symbol-head">
              <span className="symbol-char">{s.symbol}</span>
              <span className="symbol-name">{s.name}</span>
            </div>
            <p>{s.how}</p>
            {s.examples.map((e) => (
              <Line key={e.translit} {...e} />
            ))}
          </section>
        ))}
      </div>

      <h2 className="section-title">The four Syrian sound shifts</h2>
      {shifts.map((s) => (
        <section key={s.title} className="panel">
          <h3>{s.title}</h3>
          <p>{s.body}</p>
          {s.examples.map((e) => (
            <Line key={e.translit} {...e} label={e.contrast ? "contrast" : undefined} />
          ))}
        </section>
      ))}

      <section className="panel">
        <h2>{lengthStress.title}</h2>
        {lengthStress.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {lengthStress.examples.map((e) => (
          <Line key={e.translit} {...e} />
        ))}
      </section>

      <section className="panel">
        <h2>{compare.title}</h2>
        <p>{compare.intro}</p>
        <div className="table-wrap">
          <table className="compare">
            <thead>
              <tr>
                <th>Meaning</th>
                {compare.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compare.rows.map((r) => (
                <tr key={r.en}>
                  <td>{r.en}</td>
                  <td className="say">
                    <AudioButtons ar={r.ar} small /> <b className="translit">{r.translit}</b>
                    {r.local && <div className="muted">{r.local}</div>}
                  </td>
                  <td>{r.south}</td>
                  <td className="muted">{r.avoid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function Grammar({ focus }) {
  useEffect(() => {
    if (focus) document.getElementById(`g-${focus}`)?.scrollIntoView({ block: "start" });
  }, [focus]);
  return (
    <div>
      <h1 className="page-title">📐 Grammar Notes</h1>
      <p className="intro">{grammar.intro}</p>
      <nav className="toc">
        {grammar.notes.map((g) => (
          <a key={g.id} href={`#/grammar/${g.id}`}>
            {g.title}
          </a>
        ))}
      </nav>
      {grammar.notes.map((g) => {
        const used = allItems.filter((i) => i.grammar?.includes(g.id));
        return (
          <section key={g.id} id={`g-${g.id}`} className={"panel grammar" + (focus === g.id ? " focus" : "")}>
            <h2>{g.title}</h2>
            <p className="summary">{g.summary}</p>
            {g.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {g.examples.map((e, i) => (
              <Line key={i} {...e} />
            ))}
            {used.length > 0 && (
              <details className="used-in">
                <summary>Phrases using this ({used.length})</summary>
                {used.map((i) => (
                  <a key={i.key} href={`#/c/${i.cat}`} className="used-link">
                    {i.translit} <span className="muted">— {i.en}</span>
                  </a>
                ))}
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function Favorites() {
  const { favs } = useFavorites();
  const items = favs.map((k) => itemByKey.get(k)).filter(Boolean);
  useEffect(() => () => stopAll(), []);
  return (
    <div>
      <h1 className="page-title">★ Favorites</h1>
      {items.length === 0 ? (
        <p className="intro">Nothing saved yet. Tap ☆ on any phrase to keep it here for quick review.</p>
      ) : (
        <>
          <div className="page-actions">
            <PlayAll items={items} label="Listen to all" />
            <a className="btn small" href="#/practice/favorites">
              🗣️ Practice favorites
            </a>
          </div>
          {items.map((i) => (
            <PhraseCard key={i.key} item={i} showCategory />
          ))}
        </>
      )}
    </div>
  );
}

export function Search() {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const f = fold(q.trim());
    if (f.length < 2) return [];
    return allItems.filter(
      (i) =>
        fold(i.translit).includes(f) ||
        i.en.toLowerCase().includes(f) ||
        i.ar.includes(q.trim()) ||
        i.alt?.some((a) => fold(a.translit).includes(f))
    );
  }, [q]);
  return (
    <div>
      <h1 className="page-title">🔍 Search</h1>
      <input
        className="search"
        autoFocus
        type="search"
        placeholder="English, transliteration (addesh, marhaba…) or Arabic"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {q.trim().length >= 2 && <p className="muted">{results.length} found</p>}
      {results.slice(0, 80).map((i) => (
        <PhraseCard key={i.key} item={i} showCategory />
      ))}
    </div>
  );
}

function OfflinePanel() {
  const [cached, setCached] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    audioCacheCount().then(setCached);
  }, []);
  if (!offlineSupported()) {
    return <p className="muted">Offline mode isn't available in this browser.</p>;
  }
  const run = async () => {
    setError(null);
    try {
      await downloadAllAudio((done, total) => setProgress({ done, total }));
      setCached(await audioCacheCount());
    } catch (e) {
      setError(String(e?.message || e));
    }
    setProgress(null);
  };
  return (
    <div>
      <p>
        Pages you open are kept for offline use automatically. To hear every phrase without a connection, download
        all audio (about 25 MB) while you're on Wi-Fi.
      </p>
      <div className="page-actions">
        <button type="button" className="btn primary" onClick={run} disabled={!!progress} data-testid="download-audio">
          {progress ? `Downloading… ${progress.done}/${progress.total}` : "⬇ Download all audio"}
        </button>
        {cached != null && (
          <span className="muted small-text" data-testid="cached-count">
            {cached} audio files saved on this device
          </span>
        )}
      </div>
      {error && <p className="bad-text">Download stopped: {error}</p>}
    </div>
  );
}

export function Settings() {
  const [settings, update] = useSettings();
  const { learned, reset } = useLearned();
  const toggle = (key, label, hint) => (
    <label className="setting">
      <input type="checkbox" checked={!!settings[key]} onChange={(e) => update({ [key]: e.target.checked })} />
      <span>
        <b>{label}</b>
        {hint && <span className="muted"> — {hint}</span>}
      </span>
    </label>
  );
  return (
    <div>
      <h1 className="page-title">⚙️ Settings</h1>

      <section className="panel">
        <h2>Appearance</h2>
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {[
            ["auto", "🖥️ Auto"],
            ["light", "☀️ Light"],
            ["dark", "🌙 Dark"],
          ].map(([v, l]) => (
            <button
              type="button"
              key={v}
              role="radio"
              aria-checked={settings.theme === v}
              className={settings.theme === v ? "on" : ""}
              onClick={() => update({ theme: v })}
              data-testid={`theme-${v}`}
            >
              {l}
            </button>
          ))}
        </div>
        {toggle("showArabic", "Show Arabic script", "next to the transliteration")}
        {toggle("showPhonetic", "Show “sounds like” spelling", "MAR-ha-ba: plain letters, stressed syllable in capitals")}
      </section>

      <section className="panel">
        <h2>Learning</h2>
        {toggle("hideEnglish", "Hide meanings", "test yourself; tap a blurred meaning to reveal it")}
        {toggle("playReplies", "Include replies in “Listen to all”", "hear each greeting followed by its answer")}
        {toggle("haptics", "Vibrate on quiz answers", "on phones that support it")}
        <p className="muted">
          {learned.size} phrases marked learned.{" "}
          {learned.size > 0 && (
            <button
              type="button"
              className="linklike"
              onClick={() => window.confirm("Reset all learning progress?") && reset()}
            >
              Reset progress
            </button>
          )}
        </p>
      </section>

      <section className="panel">
        <h2>Offline &amp; install</h2>
        <InstallButton />
        <OfflinePanel />
      </section>

      <section className="panel">
        <h2>Audio problems</h2>
        <AudioFlags />
      </section>

      <section className="panel desktop-only">
        <h2>Keyboard shortcuts</h2>
        <ul className="shortcuts">
          <li>
            <kbd>1</kbd>–<kbd>4</kbd> choose an answer in a quiz
          </li>
          <li>
            <kbd>Enter</kbd> next question / check a flashcard
          </li>
          <li>
            <kbd>Space</kbd> replay the audio
          </li>
          <li>
            In Speak practice: <kbd>1</kbd> again, <kbd>2</kbd> got it
          </li>
        </ul>
      </section>
    </div>
  );
}

function useCanInstall() {
  const [can, setCan] = useState(canInstall);
  useEffect(() => onInstallChange(setCan), []);
  return can;
}

function InstallButton() {
  const can = useCanInstall();
  if (!can) return null;
  return (
    <p>
      <button type="button" className="btn primary" onClick={promptInstall} data-testid="install">
        📲 Install the app
      </button>{" "}
      <span className="muted small-text">Opens full screen from your home screen.</span>
    </p>
  );
}

function AudioFlags() {
  const { flags, toggle, clear } = useAudioFlags();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const lines = flags.map((f) => `${f.translit} | ${f.ar} | ${f.en}`);
    const body = [`Learn Levantine: audio that sounds wrong (${flags.length})`, ...lines].join("\n");
    try {
      if (navigator.share) await navigator.share({ title: "Audio to fix", text: body });
      else {
        await navigator.clipboard.writeText(body);
        setCopied(true);
      }
    } catch {
      // share sheet dismissed
    }
  };
  return (
    <div data-testid="audio-flags">
      <p>
        The audio is a Syrian neural voice, not a recording of a person. If a clip sounds cut off or wrong, open the
        phrase and tap <b>🚩 Audio sounds wrong?</b>. It is listed here so you can send the list for fixing.
      </p>
      {flags.length === 0 ? (
        <p className="muted">Nothing reported.</p>
      ) : (
        <>
          <ul className="flag-list">
            {flags.map((f) => (
              <li key={f.ar}>
                <AudioButtons ar={f.ar} small /> <b className="translit">{f.translit}</b>{" "}
                <span className="muted">{f.en}</span>{" "}
                <button type="button" className="linklike" onClick={() => toggle(f)} aria-label="Remove">
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <div className="page-actions">
            <button type="button" className="btn primary" onClick={share}>
              {navigator.share ? "Share list" : copied ? "Copied ✓" : "Copy list"}
            </button>
            <button type="button" className="btn" onClick={() => window.confirm("Clear the list?") && clear()}>
              Clear
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const MORE = [
  { href: "#/sounds", icon: "👂", title: "How Syrian Sounds", blurb: "Throat sounds, the four sound shifts, stress." },
  { href: "#/grammar", icon: "📐", title: "Grammar Notes", blurb: "Short notes on how spoken Syrian works." },
  { href: "#/search", icon: "🔍", title: "Search", blurb: "Find any phrase in English or transliteration." },
  { href: "#/settings", icon: "⚙️", title: "Settings", blurb: "Theme, display, offline audio, audio reports." },
];

export function More() {
  return (
    <div>
      <h1 className="page-title">More</h1>
      <div className="more-list">
        {MORE.map((m) => (
          <a key={m.href} href={m.href} className="more-item" data-testid="more-item">
            <span className="tile-icon">{m.icon}</span>
            <span>
              <b>{m.title}</b>
              <br />
              <span className="muted small-text">{m.blurb}</span>
            </span>
            <span className="continue-arrow">›</span>
          </a>
        ))}
      </div>
      <InstallButton />
    </div>
  );
}

export function NotFound() {
  return (
    <div>
      <h1 className="page-title">Not found</h1>
      <p>
        <a href="#/">Back to topics</a>
      </p>
    </div>
  );
}
