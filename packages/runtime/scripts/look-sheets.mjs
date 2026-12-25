import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const arg = (name, def) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : def);
const all = (name) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1]] : []));

const FAMILIES = arg("families", "grit,ink,minimal").split(",");
const PAGES = { flat: "index", deep: "harness3d", open: "harnessOpen", open2: "open2d", sheet: "lookSheet", play: "player" };
const ENTRIES = { flat: "harness", deep: "harness3d", open: "harnessOpen", open2: "open2d", sheet: "lookSheet", play: "player" };
const SHEETS = ["figures", "acts", "foes", "things", "places", "scenes", "covers"].map((s) => [`sheet_${s}`, "sheet", `sheet=${s}`]);
const PLAYED = [
  ["play_side", "play", "game=side_emberwake"],
  ["play_top", "play", "game=top_lanternfox"],
];
const SCENES = [
  ["side_start", "flat", "world=real&sim=real&game=side_emberwake&t=2"],
  ["side_fight", "flat", "world=real&sim=real&game=side_emberwake&t=6"],
  ["top_town", "flat", "world=real&sim=real&game=top_lanternfox&t=3"],
  ["top_cellars", "flat", "world=real&sim=real&game=top_lanternfox&area=mill_cellars&t=3"],
];

const own = all("shot").map((s) => {
  const [name, page, ...rest] = s.split(":");
  return [name, page, rest.join(":")];
});
const what = arg("what", "sheets,scenes,played").split(",");
const list = own.length ? own : [...(what.includes("sheets") ? SHEETS : []), ...(what.includes("scenes") ? SCENES : []), ...(what.includes("played") ? PLAYED : [])];
const jobs = list.flatMap(([name, page, query]) => (/family=/.test(query) ? [[name, page, query]] : FAMILIES.map((f) => [`${name}_${f}`, page, `${query}&family=${f}`])));

async function play(page, name) {
  await page.waitForSelector(".gx-title", { timeout: 60000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(out, `${name}_title.png`) });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  if (await page.locator(".gx-skip").count()) await page.locator(".gx-skip").first().click();
  await page.waitForTimeout(4500);
}

const out = arg("out", "/tmp/gen-look");
const [W, H] = arg("size", "1280x720").split("x").map(Number);
await mkdir(out, { recursive: true });
const used = [...new Set(jobs.map((j) => j[1]))];
await build({
  entryPoints: Object.fromEntries(used.map((p) => [ENTRIES[p], join(root, `dev/${ENTRIES[p]}${p === "play" ? ".tsx" : ".ts"}`)])),
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});
const port = Number(arg("port", "5189"));
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const logs = [];
  page.on("console", (m) => (m.type() === "error" ? logs.push(m.text()) : 0));
  page.on("pageerror", (e) => logs.push(e.message + (args.includes("--stack") ? `\n${e.stack}` : "")));
  const painted = new Set();
  page.on("request", (r) => (/\/library\/.+\.(webp|png|jpg)/.test(r.url()) ? painted.add(r.url().split("/library/")[1]) : 0));
  for (const [name, kind, query] of jobs) {
    logs.length = 0;
    painted.clear();
    const t0 = Date.now();
    await page.goto(`http://localhost:${port}/${PAGES[kind]}.html?${query}&freeze=1`);
    if (kind === "play") await play(page, name);
    else await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000 }).catch(() => logs.push("not ready in time"));
    const error = await page.evaluate(() => window.__error);
    if (error) logs.push(error);
    await page.screenshot({ path: join(out, `${name}.png`), fullPage: kind === "sheet" });
    if (painted.size) logs.push(`${painted.size} painted files asked for: ${[...painted].slice(0, 3).join(", ")}`);
    const perf = await page.evaluate(() => window.__perf3 ?? null);
    if (logs.length) bad++;
    console.log(`${name} ${((Date.now() - t0) / 1000).toFixed(1)}s${perf ? ` ${JSON.stringify(perf)}` : ""}${logs.length ? `\n  ${logs.slice(0, 4).join("\n  ").slice(0, 900)}` : ""}`);
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(bad ? 1 : 0);
