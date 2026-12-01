# Learn Levantine: build notes

**Live:** https://jmund15.github.io/learn-levantine/

## What was built

A speaking-first web app for Damascene Syrian Arabic (Shāmi), built from the local reference doc
(`reference/reference.md`, gitignored).

- **Content** (`content/`, all JSON, no content in components)
  - `phrases/01…11-*.json`: 11 topics, 275 phrase items: Start Here, Building Blocks, Everyday Words,
    Greetings & Hospitality, Reactions & Fillers, Questions, Getting Around, Numbers & Money,
    Souq & Bargaining, Food/Cafés & Stays, Health & Emergencies. Each topic has an intro, tips (the
    doc's cultural, currency and safety notes) and sections. Each item has `translit`, `ar`, `en`, and
    optionally `alt` (feminine/plural/variant forms), `replies` (call-and-response), `breakdown`
    (word by word), `note`, `grammar` (links to grammar notes), `value` (numbers).
  - `sounds.json`: which Arabic this is and how it differs by region, the 6 throat/emphatic sound
    groups, the 4 Syrian sound shifts, vowel length and stress, and the Damascene vs Southern vs
    Egyptian/MSA comparison table.
  - `grammar.json`: 12 notes (addressing m/f, speaker gender, pseudo-verbs, b-/ʿam/raḥ, dropping b-,
    mā vs mū, negative imperative, questions, mbala, paired replies, numbers, old vs new pounds).
- **Audio**: 448 distinct Arabic strings × normal + slow = 896 MP3s (`ar-SY-AmanyNeural`), `failed=0`.
  Every phrase, alt form, reply, breakdown word (where it is a real word), sound example and grammar
  example plays.
- **App** (`src/`): hash routing, no router dependency.
  - Learn: topic grid → topic page with phrase cards (🔊 normal, 🐢 slow, ☆ favorite, + details).
  - Sounds, Grammar (each note lists the phrases that use it), Favorites, Search (diacritic-insensitive:
    `addesh` finds ʾaddēsh).
  - Quiz: Listening (hear → meaning), Say it (meaning → phrase), Reply (greeting → correct reply),
    Build it (order the words), Numbers (hear → digits). Score, streak, best streak (saved).
  - Speak practice: flashcards in two directions (meaning → say it aloud → hear it; listen → understand),
    "Again" puts the card back three places later. Decks: all, favorites, or one topic.
  - A toggle in the header hides Arabic script (transliteration stays primary). Light/dark follows the OS.
- **Checks**: `npm run check` (Playwright) serves `dist/`, opens every topic and main view, plays audio
  and confirms the MP3 actually reaches `playing`, runs each quiz mode, practice, favorites and search,
  and fails on any console error, page error, failed request or HTTP ≥ 400. `node scripts/check.mjs <url>`
  runs the same check against the live site.

## Workflow

```
npm run audio      # after any content change (add --prune when strings are removed)
npm run build
npm run check
```

## Decisions (made unattended)

1. **Glottal-stop spelling.** Where Damascene turns q into ʾ, `ar` is written with hamza
   (أدّيش, أهوة, هلّأ, طريء, السّوء, ألبك), not ق. The voice reads exactly what is written, so this
   gets the dialect sound. Conventional Syrian spelling would use ق and make the voice say q.
   Words the doc keeps with q (funduq, twaqqef) keep ق. On the Sounds page, qahwa (قهوة) and kalb (كلب)
   are labelled "contrast" examples, so the q and k are meant.
2. **Tashkeel, used sparingly**: mainly to tell gendered suffixes apart (كيفَك / كيفِك, بَدَّك / بَدِّك)
   and to steer dialect vowels. Heavy vowel marking risks pushing the voice toward MSA.
3. **Voice stays `ar-SY-AmanyNeural`** as configured. I could not listen to compare it with Laith, so I
   did not switch.
4. **Slots in templates are filled with doc vocabulary.** "[Place]" → es-sūʾ (the doc's own market
   example) or Ḥoms (from the doc's shared-taxi example); "[number]" → khamsīn / ʿeshrīn; "allergic
   to…" → el-ḥalīb (milk, from the doc's drinks). Notes tell the learner to swap in their own word.
5. **Standard forms where the doc says "…" or implies a form**: numbers 14, 16, 17, 18 (the doc lists
   11, 12, 13, 15, 19); Enti mnēn? / Wēnik? (feminine counterparts); Masa el-full / Masa el-ward (the doc
   says el-full/el-ward also answer the evening greeting); Tsharrafet fīki (the doc says "to a woman say fīki").
6. **Hotel phrases**: the doc says no Syrian hotel scripts exist and travelers combine fī…? / ēmta…? with
   universal nouns. Following that, I added only Fī wāy-fāy?, Fī kahraba hallaʾ? and
   Ēmta btiji el-kahraba? (the blackouts and Wi-Fi the doc mentions). kahraba (electricity) is standard
   Levantine; the doc doesn't list it.
7. **Ordering examples** (Baddi shāy, law samaḥt; Mumkin mayy?; Fī jāj?; ʿAndak khubz?) combine the doc's
   four ordering frames with the doc's own food words.
8. **Repeated items**: phrases the doc lists in several places (e.g. mā baʿref, law samaḥt) appear in each
   relevant topic. Same Arabic means the same MP3. Quizzes and practice deduplicate by Arabic and by meaning.
9. **Regional comparison**: only the Damascene column has audio. The Syrian voice reading
   Jordanian/Egyptian/MSA forms would blur exactly the distinction the table teaches.
10. **"w-" (and)** is a bound prefix; its standalone audio is وَ, with examples (līra w-nuṣṣ,
    khamse w-ʿeshrīn) in the note.
11. **Travel safety, currency and rate figures** from the doc (Dec 2026 snapshot) are shown as topic tips,
    dated as in the doc, not as live advice. The footer says the app is not current travel advice.
12. **Hash routing** (`#/c/greetings`) so deep links work on GitHub Pages without a 404 fallback.
13. **Playwright check hooks `HTMLMediaElement.play`** and waits for the `playing` event. Counting MP3
    network responses gave a false failure when the browser served a repeated clip from cache.
