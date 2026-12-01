// Screenshot the dev harness in headless Chromium (WebGL through SwiftShader).
// Usage: node scripts/shots.mjs [--out DIR] [--only substring] [--dpr 2] [--size 1280x720]
// Builds the harness first. Prints one line per shot with its path.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-shots");
const only = arg("only", "");
const dpr = Number(arg("dpr", "1"));
const [W, H] = arg("size", "1280x720").split("x").map(Number);

export const SHOTS = [
  ["side_day_painted", "scene=pinewood&t=4"],
  ["side_day_later", "scene=pinewood&t=9"],
  ["side_placeholders", "scene=pinewood&t=6&assets=none"],
  ["side_dusk_frost", "scene=pinewood&t=5&palette=frost_moon&lighting=dusk&weather=snow"],
  ["side_night_boss", "scene=summit&t=1.4"],
  ["side_boss_ring", "scene=summit&t=5.2"],
  ["side_dark_cave", "scene=pinewood&t=7&palette=deep_cave&lighting=dark&weather=dust"],
  ["side_storm", "scene=pinewood&t=5&palette=storm_teal&lighting=eerie&weather=storm"],
  ["top_town_dusk", "scene=town&t=3"],
  ["top_town_day", "scene=town&t=8&lighting=day&palette=sunny_meadow&weather=petals"],
  ["top_town_placeholders", "scene=town&t=5&assets=none&lighting=day&palette=verdant_dawn&weather=none"],
  ["top_crypt_dark", "scene=crypt&t=3"],
  ["top_crypt_interior", "scene=crypt&t=6&lighting=interior&palette=royal_hall"],
  ["top_swamp_night", "scene=town&t=4&palette=toxic_swamp&lighting=night&weather=fog"],
  ["treat_pixel", "scene=pinewood&t=4&treatment=pixel"],
  ["treat_silhouette", "scene=pinewood&t=4&treatment=silhouette&palette=golden_hour&lighting=dusk"],
  ["treat_noir", "scene=town&t=4&treatment=noir"],
  ["treat_dream", "scene=town&t=4&treatment=dream&palette=candy_pop&lighting=day&weather=petals"],
  ["treat_neon", "scene=crypt&t=4&treatment=neon&palette=neon_night&lighting=night"],
  ["treat_painted_low", "scene=pinewood&t=4&quality=low"],
  ["weather_rain", "scene=pinewood&t=3&weather=rain&lighting=dusk&palette=storm_teal"],
  ["weather_bubbles", "scene=crypt&t=3&weather=bubbles&palette=coral_reef&lighting=day"],
  ["weather_spores", "scene=town&t=3&weather=spores&palette=alien_bloom&lighting=night"],
  // Worlds from @gen/worldgen for the fixtures (needs buildWorld).
  ["real_pinewood", "sim=real&game=side_emberwake&t=5"],
  ["real_stair", "sim=real&game=side_emberwake&area=frozen_stair&t=4"],
  ["real_summit", "sim=real&game=side_emberwake&area=summit&t=6"],
  ["real_town", "world=real&game=top_lanternfox&t=4"],
  ["real_marsh", "world=real&game=top_lanternfox&area=marsh_road&t=4"],
  ["real_cellars", "world=real&game=top_lanternfox&area=mill_cellars&t=4"],
];

export async function shoot(list = SHOTS) {
  await mkdir(out, { recursive: true });
  await import("./build-dev.mjs");
  const server = await serve(5179);
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  const logs = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`);
  });
  page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
  for (const [name, query] of list) {
    if (only && !only.split(",").some((o) => name.includes(o))) continue;
    logs.length = 0;
    const t0 = Date.now();
    await page.goto(`http://localhost:5179/?${query}&freeze=1&pre=${arg("pre", "40")}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
    const err = await page.evaluate(() => window.__error);
    const file = join(out, `${name}.png`);
    await page.screenshot({ path: file });
    const perf = await page.evaluate(() => window.__perf || window.__decor);
    console.log(`${file} ${Date.now() - t0}ms${err ? " ERROR " + err.split("\n")[0] : ""}${perf ? " perf " + JSON.stringify(perf) : ""}`);
    for (const l of logs.slice(0, 6)) console.log("   ", l);
  }
  await browser.close();
  server.close();
}

// Ad-hoc shots: --q name:query (repeatable) replaces the default list.
const custom = [];
process.argv.forEach((a, i) => {
  if (a === "--q") {
    const v = process.argv[i + 1];
    const k = v.indexOf(":");
    custom.push([v.slice(0, k), v.slice(k + 1)]);
  }
});

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) await shoot(custom.length ? custom : SHOTS);
