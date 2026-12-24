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
  console.error("usage: hud-flow.mjs --base http://localhost:3200 [--out DIR] [--kit pixel]");
  process.exit(2);
}
const out = resolve(arg("out", join(here, "out", "hud-flow")));
await mkdir(out, { recursive: true });
const CHOSEN = arg("kit", "pixel");
const KITS = ["ghost", "tactical", "arcade", "diegetic", "storybook", "pixel"];
const PROMPT = "A knight climbs a frozen mountain to wake the forge";
const MATURE_PROMPT = "A smuggler with a shotgun runs from the police through a frozen harbour";
const PHONES = [[320, 568], [360, 640], [568, 320]];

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
    }
    return false;
  }
}
const expect = (ok, message) => {
  if (!ok) throw new Error(message);
};

async function sheet(prompt = PROMPT) {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.locator("textarea").first().fill(prompt);
  await page.locator('button[type="submit"]').first().click();
  const more = page.getByTestId("more-options");
  await more.waitFor();
  if (!(await more.evaluate((el) => el.open))) await more.locator("summary").click();
  const group = page.locator("fieldset", { has: page.locator('input[name="hud"]') });
  await group.waitFor();
  await group.scrollIntoViewIfNeeded();
  return group;
}

async function generate() {
  const review = page.locator('input[name="review"]');
  if ((await review.count()) && (await review.isChecked())) await review.uncheck();
  await page.getByRole("button", { name: /Generate/ }).click();
  await page.waitForURL(/\/g\//, { timeout: 240_000 });
  const id = decodeURIComponent(new URL(page.url()).pathname.split("/").filter(Boolean).pop());
  const spec = await page.evaluate(async (gameId) => {
    const { game } = await (await fetch(`/api/games/${encodeURIComponent(gameId)}`)).json();
    return (await (await fetch(game.specUrl)).json()).spec;
  }, id);
  await page.waitForSelector(".gx-root.gk[data-kit]", { timeout: 180_000 });
  const worn = await page.locator(".gx-root.gk[data-kit]").first().getAttribute("data-kit");
  return { id, spec, worn };
}

const browser = await chromium.launch({ args: ["--disable-gpu"] });
page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.setDefaultTimeout(120_000);

const asked = await step("the design sheet asks how the screen should look, under More options", async () => {
  const group = await sheet();
  const text = (await group.innerText()).replace(/\s+/g, " ");
  expect(text.includes("How should the screen look?"), `the question reads "${text.slice(0, 80)}"`);
  const ids = await page.locator('input[name="hud"]').evaluateAll((els) => els.map((el) => el.value));
  expect(ids.join(",") === ["auto", ...KITS].join(","), `the options are ${ids.join(", ")}`);
  const checked = await page.locator('input[name="hud"]:checked').getAttribute("value");
  expect(checked === "auto", `the default is "${checked}", expected "auto"`);
  expect(text.includes("Pick for me"), 'the default is not called "Pick for me"');
  expect(/does not change how the game plays/i.test(text), "the help does not say play stays the same");
  await group.screenshot({ path: join(out, "sheet-screen-look.png") });
  return `${ids.length} options, default ${checked}`;
});

if (asked) {
  await step(`a game made with "${CHOSEN}" stores that kit and wears it on the play page`, async () => {
    await page.locator(`input[name="hud"][value="${CHOSEN}"]`).check();
    const { id, spec, worn } = await generate();
    expect(spec.meta?.hud?.kit === CHOSEN, `the stored spec says ${JSON.stringify(spec.meta?.hud)}`);
    expect(worn === CHOSEN, `the player wears "${worn}"`);
    await page.locator("[data-gen-player]").first().screenshot({ path: join(out, `play-${CHOSEN}.png`) });
    return `${id}: meta.hud.kit ${spec.meta.hud.kit}, on screen ${worn}`;
  });

  await step('a game left on "Pick for me" stores no kit and is given one when it loads', async () => {
    await sheet();
    const checked = await page.locator('input[name="hud"]:checked').getAttribute("value");
    expect(checked === "auto", `the default is "${checked}"`);
    const { id, spec, worn } = await generate();
    expect(spec.meta?.hud === undefined, `the stored spec says ${JSON.stringify(spec.meta?.hud)}`);
    expect(KITS.includes(worn), `the player wears "${worn}"`);
    await page.locator("[data-gen-player]").first().screenshot({ path: join(out, "play-auto.png") });
    return `${id}: no meta.hud, on screen ${worn}`;
  });
}

await step("the content notice fits a small phone and its button starts the game", async () => {
  await sheet(MATURE_PROMPT);
  await page.locator('input[name="mature"]').check();
  const review = page.locator('input[name="review"]');
  if ((await review.count()) && (await review.isChecked())) await review.uncheck();
  await page.getByRole("button", { name: /Generate/ }).click();
  await page.waitForURL(/\/g\//, { timeout: 240_000 });
  const notice = page.getByTestId("content-notice");
  for (const [width, height] of PHONES) {
    await page.setViewportSize({ width, height });
    await page.reload({ waitUntil: "domcontentloaded" });
    await notice.waitFor({ timeout: 180_000 });
    const play = notice.getByRole("button", { name: /Play/ });
    await play.isEnabled();
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(out, `content-notice-${width}x${height}.png`) });
    const outside = await page.evaluate(([w, h]) => {
      const box = document.querySelector('[data-testid="content-notice"]');
      const parts = [box.parentElement.querySelector("h1"), box, box.querySelector("button")];
      return parts.map((el) => el.getBoundingClientRect()).filter((r) => r.left < 0 || r.top < 0 || r.right > w || r.bottom > h).length;
    }, [width, height]);
    expect(outside === 0, `${outside} part(s) of the notice are off a ${width} x ${height} screen`);
    expect(!(await page.getByTestId("telemetry-card").isVisible()), `the play data card lies over the title at ${width} x ${height}`);
    if (height > 540) {
      const cut = await page.locator("header .btn").evaluateAll((els, w) => els.filter((el) => el.getBoundingClientRect().right > w || el.getBoundingClientRect().left < 0).length, width);
      expect(cut === 0, `${cut} button(s) of the top bar are off a ${width} px wide screen`);
    }
    const covered = await play.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return top && !el.contains(top) ? top.className : "";
    });
    expect(!covered, `the Play button is covered by "${covered}" at ${width} x ${height}`);
  }
  await notice.getByRole("button", { name: /Play/ }).click();
  await page.waitForSelector(".gx-root.gk[data-kit]", { timeout: 180_000 });
  await page.getByTestId("telemetry-card").waitFor({ timeout: 30_000 });
  return PHONES.map((p) => p.join(" x ")).join(", ");
});

await browser.close();
console.log(failed ? `${failed} step(s) failed` : "all steps passed");
process.exit(failed ? 1 : 0);
