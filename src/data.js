// All learning content comes from content/*.json. Nothing is defined inline here.
import grammar from "../content/grammar.json";
import sounds from "../content/sounds.json";

const modules = import.meta.glob("../content/phrases/*.json", { eager: true, import: "default" });

export { grammar, sounds };

export const categories = Object.values(modules).sort((a, b) => a.order - b.order);
export const categoryById = new Map(categories.map((c) => [c.id, c]));

/** Every phrase item, flattened, with a global key "category/id". */
export const allItems = categories.flatMap((c) =>
  c.sections.flatMap((s) =>
    s.items.map((it) => ({ ...it, key: `${c.id}/${it.id}`, cat: c.id, catTitle: c.title, section: s.title }))
  )
);
export const itemByKey = new Map(allItems.map((i) => [i.key, i]));

/** Items deduplicated by Arabic text and English meaning, for quizzes and practice. */
export const uniqueItems = (() => {
  const seenAr = new Set();
  const seenEn = new Set();
  return allItems.filter((i) => {
    const en = i.en.toLowerCase();
    if (seenAr.has(i.ar) || seenEn.has(en)) return false;
    seenAr.add(i.ar);
    seenEn.add(en);
    return true;
  });
})();

export const grammarById = new Map(grammar.notes.map((g) => [g.id, g]));

/** Lowercase, strip diacritics and ʾ/ʿ marks so "addesh" matches "ʾaddēsh". */
export function fold(s) {
  return (s || "")
    .normalize("NFD")
    .replace(/[̀-ًͯ-ْ]/g, "")
    .replace(/[ʾʿ'’`-]/g, "")
    .toLowerCase();
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Transliteration for any playable Arabic string (phrases, replies, other forms): for "now playing". */
export const translitByAr = (() => {
  const m = new Map();
  const add = (x) => x?.ar && x.translit && !m.has(x.ar.trim()) && m.set(x.ar.trim(), x.translit);
  for (const i of allItems) {
    add(i);
    i.replies?.forEach((r) => (add(r), r.alt?.forEach(add)));
    i.alt?.forEach(add);
  }
  return m;
})();
