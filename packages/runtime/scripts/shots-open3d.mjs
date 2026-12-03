// Screenshot the open-world 3D harness in headless Chromium (WebGL through SwiftShader), with the
// renderer's own counters when a shot asks for perf. Builds the bundles first if missing.
// Usage: node scripts/shots-open3d.mjs [--out DIR] [--only a,b] [--size 1280x720] [--q name:query ...]
//        [--flesh] (every query on the dev variant with every fleshing-out system on)
//        [--camera overhead|chase|first] (every query in that camera; names get the mode)
// Run it through scripts/heavy.sh --browser: only one headless browser may run on the machine.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", "/tmp/gen-shots-open3d");
const only = arg("only", "");
const [W, H] = arg("size", "1280x720").split("x").map(Number);
const flesh = process.argv.includes("--flesh");
const camera = arg("camera", "");

const C = "game=open_saltmarrow";
const V = "game=open_sundered_vale";
export const SHOTS_OPEN = [
  ["city_noon_foot", `${C}&hour=12`],
  ["city_dusk_foot", `${C}&hour=18.8`],
  ["city_night_foot", `${C}&hour=23`],
  ["city_noon_drive", `${C}&hour=12&drive=1&t=6`],
  ["city_dusk_drive", `${C}&hour=19.2&drive=1&chase=1&t=8`],
  ["city_night_drive", `${C}&hour=23&drive=1&chase=1&t=10`],
  ["city_noon_low", `${C}&hour=12&quality=low&perf=120`],
  ["city_night_drive_low", `${C}&hour=23&drive=1&chase=1&t=10&quality=low&perf=120`],
  ["city_noon_perf", `${C}&hour=12&drive=1&t=6&perf=120`],
  ["vale_noon_foot", `${V}&hour=12&build=1`],
  ["vale_dusk_foot", `${V}&hour=18.8&build=1`],
  ["vale_night_foot", `${V}&hour=23&build=1`],
  ["vale_noon_turned", `${V}&hour=10&build=1&yaw=140`],
  ["vale_noon_low", `${V}&hour=12&build=1&quality=low&perf=120`],
  ["vale_noon_perf", `${V}&hour=12&build=1&perf=120`],
  // The real sim (S1 open core) on the same world: its clock, streaming and ambient spawns.
  ["city_sim", `${C}&sim=1&t=8`],
  ["vale_sim", `${V}&sim=1&t=8`],
];

async function shoot(list) {
  await mkdir(out, { recursive: true });
  const need = flesh ? "open_saltmarrow_flesh" : "open_saltmarrow";
  if (!existsSync(join(root, `dev/dist/open3d/${need}.json`))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", ...(flesh ? ["--flesh"] : [])], { cwd: root, stdio: "inherit" });
  await build({
    entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") },
    outdir: join(root, "dev/dist"),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    sourcemap: true,
    define: { "process.env.NODE_ENV": '"development"' },
    banner: { js: "globalThis.process ??= { env: {} };" },
    logLevel: "warning",
  });
  const server = await serve(Number(arg("port", "5186")));
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const results = {};
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const logs = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`);
    });
    page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
    for (const [name0, query0] of list) {
      const name = `${name0}${flesh ? "_flesh" : ""}${camera ? `_${camera}` : ""}`;
      const query = `${query0}${flesh ? "&flesh=1" : ""}${camera ? `&camera=${camera}` : ""}`;
      if (only && !only.split(",").some((o) => name.includes(o))) continue;
      logs.length = 0;
      const t0 = Date.now();
      await page.goto(`http://localhost:${arg("port", "5186")}/harnessOpen.html?${query}&freeze=1`);
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 400000 });
      const err = await page.evaluate(() => window.__error);
      const file = join(out, `${name}.png`);
      await page.screenshot({ path: file });
      const perf = await page.evaluate(() => window.__perf3);
      const info = await page.evaluate(() => window.__r3 && { ...window.__r3.info, chunks: window.__r3.open?.stats.chunks });
      results[name] = { perf, info };
      if (process.env.DEBUG_LAYERS) console.log((await page.evaluate(() => window.__r3?.open?.layerReport()))?.join("\n"));
      console.log(`${file} ${Date.now() - t0}ms${err ? " ERROR " + err.split("\n").slice(0, 3).join(" | ") : ""} ${JSON.stringify(perf ?? info)}`);
      for (const l of [...new Set(logs)].slice(0, 6)) console.log("   ", l.slice(0, 300));
    }
  } finally {
    await browser.close();
    server.close();
  }
  await writeFile(join(out, "results.json"), JSON.stringify(results, null, 1));
}

const custom = [];
process.argv.forEach((a, i) => {
  if (a === "--q") {
    const v = process.argv[i + 1];
    const k = v.indexOf(":");
    custom.push([v.slice(0, k), v.slice(k + 1)]);
  }
});
await shoot(custom.length ? custom : SHOTS_OPEN);
