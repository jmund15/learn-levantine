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

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
// Record every media play: which file, and whether it actually started playing or errored.
await page.addInitScript(() => {
  window.__plays = [];
  const orig = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const rec = { src: this.src, state: "pending" };
    window.__plays.push(rec);
    this.addEventListener("playing", () => (rec.state = "playing"), { once: true });
    this.addEventListener("error", () => (rec.state = "error"), { once: true });
    return orig.call(this);
  };
});
const errors = [];
const audioOk = [];
page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("requestfailed", (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`);
  else if (r.url().endsWith(".mp3")) audioOk.push(r.url());
});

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

for (const nav of ["Sounds", "Grammar", "Speak", "Quiz", "Saved", "Search", "Learn"]) {
  await page.locator(`[data-testid="nav-${nav}"]`).click();
  await page.waitForTimeout(200);
  step(`nav ${nav}`);
}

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

await go("#/practice/greetings");
await page.getByRole("button", { name: "Check" }).click();
await page.getByRole("button", { name: "Got it" }).click();
step("practice");

await go("#/c/start-here");
await page.locator(".fav-btn").first().click();
await go("#/favorites");
if (!(await page.locator('[data-testid="phrase"]').count())) errors.push("favorite did not appear on Favorites");
step("favorites");

await go("#/search");
await page.locator("input.search").fill("addesh");
if (!(await page.locator('[data-testid="phrase"]').count())) errors.push("search for 'addesh' found nothing");
step("search");

await browser.close();
if (server) await new Promise((r) => server.httpServer.close(r));

console.log(`\nAudio clips played: ${audioPlayed}; MP3 responses: ${audioOk.length}`);
if (audioPlayed === 0) errors.push("no audio clip played");
if (errors.length) {
  console.error(`FAILED with ${errors.length} problem(s):\n` + errors.join("\n"));
  process.exit(1);
}
console.log("OK: no console errors");
