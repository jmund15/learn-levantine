import { useEffect, useMemo, useState } from "react";
import { AudioButtons, Arabic, Line, PhraseCard } from "./components.jsx";
import { allItems, categories, categoryById, fold, grammar, itemByKey, sounds } from "./data.js";
import { useFavorites } from "./store.js";

export function Home() {
  const { favs } = useFavorites();
  return (
    <div>
      <section className="hero">
        <h1>
          Speak Syrian Arabic <Arabic>شو الأخبار؟</Arabic>
        </h1>
        <p>
          Everyday spoken Damascene (Shāmi) for travelers. Listening and speaking first: every phrase has normal
          and slow audio. Tap <b>+</b> on a phrase for replies, other forms and a word-by-word breakdown.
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

      <h2 className="section-title">Topics</h2>
      <div className="grid">
        {categories.map((c) => {
          const n = c.sections.reduce((s, sec) => s + sec.items.length, 0);
          return (
            <a key={c.id} className="tile" href={`#/c/${c.id}`} data-testid="category-tile">
              <span className="tile-icon">{c.icon}</span>
              <span className="tile-title">{c.title}</span>
              <span className="tile-blurb">{c.blurb}</span>
              <span className="tile-count">{n} phrases</span>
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

export function Category({ id }) {
  const cat = categoryById.get(id);
  if (!cat) return <NotFound />;
  const idx = categories.indexOf(cat);
  const next = categories[idx + 1];
  return (
    <div>
      <h1 className="page-title">
        <span>{cat.icon}</span> {cat.title}
      </h1>
      <p className="intro">{cat.intro}</p>
      <Tips tips={cat.tips} />
      <div className="page-actions">
        <a className="btn small" href={`#/practice/${cat.id}`}>
          🗣️ Speak practice
        </a>
        <a className="btn small" href={`#/quiz/listen/${cat.id}`}>
          🎧 Listening quiz
        </a>
      </div>
      {cat.sections.map((s) => (
        <section key={s.title} className="phrase-section">
          <h2 className="section-title">{s.title}</h2>
          {s.note && <p className="section-note">{s.note}</p>}
          {s.items.map((it) => (
            <PhraseCard key={it.id} item={itemByKey.get(`${cat.id}/${it.id}`)} />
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
  const { about, shifts, lengthStress, symbols, compare } = sounds;
  return (
    <div>
      <h1 className="page-title">👂 {sounds.title}</h1>
      <p className="intro">{sounds.intro}</p>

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
  return (
    <div>
      <h1 className="page-title">★ Favorites</h1>
      {items.length === 0 ? (
        <p className="intro">Nothing saved yet. Tap ☆ on any phrase to keep it here for quick review.</p>
      ) : (
        <>
          <div className="page-actions">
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
