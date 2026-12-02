import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play } from "./audio.js";
import { AudioButtons, Arabic, Line, Mastery, Phonetic, Recorder } from "./components.jsx";
import { allItems, categories, categoryById, coreItems, fold, itemByKey, itemHref, shuffle } from "./data.js";
import { deckStats, fmtInterval, nextCard, nextDueAt, schedule, useSrs, weightedPick } from "./srs.js";
import { buzz, useFavorites, useSettings, useStored } from "./store.js";

const MODES = [
  { id: "listen", icon: "🎧", label: "Listening", desc: "Hear a phrase, pick its meaning." },
  { id: "meaning", icon: "🔄", label: "Say it", desc: "See the meaning, pick the Syrian phrase." },
  { id: "reply", icon: "↩️", label: "Reply", desc: "Hear a greeting or blessing, pick the right answer." },
  { id: "build", icon: "🧩", label: "Build it", desc: "Build the phrase from words, with a few decoys mixed in." },
  { id: "numbers", icon: "🔢", label: "Numbers", desc: "Hear a number, pick the digits." },
];

/** Entries for a deck/scope: "all", "core" (essentials), "favorites" or a topic id. */
function scopeItems(scope, favs = []) {
  if (!scope || scope === "all") return allItems;
  if (scope === "core") return coreItems;
  if (scope === "favorites") return favs.map((k) => itemByKey.get(k)).filter(Boolean);
  return allItems.filter((i) => i.cat === scope);
}

const isQuestion = (s) => /\?\s*$/.test(s);

/**
 * Wrong options that look like the right one: same section and topic first, same sentence type (question or not),
 * similar length. Random options from all over the app make the answer easy to spot.
 */
function distractors(answer, field, n = 3, pool = allItems) {
  const seen = new Set([fold(answer[field])]);
  const related = new Set([answer.key, ...(answer.see || []).map((s) => s.id)]);
  const scored = pool
    .filter((i) => !related.has(i.key) && i[field] != null)
    .map((i) => {
      let s = Math.random() * 2;
      if (i.cat === answer.cat) s += 1.5;
      if (i.cat === answer.cat && i.sectionIdx === answer.sectionIdx) s += 2.5;
      if (isQuestion(i.translit) === isQuestion(answer.translit)) s += 1.5;
      s -= Math.abs(String(i[field]).length - String(answer[field]).length) / 10;
      return { i, s };
    })
    .sort((a, b) => b.s - a.s);
  const out = [];
  for (const { i } of scored) {
    const f = fold(i[field]);
    if (seen.has(f)) continue;
    seen.add(f);
    out.push(i);
    if (out.length === n) break;
  }
  return out;
}

const clean = (w) => w.replace(/[?!.,،؟]/g, "").trim();

/** Build-it tiles: the phrase's words plus decoys (another form of the phrase first, then words from the topic). */
function buildTiles(item) {
  const target = item.breakdown.map((b, idx) => ({ translit: b.translit, ar: b.ar, en: b.en, idx }));
  const used = new Set(target.map((t) => fold(clean(t.translit))));
  const decoys = [];
  const add = (translit, ar) => {
    const t = clean(translit);
    const f = fold(t);
    if (!t || used.has(f)) return false;
    used.add(f);
    decoys.push({ translit: target[0].translit[0] === target[0].translit[0].toLowerCase() ? t.toLowerCase() : t, ar, idx: -1 - decoys.length });
    return true;
  };
  // A minimal pair from the entry's own forms (baddak → baddik, mnīḥ → mnīḥa) is the most useful decoy.
  for (const a of shuffle(item.alt || [])) {
    const words = a.translit.split(/\s+/).map(clean);
    const fresh = words.filter((w) => w && !used.has(fold(w)));
    if (fresh.length === 1 && add(fresh[0])) break;
  }
  const chips = (pool) => shuffle(pool.filter((i) => i !== item).flatMap((i) => i.breakdown || []));
  for (const c of [...chips(allItems.filter((i) => i.cat === item.cat)), ...chips(allItems)]) {
    if (decoys.length >= 3) break;
    add(c.translit, c.ar);
  }
  return { target, tiles: shuffle([...target, ...decoys]) };
}

function makeQuestion(mode, scope, cards) {
  const scoped = scopeItems(scope);
  if (mode === "listen" || mode === "meaning") {
    const pool = scoped.length >= 4 ? scoped : allItems;
    const field = mode === "listen" ? "en" : "translit";
    const answer = weightedPick(pool, cards);
    const wrong = distractors(answer, field);
    return {
      mode,
      item: answer,
      options: shuffle([answer, ...wrong]).map((o) => ({ key: o.key, label: o[field], ar: o.ar, correct: o === answer })),
    };
  }
  if (mode === "reply") {
    const withReplies = allItems.filter((i) => i.replies?.length);
    const scopedReplies = scoped.filter((i) => i.replies?.length);
    const item = weightedPick(scopedReplies.length ? scopedReplies : withReplies, cards);
    const right = item.replies[Math.floor(Math.random() * item.replies.length)];
    const own = new Set(item.replies.map((r) => fold(r.translit)));
    // Replies from the same topic first: they sound alike, so you have to know which one fits.
    const others = [
      ...shuffle(withReplies.filter((i) => i.cat === item.cat && i !== item).flatMap((i) => i.replies)),
      ...shuffle(withReplies.filter((i) => i.cat !== item.cat).flatMap((i) => i.replies)),
    ];
    const wrong = [];
    for (const r of others) {
      if (!own.has(fold(r.translit)) && !wrong.some((w) => fold(w.translit) === fold(r.translit))) wrong.push(r);
      if (wrong.length === 3) break;
    }
    return {
      mode,
      item,
      options: shuffle([right, ...wrong]).map((r) => ({ key: r.translit, label: r.translit, ar: r.ar, en: r.en, correct: r === right })),
    };
  }
  if (mode === "build") {
    const ok = (i) => i.breakdown && i.breakdown.length >= 2 && i.breakdown.length <= 6;
    let pool = scoped.filter(ok);
    if (pool.length < 2) pool = allItems.filter(ok);
    const item = weightedPick(pool, cards);
    return { mode, item, ...buildTiles(item) };
  }
  // numbers
  const nums = allItems.filter((i) => typeof i.value === "number");
  const item = weightedPick(nums, cards);
  const near = shuffle(nums.filter((n) => n !== item)).sort(
    (a, b) => Math.abs(Math.log(a.value / item.value)) - Math.abs(Math.log(b.value / item.value))
  );
  const wrong = shuffle(near.slice(0, 6)).slice(0, 3);
  return {
    mode,
    item,
    options: shuffle([item, ...wrong]).map((o) => ({ key: o.key, label: o.value.toLocaleString("en-US"), correct: o === item })),
  };
}

/** Global keydown handler whose logic can change every render. Ignores typing in form fields. */
function useKeys() {
  const handler = useRef(null);
  useEffect(() => {
    const on = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)) return;
      handler.current?.(e);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  return handler;
}

function ScopeSelect({ value, onChange, withFavorites, label = "Topic" }) {
  return (
    <select className="scope" value={value || "all"} aria-label={label} onChange={(e) => onChange(e.target.value)}>
      <option value="all">All topics</option>
      <option value="core">⭐ Essentials</option>
      {withFavorites && <option value="favorites">★ Favorites</option>}
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.title}
        </option>
      ))}
    </select>
  );
}

export function Quiz({ mode, scope }) {
  const [score, setScore] = useState({ right: 0, total: 0, streak: 0 });
  const [best, setBest] = useStored("ll-best-streak", 0);
  const { cards, quizResult } = useSrs();
  const [q, setQ] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [built, setBuilt] = useState([]);
  const [hint, setHint] = useState(false);
  const keys = useKeys();
  const feedbackRef = useRef(null);
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  useEffect(() => {
    if (chosen !== null) feedbackRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [chosen]);

  const next = useCallback(() => {
    const nq = makeQuestion(mode, scope, cardsRef.current);
    setQ(nq);
    setChosen(null);
    setBuilt([]);
    setHint(false);
    if (nq.mode === "listen" || nq.mode === "numbers" || nq.mode === "reply") play(nq.item.ar);
  }, [mode, scope]);

  useEffect(() => {
    if (mode) {
      setScore({ right: 0, total: 0, streak: 0 });
      next();
    }
  }, [mode, scope, next]);

  if (!mode || !MODES.some((m) => m.id === mode)) {
    return (
      <div>
        <h1 className="page-title">🎯 Quiz</h1>
        <p className="intro">
          Quick checks with real audio. Every answer feeds your reviews: a miss brings the phrase back into Review, and
          phrases that are due come up more often.
        </p>
        <div className="grid">
          {MODES.map((m) => (
            <a key={m.id} className="tile" href={`#/quiz/${m.id}`} data-testid="quiz-mode">
              <span className="tile-icon">{m.icon}</span>
              <span className="tile-title">{m.label}</span>
              <span className="tile-blurb">{m.desc}</span>
            </a>
          ))}
        </div>
      </div>
    );
  }
  if (!q) return null;

  const answered = chosen !== null;
  const record = (correct) => {
    buzz(correct ? 15 : [40, 60, 40]);
    quizResult(q.item.key, correct);
    const streak = correct ? score.streak + 1 : 0;
    setScore({ right: score.right + (correct ? 1 : 0), total: score.total + 1, streak });
    if (streak > best) setBest(streak);
  };
  const choose = (opt) => {
    if (answered) return;
    setChosen(opt.key);
    record(opt.correct);
    if (q.mode === "meaning") play(q.item.ar);
  };

  const meta = MODES.find((m) => m.id === mode);
  const sameWords = (a, b) => a.length === b.length && a.every((t, i) => fold(t.translit) === fold(b[i].translit));
  const buildRight = q.mode === "build" && answered && sameWords(built, q.target);
  const checkBuild = () => {
    if (answered || !built.length) return;
    setChosen("built");
    record(sameWords(built, q.target));
    play(q.item.ar);
  };
  const place = (t) => !answered && setBuilt((b) => [...b, t]);

  keys.current = (e) => {
    if (e.key === " ") {
      e.preventDefault();
      if (q.mode === "build" && !answered) setHint(true);
      play(q.item.ar);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (answered) next();
      else if (q.mode === "build") checkBuild();
    } else if (e.key === "Backspace" && q.mode === "build" && !answered) {
      setBuilt((b) => b.slice(0, -1));
    } else if (q.options && !answered && /^[1-9]$/.test(e.key)) {
      const opt = q.options[Number(e.key) - 1];
      if (opt) choose(opt);
    } else if (q.mode === "build" && !answered && /^[1-9]$/.test(e.key)) {
      const pool = q.tiles.filter((t) => !built.includes(t));
      const t = pool[Number(e.key) - 1];
      if (t) place(t);
    }
  };

  return (
    <div>
      <div className="quiz-top">
        <a href="#/quiz" className="back">
          ← Modes
        </a>
        <h1 className="page-title small">
          {meta.icon} {meta.label}
        </h1>
        {mode !== "numbers" && (
          <ScopeSelect value={scope} onChange={(v) => (window.location.hash = `#/quiz/${mode}/${v}`)} />
        )}
      </div>
      <div className="scorebar">
        <span>
          Score {score.right}/{score.total}
        </span>
        <span>Streak {score.streak}</span>
        <span>Best {best}</span>
      </div>

      <section className="panel quiz" data-testid="quiz-question">
        {(q.mode === "listen" || q.mode === "numbers") && (
          <div className="prompt">
            <button type="button" className="big-play" onClick={() => play(q.item.ar)} aria-label="Play again">
              🔊
            </button>
            <button type="button" className="big-play slow" onClick={() => play(q.item.ar, true)} aria-label="Play slowly">
              🐢
            </button>
            <p className="muted">What did you hear?</p>
          </div>
        )}
        {q.mode === "meaning" && (
          <div className="prompt">
            <p className="prompt-en">{q.item.en}</p>
            <p className="muted">How do you say it?</p>
          </div>
        )}
        {q.mode === "reply" && (
          <div className="prompt">
            <AudioButtons ar={q.item.ar} />
            <p className="prompt-say">
              <span className="translit big">{q.item.translit}</span> <Arabic>{q.item.ar}</Arabic>
            </p>
            <p className="muted">{q.item.en}: what do you say back?</p>
          </div>
        )}
        {q.mode === "build" && (
          <div className="prompt">
            <p className="prompt-en">{q.item.en}</p>
            <p className="muted small-text">Some of the words don&apos;t belong.</p>
            <div className={"build-line" + (answered ? (buildRight ? " good" : " bad") : "")} data-testid="build-line">
              {built.length === 0 && <span className="muted">Tap words to build the phrase</span>}
              {built.map((t, i) => (
                <button
                  type="button"
                  key={i}
                  className="chip placed"
                  onClick={() => !answered && setBuilt((b) => b.filter((x) => x !== t))}
                >
                  {t.translit}
                </button>
              ))}
            </div>
            {!answered && (
              <div className="build-pool" data-testid="build-pool">
                {q.tiles
                  .filter((t) => !built.includes(t))
                  .map((t) => (
                    <button type="button" key={t.idx} className="chip" onClick={() => place(t)} data-testid="build-tile">
                      {t.translit}
                    </button>
                  ))}
              </div>
            )}
            {!answered && (
              <div className="build-actions">
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    setHint(true);
                    play(q.item.ar);
                  }}
                >
                  🔊 {hint ? "Hear it again" : "Hint: hear it"}
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={!built.length}
                  onClick={checkBuild}
                  data-testid="build-check"
                >
                  Check
                </button>
              </div>
            )}
          </div>
        )}

        {q.options && (
          <div className="options">
            {q.options.map((o, idx) => {
              let cls = "option";
              if (answered && o.correct) cls += " right";
              else if (answered && o.key === chosen) cls += " wrong";
              return (
                <button type="button" key={o.key} className={cls} onClick={() => choose(o)} data-testid="quiz-option">
                  <kbd className="opt-num">{idx + 1}</kbd>
                  <span className={q.mode === "listen" ? "" : "translit"}>{o.label}</span>
                  {q.mode !== "listen" && q.mode !== "numbers" && o.ar && <Arabic>{o.ar}</Arabic>}
                  {answered && o.en && <span className="option-en">{o.en}</span>}
                </button>
              );
            })}
          </div>
        )}

        {answered && (
          <div
            ref={feedbackRef}
            className={"feedback " + ((q.mode === "build" ? buildRight : q.options?.find((o) => o.key === chosen)?.correct) ? "good" : "bad")}
          >
            <div className="feedback-row">
              <AudioButtons ar={q.item.ar} small />
              <span className="translit">{q.item.translit}</span> <Arabic>{q.item.ar}</Arabic>
            </div>
            <Phonetic translit={q.item.translit} />
            <div>{q.item.en}</div>
            {q.mode === "build" && !buildRight && (
              <div className="build-answer">
                {q.target.map((t) => (
                  <span key={t.idx} className="chip">
                    <span className="translit">{t.translit}</span>
                    <span className="chip-en">{t.en}</span>
                  </span>
                ))}
              </div>
            )}
            <div className="feedback-actions">
              <span className="muted small-text">
                <Mastery card={cards[q.item.key]} label />{" "}
                <a href={itemHref(q.item)}>{categoryById.get(q.item.cat)?.title}</a>
              </span>
              <button type="button" className="btn primary" onClick={next} data-testid="quiz-next">
                Next →
              </button>
            </div>
          </div>
        )}
      </section>
      <p className="muted small-text kbd-hint">
        Keys: <kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>Space</kbd> replay · <kbd>Enter</kbd> check / next
      </p>
    </div>
  );
}

const GRADES = [
  { g: 0, label: "Again", cls: "again" },
  { g: 1, label: "Hard", cls: "hard" },
  { g: 2, label: "Good", cls: "good" },
  { g: 3, label: "Easy", cls: "easy" },
];

/**
 * Review: spaced-repetition flashcards. New entries are introduced first (everything shown, then a quick recall
 * a few minutes later); after that each card shows only the prompt, you answer in your head or out loud, tap to
 * check, and grade yourself. The grade sets when it comes back.
 */
export function Review({ scope }) {
  const [settings, update] = useSettings();
  const { favs } = useFavorites();
  const { cards, grade, day, bump } = useSrs();
  const keys = useKeys();
  const deck = useMemo(() => scopeItems(scope, favs), [scope, favs]);
  const newLeft = Math.max(0, settings.newPerDay + (day.extra || 0) - day.fresh);
  const [last, setLast] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [tick, setTick] = useState(0);
  const [session, setSession] = useState(0);

  // Learning steps are minutes long: re-check every 20 s so a card that comes due shows up.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 20_000);
    return () => clearInterval(t);
  }, []);

  const now = Date.now();
  const nxt = useMemo(
    () => nextCard(deck, cards, { newLeft, skip: last }, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deck, cards, newLeft, last, tick]
  );
  const stats = deckStats(deck, cards, now);
  const item = nxt?.item;
  const card = item && cards[item.key];
  const isNew = nxt?.kind === "new";
  const dir =
    settings.reviewDir === "mix" ? ((card?.reps || 0) % 2 ? "hear" : "say") : settings.reviewDir === "hear" ? "hear" : "say";
  const showAll = isNew || revealed;

  useEffect(() => {
    setRevealed(false);
    if (item && (isNew || dir === "hear")) play(item.ar);
    // When the card changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.key, session]);

  const reveal = () => {
    if (revealed || !item) return;
    setRevealed(true);
    if (dir === "say") play(item.ar);
  };
  const answer = (g) => {
    if (!item) return;
    buzz(g === 0 ? [30, 40, 30] : 12);
    grade(item.key, g);
    setLast(item.key);
    setSession((n) => n + 1);
  };

  keys.current = (e) => {
    if (!item) return;
    if (e.key === " ") {
      e.preventDefault();
      if (!showAll) reveal();
      else play(item.ar);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (isNew) answer(1);
      else if (!revealed) reveal();
      else answer(2);
    } else if (showAll && !isNew && /^[1-4]$/.test(e.key)) answer(Number(e.key) - 1);
    else if (isNew && e.key === "4") answer(3);
  };

  const preview = (g) => fmtInterval(schedule(card, g, now).due - now);
  const nextAt = nextDueAt(deck, cards);
  const moreNew = deck.some((i) => !cards[i.key]);

  return (
    <div>
      <div className="quiz-top">
        <h1 className="page-title small">🧠 Review</h1>
        <ScopeSelect
          value={scope}
          withFavorites
          label="Deck"
          onChange={(v) => (window.location.hash = `#/review/${v}`)}
        />
      </div>
      <div className="practice-opts">
        <div className="segmented" role="radiogroup" aria-label="Card direction">
          {[
            ["say", "Say it", "See the meaning, say the Syrian"],
            ["hear", "Hear it", "Hear the Syrian, recall the meaning"],
            ["mix", "Mix", "Alternate"],
          ].map(([v, l, t]) => (
            <button
              type="button"
              key={v}
              role="radio"
              title={t}
              aria-checked={settings.reviewDir === v}
              className={settings.reviewDir === v ? "on" : ""}
              onClick={() => update({ reviewDir: v })}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="scorebar review-counts" data-testid="review-counts">
        <span className="due-count">{stats.due} due</span>
        <span className="learn-count">{stats.learning} learning</span>
        <span className="new-count">
          {Math.min(newLeft, stats.fresh)} new today
        </span>
      </div>

      {!item ? (
        <section className="panel center" data-testid="review-done">
          {deck.length === 0 ? (
            <p>This deck is empty. Star some phrases first.</p>
          ) : (
            <>
              <p className="done-big">✓ All caught up</p>
              <p className="muted">
                {Number.isFinite(nextAt) && nextAt > now
                  ? `Next review in ${fmtInterval(nextAt - now)}.`
                  : "Nothing is due in this deck."}{" "}
                {day.reviews > 0 && `${day.reviews} reviews today.`}
              </p>
              <div className="page-actions center-actions">
                {moreNew && (
                  <button type="button" className="btn primary" onClick={() => bump("extra", 5)} data-testid="more-new">
                    Learn 5 more new
                  </button>
                )}
                <a className="btn" href="#/quiz">
                  Take a quiz
                </a>
              </div>
            </>
          )}
        </section>
      ) : (
        <section
          className={"panel flash" + (showAll ? " shown" : " hidden-side")}
          data-testid="flashcard"
          onClick={() => !showAll && reveal()}
        >
          <div className="flash-kind">
            {isNew ? (
              <span className="tag new-tag">New</span>
            ) : (
              <Mastery card={card} label />
            )}
            <span className="muted small-text">{item.catTitle}</span>
          </div>

          {!showAll && dir === "say" && (
            <div className="flash-front">
              <p className="prompt-en">{item.en}</p>
              <p className="muted">Say it in Syrian, out loud.</p>
            </div>
          )}
          {!showAll && dir === "hear" && (
            <div className="flash-front">
              <div className="prompt">
                <button
                  type="button"
                  className="big-play"
                  onClick={(e) => (e.stopPropagation(), play(item.ar))}
                  aria-label="Play again"
                >
                  🔊
                </button>
                <button
                  type="button"
                  className="big-play slow"
                  onClick={(e) => (e.stopPropagation(), play(item.ar, true))}
                  aria-label="Play slowly"
                >
                  🐢
                </button>
              </div>
              <p className="muted">What does it mean? Say it back.</p>
            </div>
          )}
          {!showAll && (
            <>
              <div className="flash-rec">
                <Recorder key={item.key} ar={item.ar} />
              </div>
              <p className="tap-hint">Tap the card to check</p>
            </>
          )}

          {showAll && (
            <div className="reveal" data-testid="flash-back">
              {isNew && <p className="muted small-text">New: listen, repeat it a few times, then tap Learn it.</p>}
              <div className="feedback-row">
                <AudioButtons ar={item.ar} />
                <span className="translit big">{item.translit}</span> <Arabic>{item.ar}</Arabic>
              </div>
              <Phonetic translit={item.translit} />
              <p className="prompt-en">{item.en}</p>
              {item.alt?.length > 0 && (
                <details className="flash-forms">
                  <summary>Forms ({item.alt.length})</summary>
                  {item.alt.map((a, i) => (
                    <Line key={i} {...a} />
                  ))}
                </details>
              )}
              {item.note && <p className="note">{item.note}</p>}
              <div className="flash-rec">
                <Recorder key={item.key} ar={item.ar} />
              </div>
              <a className="muted small-text" href={itemHref(item)}>
                Open in {item.catTitle} ›
              </a>
            </div>
          )}

          <div className="flash-actions thumb" onClick={(e) => e.stopPropagation()}>
            {isNew ? (
              <>
                <button type="button" className="btn" onClick={() => answer(3)} data-testid="know-already">
                  I know it
                </button>
                <button type="button" className="btn primary" onClick={() => answer(1)} data-testid="learn-it">
                  Learn it
                </button>
              </>
            ) : !revealed ? (
              <button type="button" className="btn primary" onClick={reveal} data-testid="flash-check">
                Show answer
              </button>
            ) : (
              <div className="grades">
                {GRADES.map((b) => (
                  <button
                    type="button"
                    key={b.g}
                    className={"btn grade " + b.cls}
                    onClick={() => answer(b.g)}
                    data-testid={`grade-${b.cls}`}
                  >
                    <b>{b.label}</b>
                    <span className="small-text">{preview(b.g)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
      <p className="muted small-text kbd-hint">
        Keys: <kbd>Space</kbd> show answer / replay · <kbd>1</kbd>–<kbd>4</kbd> again, hard, good, easy ·{" "}
        <kbd>Enter</kbd> good
      </p>
    </div>
  );
}
