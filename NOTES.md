# Learn Levantine: build notes

**Live:** https://jmund15.github.io/learn-levantine/

## What was built

A speaking-first web app for Damascene Syrian Arabic (Shāmi). The local reference doc
(`reference/reference.md`, gitignored) is the core. Round 2 (2026-12-01) added common conversational
content beyond it, at the owner's request.

- **Content** (`content/`, all JSON, no content in components)
  - `phrases/01…14-*.json`: 14 topics, 469 phrase items: Start Here, Building Blocks, Everyday Words,
    Everyday Verbs, Greetings & Hospitality, Reactions & Fillers, Questions, Small Talk & People,
    Time & Days, Getting Around, Numbers & Money, Souq & Bargaining, Food/Cafés & Stays,
    Health & Emergencies. Each topic has an intro, tips (cultural, currency and safety notes) and
    sections. Each item has `translit`, `ar`, `en`, and optionally `alt` (feminine/plural/variant forms),
    `replies` (call-and-response), `breakdown` (word by word), `note`, `grammar` (links to grammar
    notes), `value` (numbers).
  - `sounds.json`: which Arabic this is and how it differs by region, the 6 throat/emphatic sound
    groups, the 4 Syrian sound shifts, vowel length and stress, and the Damascene vs Southern vs
    Egyptian/MSA comparison table.
  - `grammar.json`: 15 notes (addressing m/f, speaker gender, pseudo-verbs, b-/ʿam/raḥ, dropping b-,
    mā vs mū, negative imperative, questions, mbala, paired replies, numbers, old vs new pounds,
    pronouns, possessive endings, fīni = "I can").
- **Audio**: 735 distinct Arabic strings × normal + slow = 1,470 MP3s (~26 MB, `ar-SY-AmanyNeural`),
  `failed=0`. Every phrase, alt form, reply, breakdown word (where it is a real word), sound example and
  grammar example plays.
- **App** (`src/`): hash routing, no router dependency.
  - Learn: home with phrase of the day and per-topic progress bars → topic page with phrase cards
    (🔊 normal, 🐢 slow, ☆ favorite, tap for details). Details: other forms, replies, word-by-word
    chips, grammar links, **record yourself** (compare your take with the native audio) and
    **mark learned**.
  - **Listen to all / Play section**: plays a topic or section hands-free, each phrase followed by its
    first reply (setting). The playing card is highlighted and scrolled into view. Any other audio
    button stops it.
  - Sounds, Grammar (each note lists the phrases that use it), Favorites (with Listen to all), Search
    (diacritic-insensitive: `addesh` finds ʾaddēsh), section jump chips on long topics.
  - Quiz: Listening, Say it, Reply, Build it, Numbers. Score, streak, saved best streak.
    Keys: 1–4 answer, Space replay, Enter next.
  - Speak practice: flashcards (meaning → say it aloud, or listen → understand), record yourself,
    "Got it" marks a phrase learned, unlearned phrases come first, optional "only phrases I haven't
    learned". Keys: Enter check, 1 again, 2 got it, Space replay.
  - **Dark mode**: ☀️/🌙 button in the header, and Auto / Light / Dark in Settings. Saved, applied
    before first paint (no flash), and Auto follows OS changes live.
  - **Settings**: theme, Arabic script on/off, hide meanings (blurred; tap to reveal) for self-testing,
    include replies in Listen to all, reset progress, offline download, keyboard shortcuts.
  - **Offline / installable (PWA)**: a service worker keeps the app shell and every played clip;
    "Download all audio" in Settings caches all 1,470 clips for no-signal use. There is an Offline
    badge in the header, and a web manifest + icon so it can be added to the home screen.
- **Checks**: `npm run check` (Playwright) serves `dist/`, opens every topic and main view, plays audio
  and confirms the MP3 reaches `playing`. It also tests the theme toggle (background changes, persists
  across reload), Settings themes, hide meanings, Listen to all (≥2 clips in sequence) + stop, record
  yourself (fake mic), each quiz mode, quiz keyboard shortcuts, practice + progress on home, favorites,
  search and service worker registration. It fails on any console error, page error, failed request or
  HTTP ≥ 400. `node scripts/check.mjs <url>` runs it against the live site. Offline mode was verified
  once by hand-run script: download all → go offline → reload → audio plays.

## Workflow

```
npm run audio      # after any content change (add --prune when strings are removed)
npm run build
npm run check
```

## Decisions (made unattended)

1. **Glottal-stop spelling.** Where Damascene turns q into ʾ, `ar` is written with hamza
   (أدّيش, أهوة, هلّأ, طريء, السّوء, ألبك, رأمك, دأيأة), not ق. The voice reads exactly what is
   written, so this gets the dialect sound. Conventional Syrian spelling would use ق and make the voice
   say q. Words the doc keeps with q (funduq, twaqqef) keep ق. On the Sounds page, qahwa (قهوة) and
   kalb (كلب) are labelled "contrast" examples, so the q and k are meant.
2. **Tashkeel, used sparingly**: mainly to tell gendered suffixes apart (كيفَك / كيفِك, بَدَّك / بَدِّك)
   and to steer dialect vowels. Heavy vowel marking risks pushing the voice toward MSA.
3. **Voice stays `ar-SY-AmanyNeural`** as configured. I could not listen to compare it with Laith, so I
   did not switch.
4. **Slots in templates are filled with example words.** "[Place]" → es-sūʾ or Ḥoms; "[number]" →
   khamsīn / ʿeshrīn; "allergic to…" → el-ḥalīb; "my name is…" → Ādam; "I'm from…" → Amērka (alts:
   Kanada, Brīṭānya). Notes tell the learner to swap in their own word.
5. **Standard forms where the doc says "…" or implies a form**: numbers 14, 16, 17, 18; Enti mnēn? /
   Wēnik?; Masa el-full / Masa el-ward; Tsharrafet fīki.
6. **Hotel phrases**: Fī wāy-fāy?, Fī kahraba hallaʾ?, Ēmta btiji el-kahraba?, built the way the doc
   suggests (fī…? / ēmta…? + universal nouns).
7. **Ordering examples** combine the doc's four ordering frames with its own food words.
8. **Repeated items**: phrases that fit several topics appear in each. Same Arabic means the same MP3.
   Quizzes and practice deduplicate by Arabic and by meaning.
9. **Regional comparison**: only the Damascene column has audio, so the Syrian voice doesn't blur the
   contrast.
10. **"w-" (and)** is a bound prefix; its standalone audio is وَ, with examples in the note.
11. **Travel safety, currency and rate figures** from the doc (Dec 2026 snapshot) are topic tips, dated,
    not live advice. The footer says so.
12. **Hash routing** (`#/c/greetings`) so deep links work on GitHub Pages without a 404 fallback.
13. **Playwright check hooks `HTMLMediaElement.play`** and waits for `playing`, because counting MP3
    responses gave false failures on cached clips.

### Round 2 (2026-12-01): content beyond the doc, dark mode, features

14. **What was added beyond the doc** (all standard Damascene, chosen for how often a visitor needs them):
    - New topics: **Everyday Verbs** (baddi + kūl / ishrab / nām / irtāḥ / shūf / ishtiri / ṣarref /
      itʿallam / rūḥ ʿal-bēt; ʿam dawwer ʿala…, ʿam itʿallam, ʿam istanna; taʿa, istanna, shūf, fūt,
      ʿṭīni, yalla nrūḥ), **Small Talk & People** (introductions, the questions Syrians ask
      visitors and how to answer them, pronouns, family incl. Damascene bayyi / khayyi, feelings,
      weather), **Time & Days** (clock times with w-nuṣṣ / w-rebʿ / illa rebʿ, opening hours, parts of
      day, soon/late, days of the week, Friday closing).
    - New sections: Greetings → occasions & courtesies (tiṣbaḥ ʿala khēr, ʿan iznak, naʿīman,
      kell sene w-enta sālem, Ramaḍān karīm, ʿĪd mbārak, condolences). Reactions → ʿan jadd?,
      maʿʾūl?, akīd, ṭabʿan, ana kamān, ḥilu, ya rēt, ya ḥarām, ʿala rāḥtak, mā fī dāʿi…
      Questions → learner lifelines (kīf bitʾūl hāda bil-ʿarabi?, shū yaʿni hal-kilme?…) and fīni
      ṣawwer? (with the doc's photo warning). Getting Around → directions you'll hear, more taxi
      phrases (nazzelni hōn, shaghghel el-ʿaddād), places incl. Syrian el-karāj. Souq → shopping and
      money/change (frāṭa, ṣarrāf, bil-līra ej-jdīde?). Food → restaurant phrases, coffee sugar levels,
      sufra dāyme. Health → emergencies (lost passport/wallet, police, ambulance, thief) and pharmacy.
    - Grammar notes: pronouns, possessive endings, fīni ("I can").
15. **Skipped "sit down" (ʾʿod)**: written phonetically it reads as aʿūd ("I return"), which would teach
    the wrong word. Tfaḍḍal already covers "please sit".
16. **Topic files renumbered** (01–14) to slot the new topics in a learning order. Phrase ids are
    unchanged, so saved favorites and progress keep working.
17. **Dark mode as a choice, not just the OS**: header toggle plus Auto/Light/Dark in Settings; CSS colors
    are variables, switched by `data-theme` on `<html>`, and an inline script in `index.html` applies the
    saved theme before React loads.
18. **Offline caching strategy**: navigations network-first (new deploys show up immediately, with the
    cached page as fallback); hashed assets and MP3s cache-first. Media Range requests are re-fetched as
    full files, because a 206 partial response can't be cached. Bulk download runs from the page with 6
    parallel fetches and progress, and asks for persistent storage.
19. **Progress = "learned"**, set by Speak practice "Got it" or the card's Mark learned button. Quiz
    answers don't count; one lucky multiple-choice guess isn't learning.
20. **CLAUDE.md content rule updated** to record the owner's permission to go beyond the doc.
