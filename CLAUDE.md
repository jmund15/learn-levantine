# Learn Levantine

A web app for learning to **speak** Levantine Arabic. Speaking and listening come first; reading and writing Arabic script are secondary. Every phrase has audio. Concept model: `C:\Users\jmund\Creation\LearnJapanese` (phrases by category, breakdowns, grammar notes, quizzes, favorites, normal + slow audio). Copy its goals, not its code: it is one large JSX file with inline data, and this app should be cleaner.

Content source: `Spoken Syrian Arabic for Travelers - REFERENCE DOC.docx`, extracted to `reference/reference.md` (read this one). Both are gitignored: the repo is public, the doc stays local. Dialect: **Damascene Syrian (Shāmi)**. Topics and scope come from that document; cover every section, word, phrase, reaction and question it lists. The doc writes phrases in Latin transliteration; you supply the Arabic-script `"ar"` spelling for audio. The document is the core, not the limit: the owner approved (2026-12-01) adding other common, high-value conversational words, phrases and questions. Keep additions standard, common Damascene forms, consistent with the rest, and list them in `NOTES.md`.

## Run unattended
The owner is usually away while this app is built. Do not stop to ask. Make the call you would recommend, note it in `NOTES.md` under "Decisions", and keep going. Stop only for something irreversible outside this repo.

## Stack
- Vite 8 + React 19, plain JSX, no TypeScript. `npm run dev`, `npm run build`.
- Deploy: GitHub Actions (`.github/workflows/deploy.yml`) builds and publishes to GitHub Pages on every push to `main`. Repo: `jmund15/learn-levantine`. Check a deploy with `gh run list --limit 3` and `gh run watch`.
- `vite.config.js` uses `base: "./"`, so the site works under the Pages sub-path.

## Content
- All learning content lives as JSON under `content/`. The app imports it; no content inline in components.
- Any string under an `"ar"` key (any depth, any file) gets audio. Use that key only for Arabic text that should be spoken.
- Write `"ar"` in Arabic script, spelled the way the **dialect** sounds (e.g. شو, كيفك, بدّي), not in MSA. The voice reads exactly what is written, so dialect spelling is how you get dialect audio. Add short vowels (tashkeel) where the voice mispronounces a word.
- Show a Latin transliteration (`"translit"`) as the primary text for each phrase, Arabic script beside it, English meaning below.
- Each entry lives in exactly one topic. Entry `id`s are unique across all files: they are the keys for progress
  and favorites, so don't rename them (if you must, add the old id to `ALIASES` in `src/data.js`).
- Put variants of a word or phrase in its `alt` forms (with `label` and `en`), not in a new entry. When two entries
  share an English meaning, make each `en` say which sense it is and link them with `see: [{id, why}]`.
- `"core": true` marks the essentials (Essentials page, introduced first in Review).
- `content/culture.json` holds etiquette norms. They link to entries by id (`phrases: [...]`); never copy phrases into it.

## Audio
- `python scripts/gen_audio.py` (or `npm run audio`) makes normal + slow MP3s for every `"ar"` string with edge-tts (free Microsoft neural voices, no key). Output: `public/audio/*.mp3` and `src/audio_manifest.json`. Reruns only fetch new text. `--prune` deletes unused files. Exit code 1 lists failed strings.
- Voice and speeds: `content/config.json`. Levantine voices: `ar-LB-LaylaNeural`, `ar-LB-RamiNeural` (Lebanon), `ar-SY-AmanyNeural`, `ar-SY-LaithNeural` (Syria), `ar-JO-SanaNeural`, `ar-JO-TaimNeural` (Jordan; closest to Palestinian). Set to `ar-SY-AmanyNeural` (Damascene). Switch to `ar-SY-LaithNeural` only if it reads the dialect spelling better. Changing voice or rate regenerates everything; run `--prune` after.
- `src/audio.js` `play(ar, slow)` plays the MP3, or falls back to the browser's Arabic voice if a string has no MP3.
- Commit the MP3s and manifest. CI does not generate audio.
- After any content change: `npm run audio`, then `npm run build`.

## Done means
1. Every content item from the reference doc is in `content/`, and `npm run audio` reports `failed=0`.
2. `npm run build` passes.
3. A Playwright check (add `playwright` as a dev dependency) loads the built site, opens every main view, and clicks an audio button with no console errors.
4. Pushed to `main`, the Pages deploy run is green, and the live URL loads.
5. `NOTES.md` lists the live URL, what was built, and every decision made unattended.
