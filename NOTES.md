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
- **Audio**: 735 distinct Arabic strings × normal + slow = 1,470 MP3s (~26 MB, `ar-SY-LaithNeural` since
  round 3, see decision 21),
  `failed=0`. Every phrase, alt form, reply, breakdown word (where it is a real word), sound example and
  grammar example plays.
- **App** (`src/`): hash routing, no router dependency. Built phone-first (round 3): see "Phone" below.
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
  - **"Sounds like" spelling** under every phrase, reply and form: `marḥaba` → **MAR**-ha-ba,
    `ʾaddēsh` → 'ad-**DAYSH**. It is derived from the transliteration by `src/phonetic.js` (plain letters,
    syllables split, stressed syllable in capitals by the doc's own stress rule), so it never drifts from the
    content. A key is on the Sounds page; it can be hidden in Settings.
  - **Phone** (designed for a portrait Android, e.g. Galaxy S26 Ultra): bottom tab bar (Learn, Speak, Quiz,
    Saved, More) in thumb reach; compact sticky header with search + theme; two-up topic tiles; topic intro
    and tips folded into "About this topic"; section chips in one swipeable sticky row; stacked 46px audio
    buttons; finger-sized quiz answers that scroll the result into view; full-width practice buttons;
    "Continue" to the last topic on Home; a floating now-playing bar with Stop during Listen to all, which
    also keeps the screen awake and shows lock-screen controls (Media Session); short vibration on quiz
    answers (setting); safe-area insets; no double-tap zoom delay. Wide screens keep the top navigation.
  - **Report bad audio**: "🚩 Audio sounds wrong?" in a phrase's details; Settings → Audio problems lists
    them with Share/Copy, so the owner can send a list to fix.
  - **Offline / installable (PWA)**: a service worker keeps the app shell and every played clip;
    "Download all audio" in Settings caches all 1,470 clips for no-signal use. There is an Offline
    badge in the header, and a web manifest with PNG + maskable icons so Android offers "Install app" (button
    in Settings and More when Chrome allows it).
- **Checks**: `npm run check` (Playwright) serves `dist/`, opens every topic and main view, plays audio
  and confirms the MP3 reaches `playing`. It also tests the theme toggle (background changes, persists
  across reload), Settings themes, hide meanings, Listen to all (≥2 clips in sequence) + stop, record
  yourself (fake mic), each quiz mode, quiz keyboard shortcuts, practice + progress on home, favorites,
  search and service worker registration. A second **phone pass** (412×915, touch) checks the bottom tab
  bar, the sounds-like line (MAR-ha-ba), ≥44px audio buttons, the now-playing bar + stop, flag → Settings
  list, Continue, the More menu, and that no page scrolls sideways. It fails on any console error, page error, failed request or
  HTTP ≥ 400. `node scripts/check.mjs <url>` runs it against the live site. Offline mode was verified
  once by hand-run script: download all → go offline → reload → audio plays.

## Workflow

```
npm run audio      # after any content change (add --prune when strings are removed)
npm run build
npm run check
```

### Audio audit (optional, needs an NVIDIA GPU)

`scripts/audit_audio.py` makes a machine "listen" to every clip and compares what it heard with the written
Arabic (character error rate). Two listeners: Whisper large-v3 (strong, but biased toward real words and prone
to inventing text on 1-word clips) and wav2vec2 XLSR Arabic CTC (`--engine ctc`, no language model, writes the
letters it hears, so a swallowed syllable shows as missing letters). `--voice X` synthesizes and audits another
voice. Setup (gitignored venv):

```
python -m venv .tools/asr
.tools/asr/Scripts/python -m pip install faster-whisper edge-tts nvidia-cublas-cu12 "nvidia-cudnn-cu12==9.*" transformers
.tools/asr/Scripts/python -m pip install torch --index-url https://download.pytorch.org/whl/cu128
.tools/asr/Scripts/python -X utf8 scripts/audit_audio.py [--engine ctc] [--voice ar-SY-AmanyNeural]
```

Results land in `.tools/audit/<voice>[.ctc].json`, worst first.

## Decisions (made unattended)

1. **Glottal-stop spelling.** Where Damascene turns q into ʾ, `ar` is written with hamza
   (أدّيش, أهوة, هلّأ, طريء, السّوء, ألبك, رأمك, دأيأة), not ق. The voice reads exactly what is
   written, so this gets the dialect sound. Conventional Syrian spelling would use ق and make the voice
   say q. Words the doc keeps with q (funduq, twaqqef) keep ق. On the Sounds page, qahwa (قهوة) and
   kalb (كلب) are labelled "contrast" examples, so the q and k are meant.
2. **Tashkeel, used sparingly**: mainly to tell gendered suffixes apart (كيفَك / كيفِك, بَدَّك / بَدِّك)
   and to steer dialect vowels. Heavy vowel marking risks pushing the voice toward MSA.
3. ~~Voice stays `ar-SY-AmanyNeural`~~ (replaced by decision 21: switched to Laith after a measured audit).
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

### Round 3 (2026-12-01): audio quality, sounds-like spelling, phone

21. **Voice switched from Amany to `ar-SY-LaithNeural`.** The owner heard marḥaba lose its final "ba". A
    spectrogram showed Amany devoices the last syllable (every spelling tried: مرحبا, مَرْحَبا, مَرحَبا, with
    ! or .), and the CTC listener heard Amany's clip as مرحاب. I audited all 735 strings in both voices with
    two independent listeners. Laith won on both:

    | | Whisper error | CTC error | final vowel heard (Whisper / CTC) |
    |---|---|---|---|
    | Amany | 0.323 | 0.290 | 72% / 70% |
    | Laith | 0.273 | 0.254 | 78% / 76% |

    Where both listeners agree that one voice failed and the other was fine: Amany failed 16 strings (incl.
    kīfik?, shū, fī?, yislamu, ʾaddēsh), Laith 4 (itʿallam, el-aḥad, marḥabtēn, wallah). Amany also mangled
    core phrases Laith says correctly: tfaḍḍal (heard صدال), maʿ es-salāme, yaʿṭīk el-ʿāfye, mā baḥki ʿarabi.
    Absolute error stays well above zero for both voices; much of it is the listeners (Whisper writes numbers
    as digits and MSA spellings; the CTC model hears Laith's ḥ as f). So the audio is a good Syrian TTS voice,
    not a native recording; the app says so in Settings and lets the learner flag bad clips.
22. **No punctuation trick.** Ending every clip with "!" helped final vowels slightly (76 vs 68 of 120) but makes
    every phrase exclaimed and breaks question intonation, so the text is sent as written.
23. **Offline caches bumped to v2** so phones drop the old Amany clips; "Download all audio" now also deletes
    cached clips the app no longer uses.
24. **"Sounds like" spelling is generated, not hand-written**: `src/phonetic.js` turns each transliteration into
    plain syllables with the stress rule from the doc (acute accents in the transliteration override it).
    Short prefixes (el-, bil-, la-) never take stress; bare w-/b- stay attached with a dash. ʾ and ʿ both
    show as ', ḥ as h, emphatics as plain letters; the transliteration line keeps the precise form. It is
    a guide, and the Sounds page key says to trust the audio when they disagree.
25. **Phone layout breakpoint at 760px**: below it, bottom tab bar with Learn/Speak/Quiz/Saved/More (Sounds,
    Grammar, Search, Settings move into More, Search also in the header); above it, the original top nav.
    Topic intros fold into "About this topic" on phones (open by default on wide screens).
26. **Listen to all on phones** keeps the screen on (Wake Lock) and shows lock-screen controls (Media Session),
    because a sleeping screen would pause the gaps between clips.
