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
const PAGES = { flat: "index", deep: "harness3d", open: "harnessOpen", sheet: "lookSheet" };
const ENTRIES = { flat: "harness", deep: "harness3d", open: "harnessOpen", sheet: "lookSheet" };
const SHEETS = ["figures", "acts", "foes", "things", "places"].map((s) => [`sheet_${s}`, "sheet", `sheet=${s}`]);
const SCENES = [
  ["side_start", "flat", "game=side_emberwake&t=2"],
  ["side_fight", "flat", "game=side_emberwake&t=6"],
  ["top_town", "flat", "game=top_lanternfox&t=3"],
  ["top_cellars", "flat", "game=top_lanternfox&area=mill_cellars&t=3"],
];

const own = all("shot").map((s) => {
  const [name, page, ...rest] = s.split(":");
  return [name, page, rest.join(":")];
});
const what = arg("what", "sheets,scenes").split(",");
const list = own.length ? own : [...(what.includes("sheets") ? SHEETS : []), ...(what.includes("scenes") ? SCENES : [])];
const jobs = list.flatMap(([name, page, query]) => (/family=/.test(query) ? [[name, page, query]] : FAMILIES.map((f) => [`${name}_${f}`, page, `${query}&family=${f}`])));

const out = arg("out", "/tmp/gen-look");
const [W, H] = arg("size", "1280x720").split("x").map(Number);
await mkdir(out, { recursive: true });
const used = [...new Set(jobs.map((j) => j[1]))];
await build({
  entryPoints: Object.fromEntries(used.map((p) => [ENTRIES[p], join(root, `dev/${ENTRIES[p]}.ts`)])),
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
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
  page.on("pageerror", (e) => logs.push(e.message));
  for (const [name, kind, query] of jobs) {
    logs.length = 0;
    const t0 = Date.now();
    await page.goto(`http://localhost:${port}/${PAGES[kind]}.html?${query}&freeze=1`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 180000 }).catch(() => logs.push("not ready in time"));
    const error = await page.evaluate(() => window.__error);
    if (error) logs.push(error);
    await page.screenshot({ path: join(out, `${name}.png`), fullPage: kind === "sheet" });
    const perf = await page.evaluate(() => window.__perf3 ?? null);
    if (logs.length) bad++;
    console.log(`${name} ${((Date.now() - t0) / 1000).toFixed(1)}s${perf ? ` ${JSON.stringify(perf)}` : ""}${logs.length ? `\n  ${logs.slice(0, 4).join("\n  ").slice(0, 900)}` : ""}`);
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(bad ? 1 : 0);
