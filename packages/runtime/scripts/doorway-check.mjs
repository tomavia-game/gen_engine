import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { build } from "esbuild";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", join(process.env.TMPDIR || tmpdir(), "gen-flows/doorway"));
const cameras = arg("cameras", "overhead,chase").split(",");
const interior = arg("interior", "int_blue_anchor_bar");
const bundlePath = arg("bundle", "docs/study/2026-12-14/data/cannery-row/bundle.json");
const N = Number(arg("frames", "2"));
const ENTER_S = 0.6;
const tag = arg("tag", "after");
const handin = process.argv.includes("--handin");
const r2d = process.argv.includes("--r2d");
const handDir = join(repo, "docs/feedback/streams/b-visuals/interior-exit");
const LIT_RATIO = 0.7;
const W = 640, H = 360;
const TICK = 1 / 60;

await mkdir(join(root, "dev/dist/doorway"), { recursive: true });
await mkdir(out, { recursive: true });
if (handin) await mkdir(handDir, { recursive: true });
const bundle = JSON.parse(readFileSync(join(repo, bundlePath), "utf8"));
bundle.assets.base = "/library/";
await writeFile(join(root, "dev/dist/doorway/game.json"), JSON.stringify(bundle));
await build({
  entryPoints: { doorway: join(root, "dev/doorway.ts") },
  outdir: join(root, "dev/dist"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"development"' },
  banner: { js: "globalThis.process ??= { env: {} };" },
  logLevel: "warning",
});

const server = await serve(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = 0;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  for (const cam of cameras) {
    await page.goto(`http://localhost:${port}/doorway.html?bundle=dist/doorway/game.json&camera=${cam}&quality=low&hour=13${r2d ? "&r2d=1" : ""}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 600000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    const E = (fn, a) => page.evaluate(fn, a);
    const waitRows = async (pred, hold, maxMs) => {
      const t0 = Date.now();
      for (;;) {
        const rows = await E(() => window.__door.log());
        if (rows.length >= hold && rows.slice(-hold).every(pred)) return rows;
        if (Date.now() - t0 > maxMs) return rows;
        await sleep(250);
      }
    };
    await sleep(3000);
    await E(() => window.__door.clear());
    let rows = await waitRows((r) => r.shown === "open", 20, 60000);
    const street = median(rows.slice(-20).map((r) => r.lit));

    const measure = async (dir, area, base) => {
      const ev = await waitRows((r) => r.area === area, 1, 30000);
      rows = await waitRows((r) => r.shown === area && r.lit >= base * LIT_RATIO, 4, 120000);
      const i0 = rows.findIndex((r) => r.ev === area || r.area === area);
      const i1 = rows.findIndex((r, i) => i >= i0 && r.shown === area && r.lit >= base * LIT_RATIO);
      const dark = rows.slice(i0, i1 < 0 ? undefined : i1).filter((r) => r.lit < 0.2).length;
      void ev;
      if (i0 < 0 || i1 < 0) {
        failed++;
        console.log(`FAIL ${dir} ${cam}: the ${area} view never reached ${(base * LIT_RATIO).toFixed(2)} lit (event row ${i0})`);
        return { frames: Infinity };
      }
      const frames = i1 - i0, simS = (rows[i1].tick - rows[i0].tick) * TICK, wallMs = rows[i1].wall - rows[i0].wall;
      const ok = r2d ? simS <= ENTER_S : frames <= N;
      if (!ok) failed++;
      console.log(`${ok ? "PASS" : "FAIL"} ${dir} ${cam}: drawn ${frames} frames after the event (limit ${r2d ? `${ENTER_S} s sim` : N}), ${simS.toFixed(2)} s sim, ${(wallMs / 1000).toFixed(2)} s wall; ${dark} near-black frames; lit ${rows[i1].lit.toFixed(2)} vs settled ${base.toFixed(2)}`);
      return { frames, simS, wallMs, dark };
    };

    await E(() => window.__door.clear());
    await E((id) => window.__door.door(id), interior);
    rows = await waitRows((r) => r.shown === interior && r.lit > 0.05, 30, 120000);
    const room = median(rows.slice(-20).map((r) => r.lit));
    {
      const buf = Buffer.from((await E((w) => window.__door.shot(w), Number(arg("shotw", "320")))).split(",")[1], "base64");
      await writeFile(join(out, `room-${cam}-${tag}${r2d ? "-2d" : ""}.webp`), buf);
      if (handin) await writeFile(join(handDir, `room-${cam}-${tag}${r2d ? "-2d" : ""}.webp`), buf);
    }
    const inside = await E(() => window.__door.info());
    console.log(`   in the room: ${JSON.stringify(inside)}`);
    const inRows = rows;
    {
      const i0 = inRows.findIndex((r) => r.area === interior);
      const i1 = inRows.findIndex((r, i) => i >= i0 && r.shown === interior && r.lit >= room * LIT_RATIO);
      const frames = i1 - i0, simS = (inRows[i1]?.tick - inRows[i0]?.tick) * TICK, wallMs = inRows[i1]?.wall - inRows[i0]?.wall;
      const ok = i0 >= 0 && i1 >= 0 && simS <= ENTER_S;
      if (!ok) failed++;
      console.log(`${ok ? "PASS" : "FAIL"} enter ${cam}: drawn ${frames} frames after the event, ${simS.toFixed(2)} s sim (limit ${ENTER_S}), ${(wallMs / 1000).toFixed(2)} s wall; room lit ${room.toFixed(2)}`);
    }
    await E(() => window.__door.clear());
    const firstOut = E((w) => window.__door.shotAfter("open", 30, w), 320);
    await E(() => window.__door.leave());
    await measure("exit", "open", street);
    const buf = Buffer.from((await firstOut).split(",")[1], "base64");
    const name = `exit-0.5s-${cam}-${tag}${r2d ? "-2d" : ""}.webp`;
    await writeFile(join(out, name), buf);
    if (handin) await writeFile(join(handDir, name), buf);
    const info = await E(() => window.__door.info());
    console.log(`   street lit ${street.toFixed(2)}, info ${JSON.stringify(info)}`);
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `doorway: ${failed} failed` : "doorway: all passed");
process.exit(failed ? 1 : 0);
