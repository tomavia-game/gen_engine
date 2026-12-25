import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = dirname(fileURLToPath(import.meta.url));
execFileSync("node", [join(here, "../dev-ui/build.mjs")], { stdio: "ignore" });
const base = pathToFileURL(resolve(here, "..", "dev-ui", "index.html")).href;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
let failed = 0;

async function open(kit, extra) {
  await page.goto(`${base}?state=playing&extra=${extra}&bare=1&${kit}`);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const { sim } = window.__dev;
    const step = sim.step.bind(sim);
    window.__got = [];
    sim.step = (frame) => {
      if (frame.ui) window.__got.push(frame.ui);
      return step(frame);
    };
  });
}

async function expectSent(what, want) {
  await page.waitForTimeout(250);
  const got = JSON.stringify(await page.evaluate(() => window.__got));
  const ok = got === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `: the game got ${got}`}`);
}

const click = (sel) => page.locator(sel).first().click({ timeout: 2000, force: true });
const FLOWS = {
  "a way in is chosen only after a second press": async (kit) => {
    await open(kit, "heist");
    await click(".sh-open");
    await click(".sb-way[aria-disabled=true]");
    await click(".sb-way[aria-disabled=false]");
    await click(".sb-sure .sb-yes");
    return [{ type: "approach", id: "shaft" }];
  },
  "somebody is named only after a second yes": async (kit) => {
    await open(kit, "case");
    await click(".sh-open");
    await click("[data-suspect]:nth-child(2)");
    const npc = await page.locator("[data-suspect]:nth-child(2)").getAttribute("data-suspect");
    await click(".sb-accuse .gx-btn");
    await click(".sb-yes");
    return [{ type: "accuse", npc }];
  },
  "a build is raised with its number key": async (kit) => {
    await open(kit, "build");
    await page.keyboard.press("Digit2");
    return [{ type: "raise", pad: "p_b", build: "spikes" }];
  },
  "a build is raised with a click, and one you cannot afford is not": async (kit) => {
    await open(kit, "build");
    await click(".sh-build-item:nth-child(3)");
    await click(".sh-build-item:nth-child(1)");
    return [{ type: "raise", pad: "p_b", build: "gate" }];
  },
  "the round starts early": async (kit) => {
    await open(kit, "hold");
    await click(".sh-go");
    return [{ type: "begin_round" }];
  },
};

async function real(kit, game, moment) {
  await page.goto(`${base}?bare=1&real=${game}&moment=${moment}&${kit}`);
  await page.waitForTimeout(700);
}

const sees = async (sel, text) => {
  await page.locator(sel, { hasText: text }).first().waitFor({ timeout: 5000 });
};
const GAMES = {
  "the heist: the plan never opens by itself, and the chosen way in is the only one left": async (kit) => {
    await real(kit, "heist_top", "scouted");
    if (await page.locator(".sb-board").count()) throw new Error("the plan opened by itself");
    await click(".sh-open");
    await click(".sb-way:nth-child(2)");
    await click(".sb-sure .sb-yes");
    await sees(".sh-strip", "Coal Hatch");
    await sees(".gx-toast,.gx-banner", "Every other way is shut");
  },
  "the heist: after the alarm the plan names the way out": async (kit) => {
    await real(kit, "heist_top", "out");
    await click(".sh-open");
    await sees(".sb-ways", "Your way out");
    if (await page.locator(".sb-way", { hasText: "Coal Hatch" }).count()) throw new Error("the shut way is still offered");
  },
  "the case: the name you give reaches the game": async (kit) => {
    await real(kit, "case_top", "ready");
    await click(".sh-open");
    await click('[data-suspect="runa"]');
    await click(".sb-accuse .gx-btn");
    await click(".sb-yes");
    await page.locator(".gx-end,.gx-end-made").first().waitFor({ timeout: 9000 });
    await sees(".gx-end,.gx-end-made", await page.evaluate(() => window.__dev.sim.state.ending.title));
  },
  "the hold: a key raises a build and the button starts the attack": async (kit) => {
    await real(kit, "hold_top", "start");
    await page.keyboard.press("Digit1");
    await sees(".sh-build", "Built");
    await click(".sh-go");
    await sees(".sh-strip", "left");
  },
  "the loop: the day starts again from the board": async (kit) => {
    await real(kit, "loop_top", "start");
    await click(".sh-open");
    await click(".sb-clock .gx-btn");
    await sees(".sh-strip", "Day 2");
  },
};

for (const kit of ["hud=classic", "hud=made"]) {
  for (const [what, run] of Object.entries(GAMES)) {
    const fault = await run(kit).then(() => "", (e) => String(e).split("\n")[0]);
    if (fault) failed++;
    console.log(`${fault ? "FAIL" : "PASS"} ${kit}: ${what}${fault ? `: ${fault}` : ""}`);
  }
}

for (const kit of ["hud=classic", "hud=tactical", "hud=made&design=heist", "hud=made&design=snow"]) {
  for (const [what, run] of Object.entries(FLOWS)) {
    const want = await run(kit).catch((e) => [String(e).split("\n")[0]]);
    await expectSent(`${kit}: ${what}`, want);
  }
}
for (const e of errors) console.log(`FAIL ${e}`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
