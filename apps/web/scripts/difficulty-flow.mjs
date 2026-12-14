// Browser flow for the difficulty chosen up front (docs/feedback/streams/g-difficulty.md; acceptance
// rows 6.3 and 6.4 as a person sees them), in headless Chromium against a site that is already
// running with the fixture pipeline:
//   1. the design sheet has the difficulty question, with its default read from the prompt's words;
//   2. the three levels are offered with plain help;
//   3. the finished job says what the playtests found, in one plain sentence ("How it plays");
//   4. the play page shows the chosen difficulty;
//   5. the gallery card shows it too.
//
// Usage (from the repo root; Playwright resolves from the machine's global NODE_PATH):
//   PIPELINE=fake FAKE_PIPELINE_STEP_MS=300 pnpm --filter @gen/web exec next dev -p 3100    # the site
//   scripts/heavy.sh --browser node apps/web/scripts/difficulty-flow.mjs --base http://localhost:3100 --out /tmp/difficulty-flow
// Flags:
//   --base URL   the site (required; this script never starts a server)
//   --out DIR    screenshots (default apps/web/scripts/out/difficulty-flow, git-ignored)
// It makes no model call and touches nothing but that site. One PASS or FAIL line per step; exit 1 on any FAIL.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = dirname(fileURLToPath(import.meta.url));
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = (arg("base", "") || "").replace(/\/+$/, "");
if (!base) {
  console.error("usage: difficulty-flow.mjs --base http://localhost:3100 [--out DIR]");
  process.exit(2);
}
const out = resolve(arg("out", join(here, "out", "difficulty-flow")));
await mkdir(out, { recursive: true });

let failed = 0;
let page;
async function step(name, fn) {
  try {
    const note = await fn();
    console.log(`PASS ${name}${note ? `: ${note}` : ""}`);
    return true;
  } catch (err) {
    failed++;
    console.log(`FAIL ${name}: ${String(err?.message ?? err).split("\n")[0]}`);
    try {
      await page?.screenshot({ path: join(out, `fail-${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`) });
    } catch {
      /* the page may be gone */
    }
    return false;
  }
}
const expect = (ok, message) => {
  if (!ok) throw new Error(message);
};

const browser = await chromium.launch({ args: ["--disable-gpu"] });
page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
page.setDefaultTimeout(120_000);
const LABELS = { relaxed: "Relaxed", standard: "Balanced", tough: "Tough" };
// The prompt says "really hard": the sheet must come up with Tough chosen. The creator then picks Relaxed,
// so the later steps show the answer, not the default.
const CHOSEN = "relaxed";

const onSheet = await step("the design sheet asks the difficulty, defaulting to what the prompt says", async () => {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.locator("textarea").first().fill("A really hard climb up a frozen mountain, with a frost giant at the top");
  await page.locator('button[type="submit"]').first().click();
  const group = page.locator("fieldset", { has: page.locator('input[name="difficulty"]') });
  await group.waitFor();
  await group.scrollIntoViewIfNeeded();
  const checked = await page.locator('input[name="difficulty"]:checked').getAttribute("value");
  expect(checked === "tough", `the default is "${checked}", expected "tough" for a prompt that says "really hard"`);
  await group.screenshot({ path: join(out, "sheet-difficulty.png") });
  return `default ${checked}`;
});

if (onSheet) {
  await step("the three levels are offered with plain help", async () => {
    const group = page.locator("fieldset", { has: page.locator('input[name="difficulty"]') });
    const text = (await group.innerText()).replace(/\s+/g, " ");
    for (const v of ["relaxed", "standard", "tough"]) expect((await page.locator(`input[name="difficulty"][value="${v}"]`).count()) === 1, `no option "${v}"`);
    for (const word of ["Relaxed", "Balanced", "Tough", "new to games", "now and then", "practised"]) expect(text.includes(word), `the question does not say "${word}"`);
    expect(/playtest/i.test(text), "the help does not say the game is playtested for the level chosen");
    return text.slice(0, 120);
  });

  const made = await step("the finished job says what the playtests found, in one plain sentence", async () => {
    await page.locator(`input[name="difficulty"][value="${CHOSEN}"]`).check();
    const review = page.locator('input[name="review"]');
    if ((await review.count()) && (await review.isChecked())) await review.uncheck();
    await page.getByRole("button", { name: /Generate/ }).click();
    // The creator's notes on a finished job (lib/notes.ts): the "How it plays" section, on the progress
    // screen and again on the play page the job opens.
    const note = page.getByTestId("build-playtest").first();
    await note.waitFor({ timeout: 240_000 });
    const text = ((await note.locator("li, p").last().textContent()) ?? "").trim();
    expect(/^Playtested for a (relaxed|balanced|tough) game/.test(text), `the line reads "${text}"`);
    expect(text.includes("relaxed"), `the line is not about the chosen difficulty: "${text}"`);
    // The line carries the test player's note (TEST_PLAYER_NOTE in @gen/spec), the honest part of it, so it is
    // longer than a bare result: up to 280 characters, one sentence, and the note must be in it (it may not
    // quietly disappear). After round C, with stream F: the result as one short sentence, the note under it.
    expect(text.includes("a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries"), `the line lost the test player's note: "${text}"`);
    expect(text.length < 280 && text.endsWith("."), `not one plain sentence: "${text}"`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(out, "progress-playtest-line.png") });
    return text;
  });

  if (made) {
    const played = await step("the play page shows the chosen difficulty", async () => {
      await page.waitForURL(/\/g\//, { timeout: 60_000 });
      const tag = page.getByTestId("difficulty-tag").first();
      await tag.waitFor({ timeout: 60_000 });
      const text = ((await tag.textContent()) ?? "").trim();
      expect(text === LABELS[CHOSEN], `the tag reads "${text}", expected "${LABELS[CHOSEN]}"`);
      await page.locator("header").first().screenshot({ path: join(out, "play-difficulty-tag.png") });
      return text;
    });

    if (played) {
      await step("the gallery card shows the chosen difficulty", async () => {
        const id = new URL(page.url()).pathname.split("/").filter(Boolean).pop();
        // Every finished game is published; an older build needs the creator's click.
        const publish = page.getByRole("button", { name: /^Publish$/ });
        if (await publish.count()) {
          await publish.click();
          await page.getByRole("button", { name: /Publish it/ }).click();
          await page.waitForTimeout(1500);
        }
        await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded" });
        const card = page.locator("article", { has: page.locator(`a[href*="${id}"]`) }).first();
        await card.waitFor({ timeout: 60_000 });
        const tag = card.getByTestId("difficulty-tag");
        await tag.waitFor({ timeout: 30_000 });
        const text = ((await tag.textContent()) ?? "").trim();
        expect(text === LABELS[CHOSEN], `the card's tag reads "${text}", expected "${LABELS[CHOSEN]}"`);
        await card.screenshot({ path: join(out, "gallery-card-difficulty.png") });
        return `${id}: ${text}`;
      });
    }
  }
}

await browser.close();
console.log(failed ? `${failed} step(s) failed` : "all steps passed");
process.exit(failed ? 1 : 0);
