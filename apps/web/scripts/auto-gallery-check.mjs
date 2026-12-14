// Walks the creator's flow against a running web app with the fixture pipeline and checks that a
// finished game lands in the gallery without a publish step:
// home page -> prompt -> design sheet (build straight away) -> progress -> play page -> gallery.
//
//   PIPELINE=fake pnpm dev                                    # from the repo root, or next dev -p <port>
//   (or pnpm --filter @gen/web dev:mock, with --prompt "... [reuse]" to see the reuse lines)
//   scripts/heavy.sh --browser node apps/web/scripts/auto-gallery-check.mjs --base http://localhost:3000 --out /tmp/gen-gallery
//
// Playwright is not a repo dependency: it resolves from the machine's global NODE_PATH.
// Exits non-zero when a step fails; writes progress.png (when the build changed something), play.png
// and gallery.png into --out.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = arg("base", "http://localhost:3000").replace(/\/$/, "");
const out = arg("out", "/tmp/gen-gallery");
const prompt = arg("prompt", "A lantern fox delivers letters through a sleepy village at night");
await mkdir(out, { recursive: true });

const results = [];
let failed = false;
const step = (name, ok, detail = "") => {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failed = true;
  console.log(results.at(-1));
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

// Types the prompt and submits it. On a cold dev server the form can be clicked before the page's script has
// started, which reloads the page instead of making a job; so it tries again until the design sheet opens.
async function submitPrompt() {
  for (let attempt = 0; attempt < 6; attempt++) {
    await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => undefined);
    await page.locator("textarea").first().fill(prompt);
    await page.locator('button[type="submit"]').first().click().catch(() => undefined);
    try {
      await page.waitForURL(/\/make\//, { timeout: 15_000 });
      return;
    } catch {
      if (!new URL(page.url()).pathname.startsWith("/make")) await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    }
  }
  throw new Error("the prompt was never accepted: the design sheet did not open");
}

// A person on a slow connection: the form is on screen before its script has loaded. What they type must not be
// lost and a press on Begin must not reload the page. The page's scripts are held back for a few seconds here.
async function slowScriptCheck() {
  const slow = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const typed = "A clockmaker's apprentice winds the town back to life";
  let release;
  const held = new Promise((r) => (release = r));
  let navigations = 0;
  slow.on("framenavigated", (f) => { if (f === slow.mainFrame()) navigations++; });
  await slow.route(/\/_next\/.*\.js(\?.*)?$/, async (route) => { await held; await route.continue().catch(() => undefined); });
  try {
    await slow.goto(`${base}/`, { waitUntil: "commit" });
    const field = slow.locator("textarea").first();
    await field.waitFor({ timeout: 30_000 });
    await field.fill(typed);
    const button = slow.locator('button[type="submit"]').first();
    step("before the page's script runs, Begin cannot be pressed", await button.isDisabled());
    const opacity = await button.evaluate((b) => getComputedStyle(b).opacity);
    step("and it looks as it always does", opacity === "1", `opacity ${opacity}`);
    await button.evaluate((b) => b.click());
    await slow.waitForTimeout(1500);
    const before = navigations;
    step("pressing it anyway does not reload the page", new URL(slow.url()).search === "" && before === 1, `${slow.url()} after ${before} load`);
    release();
    await slow.waitForFunction(() => !document.querySelector('button[type="submit"]')?.disabled, undefined, { timeout: 60_000 });
    step("when the script has loaded, what was typed is still there", (await field.inputValue()) === typed, await field.inputValue());
    step("and Begin can be pressed", !(await button.isDisabled()));
  } finally {
    release();
    await slow.close();
  }
}

try {
  await slowScriptCheck();
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  const homeText = await page.locator("body").innerText();
  step("home page does not name publishing as a step", !/publish/i.test(homeText));

  await submitPrompt();
  step("prompt accepted, design sheet open", true, page.url());

  // Build straight away: untick "Show me the plan first", then Generate.
  const review = page.locator('input[name="review"]');
  await review.waitFor({ timeout: 60_000 });
  if (await review.isChecked()) await review.uncheck();
  await page.getByRole("button", { name: /^Generate/ }).click();
  step("sheet answered with the defaults, build started", true);

  // A build that changed nothing opens the game by itself; otherwise press Play now.
  const playNow = page.getByRole("link", { name: /Play now/ });
  await Promise.race([page.waitForURL(/\/g\//, { timeout: 300_000 }), playNow.waitFor({ timeout: 300_000 })]);
  if (!/\/g\//.test(page.url())) {
    const notes = page.getByTestId("job-notes");
    const notesText = (await notes.count()) ? await notes.innerText() : "";
    console.log(`info  notes on the progress screen: ${notesText ? notesText.replace(/\s+/g, " ") : "none"}`);
    await page.screenshot({ path: join(out, "progress.png"), fullPage: true });
    const ready = await page.locator('[role="status"]').filter({ hasText: "is ready" }).innerText().catch(() => "");
    step("progress screen's ready line says the game is in the gallery", /in the gallery/i.test(ready), ready);
    await playNow.click();
    await page.waitForURL(/\/g\//, { timeout: 30_000 });
  }
  const gameId = decodeURIComponent(page.url().split("/g/")[1].split(/[?#]/)[0]);
  step("landed on the play page", true, gameId);

  const game = await page.evaluate(async (id) => (await (await fetch(`/api/games/${encodeURIComponent(id)}`)).json()).game, gameId);
  step("the API reports the game published, version 1", game?.published === true && game?.version === 1, `published=${game?.published} version=${game?.version}`);

  const publishButtons = await page.getByRole("button", { name: /publish/i }).count();
  step("no Publish button on the play page", publishButtons === 0, `found ${publishButtons}`);
  const tag = page.getByTestId("in-gallery");
  step("bar shows the In the gallery link", (await tag.count()) === 1 && (await tag.getAttribute("href")) === "/gallery");
  const note = page.getByTestId("gallery-note");
  await note.waitFor({ timeout: 60_000 }).catch(() => undefined);
  const noteText = (await note.count()) ? await note.innerText() : "";
  step("creator's note says the game is in the gallery and anyone with the link can play", /in the gallery/i.test(noteText) && /anyone with the link/i.test(noteText), noteText.replace(/\s+/g, " "));
  step("no Private tag", (await page.getByText("Private", { exact: true }).count()) === 0);
  // The mock (NEXT_PUBLIC_MOCK_API=1) reports reuse for "[reuse]" prompts; elsewhere only a game that reused something shows it.
  const reuse = page.getByTestId("build-reuse");
  await reuse.waitFor({ timeout: 10_000 }).catch(() => undefined);
  const reuseText = (await reuse.count()) ? await reuse.innerText() : "";
  if (/\[reuse\]/i.test(prompt)) step("the note lists what the game reused", /Built on games like it/.test(reuseText), reuseText.replace(/\s+/g, " "));
  else console.log(`info  reuse lines on the play page: ${reuseText ? reuseText.replace(/\s+/g, " ") : "none (the job reused nothing)"}`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, "play.png") });

  await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded" });
  const card = page.locator(`a[href="/g/${encodeURIComponent(gameId)}"]`);
  step("the game is listed in the gallery", (await card.count()) > 0, game?.title);
  const galleryText = await page.locator("body").innerText();
  step("gallery copy does not mention publishing", !/publish/i.test(galleryText));
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, "gallery.png") });

  // The reference library: with the server's fixture pipeline, a second game of the same kind is told what it
  // built on from the first (docs/REFERENCES.md). Skipped against the mock API and a real pipeline.
  const health = await page.evaluate(async () => (await fetch("/api/health")).json()).catch(() => ({}));
  if (health?.pipeline === "fake" && health?.storage) {
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await submitPrompt();
    const review2 = page.locator('input[name="review"]');
    await review2.waitFor({ timeout: 60_000 });
    if (await review2.isChecked()) await review2.uncheck();
    await page.getByRole("button", { name: /^Generate/ }).click();
    const playNow2 = page.getByRole("link", { name: /Play now/ });
    await Promise.race([page.waitForURL(/\/g\//, { timeout: 300_000 }), playNow2.waitFor({ timeout: 300_000 })]);
    if (!/\/g\//.test(page.url())) {
      await page.screenshot({ path: join(out, "progress-second.png"), fullPage: true });
      await playNow2.click();
      await page.waitForURL(/\/g\//, { timeout: 30_000 });
    }
    const secondId = decodeURIComponent(page.url().split("/g/")[1].split(/[?#]/)[0]);
    step("a second game of the same kind was made", secondId !== gameId, secondId);
    const reuse2 = page.getByTestId("build-reuse");
    await reuse2.waitFor({ timeout: 30_000 }).catch(() => undefined);
    const reuse2Text = (await reuse2.count()) ? (await reuse2.innerText()).replace(/\s+/g, " ") : "";
    step("the second game's creator is told what it built on", /Built on games like it/.test(reuse2Text) && /published games? like this one/.test(reuse2Text), reuse2Text || "no reuse lines");
    step("and that the story is new", /story, names and dialogue are new/i.test(reuse2Text));
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(out, "play-second.png") });
  } else console.log("info  second-game reuse step skipped (not the server's fixture pipeline)");
} catch (err) {
  step("flow", false, err instanceof Error ? err.message : String(err));
  await page.screenshot({ path: join(out, "failure.png") }).catch(() => undefined);
} finally {
  await browser.close();
}

if (errors.length) console.log(`page errors:\n  ${errors.slice(0, 8).join("\n  ")}`);
console.log(`screenshots in ${out}`);
process.exit(failed ? 1 : 0);
