import { createRequire } from "node:module";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const base = arg("base", "http://localhost:3000").replace(/\/$/, "");
const out = arg("out", "/tmp/gen-gallery");
const prompt = arg("prompt", "A lantern fox delivers letters through a sleepy village at night");
const data = arg("data");
const SHELF = 24;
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

async function shelfUnderVariantsCheck(gameId) {
  const dir = join(resolve(data), "db", "games");
  const own = JSON.parse(await readFile(join(dir, `${gameId}.json`), "utf8").catch(() => "null"));
  if (!own) return step("the flow finds the game's record in the site's data folder", false, dir);
  const sets = [["flow-hud", "HUD", "Flow HUD set"], ["flow-feel", "Feel", "Flow handling set"], ["flow-text", "Text", "Flow text set"]];
  const { history: _h, revisions: _r, ...record } = own;
  const seeded = [];
  const at = Date.now() + 60_000;
  try {
    for (const [s, [set, tag, name]] of sets.entries()) {
      for (const [k, key] of [..."ABCDEFGHI"].entries()) {
        const id = `flowv${s}${k}${gameId.slice(0, 9)}`;
        const when = at + seeded.length;
        const variant = { set, key, label: `Look ${key}`, tag, name, question: `Which ${name} do you like?` };
        await writeFile(join(dir, `${id}.json`), JSON.stringify({ ...record, id, title: `${own.title} · ${tag} ${key} · Look ${key}`, createdAt: when, publishedAt: when, updatedAt: when, variant }));
        seeded.push(id);
      }
    }
    const listed = async (query) => (await (await fetch(`${base}/api/games?limit=${SHELF}${query}`)).json()).games ?? [];
    const everything = await listed("");
    step(`with ${seeded.length} newer variants, the newest ${SHELF} published games are all variants`, everything.length === SHELF && everything.every((g) => g.variant), `${everything.filter((g) => g.variant).length} of ${everything.length}`);
    const ordinary = await listed("&variants=0");
    step("the listing without variants starts with the ordinary game", ordinary[0]?.id === gameId && !ordinary.some((g) => g.variant), ordinary.map((g) => g.title).slice(0, 3).join(" | "));

    await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="gallery-sets"]', { timeout: 60_000 }).catch(() => undefined);
    const shelf = await page.locator("article h3 a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    step("an ordinary game is on the first shelf when more than a page of newer variants exists", shelf[0] === `/g/${encodeURIComponent(gameId)}`, shelf.slice(0, 3).join(" "));
    step("no variant has a card on the shelf", !seeded.some((id) => shelf.includes(`/g/${id}`)), `${shelf.length} cards`);
    const rows = await page.locator('[data-testid="gallery-set"]').evaluateAll((els) => els.map((e) => `${e.getAttribute("data-set")} ${e.querySelector("a")?.getAttribute("href")} ${e.textContent.replace(/\s+/g, " ")}`));
    step("each set is listed once, outside the shelf, with a link to its block", sets.every(([set, , name]) => rows.filter((r) => r.startsWith(`${set} /variants#set-${set} `) && r.includes(name) && r.includes("9 versions")).length === 1), rows.map((r) => r.split(" ").slice(0, 2).join(" ")).join(" | "));
    const below = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("article")];
      const part = document.querySelector('[data-testid="gallery-sets"]');
      return !!part && cards.every((c) => !part.contains(c) && c.getBoundingClientRect().bottom <= part.getBoundingClientRect().top);
    });
    step("the sets are in a part of their own below the shelf", below);
    await page.screenshot({ path: join(out, "gallery-sets.png"), fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="gallery-sets"]', { timeout: 60_000 }).catch(() => undefined);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    step("the gallery fits a phone's width", spill <= 0, `${spill}px wider than the screen`);
    await page.screenshot({ path: join(out, "gallery-sets-phone.png"), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    const recent = await page.locator("article h3 a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    step("the home page's newest games are ordinary games", recent.length > 0 && !seeded.some((id) => recent.includes(`/g/${id}`)), recent.join(" "));

    await page.goto(`${base}/gallery`, { waitUntil: "domcontentloaded" });
    await page.locator('[data-testid="gallery-set"][data-set="flow-hud"] a').click();
    await page.waitForURL(/\/variants#set-flow-hud$/, { timeout: 60_000 }).catch(() => undefined);
    const block = page.locator('[data-testid="variant-set"][data-set="flow-hud"]');
    await block.waitFor({ timeout: 60_000 }).catch(() => undefined);
    await page.waitForFunction(() => window.scrollY > 0, null, { timeout: 10_000 }).catch(() => undefined);
    const top = (await block.count()) ? await block.evaluate((e) => e.getBoundingClientRect().top) : -1;
    step("a set's row opens the variants page at that set's block", page.url().endsWith("/variants#set-flow-hud") && top >= 0 && top < 400, `${page.url()} block at ${Math.round(top)}px`);
    const index = await page.locator('[data-testid="variant-index"] a').evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    step("the variants page starts with an index of its sets", sets.every(([set]) => index.includes(`#set-${set}`)), index.join(" "));
    await page.screenshot({ path: join(out, "variants-index.png") });
  } finally {
    for (const id of seeded) await rm(join(dir, `${id}.json`), { force: true });
  }
}

try {
  await slowScriptCheck();
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  const homeText = await page.locator("body").innerText();
  step("home page does not name publishing as a step", !/publish/i.test(homeText));

  await submitPrompt();
  step("prompt accepted, design sheet open", true, page.url());

  const review = page.locator('input[name="review"]');
  await review.waitFor({ timeout: 60_000 });
  if (await review.isChecked()) await review.uncheck();
  await page.getByRole("button", { name: /^Generate/ }).click();
  step("sheet answered with the defaults, build started", true);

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
  if (data) await shelfUnderVariantsCheck(gameId);
  else console.log("info  the check of the shelf under newer variants was skipped (pass --data <the site's data folder>)");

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
