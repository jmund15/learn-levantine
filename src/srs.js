// Spaced repetition: one schedule per entry, shared by Review (self-graded flashcards) and the quizzes.
//
// A card is { due, ivl, ease, reps, lapses }: ivl is the interval in days (0 while learning), due is a timestamp.
// Grades follow the familiar four buttons: 0 Again, 1 Hard, 2 Good, 3 Easy (SM-2 style ease factor).
import { useCallback, useMemo } from "react";
import { resolveKey } from "./data.js";
import { readStored, useStored } from "./store.js";

export const MIN = 60_000;
export const DAY = 86_400_000;
const LEARN_AHEAD = 20 * MIN; // when nothing else is left, show learning cards due within this window

export const LEVELS = ["New", "Learning", "Familiar", "Known", "Mastered"];

export function level(card) {
  if (!card) return 0;
  if (card.ivl < 1) return 1;
  if (card.ivl < 7) return 2;
  if (card.ivl < 21) return 3;
  return 4;
}

/** Next state of a card after a grade. Pure; `now` is passed in for testing. */
export function schedule(card, grade, now = Date.now()) {
  const c = card ? { ...card } : { ivl: 0, ease: 2.5, reps: 0, lapses: 0 };
  const learning = c.ivl < 1;
  c.reps += 1;
  c.last = now;
  if (learning) {
    if (grade === 0) Object.assign(c, { ivl: 0, due: now + MIN });
    else if (grade === 1) Object.assign(c, { ivl: 0, due: now + 6 * MIN });
    else if (grade === 2) Object.assign(c, { ivl: Math.max(1, c.relearn || 1), due: now + Math.max(1, c.relearn || 1) * DAY });
    else Object.assign(c, { ivl: Math.max(4, (c.relearn || 0) * 1.5), ease: c.ease + 0.15 });
    if (grade >= 2) delete c.relearn;
  } else if (grade === 0) {
    // Lapse: relearn now, and come back at half the old interval once it sticks again.
    Object.assign(c, { relearn: Math.max(1, Math.round(c.ivl * 0.5)), ivl: 0, due: now + MIN, lapses: c.lapses + 1 });
    c.ease = Math.max(1.3, c.ease - 0.2);
  } else if (grade === 1) {
    c.ivl = Math.max(c.ivl + 1, c.ivl * 1.2);
    c.ease = Math.max(1.3, c.ease - 0.15);
  } else if (grade === 2) {
    c.ivl = Math.max(c.ivl + 1, c.ivl * c.ease);
  } else {
    c.ivl = Math.max(c.ivl + 2, c.ivl * c.ease * 1.3);
    c.ease += 0.15;
  }
  if (c.ivl >= 1) {
    c.ivl = Math.min(365, Math.round(c.ivl));
    c.due = now + c.ivl * DAY;
  }
  return c;
}

/** "1 min", "10 min", "3 d", "2 mo": for button labels and card status. */
export function fmtInterval(ms) {
  if (ms < 60 * MIN) return `${Math.max(1, Math.round(ms / MIN))} min`;
  if (ms < DAY) return `${Math.round(ms / (60 * MIN))} h`;
  const d = Math.round(ms / DAY);
  if (d < 31) return `${d} d`;
  if (d < 365) return `${Math.round(d / 30)} mo`;
  return `${Math.round(d / 365)} y`;
}

const today = () => new Date().toDateString();

/** One-time import of round-3 "learned" marks: they become young review cards spread over the next week. */
function migrate(cards) {
  if (cards) return cards;
  const learned = readStored("ll-learned", []);
  const now = Date.now();
  const out = {};
  learned.forEach((k, n) => {
    const key = resolveKey(k);
    if (key && !out[key]) out[key] = { ivl: 3, ease: 2.5, reps: 1, lapses: 0, due: now + (n % 7) * DAY };
  });
  return out;
}

export function useSrs() {
  const [stored, setCards] = useStored("ll-srs", null);
  const cards = useMemo(() => migrate(stored), [stored]);
  const [daily, setDaily] = useStored("ll-srs-day", { date: "", fresh: 0, reviews: 0, extra: 0 });
  const day = daily.date === today() ? daily : { date: today(), fresh: 0, reviews: 0, extra: 0 };

  const write = useCallback(
    (key, fn) =>
      setCards((prev) => {
        const all = migrate(prev);
        const next = fn(all[key]);
        const out = { ...all };
        if (next) out[key] = next;
        else delete out[key];
        return out;
      }),
    [setCards]
  );

  const bump = useCallback(
    (field, n = 1) =>
      setDaily((d) => {
        const cur = d.date === today() ? d : { date: today(), fresh: 0, reviews: 0, extra: 0 };
        return { ...cur, [field]: (cur[field] || 0) + n };
      }),
    [setDaily]
  );

  /** Self-graded review (Review screen, card details). */
  const grade = useCallback(
    (key, g) => {
      if (!cards[key]) bump("fresh");
      bump("reviews");
      write(key, (c) => schedule(c, g));
    },
    [cards, bump, write]
  );

  /**
   * A quiz answer. Multiple choice is weaker evidence than recall, so a right answer only moves a card that is
   * due (and introduces an unseen one as "learning", due tomorrow); a wrong answer always sends it back to learning.
   */
  const quizResult = useCallback(
    (key, correct) =>
      write(key, (c) => {
        const now = Date.now();
        if (!correct) return c ? schedule(c, 0, now) : { ivl: 0, ease: 2.5, reps: 1, lapses: 0, due: now, last: now };
        if (!c) return { ivl: 0, ease: 2.5, reps: 1, lapses: 0, due: now + DAY, last: now };
        if (c.due > now) return c;
        return schedule(c, c.ivl < 1 ? 2 : 1, now);
      }),
    [write]
  );

  const forget = useCallback((key) => write(key, () => null), [write]);
  const reset = useCallback(() => {
    setCards({});
    localStorage.removeItem("ll-learned");
  }, [setCards]);

  return { cards, grade, quizResult, forget, reset, day, bump };
}

/** Due, learning and new counts for a set of entries. */
export function deckStats(items, cards, now = Date.now()) {
  let due = 0;
  let learning = 0;
  let fresh = 0;
  let mastery = 0;
  for (const i of items) {
    const c = cards[i.key];
    if (!c) fresh++;
    else if (c.ivl < 1) learning += c.due <= now + LEARN_AHEAD ? 1 : 0;
    else if (c.due <= now) due++;
    mastery += level(c);
  }
  return { due, learning, fresh, total: items.length, mastery: items.length ? mastery / (4 * items.length) : 0 };
}

/**
 * The next card to show: learning cards that are due, then due reviews (most overdue first), then new cards
 * (essentials first, then topic order) while today's allowance lasts, then learning cards due soon.
 */
export function nextCard(items, cards, { newLeft, skip } = {}, now = Date.now()) {
  const avoid = (i) => i.key !== skip;
  const learningDue = items.filter((i) => cards[i.key]?.ivl < 1 && cards[i.key].due <= now && avoid(i));
  if (learningDue.length) return { item: minBy(learningDue, (i) => cards[i.key].due), kind: "learning" };
  const due = items.filter((i) => cards[i.key]?.ivl >= 1 && cards[i.key].due <= now && avoid(i));
  if (due.length) return { item: minBy(due, (i) => cards[i.key].due - cards[i.key].ivl * DAY * 0.1), kind: "review" };
  if (newLeft > 0) {
    const fresh = items.filter((i) => !cards[i.key] && avoid(i));
    const first = fresh.find((i) => i.core) || fresh[0];
    if (first) return { item: first, kind: "new" };
  }
  const soon = items.filter((i) => cards[i.key]?.ivl < 1 && cards[i.key].due <= now + LEARN_AHEAD);
  if (soon.length) return { item: minBy(soon, (i) => cards[i.key].due), kind: "learning" };
  return null;
}

function minBy(arr, f) {
  return arr.reduce((a, b) => (f(b) < f(a) ? b : a));
}

/** When the next card in this deck comes due (for "all caught up"). */
export function nextDueAt(items, cards) {
  let t = Infinity;
  for (const i of items) if (cards[i.key]) t = Math.min(t, cards[i.key].due);
  return t;
}

/** Weighted pick for quizzes: due and shaky entries come up more, mastered ones less. */
export function weightedPick(pool, cards, now = Date.now()) {
  const w = pool.map((i) => {
    const c = cards[i.key];
    if (!c) return 1.5;
    if (c.due <= now) return 4;
    return [1.5, 3, 1.5, 1, 0.4][level(c)];
  });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let n = 0; n < pool.length; n++) if ((r -= w[n]) <= 0) return pool[n];
  return pool[pool.length - 1];
}

export const DEFAULT_NEW_PER_DAY = 10;
