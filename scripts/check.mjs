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
  await page.locator('[data-testid="play"]').first().click();
  try {
    await page.waitForFunction(() => window.__plays.some((p) => p.state !== "pending"), null, { timeout: 5000 });
  } catch {}
  const plays = await page.evaluate(() => window.__plays);
  const ok = plays.find((p) => p.state === "playing" && p.src.endsWith(".mp3"));
  if (ok) audioPlayed++;
  else errors.push(`audio did not play on ${label}: ${JSON.stringify(plays)}`);
};

await go("");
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

for (const nav of ["Sounds", "Grammar", "Speak", "Quiz", "Saved", "Search", "Settings", "Learn"]) {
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
await go("#/c/start-here");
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
    while (await page.locator(".build-pool .chip").count()) await page.locator(".build-pool .chip").first().click();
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

await go("#/practice/greetings");
await page.getByRole("button", { name: "Check" }).click();
await page.getByRole("button", { name: "Got it" }).click();
await go("#/");
if (!(await page.getByText(/1 of \d+ learned/).count())) errors.push("learned progress not shown on home");
step("practice + progress");

await go("#/c/start-here");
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
await page.waitForSelector(".symbol-grid");
await noSideScroll("sounds");
for (const h of ["#/quiz/listen", "#/practice", "#/grammar", "#/search", "#/favorites"]) {
  await go(h);
  await noSideScroll(h);
}
step("phone: continue, More menu, no sideways scrolling");

await browser.close();
if (server) await new Promise((r) => server.httpServer.close(r));

console.log(`\nAudio clips played: ${audioPlayed}; MP3 responses: ${audioOk.length}`);
if (audioPlayed === 0) errors.push("no audio clip played");
if (errors.length) {
  console.error(`FAILED with ${errors.length} problem(s):\n` + errors.join("\n"));
  process.exit(1);
}
console.log("OK: no console errors");
