import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play } from "./audio.js";
import { AudioButtons, Arabic, Phonetic, Recorder } from "./components.jsx";
import { allItems, categories, categoryById, itemByKey, pick, shuffle, uniqueItems } from "./data.js";
import { buzz, useFavorites, useLearned, useStored } from "./store.js";

const MODES = [
  { id: "listen", icon: "🎧", label: "Listening", desc: "Hear a phrase, pick its meaning." },
  { id: "meaning", icon: "🔄", label: "Say it", desc: "See the meaning, pick the Syrian phrase." },
  { id: "reply", icon: "↩️", label: "Reply", desc: "Hear a greeting or blessing, pick the right answer." },
  { id: "build", icon: "🧩", label: "Build it", desc: "Put the words of a phrase in order." },
  { id: "numbers", icon: "🔢", label: "Numbers", desc: "Hear a number, pick the digits." },
];

function scopeItems(scope, pool) {
  if (!scope || scope === "all") return pool;
  return pool.filter((i) => i.cat === scope);
}

/** Pick n distractors from pool that differ from the answer on the given field. */
function distractors(pool, answer, field, n = 3) {
  const seen = new Set([answer[field]]);
  const out = [];
  for (const i of shuffle(pool)) {
    if (!seen.has(i[field])) {
      seen.add(i[field]);
      out.push(i);
      if (out.length === n) break;
    }
  }
  return out;
}

function makeQuestion(mode, scope) {
  if (mode === "listen" || mode === "meaning") {
    let pool = scopeItems(scope, uniqueItems);
    if (pool.length < 4) pool = uniqueItems;
    const field = mode === "listen" ? "en" : "translit";
    const answer = pick(pool);
    // Distractors come from the whole app when the scoped pool is small.
    const wrong = distractors(pool.length >= 8 ? pool : uniqueItems, answer, field);
    return {
      mode,
      item: answer,
      options: shuffle([answer, ...wrong]).map((o) => ({ key: o.key, label: o[field], ar: o.ar, correct: o === answer })),
    };
  }
  if (mode === "reply") {
    const withReplies = allItems.filter((i) => i.replies?.length);
    let pool = scopeItems(scope, withReplies);
    if (!pool.length) pool = withReplies;
    const item = pick(pool);
    const right = pick(item.replies);
    const own = new Set(item.replies.map((r) => r.translit));
    const others = shuffle(withReplies.flatMap((i) => i.replies)).filter((r) => !own.has(r.translit));
    const wrong = [];
    for (const r of others) {
      if (!wrong.some((w) => w.translit === r.translit)) wrong.push(r);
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
    let pool = scopeItems(scope, uniqueItems).filter(ok);
    if (pool.length < 2) pool = uniqueItems.filter(ok);
    const item = pick(pool);
    const tiles = item.breakdown.map((b, i) => ({ ...b, idx: i }));
    let scrambled = shuffle(tiles);
    if (scrambled.every((t, i) => t.idx === i)) scrambled = [...scrambled.slice(1), scrambled[0]];
    return { mode, item, tiles: scrambled };
  }
  // numbers
  const nums = allItems.filter((i) => typeof i.value === "number");
  const item = pick(nums);
  const wrong = distractors(nums, item, "value");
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

function ScopePicker({ mode, scope }) {
  if (mode === "reply" || mode === "numbers") return null;
  return (
    <select
      className="scope"
      value={scope || "all"}
      aria-label="Topic"
      onChange={(e) => (window.location.hash = `#/quiz/${mode}/${e.target.value}`)}
    >
      <option value="all">All topics</option>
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
  const [q, setQ] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [built, setBuilt] = useState([]);
  const keys = useKeys();
  const feedbackRef = useRef(null);
  useEffect(() => {
    if (chosen !== null) feedbackRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [chosen]);

  const next = useCallback(() => {
    const nq = makeQuestion(mode, scope);
    setQ(nq);
    setChosen(null);
    setBuilt([]);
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
        <p className="intro">Train your ear first. Every question plays real audio.</p>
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
  const target = q.mode === "build" ? q.item.breakdown.map((b) => b.translit).join("|") : "";
  const buildRight = q.mode === "build" && built.map((t) => t.translit).join("|") === target;
  const place = (t) => {
    if (answered) return;
    const nb = [...built, t];
    setBuilt(nb);
    if (nb.length === q.tiles.length) {
      setChosen("built");
      record(nb.map((x) => x.translit).join("|") === target);
      play(q.item.ar);
    }
  };

  keys.current = (e) => {
    if (e.key === " ") {
      e.preventDefault();
      play(q.item.ar);
    } else if (e.key === "Enter" && answered) {
      e.preventDefault();
      next();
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
        <ScopePicker mode={mode} scope={scope} />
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
            <p className="muted">{q.item.en} — what do you say back?</p>
          </div>
        )}
        {q.mode === "build" && (
          <div className="prompt">
            <p className="prompt-en">{q.item.en}</p>
            <AudioButtons ar={q.item.ar} />
            <div className="build-line">
              {built.length === 0 && <span className="muted">Tap the words in order</span>}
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
            <div className="build-pool">
              {q.tiles
                .filter((t) => !built.includes(t))
                .map((t) => (
                  <button type="button" key={t.idx} className="chip" onClick={() => place(t)}>
                    {t.translit}
                  </button>
                ))}
            </div>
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
            <div className="feedback-actions">
              <a href={`#/c/${q.item.cat}`} className="muted">
                {categoryById.get(q.item.cat)?.title}
              </a>
              <button type="button" className="btn primary" onClick={next} data-testid="quiz-next">
                Next →
              </button>
            </div>
          </div>
        )}
      </section>
      <p className="muted small-text kbd-hint">
        Keys: <kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>Space</kbd> replay · <kbd>Enter</kbd> next
      </p>
    </div>
  );
}

/** Speaking flashcards: see the meaning, say it aloud, reveal and compare with the audio. */
export function Practice({ scope }) {
  const { favs } = useFavorites();
  const { isLearned, mark } = useLearned();
  const [direction, setDirection] = useStored("ll-practice-dir", "speak");
  const [newOnly, setNewOnly] = useStored("ll-practice-new-only", false);
  const keys = useKeys();

  const deck = useMemo(() => {
    const base =
      scope === "favorites" ? favs.map((k) => itemByKey.get(k)).filter(Boolean) : scopeItems(scope, uniqueItems);
    return newOnly ? base.filter((i) => !isLearned(i.key)) : base;
    // isLearned changes as cards are learned; the deck is fixed for the session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, favs, newOnly]);

  const [queue, setQueue] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);

  const deal = useCallback(() => {
    // Unlearned cards first, each group shuffled.
    const fresh = shuffle(deck.filter((i) => !isLearned(i.key)));
    const known = shuffle(deck.filter((i) => isLearned(i.key)));
    setQueue([...fresh, ...known].map((i) => i.key));
    setDone(0);
    setRevealed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck]);

  useEffect(() => {
    deal();
  }, [deal]);

  const card = queue.length ? itemByKey.get(queue[0]) : null;

  useEffect(() => {
    if (card && direction === "listen" && !revealed) play(card.ar);
    // Only when the card or direction changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.key, direction]);

  const reveal = () => {
    setRevealed(true);
    if (direction === "speak") play(card.ar);
  };
  const answer = (gotIt) => {
    setRevealed(false);
    if (gotIt) {
      mark(card.key);
      buzz(15);
    }
    setQueue((qu) => {
      const [first, ...rest] = qu;
      if (gotIt) return rest;
      const at = Math.min(3, rest.length);
      return [...rest.slice(0, at), first, ...rest.slice(at)];
    });
    if (gotIt) setDone((d) => d + 1);
  };

  keys.current = (e) => {
    if (!card) return;
    if (e.key === " ") {
      e.preventDefault();
      play(card.ar);
    } else if (e.key === "Enter" && !revealed) {
      e.preventDefault();
      reveal();
    } else if (revealed && e.key === "1") answer(false);
    else if (revealed && (e.key === "2" || e.key === "Enter")) answer(true);
  };

  const scopeLabel =
    scope === "favorites" ? "Favorites" : scope && scope !== "all" ? categoryById.get(scope)?.title : "All topics";

  return (
    <div>
      <div className="quiz-top">
        <h1 className="page-title small">🗣️ Speak practice</h1>
        <select
          className="scope"
          aria-label="Deck"
          value={scope || "all"}
          onChange={(e) => (window.location.hash = `#/practice/${e.target.value}`)}
        >
          <option value="all">All topics</option>
          <option value="favorites">Favorites</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <div className="practice-opts">
        <div className="segmented" role="radiogroup" aria-label="Practice direction">
          <button
            type="button"
            role="radio"
            aria-checked={direction === "speak"}
            className={direction === "speak" ? "on" : ""}
            onClick={() => setDirection("speak")}
          >
            Meaning → say it aloud
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={direction === "listen"}
            className={direction === "listen" ? "on" : ""}
            onClick={() => setDirection("listen")}
          >
            Listen → understand
          </button>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} />
          Only phrases I haven't learned
        </label>
      </div>
      <div className="scorebar">
        <span>{scopeLabel}</span>
        <span>
          {done} learned this round · {queue.length} left
        </span>
      </div>

      {!card ? (
        <section className="panel center">
          {deck.length === 0 ? (
            <p>
              {newOnly
                ? "You've learned everything in this deck. Untick “Only phrases I haven't learned” to review."
                : "This deck is empty. Star some phrases first."}
            </p>
          ) : (
            <>
              <p>Deck complete. Nice work!</p>
              <button type="button" className="btn primary" onClick={deal}>
                Go again
              </button>
            </>
          )}
        </section>
      ) : (
        <section className="panel flash" data-testid="flashcard">
          {direction === "speak" ? (
            <>
              <p className="prompt-en">{card.en}</p>
              {!revealed && <p className="muted">Say it out loud (or record yourself), then check.</p>}
            </>
          ) : (
            <div className="prompt">
              <AudioButtons ar={card.ar} />
              {!revealed && <p className="muted">What does it mean? Repeat it aloud, then check.</p>}
            </div>
          )}
          <div className="flash-rec">
            <Recorder key={card.key} ar={card.ar} />
          </div>
          {revealed && (
            <div className="reveal">
              <div className="feedback-row">
                <AudioButtons ar={card.ar} />
                <span className="translit big">{card.translit}</span> <Arabic>{card.ar}</Arabic>
              </div>
              <Phonetic translit={card.translit} />
              {direction === "listen" && <p className="prompt-en">{card.en}</p>}
              {card.note && <p className="note">{card.note}</p>}
            </div>
          )}
          <div className="flash-actions thumb">
            {!revealed ? (
              <button type="button" className="btn primary" onClick={reveal}>
                Check
              </button>
            ) : (
              <>
                <button type="button" className="btn" onClick={() => answer(false)}>
                  Again
                </button>
                <button type="button" className="btn primary" onClick={() => answer(true)}>
                  Got it
                </button>
              </>
            )}
          </div>
        </section>
      )}
      <p className="muted small-text kbd-hint">
        Keys: <kbd>Enter</kbd> check · <kbd>1</kbd> again · <kbd>2</kbd> got it · <kbd>Space</kbd> replay
      </p>
    </div>
  );
}
