import { useEffect, useMemo, useState } from "react";
import { playSequence, stopAll, usePlayer } from "./audio.js";
import { AudioButtons, Arabic, EntryLink, Line, PhraseCard } from "./components.jsx";
import {
  allItems,
  categories,
  categoryById,
  coreItems,
  culture,
  fold,
  grammar,
  grammarById,
  itemByKey,
  itemHref,
  norms,
  sounds,
} from "./data.js";
import { deckStats, useSrs } from "./srs.js";
import {
  audioCacheCount,
  canInstall,
  downloadAllAudio,
  offlineSupported,
  onInstallChange,
  promptInstall,
} from "./offline.js";
import { useAudioFlags, useFavorites, useSettings, useStored } from "./store.js";

const isWide = () => typeof window !== "undefined" && window.matchMedia?.("(min-width: 761px)").matches;

function Progress({ value, title }) {
  return (
    <span className="progress" title={title}>
      <span className="progress-bar" style={{ width: `${Math.round(value * 100)}%` }} />
    </span>
  );
}

function phraseOfTheDay() {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const pool = allItems.filter((i) => i.translit.includes(" ") || i.replies);
  return pool[(day * 7919) % pool.length];
}

/** The daily review call to action: due + new counts, or "all caught up". */
function ReviewCta() {
  const { cards, day } = useSrs();
  const [settings] = useSettings();
  const stats = deckStats(allItems, cards);
  const newLeft = Math.min(stats.fresh, Math.max(0, settings.newPerDay + (day.extra || 0) - day.fresh));
  const waiting = stats.due + stats.learning;
  const started = Object.keys(cards).length;
  return (
    <a className="review-cta" href="#/review" data-testid="review-cta">
      <span className="tile-icon">🧠</span>
      <span className="review-cta-text">
        <b>{waiting + newLeft ? "Today's review" : "All caught up"}</b>
        <span className="muted small-text">
          {waiting + newLeft
            ? [waiting && `${waiting} to review`, newLeft && `${newLeft} new`].filter(Boolean).join(" · ")
            : `${started} phrases in your reviews. Come back later, or quiz yourself.`}
        </span>
      </span>
      <span className="continue-arrow">→</span>
    </a>
  );
}

export function Home() {
  const { favs } = useFavorites();
  const { cards } = useSrs();
  const [lastTopic] = useStored("ll-last-topic", null);
  const today = phraseOfTheDay();
  const last = lastTopic && categoryById.get(lastTopic);
  const started = Object.keys(cards).length;
  const coreStats = deckStats(coreItems, cards);
  return (
    <div>
      {started === 0 && (
        <section className="hero">
          <h1>
            Speak Syrian Arabic <Arabic>شو الأخبار؟</Arabic>
          </h1>
          <p>
            Everyday spoken Damascene (Shāmi). Every phrase has normal 🔊 and slow 🐢 audio and a “sounds like”
            spelling. Start with the {coreItems.length} essentials, then Review a few minutes a day: it brings each
            phrase back right before you would forget it.
          </p>
          <div className="hero-actions">
            <a className="btn primary" href="#/essentials" data-testid="start-essentials">
              ⭐ Start with the essentials
            </a>
            <a className="btn" href="#/sounds">
              👂 How it sounds
            </a>
            <a className="btn" href="#/culture">
              🤝 Customs &amp; etiquette
            </a>
          </div>
        </section>
      )}
      <ReviewCta />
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

      {today && (
        <section className="today">
          <h2 className="section-title">Phrase of the day</h2>
          <PhraseCard item={today} showCategory />
        </section>
      )}

      <h2 className="section-title">
        Topics{" "}
        <span className="muted small-text">
          · {started} of {allItems.length} started
        </span>
      </h2>
      <div className="grid">
        <a className="tile core" href="#/essentials" data-testid="essentials-tile">
          <span className="tile-icon">⭐</span>
          <span className="tile-title">Essentials</span>
          <span className="tile-blurb">The {coreItems.length} phrases that carry most street conversations.</span>
          <span className="tile-count">{coreItems.length - coreStats.fresh}/{coreItems.length} started</span>
          <Progress value={coreStats.mastery} title="Mastery" />
        </a>
        <a className="tile core" href="#/culture" data-testid="culture-tile">
          <span className="tile-icon">🤝</span>
          <span className="tile-title">Culture &amp; Etiquette</span>
          <span className="tile-blurb">How to greet, ask, thank, say sorry, be a guest.</span>
          <span className="tile-count">{norms.length} customs</span>
        </a>
        {categories.map((c) => {
          const items = allItems.filter((i) => i.cat === c.id);
          const st = deckStats(items, cards);
          const begun = items.length - st.fresh;
          return (
            <a key={c.id} className="tile" href={`#/c/${c.id}`} data-testid="category-tile">
              <span className="tile-icon">{c.icon}</span>
              <span className="tile-title">{c.title}</span>
              <span className="tile-blurb">{c.blurb}</span>
              <span className="tile-count">{begun ? `${begun}/${items.length} started` : `${items.length} phrases`}</span>
              <Progress value={st.mastery} title="Mastery" />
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

/** The essentials: every core entry, grouped by topic, without copying them anywhere. */
export function Essentials() {
  const { cards } = useSrs();
  useEffect(() => () => stopAll(), []);
  const st = deckStats(coreItems, cards);
  const groups = categories
    .map((c) => ({ c, items: coreItems.filter((i) => i.cat === c.id) }))
    .filter((g) => g.items.length);
  return (
    <div>
      <h1 className="page-title">⭐ Essentials</h1>
      <p className="intro">
        The {coreItems.length} phrases that carry most street conversations: greet, ask, thank, say you don&apos;t
        understand. Each one lives in its topic; this page gathers them. Review introduces these first.
      </p>
      <div className="page-actions topic-actions">
        <a className="btn small primary" href="#/review/core" data-testid="review-core">
          🧠 Review essentials
        </a>
        <PlayAll items={coreItems} label="Listen to all" testid="play-all" album="Essentials" />
        <a className="btn small" href="#/quiz/listen/core">
          🎧 Listening quiz
        </a>
        <span className="muted small-text progress-label">
          {coreItems.length - st.fresh}/{coreItems.length} started <Progress value={st.mastery} title="Mastery" />
        </span>
      </div>
      {groups.map(({ c, items }) => (
        <section key={c.id} className="phrase-section">
          <div className="section-head">
            <h2 className="section-title">
              {c.icon} {c.title}
            </h2>
          </div>
          {items.map((it) => (
            <PhraseCard key={it.key} item={it} />
          ))}
        </section>
      ))}
    </div>
  );
}

/** Culture & Etiquette: speaking norms and behavior norms, each linking to the phrases it mentions. */
export function Culture({ focus }) {
  useEffect(() => {
    if (focus) requestAnimationFrame(() => document.getElementById(`norm-${focus}`)?.scrollIntoView({ block: "start" }));
  }, [focus]);
  return (
    <div>
      <h1 className="page-title">🤝 {culture.title}</h1>
      <p className="intro">{culture.intro}</p>
      <nav className="toc" aria-label="Norms">
        {culture.groups.map((g) => (
          <button
            type="button"
            key={g.id}
            onClick={() => document.getElementById(`group-${g.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
          >
            {g.title}
          </button>
        ))}
      </nav>
      {culture.groups.map((g) => (
        <section key={g.id} id={`group-${g.id}`} className="phrase-section">
          <h2 className="section-title">{g.title}</h2>
          {g.norms.map((n) => (
            <Norm key={n.id} norm={n} focus={focus === n.id} />
          ))}
        </section>
      ))}
    </div>
  );
}

function Norm({ norm, focus }) {
  const items = (norm.phrases || []).map((id) => itemByKey.get(id)).filter(Boolean);
  return (
    <article id={`norm-${norm.id}`} className={"panel norm" + (focus ? " focus" : "")} data-testid="norm">
      <h3>{norm.title}</h3>
      {norm.body.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {(norm.do?.length > 0 || norm.dont?.length > 0) && (
        <ul className="dos">
          {norm.do?.map((d, i) => (
            <li key={"d" + i} className="do">
              {d}
            </li>
          ))}
          {norm.dont?.map((d, i) => (
            <li key={"n" + i} className="dont">
              {d}
            </li>
          ))}
        </ul>
      )}
      {items.length > 0 && (
        <details className="norm-phrases" open={focus || isWide()}>
          <summary>Phrases ({items.length})</summary>
          {items.map((i) => (
            <EntryLink key={i.key} item={i} />
          ))}
        </details>
      )}
      {norm.grammar?.length > 0 && (
        <div className="grammar-links">
          {norm.grammar.map((g) => (
            <a key={g} href={`#/grammar/${g}`} className="glink">
              {grammarById.get(g)?.title || g}
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

/** Culture norms that mention entries of a topic: shown in the topic's "About" panel. */
function TopicNorms({ items }) {
  const keys = new Set(items.map((i) => i.key));
  const list = norms.filter((n) => n.phrases?.some((id) => keys.has(id)));
  if (!list.length) return null;
  return (
    <div className="grammar-links topic-norms">
      {list.map((n) => (
        <a key={n.id} href={`#/culture/${n.id}`} className="glink culture-link">
          🤝 {n.title}
        </a>
      ))}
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

export function Category({ id, focus }) {
  const cat = categoryById.get(id);
  const { cards } = useSrs();
  const [, setLastTopic] = useStored("ll-last-topic", null);
  useEffect(() => () => stopAll(), [id]);
  useEffect(() => {
    if (cat) setLastTopic(cat.id);
  }, [cat, setLastTopic]);
  if (!cat) return <NotFound />;
  const idx = categories.indexOf(cat);
  const next = categories[idx + 1];
  const itemsOf = (s) => s.items.map((it) => itemByKey.get(it.id));
  const all = cat.sections.flatMap(itemsOf);
  const st = deckStats(all, cards);
  return (
    <div>
      <h1 className="page-title">
        <span>{cat.icon}</span> {cat.title}
      </h1>
      <details className="about" open={isWide()}>
        <summary>About this topic{cat.tips?.length ? " · tips" : ""}</summary>
        <p className="intro">{cat.intro}</p>
        <Tips tips={cat.tips} />
        <TopicNorms items={all} />
      </details>
      <div className="page-actions topic-actions">
        <PlayAll items={all} label="Listen to all" testid="play-all" album={cat.title} />
        <a className="btn small primary" href={`#/review/${cat.id}`} data-testid="review-topic">
          🧠 Review this topic
        </a>
        <a className="btn small" href={`#/quiz/listen/${cat.id}`}>
          🎧 Listening quiz
        </a>
        <span className="muted small-text progress-label">
          {all.length - st.fresh}/{all.length} started <Progress value={st.mastery} title="Mastery" />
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
            <PhraseCard key={it.key} item={it} focus={focus === it.key} />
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
                  <a key={i.key} href={itemHref(i)} className="used-link">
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
            <a className="btn small primary" href="#/review/favorites">
              🧠 Review favorites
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
        i.alt?.some((a) => fold(a.translit).includes(f) || a.en?.toLowerCase().includes(f) || a.ar.includes(q.trim()))
    );
  }, [q]);
  const normHits = useMemo(() => {
    const f = q.trim().toLowerCase();
    if (f.length < 3) return [];
    return norms.filter((n) => (n.title + " " + n.body.join(" ")).toLowerCase().includes(f));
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
      {normHits.length > 0 && (
        <div className="grammar-links search-norms">
          {normHits.map((n) => (
            <a key={n.id} href={`#/culture/${n.id}`} className="glink culture-link">
              🤝 {n.title}
            </a>
          ))}
        </div>
      )}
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
  const { cards, reset } = useSrs();
  const started = Object.keys(cards).length;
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
        {toggle("haptics", "Vibrate on answers", "on phones that support it")}
        <label className="setting">
          <span>
            <b>New phrases per day</b>
            <span className="muted"> — how many Review introduces each day</span>
          </span>
          <select
            className="scope"
            value={settings.newPerDay}
            onChange={(e) => update({ newPerDay: Number(e.target.value) })}
            data-testid="new-per-day"
          >
            {[5, 10, 15, 20, 30].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          {started} phrases in your reviews.{" "}
          {started > 0 && (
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
            In Review: <kbd>Space</kbd> show answer, <kbd>1</kbd>–<kbd>4</kbd> again / hard / good / easy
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
  { href: "#/culture", icon: "🤝", title: "Culture & Etiquette", blurb: "Greeting, asking, thanking, being a guest." },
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
