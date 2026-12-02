// Smoke test: load the built site, open every main view, click audio buttons, fail on console errors.
// Usage: npm run build && npm run check            (serves dist/ with vite preview)
//        node scripts/check.mjs https://example/   (checks a deployed URL)
import { chromium } from "playwright";
import { preview } from "vite";

const external = process.argv[2];
let server;
let base = external;
if (!base) {
  server = await preview({ preview: { port: 4317, strictPort: false, open: false }, logLevel: "warn" });
  base = server.resolvedUrls.local[0];
}
if (!base.endsWith("/")) base += "/";

const browser = await chromium.launch({
  args: [
    "--autoplay-policy=no-user-gesture-required",
    "--use-fake-ui-for-media-stream", // auto-allow the microphone
    "--use-fake-device-for-media-stream", // synthetic mic input for "Record yourself"
  ],
});
let page = await browser.newPage();
// Record every media play: which file, and whether it actually started playing or errored.
const hookPlays = () => {
  window.__plays = [];
  const orig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const rec = { src: this.src, state: "pending" };
    window.__plays.push(rec);
    this.addEventListener("playing", () => (rec.state = "playing"), { once: true });
    this.addEventListener("error", () => (rec.state = "error"), { once: true });
    return orig.call(this);
  };
};
const errors = [];
const audioOk = [];
async function instrument(pg) {
  await pg.addInitScript(hookPlays);
  pg.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  pg.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  pg.on("requestfailed", (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  pg.on("response", (r) => {
    if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`);
    else if (r.url().endsWith(".mp3")) audioOk.push(r.url());
  });
}
await instrument(page);

const step = (s) => console.log(`- ${s}`);
const go = async (hash) => {
  await page.goto(`${base}${hash}`);
  await page.waitForSelector("main.main > *");
};
let audioPlayed = 0;
const clickAudio = async (label) => {
  await page.evaluate(() => (window.__plays = []));
  await page.locator('[data-testid="play"]').first().click({ force: true });
  try {
    await page.waitForFunction(() => window.__plays.some((p) => p.state !== "pending"), null, { timeout: 5000 });
  } catch {}
  const plays = await page.evaluate(() => window.__plays);
  const ok = plays.find((p) => p.state === "playing" && p.src.endsWith(".mp3"));
  if (ok) audioPlayed++;
  else errors.push(`audio did not play on ${label}: ${JSON.stringify(plays)}`);
};

// Progress saved by older versions ("category/id" keys, "learned" marks) carries over.
await go("");
await page.evaluate(() => {
  localStorage.setItem("ll-favorites", JSON.stringify(["start-here/marhaba", "questions/shu-ismak"]));
  localStorage.setItem("ll-learned", JSON.stringify(["start-here/baddi", "souq/bi-addesh-hada"]));
});
await page.reload();
await page.waitForSelector("main.main > *");
await go("#/favorites");
const migratedFavs = await page.locator('[data-testid="phrase"]').count();
if (migratedFavs !== 2) errors.push(`old favorites not migrated (${migratedFavs} shown)`);
await go("#/");
const srsKeys = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("ll-srs") || "{}")));
const mig = await page.evaluate(() => {
  // useSrs writes the migrated cards on the first grade; until then they live in memory. Read the review CTA instead.
  return document.querySelector('[data-testid="review-cta"]')?.innerText || "";
});
if (!mig) errors.push("no review call-to-action on home");
step(`migration: 2 old favorites shown, srs keys ${srsKeys.length}, cta "${mig.replace(/\s+/g, " ")}"`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForSelector("main.main > *");
const tiles = await page.locator('[data-testid="category-tile"]').count();
if (tiles < 10) errors.push(`expected >=10 category tiles, got ${tiles}`);
step(`home: ${tiles} topics`);

const cats = await page.$$eval('[data-testid="category-tile"]', (as) => as.map((a) => a.getAttribute("href")));
for (const href of cats) {
  await go(href);
  const n = await page.locator('[data-testid="phrase"]').count();
  if (!n) errors.push(`no phrases on ${href}`);
  await clickAudio(href);
  // Expand the first card's details, play a slow clip.
  const more = page.locator(".more-btn").first();
  if (await more.count()) await more.click();
  await page.locator('[aria-label="Play slowly"]').first().click();
  step(`${href}: ${n} phrases, audio ok`);
}

for (const nav of ["Sounds", "Grammar", "Review", "Quiz", "Saved", "Search", "Settings", "Learn"]) {
  await page.locator(`[data-testid="nav-${nav}"]`).click();
  await page.waitForTimeout(200);
  step(`nav ${nav}`);
}

// Theme: header toggle flips light/dark and actually changes the background.
const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const bgBefore = await bg();
await page.locator('[data-testid="theme-toggle"]').click();
await page.waitForTimeout(300);
const themeAttr = await page.evaluate(() => document.documentElement.dataset.theme);
if (!["light", "dark"].includes(themeAttr)) errors.push(`theme toggle did not set data-theme (got ${themeAttr})`);
if ((await bg()) === bgBefore) errors.push("theme toggle did not change the background");
await page.reload();
await page.waitForSelector("main.main > *");
if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== themeAttr) errors.push("theme not persisted after reload");
step(`theme toggle → ${themeAttr}, persisted`);

// Settings page: explicit theme choices, hide-meanings, offline panel.
await go("#/settings");
for (const t of ["dark", "light", "auto"]) {
  await page.locator(`[data-testid="theme-${t}"]`).click();
  const got = await page.evaluate(() => document.documentElement.dataset.theme ?? "auto");
  if (got !== t) errors.push(`settings theme ${t} → data-theme ${got}`);
}
await page.getByText("Hide meanings").click();
await go("#/c/greetings");
if (!(await page.locator(".hidden-meaning").count())) errors.push("hide meanings did not blur any meaning");
await page.locator(".hidden-meaning").first().click();
await go("#/settings");
await page.getByText("Hide meanings").click();
if (!(await page.locator('[data-testid="cached-count"]').count())) errors.push("offline panel missing cached count");
step("settings: themes, hide meanings, offline panel");

// Play all: starts a sequence that plays more than one clip, then stops.
await go("#/c/greetings");
await page.evaluate(() => (window.__plays = []));
await page.locator('[data-testid="play-all"]').click();
try {
  await page.waitForFunction(() => window.__plays.filter((p) => p.state === "playing").length >= 2, null, { timeout: 15000 });
} catch {
  errors.push("play all did not play two clips in a row");
}
await page.locator('[data-testid="stop-all"]').click();
step("play all + stop");

// Record yourself (fake microphone) in phrase details.
await page.locator(".more-btn").first().click();
await page.locator('[data-testid="rec-start"]').first().click();
await page.waitForSelector('[data-testid="rec-stop"]', { timeout: 5000 }).catch(() => errors.push("recording did not start"));
await page.waitForTimeout(700);
await page.locator('[data-testid="rec-stop"]').first().click().catch(() => {});
await page.waitForSelector('[data-testid="rec-play"]', { timeout: 5000 }).catch(() => errors.push("recording did not finish"));
await page.locator('[data-testid="rec-play"]').first().click().catch(() => {});
step("record yourself");

await go("#/sounds");
await clickAudio("sounds");
await go("#/grammar/negation");
await clickAudio("grammar");

for (const mode of ["listen", "meaning", "reply", "build", "numbers"]) {
  await go(`#/quiz/${mode}`);
  await page.waitForSelector('[data-testid="quiz-question"]');
  if (mode === "build") {
    const n = await page.locator('[data-testid="build-tile"]').count();
    if (n < 4) errors.push(`build it: only ${n} tiles (expected the words plus decoys)`);
    await page.locator('[data-testid="build-tile"]').first().click();
    await page.locator('[data-testid="build-tile"]').first().click();
    await page.locator('[data-testid="build-check"]').click();
  } else {
    await page.locator('[data-testid="quiz-option"]').first().click();
  }
  await page.locator('[data-testid="quiz-next"]').click();
  await page.waitForSelector('[data-testid="quiz-question"]');
  step(`quiz ${mode}`);
}

// Keyboard: answer with "1", next with Enter.
await go("#/quiz/listen");
await page.waitForSelector('[data-testid="quiz-question"]');
await page.keyboard.press("1");
await page.waitForSelector('[data-testid="quiz-next"]', { timeout: 3000 }).catch(() => errors.push("key 1 did not answer"));
await page.keyboard.press("Enter");
await page.waitForTimeout(200);
if (await page.locator('[data-testid="quiz-next"]').count()) errors.push("Enter did not go to the next question");
step("quiz keyboard");

// Quiz answers feed the review schedule.
const quizCards = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("ll-srs") || "{}")).length);
if (quizCards < 1) errors.push("quiz answers did not reach the review schedule");
step(`quiz → review schedule: ${quizCards} cards`);

// Review: a new card is introduced (everything shown), then a due card is recall-tested and self-graded.
await page.evaluate(() => localStorage.removeItem("ll-srs"));
await go("#/review/greetings");
await page.waitForSelector('[data-testid="learn-it"]');
await page.locator('[data-testid="learn-it"]').click();
await page.waitForTimeout(150);
const afterLearn = await page.evaluate(() => JSON.parse(localStorage.getItem("ll-srs") || "{}"));
if (Object.keys(afterLearn).length !== 1) errors.push(`learn it did not schedule the card: ${JSON.stringify(afterLearn)}`);
await page.evaluate(() =>
  localStorage.setItem("ll-srs", JSON.stringify({ marhaba: { ivl: 3, ease: 2.5, reps: 2, lapses: 0, due: Date.now() - 1000 } }))
);
await page.reload();
await page.waitForSelector('[data-testid="flash-check"]');
if (await page.locator('[data-testid="flash-back"]').count()) errors.push("review shows the answer before checking");
await page.locator('[data-testid="flashcard"] .prompt-en').click(); // tap the card to flip
await page.waitForSelector('[data-testid="flash-back"]');
await page.locator('[data-testid="grade-good"]').click();
const graded = await page.evaluate(() => JSON.parse(localStorage.getItem("ll-srs")).marhaba);
if (!(graded.ivl > 3 && graded.due > Date.now())) errors.push(`grading Good did not push the card back: ${JSON.stringify(graded)}`);
await go("#/");
if (!(await page.locator('[data-testid="review-cta"]').count())) errors.push("no review call-to-action on home");
step(`review: learn it, tap to flip, grade good → next in ${graded.ivl} d`);

// Words: forms, every phrase using the word, and "don't mix up" links between senses.
await go("#/c/everyday-words/mnih");
await page.waitForSelector('[data-testid="used-in"]');
const uses = await page.locator('[data-testid="used-in"] .entry-link').count();
if (uses < 2) errors.push(`mnīḥ lists only ${uses} phrases using it`);
await go("#/c/everyday-words/hon");
const see = await page.locator('[data-testid="see-also"]').innerText().catch(() => "");
if (!see.includes("Tfaḍḍal")) errors.push(`hōn does not point to tfaḍḍal: ${see}`);
await page.locator('[data-testid="see-also"] .go').first().click();
await page.waitForSelector("#item-tfaddal.open");
step(`words: mnīḥ used in ${uses}, hōn ↔ tfaḍḍal link opens the entry`);

await go("#/essentials");
const core = await page.locator('[data-testid="phrase"]').count();
if (core < 25) errors.push(`essentials page shows ${core} phrases`);
await clickAudio("essentials");
step(`essentials: ${core}`);

// Culture: norms with their phrases; phrase cards link back to the norms that mention them.
await go("#/culture");
const normCount = await page.locator('[data-testid="norm"]').count();
if (normCount < 15) errors.push(`culture page shows ${normCount} norms`);
await clickAudio("culture");
await go("#/c/greetings/asef");
await page.waitForSelector('[data-testid="culture-links"]');
await page.locator('[data-testid="culture-links"] a').first().click();
await page.waitForSelector("#norm-sorry.focus");
step(`culture: ${normCount} norms, āsef → "Saying sorry" norm`);

await go("#/c/greetings");
await page.locator(".fav-btn").first().click();
await go("#/favorites");
if (!(await page.locator('[data-testid="phrase"]').count())) errors.push("favorite did not appear on Favorites");
step("favorites");

await go("#/search");
await page.locator("input.search").fill("addesh");
if (!(await page.locator('[data-testid="phrase"]').count())) errors.push("search for 'addesh' found nothing");
step("search");

if (!external) {
  const sw = await page.evaluate(async () => !!(await navigator.serviceWorker?.getRegistration()));
  if (!sw) errors.push("service worker not registered");
  step(`service worker registered: ${sw}`);
}

// ---- Phone pass: portrait Android-size viewport, touch ----
const phone = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
page = await phone.newPage();
await instrument(page);
const noSideScroll = async (where) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 1) errors.push(`phone: page scrolls sideways by ${over}px on ${where}`);
};
await go("#/c/greetings");
const navPos = await page.evaluate(() => {
  const r = document.querySelector("nav.nav").getBoundingClientRect();
  return { bottom: Math.round(window.innerHeight - r.bottom), fixed: getComputedStyle(document.querySelector("nav.nav")).position };
});
if (navPos.fixed !== "fixed" || navPos.bottom > 1) errors.push(`phone: tab bar not pinned to the bottom ${JSON.stringify(navPos)}`);
const phon = await page.locator('[data-testid="phonetic"]').first().innerText();
if (phon !== "MAR-ha-ba") errors.push(`phone: sounds-like for marḥaba is "${phon}"`);
const btn = await page.locator('[data-testid="play"]').first().boundingBox();
if (btn.width < 44 || btn.height < 44) errors.push(`phone: audio button only ${btn.width}x${btn.height}px`);
await noSideScroll("topic");
await clickAudio("phone topic");
await page.locator('[data-testid="play-all"]').tap();
await page.waitForSelector('[data-testid="now-playing"]', { timeout: 5000 }).catch(() => errors.push("phone: no now-playing bar"));
await page.locator('[data-testid="np-stop"]').tap().catch(() => {});
await page.waitForTimeout(200);
if (await page.locator('[data-testid="now-playing"]').count()) errors.push("phone: now-playing bar did not stop");
step("phone: bottom tabs, sounds-like spelling, 44px audio buttons, listen-all bar");

await page.locator(".more-btn").first().tap();
await page.locator('[data-testid="flag-audio"]').first().tap();
await go("#/settings");
if ((await page.locator('[data-testid="audio-flags"] li').count()) !== 1) errors.push("phone: flagged audio not listed in Settings");
await noSideScroll("settings");
step("phone: flag audio → Settings list");

await go("#/");
if (!(await page.locator('[data-testid="continue"]').count())) errors.push("phone: no Continue link on home");
await noSideScroll("home");
await page.locator('[data-testid="nav-More"]').tap();
await page.waitForSelector('[data-testid="more-item"]');
await page.locator('[data-testid="more-item"]').first().tap();
await page.waitForSelector('[data-testid="norm"]');
await noSideScroll("culture (from More)");
for (const h of ["#/quiz/listen", "#/quiz/build", "#/review", "#/essentials", "#/culture", "#/c/everyday-words/mnih", "#/grammar", "#/search", "#/favorites"]) {
  await go(h);
  await noSideScroll(h);
}
// Phone review: the grade buttons fit in one row, each big enough to tap.
await page.evaluate(() =>
  localStorage.setItem("ll-srs", JSON.stringify({ shukran: { ivl: 2, ease: 2.5, reps: 2, lapses: 0, due: Date.now() - 1000 } }))
);
await go("#/review/greetings");
await page.reload(); // a hash-only goto keeps the page, and the tab bar read storage before we wrote it
await page.waitForSelector('[data-testid="flashcard"]');
await page.locator('[data-testid="flashcard"] .tap-hint').tap();
await page.waitForSelector('[data-testid="grade-good"]');
const boxes = await page.$$eval(".btn.grade", (bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.width), Math.round(r.height)]));
if (new Set(boxes.map((b) => b[0])).size !== 1 || boxes.some((b) => b[1] < 70 || b[2] < 44)) errors.push(`phone: grade buttons ${JSON.stringify(boxes)}`);
if (!(await page.locator('[data-testid="due-badge"]').count())) errors.push("phone: no due badge on the Review tab");
await noSideScroll("review back");
step("phone: continue, More menu, review grades, due badge, no sideways scrolling");

await browser.close();
if (server) await new Promise((r) => server.httpServer.close(r));

console.log(`\nAudio clips played: ${audioPlayed}; MP3 responses: ${audioOk.length}`);
if (audioPlayed === 0) errors.push("no audio clip played");
if (errors.length) {
  console.error(`FAILED with ${errors.length} problem(s):\n` + errors.join("\n"));
  process.exit(1);
}
console.log("OK: no console errors");
