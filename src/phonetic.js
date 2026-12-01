// "Sounds like" spelling derived from the transliteration: plain English letters, syllables split with
// dashes, the stressed syllable in CAPITALS.  marḥaba → MAR-ha-ba, ʾaddēsh → 'ad-DAYSH.
//
// Stress follows the rule taught on the Sounds page (from the reference doc):
//   1. last syllable if superheavy (long vowel + consonant, or two final consonants)
//   2. else the second-to-last if heavy (long vowel, or ends in a consonant)
//   3. else the third-to-last.
// An acute accent in the transliteration (mádrase) marks stress explicitly and wins.
// Hyphenated prefixes (el-, w-, b-, la-) are joined to their word, as they are in speech.

const LONG = { ā: "aa", ē: "ay", ī: "ee", ō: "oh", ū: "oo" };
const SHORT = { a: "a", e: "e", i: "i", o: "o", u: "u" };
const PLAIN = { ʾ: "'", ʿ: "'" }; // emphatics (ḥ ṣ ḍ ṭ ẓ) lose their dot under NFD
const ACUTE = "\u0301";

/** Split one phonological word into segments: {v: spelled vowel, long, stress} or {c: consonant}. */
function segments(word) {
  // NFD splits ā → a + macron and ḥ → h + dot below; keep only macron (length) and acute (stress).
  const s = word.normalize("NFD").replace(/[\u0300\u0302\u0303\u0305-\u036f]/g, "");
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const next = s[i + 1];
    if (/[aeiou]/.test(ch)) {
      let long = false;
      let stress = false;
      let j = i + 1;
      for (; j < s.length && /[\u0300-\u036f]/.test(s[j]); j++) {
        if (s[j] === "\u0304") long = true;
        if (s[j] === ACUTE) stress = true;
      }
      i = j - 1;
      out.push({ v: long ? LONG[composeLong(ch)] : SHORT[ch], long, stress });
    } else if ((ch === "s" || ch === "k" || ch === "g") && next === "h") {
      out.push({ c: ch + "h" });
      i++;
    } else if (/[a-zʾʿ]/.test(ch)) {
      out.push({ c: PLAIN[ch] ?? ch });
    }
  }
  return out;
}

function composeLong(ch) {
  return { a: "ā", e: "ē", i: "ī", o: "ō", u: "ū" }[ch];
}

/** Syllables as arrays of segments. Onset takes one consonant; word-initial clusters stay together. */
function syllabify(segs) {
  const vowels = segs.map((s, i) => (s.v ? i : -1)).filter((i) => i >= 0);
  if (!vowels.length) return null;
  const syl = [];
  let start = 0;
  vowels.forEach((vi, k) => {
    const nextV = vowels[k + 1];
    let end; // exclusive
    if (nextV === undefined) end = segs.length;
    else {
      const between = nextV - vi - 1;
      // Split at a prefix boundary (la-tnēn → la-TNAYN); otherwise only the last consonant starts the next syllable.
      const cut = segs.slice(vi + 1, nextV).findIndex((x) => x.part !== segs[vi].part);
      end = cut >= 0 ? vi + 1 + cut : vi + 1 + Math.max(0, between - 1);
    }
    syl.push(segs.slice(start, end));
    start = end;
  });
  return syl;
}

function weight(s, isLast) {
  const vi = s.findIndex((x) => x.v);
  const v = s[vi];
  const coda = s.length - vi - 1;
  if ((v.long && coda >= 1) || coda >= 2) return 3; // superheavy
  if (v.long && isLast) return 3; // final long vowel attracts stress
  if (v.long || coda >= 1) return 2;
  return 1;
}

function stressIndex(syl) {
  const marked = syl.findIndex((s) => s.some((x) => x.stress));
  if (marked >= 0) return marked;
  const n = syl.length;
  if (n === 1) return 0;
  if (weight(syl[n - 1], true) === 3) return n - 1;
  if (weight(syl[n - 2], false) >= 2) return n - 2;
  return n >= 3 ? n - 3 : n - 2;
}

const spell = (s) => s.map((x) => x.v ?? x.c).join("");

const HAS_VOWEL = /[aeiouāēīōū]/;

function phoneticWord(word) {
  const parts = word.toLowerCase().split("-").filter(Boolean);
  // A vowelless prefix (w-, b-) is shown as is: w-nuṣṣ → w-nuss.
  const lead = [];
  while (parts.length > 1 && !HAS_VOWEL.test(parts[0])) lead.push(parts.shift());
  const segs = parts.flatMap((p, part) => segments(p).map((x) => ({ ...x, part })));
  const syl = syllabify(segs);
  if (!syl) return lead.map((l) => l + "-").join("") + segs.map((x) => x.c).join("");
  let stress = syl.length > 1 ? stressIndex(syl) : -1; // one-syllable words: no caps needed
  // A short prefix (el-, bil-, la-, ʿal-) never takes the stress: el-akel → e-LA-kel.
  const prefixVowel = (s) => s.find((x) => x.v)?.part === 0;
  if (parts.length > 1 && parts[0].length <= 3 && stress >= 0 && stress < syl.length - 1 && prefixVowel(syl[stress])) {
    stress++;
  }
  const body = syl.map((s, i) => (i === stress ? spell(s).toUpperCase() : spell(s))).join("-");
  return lead.map((l) => l + "-").join("") + body;
}

const cache = new Map();

/** "Sounds like" spelling for a transliteration, or null when there is nothing to show. */
export function phonetic(translit) {
  if (!translit) return null;
  if (cache.has(translit)) return cache.get(translit);
  // A bare prefix like "w-" glues onto the next word: "w-enta" is one word; "b- / bi-" alone stays as is.
  const out = translit
    .split(/(\s*[/,…?!.]+\s*|\s+)/)
    .map((tok) => (/^[\s/,…?!.]*$/.test(tok) ? tok : phoneticWord(tok)))
    .join("")
    .trim();
  cache.set(translit, out);
  return out;
}
