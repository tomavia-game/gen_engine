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
  "a way in is chosen": async (kit) => {
    await open(kit, "heist");
    await click(".sh-open");
    await click(".sb-way[aria-disabled=true]");
    await click(".sb-way[aria-disabled=false]");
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

for (const kit of ["hud=classic", "hud=tactical", "hud=made&design=heist", "hud=made&design=snow"]) {
  for (const [what, run] of Object.entries(FLOWS)) {
    const want = await run(kit).catch((e) => [String(e).split("\n")[0]]);
    await expectSent(`${kit}: ${what}`, want);
  }
}
for (const e of errors) console.log(`FAIL ${e}`);
await browser.close();
process.exit(failed || errors.length ? 1 : 0);
