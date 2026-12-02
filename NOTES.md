# Learn Levantine: build notes

**Live:** https://jmund15.github.io/learn-levantine/

## What was built

A speaking-first web app for Damascene Syrian Arabic (Shāmi). The local reference doc
(`reference/reference.md`, gitignored) is the core. Round 2 (2026-12-01) added common conversational
content beyond it, at the owner's request.

- **Content** (`content/`, all JSON, no content in components)
  - `phrases/01…13-*.json`: 13 topics, 451 entries, **each in exactly one place** (round 4): Greetings &
    Courtesy, Building Blocks, Core Words, Reactions & Fillers, Questions, Everyday Verbs, Small Talk & People,
    Time & Days, Getting Around, Numbers & Money, Souq & Bargaining, Food/Cafés & Stays, Health & Emergencies.
    Each topic has an intro, tips (cultural, currency and safety notes) and sections. Each entry has a globally
    unique `id` (also the progress key), `translit`, `ar`, `en`, and optionally `alt` (its **forms**: feminine,
    plural, "not", "very", other common variants, each with a label and meaning), `replies` (call-and-response),
    `breakdown` (word by word), `note`, `grammar`, `see` ("don't mix up" links between words whose English
    overlaps, with the reason), `core` (one of the 33 essentials), `value` (numbers).
  - **Words carry their forms.** mnīḥ (good) lists mnīḥa, mnāḥ, mū mnīḥ, ktīr mnīḥ, ana mnīḥ/mnīḥa; hāda lists
    hāy, hadōl, hād. Opening a word shows **every phrase in the app that uses it** (computed from the
    transliterations, so it never needs maintaining).
  - **Senses are explicit.** Where one English word covers different Syrian words, each entry says which
    meaning it is and links to the others: hōn "here (in this place)" ↔ tfaḍḍal "here you go (handing something
    over)" ↔ khōd "here, take it"; law samaḥt / min faḍlak / allāh ykhallīk / tfaḍḍal (four kinds of please);
    law samaḥt / ʿan iznak / ʿafwan (three kinds of excuse me); sukhn / ḥār / shōb (hot food, spicy, hot
    weather); ʿandi / maʿi; ē / mbala; yamīn (right, direction) vs mū hēk? (right?).
  - `culture.json` (round 5): **Culture & Etiquette**, 19 norms in two groups. *Talking like a local*: greet
    first, long greetings, asking (baddi + law samaḥt), thanking with blessings, when to say āsef, set replies,
    God-words (inshāʾallāh as a soft no, māshāʾallāh against envy), saying no gently, titles and gender,
    personal questions vs politics. *How to behave*: meeting in person and handshakes across genders, being a
    guest, the offer/insist/paying back-and-forth, dress and mosques, photos and checkpoints, Friday and Ramadan,
    bargaining manners, time/pace/tips, gestures. Each norm has do/don't lines and links to the phrase entries
    it mentions (no copies). Phrase cards show a "Culture" link back to every norm that mentions them, and topic
    "About" panels list the related norms. Page: `#/culture` (Home tile, hero button, More, wide-screen nav).
  - `sounds.json`: which Arabic this is and how it differs by region, the 6 throat/emphatic sound
    groups, the 4 Syrian sound shifts, vowel length and stress, and the Damascene vs Southern vs
    Egyptian/MSA comparison table.
  - `grammar.json`: 15 notes (addressing m/f, speaker gender, pseudo-verbs, b-/ʿam/raḥ, dropping b-,
    mā vs mū, negative imperative, questions, mbala, paired replies, numbers, old vs new pounds,
    pronouns, possessive endings, fīni = "I can").
- **Audio**: 766 distinct Arabic strings × normal + slow = 1,532 MP3s (~26 MB, `ar-SY-LaithNeural` since
  round 3, see decision 21),
  `failed=0`. Every phrase, alt form, reply, breakdown word (where it is a real word), sound example and
  grammar example plays.
- **App** (`src/`): hash routing, no router dependency. Built phone-first (round 3): see "Phone" below.
  - Learn: home with today's review (due + new counts), phrase of the day, and topic tiles with a mastery bar
    → topic page with cards (🔊 normal, 🐢 slow, ☆ favorite, mastery bars, tap for details). Details: forms,
    replies, don't mix up, word by word, used in, grammar links, your progress (mastery, next review, "I know
    this already", start over), **record yourself**, report bad audio. Links between entries open the target
    card in its topic (`#/c/<topic>/<id>`).
  - **Essentials** (`#/essentials`): the 33 survival phrases gathered from their topics (replaces the old
    Start Here topic, which copied them).
  - **Review** (spaced repetition, `src/srs.js`): one schedule per entry. New entries are introduced with
    everything shown (Learn it / I know it), come back a few minutes later as a recall test, then at growing
    intervals. A card shows only the prompt (Say it: the meaning; Hear it: the audio; or Mix); tap the card to see
    the answer, then grade yourself Again / Hard / Good / Easy (each button shows when the card returns).
    10 new per day by default (Settings), essentials first; "Learn 5 more new" when caught up. Decks: all,
    essentials, favorites, any topic. Mastery levels: New, Learning, Familiar (<7 d), Known (<21 d),
    Mastered. The Review tab shows a badge with the number waiting.
  - **Listen to all / Play section**: plays a topic or section hands-free, each phrase followed by its
    first reply (setting). The playing card is highlighted and scrolled into view. Any other audio
    button stops it.
  - Sounds, Grammar (each note lists the phrases that use it), Favorites (with Listen to all and Review),
    Search (diacritic-insensitive, also searches forms: `addesh` finds ʾaddēsh), section jump chips.
  - Quiz: Listening, Say it, Reply, Build it, Numbers. Every answer feeds Review (see decision 30), and
    questions favour entries that are due or shaky. Wrong options come from the same section and topic and
    match the answer's shape (question or not, similar length), so the answer can't be spotted by elimination.
    **Build it** mixes 2–3 decoy words into the tiles (another form of the same phrase first, e.g. baddik
    among the words of baddak?, then words from the same topic), has a Check button instead of finishing when
    the last tile is placed, and keeps the audio behind a hint button. Keys: 1–4 answer, Space replay, Enter
    check/next.
  - **Dark mode**: ☀️/🌙 button in the header, and Auto / Light / Dark in Settings. Saved, applied
    before first paint (no flash), and Auto follows OS changes live.
  - **Settings**: theme, Arabic script on/off, hide meanings (blurred; tap to reveal) for self-testing,
    include replies in Listen to all, new phrases per day, reset progress, offline download, keyboard shortcuts.
  - **"Sounds like" spelling** under every phrase, reply and form: `marḥaba` → **MAR**-ha-ba,
    `ʾaddēsh` → 'ad-**DAYSH**. It is derived from the transliteration by `src/phonetic.js` (plain letters,
    syllables split, stressed syllable in capitals by the doc's own stress rule), so it never drifts from the
    content. A key is on the Sounds page; it can be hidden in Settings.
  - **Phone** (designed for a portrait Android, e.g. Galaxy S26 Ultra): bottom tab bar (Learn, Review, Quiz,
    Saved, More) in thumb reach; compact sticky header with search + theme; two-up topic tiles; topic intro
    and tips folded into "About this topic"; section chips in one swipeable sticky row; stacked 46px audio
    buttons; finger-sized quiz answers that scroll the result into view; full-width review buttons;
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
  yourself (fake mic), each quiz mode (Build it must have decoy tiles), quiz keyboard shortcuts, quiz answers
  reaching the review schedule, Review (Learn it, tap to flip, grade Good pushes the card back), migration of
  round-3 favorites and learned marks, word cards (mnīḥ "used in", hōn → tfaḍḍal link opens the entry),
  Essentials, favorites, search and service worker registration. A second **phone pass** (412×915, touch) checks the bottom tab
  bar, the sounds-like line (MAR-ha-ba), ≥44px audio buttons, the now-playing bar + stop, flag → Settings
  list, Continue, the More menu, the four grade buttons in one row (≥44px), the due badge, and that no page
  scrolls sideways. It fails on any console error, page error, failed request or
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
8. ~~**Repeated items**~~ (replaced by decision 27: one home per entry): phrases that fit several topics appear in each. Same Arabic means the same MP3.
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
19. ~~**Progress = "learned"**~~ (replaced by spaced repetition, decision 29), set by Speak practice "Got it" or the card's Mark learned button. Quiz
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
25. **Phone layout breakpoint at 760px**: below it, bottom tab bar with Learn/Review/Quiz/Saved/More (Sounds,
    Grammar, Search, Settings move into More, Search also in the header); above it, the original top nav.
    Topic intros fold into "About this topic" on phones (open by default on wide screens).
26. **Listen to all on phones** keeps the screen on (Wake Lock) and shows lock-screen controls (Media Session),
    because a sleeping screen would pause the gaps between clips.

### Round 4 (2026-12-02): cleanup, words with forms, spaced repetition

27. **One home per entry.** Removed 26 duplicate entries (the whole Start Here topic copied nine phrases; fī, mā fī,
    lāzem, mumkin, shū hād, yaʿni were in two topics; three versions of "How much is this?"; two of "Can you help
    me?", "I'm okay", "Slowly, please", tfaḍḍal, ʾahwe/el-ʾahwe, yislamu īdēk; old-pound items that repeated a
    number's form). Where two copies differed, the kept entry took the other's breakdown, replies, notes and
    forms. Near-synonyms became forms of one entry (balki under yimken, ʿala rāsi under min ʿyūni, fīk tsāʿedni
    under mumkin tsāʿedni, ana jāy siyāḥa under ana sāʾiḥ; hāy/hadōl/hād under hāda, hadīk under hadāk).
    Pronouns moved into Building Blocks; Core Words regrouped (this/that, here/there, describing things, …).
    Topic order now starts with Greetings.
28. **Words that only lived inside phrases got their own entry with all forms**: mnīḥ (was only in mū mnīḥ and
    ana mnīḥ), ghāli, ḥār (was only in mū ḥār), plus the basic describing words a visitor needs and lacked: rkhīṣ,
    kbīr, zghīr, jdīd, ʾadīm, sukhn, bāred; khalāṣ, khōd; places el-funduq, es-sūʾ, el-ḥammām, el-mashfa,
    eṣ-ṣaydaliyye; maṣāri. "Used in" is computed, not written, so it can't drift.
29. **Spaced repetition replaces "learned".** A one-click "learned" mark said nothing about whether you still
    remember a phrase next week. Review uses an SM-2-style schedule (ease 2.5, learning steps 1 and 6 minutes, a
    lapse relearns and returns at half the old interval). New cards are shown in full first, because asking you to
    recall a phrase you have never seen is just a guess. Old "learned" marks became young cards spread over the
    next week, so they get checked rather than trusted; old favorites ("topic/id" keys and merged ids) map to the
    new ids (`resolveKey` in `src/data.js`).
30. **How quizzes count.** A multiple-choice hit is weaker evidence than recall, so a right answer only moves a
    card that is already due (as Hard, or Good if it was still learning) and puts an unseen entry into Review
    for tomorrow. A wrong answer always sends the entry back to learning. Quizzes pick due and shaky entries more
    often.
31. **Review is self-graded with no options.** Multiple choice can be answered by elimination; recall can't. The
    quiz modes stay for quick ear training, with harder wrong options.
32. **Build it has decoys and a Check button.** With only the right words it tested ordering, not knowledge. The
    first decoy is another form of the same phrase where possible (the gender ending you'd actually get wrong).
33. **Essentials are a flag, not a topic** (`"core": true`), shown on their own page and introduced first by Review.

### Round 5 (2026-12-02): culture and etiquette

34. **Culture content goes beyond the reference doc** (which covers only greeting before business and friendly
    souq bargaining). It is written from widely documented Damascene/Levantine norms and kept to what a visitor
    needs. It describes the cities; the intro says rural and conservative areas are more traditional and to
    follow local cues. Politics, the war and sect are flagged as topics to avoid with strangers.
35. **Norms reference entries by id instead of repeating phrases**, so there is still one home per phrase, and
    the norm ↔ phrase links are computed both ways.
36. **Everyday courtesy moved to the front.** Greetings became *Greetings & Courtesy*: "Please and thank you",
    "Sorry and excuse me" (āsef, ʿafwan, ʿan iznak, maʿlēsh, mā fī mushkile, basīṭa moved here from Reactions),
    and a new "Addressing people" section (ustāz, madām/ānise, ʿammo/khālto, ḥajj/ḥajje, ya shabāb; ustāz is an
    essential). Added iza bitrīd (Damascene "if you don't mind"), Kīf el-ʿēle?, tislam/tislami as forms of
    yislamu, āsfe and the replies maʿlēsh / mā ṣār shī to āsef, and khallīha ʿalēna (the shopkeeper's courtesy
    wave-off) in Souq. Pragmatic notes on baddi, law samaḥt, min faḍlak, shukran, kīfak, āsef, inshāʾallāh,
    māshāʾallāh and laʾ say how common they are and when to use them.
