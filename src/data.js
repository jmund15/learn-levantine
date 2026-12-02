// All learning content comes from content/*.json. Nothing is defined inline here.
import grammar from "../content/grammar.json";
import sounds from "../content/sounds.json";
import culture from "../content/culture.json";

const modules = import.meta.glob("../content/phrases/*.json", { eager: true, import: "default" });

export { culture, grammar, sounds };

/** Culture norms, flattened, each with its group. */
export const norms = culture.groups.flatMap((g) => g.norms.map((n) => ({ ...n, group: g.id, groupTitle: g.title })));
const normsByItem = new Map();
for (const n of norms) for (const id of n.phrases || []) normsByItem.set(id, [...(normsByItem.get(id) || []), n]);
/** Culture norms that mention this entry. */
export const normsFor = (item) => normsByItem.get(item.key) || [];

export const categories = Object.values(modules).sort((a, b) => a.order - b.order);
export const categoryById = new Map(categories.map((c) => [c.id, c]));

/** Every entry, flattened. Ids are unique across the app, so the id is the key (progress, favorites, links). */
export const allItems = categories.flatMap((c) =>
  c.sections.flatMap((s, si) =>
    s.items.map((it) => ({ ...it, key: it.id, cat: c.id, catTitle: c.title, section: s.title, sectionIdx: si }))
  )
);
export const itemByKey = new Map(allItems.map((i) => [i.key, i]));

/** Kept for callers that want "one card per meaning"; the content itself is now free of duplicates. */
export const uniqueItems = allItems;

/** The survival essentials (content "core": true), in topic order. */
export const coreItems = allItems.filter((i) => i.core);

/** Link to an entry: opens its topic, scrolls to it and expands it. */
export const itemHref = (i) => `#/c/${i.cat}/${encodeURIComponent(i.key)}`;

// Keys saved before round 4 were "category/id", and some duplicates were merged into another id.
const ALIASES = {
  "shu-ismak-st": "shu-ismak",
  "enta-mnen-st": "enta-mnen",
  "addesh-es-saa-t": "addesh-es-saa",
  "bahki-arabi-shwayy-st": "bahki-arabi-shwayy",
  "ana-bi-kher-h": "ana-bi-kher",
  "tfaddal-id": "tfaddal",
  "shwayy-shwayy-drive": "shwayy-shwayy-please",
  "bi-addesh-hada": "addesh-hada",
  "addesh-had": "addesh-hada",
  "fik-tsaedni": "mumkin-tsaedni",
  balki: "yimken",
  "el-ahwe-cafe": "ahwe",
  "alf-old": "alf",
  "ashar-lirat": "ashara",
  "miten-lira": "miten",
  saaten: "saa",
  "ana-jay-siyaha": "ana-saeh",
  "mu-mnih": "mnih",
  "ana-mnih": "mnih",
  "mu-ghali": "ghali",
  "mu-har": "har",
  "yislamu-idek": "yislamu",
  hay: "hada",
  hadol: "hada",
  hadik: "hadak",
  "ala-rasi": "min-uyuni",
};

/** Map an old or current key to a current key (or null if the entry is gone). */
export function resolveKey(k) {
  if (itemByKey.has(k)) return k;
  const id = String(k).split("/").pop();
  const to = ALIASES[id] || id;
  return itemByKey.has(to) ? to : null;
}

export const grammarById = new Map(grammar.notes.map((g) => [g.id, g]));

/** Lowercase, strip diacritics and ʾ/ʿ marks so "addesh" matches "ʾaddēsh". */
export function fold(s) {
  return (s || "")
    .normalize("NFD")
    .replace(/[̀-ًͯ-ْ]/g, "")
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

// ---- Where each word is used ---------------------------------------------------------------------
// Words are matched on the transliteration, token by token, so "mnīḥ" finds "mū mnīḥ", "Mnīḥ, el-ḥamdulillāh"
// and "Bteḥki ʿarabi mnīḥ!". The article and one-letter prefixes are ignored (el-ḥammām matches ḥammām),
// but ʾ and ʿ are kept so mā (not) and maʿ (with) stay different words.

const CLITICS = new Set(["el", "il", "al", "l", "es", "esh", "et", "ed", "er", "ez", "ej", "en", "w", "u", "wa", "b", "bi", "bil", "la", "a"]);

export function tokens(translit) {
  return (translit || "")
    .normalize("NFD")
    .replace(/ʿ/g, "c")
    .replace(/ʾ/g, "q")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-zcq]+/)
    .filter((t) => t && !CLITICS.has(t));
}

function containsSeq(hay, needle) {
  if (!needle.length || needle.length > hay.length) return false;
  outer: for (let i = 0; i <= hay.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

// Every speakable line in the app, with the entry it belongs to.
const LINES = allItems.flatMap((i) =>
  [i, ...(i.alt || []), ...(i.replies || []).flatMap((r) => [r, ...(r.alt || [])])].map((l) => ({
    owner: i,
    line: l,
    toks: tokens(l.translit),
  }))
);

const usesCache = new Map();
/** Other entries whose phrase, forms or replies contain this entry (or one of its forms). */
export function usesOf(item) {
  if (usesCache.has(item.key)) return usesCache.get(item.key);
  const needles = [item, ...(item.alt || [])]
    .map((x) => tokens(x.translit))
    .filter((t) => t.length && t.length <= 3);
  const found = new Map();
  if (needles.length) {
    for (const { owner, line, toks } of LINES) {
      if (owner === item || found.has(owner.key)) continue;
      if (needles.some((n) => containsSeq(toks, n))) found.set(owner.key, { item: owner, line });
    }
  }
  const out = [...found.values()];
  usesCache.set(item.key, out);
  return out;
}

/** "Don't mix up" links: content `see` plus the reverse links pointing at this entry. */
export function seeAlso(item) {
  const out = new Map();
  for (const s of item.see || []) {
    const it = itemByKey.get(s.id);
    if (it) out.set(it.key, { item: it, why: s.why });
  }
  for (const other of allItems) {
    if (other === item || out.has(other.key)) continue;
    if (other.see?.some((s) => s.id === item.key)) out.set(other.key, { item: other, why: null });
  }
  return [...out.values()];
}
