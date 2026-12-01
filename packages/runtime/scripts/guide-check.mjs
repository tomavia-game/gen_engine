// Play a reference game with the real simulation and capture what the HUD
// tells the player: title goal, briefing card, tracker, waypoint, What now panel.
// Prints the quest and guide text the simulation produced so a wrong or empty
// instruction is caught without opening the screenshots.
// Usage: node scripts/guide-check.mjs [--out DIR] [--game side_emberwake|top_lanternfox] [--bundle FILE]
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
const out = arg("out", "/tmp/gen-guide");
const game = arg("game", "side_emberwake");
const bundle = arg("bundle", "");

await mkdir(out, { recursive: true });
await import("./build-dev.mjs");
const server = await serve(5182);
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const read = () =>
  page.evaluate(() => {
    const s = document.querySelector("[data-gen-player]")?.__genPlayer?.state;
    if (!s) return null;
    return {
      mode: s.mode,
      area: s.areaId,
      guide: s.guide,
      quests: s.quests.filter((q) => q.state === "active").map((q) => ({ title: q.title, instruction: q.instruction, target: q.target })),
    };
  });
const shot = async (name) => {
  const f = join(out, `${game}_${name}.png`);
  await page.screenshot({ path: f });
  console.log(f);
};

await page.goto(`http://localhost:5182/player.html?game=${game}${bundle ? `&bundle=${bundle}` : ""}`);
// Software rendering runs the game well below real time, so wait on what is on
// screen rather than on the clock.
await page.waitForSelector(".gx-prompt", { timeout: 120000 });
await page.waitForTimeout(1500);
await shot("1_title");
await page.keyboard.press("Enter");
if (await page.waitForSelector(".gx-intro", { timeout: 15000 }).catch(() => null)) {
  await page.waitForTimeout(600);
  await shot("2_intro");
  // The story intro can be several cards; skip it to reach the goal briefing.
  await page.keyboard.press("Escape");
}
await page.waitForSelector(".gx-brief", { timeout: 30000 }).catch(() => console.log("no goal briefing appeared"));
await page.waitForTimeout(400);
await shot("3_briefing");
console.log("after start:", JSON.stringify(await read(), null, 1));
await page.keyboard.press("Enter");
await page.waitForTimeout(800);
await page.keyboard.down("ArrowRight");
await page.waitForTimeout(6000);
await page.keyboard.up("ArrowRight");
await shot("4_play");
console.log("after moving:", JSON.stringify(await read(), null, 1));
await page.keyboard.press("KeyH");
await page.waitForTimeout(700);
await shot("5_whatnow");
await page.keyboard.press("Escape");
console.log("visible text:", (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(0, 900));
if (errors.length) console.log("errors:", errors.slice(0, 5));
await browser.close();
server.close();
