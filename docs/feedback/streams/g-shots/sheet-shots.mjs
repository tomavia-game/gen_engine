// Run: PIPELINE=fake FAKE_PIPELINE_STEP_MS=300 SHOTS_WAIT_MS=1500 npx next dev -p 3417 (in apps/web), then
// scripts/heavy.sh --browser node docs/feedback/streams/g-shots/sheet-shots.mjs docs/feedback/streams/g-shots
// Drives the web app (PIPELINE=fake, in-process server) through the design sheet and the progress screen,
// taking two screenshots: the sheet with the difficulty question and the progress line once done.
import { createRequire } from "node:module";
const require = createRequire("/usr/local/lib/node_modules_global/");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://localhost:3417";
const OUT = process.argv[2];
const browser = await chromium.launch({ args: ["--disable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(120_000);

await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await page.locator("textarea").first().fill("A really hard climb up a frozen mountain, with a frost giant at the top");
await page.locator('button[type="submit"]').first().click();

// The design sheet.
const diff = page.locator("fieldset", { has: page.locator('input[name="difficulty"]') });
await diff.waitFor();
await diff.scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await diff.screenshot({ path: `${OUT}/sheet-difficulty.png` });
console.log("default checked:", await page.locator('input[name="difficulty"]:checked').getAttribute("value"));

// Pick Balanced, build straight away.
await page.locator('input[name="difficulty"][value="standard"]').check();
const review = page.locator('input[name="review"]');
if (await review.isChecked()) await review.uncheck();
await page.getByRole("button", { name: /Generate/ }).click();

// Progress: wait for the playtest line, then screenshot before the page opens the game.
const line = page.getByTestId("playtest-line");
await line.waitFor({ timeout: 180_000 });
console.log("line:", await line.textContent());
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/progress-playtest-line.png` });

// The play page with the difficulty tag.
await page.waitForURL(/\/g\//, { timeout: 30_000 });
const tag = page.getByTestId("difficulty-tag").first();
await tag.waitFor({ timeout: 60_000 });
console.log("play tag:", await tag.textContent());
await page.locator("header").first().screenshot({ path: `${OUT}/play-difficulty-tag.png` });

// Publish it and find its card in the gallery.
await page.getByRole("button", { name: /^Publish$/ }).click();
await page.getByRole("button", { name: /Publish it/ }).click();
await page.waitForTimeout(1500);
await page.goto(BASE + "/gallery", { waitUntil: "domcontentloaded" });
const card = page.locator("article", { has: page.getByTestId("difficulty-tag") }).first();
await card.waitFor({ timeout: 60_000 });
await card.screenshot({ path: `${OUT}/gallery-card-difficulty.png` });
await browser.close();
