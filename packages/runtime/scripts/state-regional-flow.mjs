// Stream B's regional state flow (docs/feedback/FLOWS.md "state-regional"; ACCEPTANCE row 2.1): a pixel
// proof, on the real 2D renderer with a regional fixture's art from the library, that an entity's state
// changes what is drawn inside its own silhouette: a hurt enemy differs from the same enemy unhurt (the
// hurt flash), an opened chest from the closed one, a door drawn open (its art's open frame, else the
// stand-in of assets/stateLook.ts: narrowed ajar to its hinge) from the closed door. Lantern Fox's door art
// has an open frame, so the stand-in gets its own step: the same door with that frame taken away.
//
// A player-only check: it builds Lantern Fox's bundle (scripts/build-games.ts, art resolved from the
// library with no model call), serves its own harness (dev/stateRegional.html: the real sim, frozen, and
// the real renderer, the states set on the state's way to the renderer) and reads the canvas. `--base` is
// accepted for scripts/flows.sh and ignored.
//
//   scripts/heavy.sh --browser node packages/runtime/scripts/state-regional-flow.mjs [--out DIR]
//   --game top_lanternfox --area mill_cellars (the cellars have an enemy, a chest and doors)
//
// Each step: the silhouette is the union of the entity's pixels in both states (each drawn against the
// same instant without it); the noise floor of a state is the mean colour difference inside the
// silhouette between two captures of that state (each the mean of AVG frames); the step passes when
// the two states differ inside the silhouette by more than NOISE_MARGIN times the larger floor.
// One PASS or FAIL line per step; exit code 1 when any fails.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { build } from "esbuild";
import { serve } from "./serve.mjs";
import { diffMask, meanAbsDiffIn } from "./pixels.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
if (arg("base", "")) console.log(`note: --base ${arg("base")} ignored (a player-only check serves its own harness)`);
const out = arg("out", join(process.env.TMPDIR || tmpdir(), "gen-flows/state-regional"));
const game = arg("game", "top_lanternfox");
const areaId = arg("area", "mill_cellars");
const t0 = Date.now();

const W = 960, H = 540;
const AVG = 6; // frames averaged per capture (idle sway and lights move; their mean is the state)
const GAP = 4; // frames between the averaged ones
const MASK_THR = 40; // a pixel is the entity's when it differs from the same instant without it by this (sum of RGB)
const NOISE_MARGIN = 2; // two states must differ by this many times the larger noise floor
const NOISE_MIN = 0.25; // the floor is never taken below this (mean channel difference, 0 to 255)

let failed = 0;
const result = (ok, step, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${step}: ${detail}`);
};
const f2 = (n) => n.toFixed(2);

await mkdir(out, { recursive: true });
// The bundle: spec, world and the library's art for the fixture (no model call).
execFileSync("pnpm", ["exec", "tsx", "scripts/build-games.ts", game], { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
await build({
  entryPoints: { stateRegional: join(root, "dev/stateRegional.ts") },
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
const numbers = { game, area: areaId };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  await page.goto(`http://localhost:${port}/stateRegional.html?game=${game}&area=${areaId}&quality=low`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  const E = (fn, a) => page.evaluate(fn, a);
  const set = (t, s) => E(([a, b]) => window.__state.set(a, b), [t, s]);
  const hide = (t) => E((a) => window.__state.hide(a), t);
  const run = (n) => E((k) => window.__state.run(k), n);
  const grab = (box, n = AVG, gap = GAP) => E(([b, k, g]) => window.__state.grab(b, k, g), [box, n, gap]);
  const info = (t) => E((a) => window.__state.info(a), t);
  const shot = async (file) => {
    const url = await E(() => window.__state.snap(960));
    await writeFile(join(out, file), Buffer.from(url.split(",")[1], "base64"));
  };
  const boxOf = async (t) => {
    const s = await E((a) => window.__state.screen(a), t);
    // Up from the feet (sprites stand on their pivot), wide enough for a door swung to its hinge.
    const w = Math.round(s.ppt * Math.max(2.4, s.tw * 1.8)), h = Math.round(s.ppt * Math.max(2.8, s.th * 2.2));
    const x = Math.max(0, Math.round(s.x - w / 2)), y = Math.max(0, Math.round(s.y - h + s.ppt * 0.7));
    return { x, y, w: Math.min(w, s.w - x), h: Math.min(h, s.h - y) };
  };

  const steps = [
    { t: "enemy", a: "calm", b: "hurt", step: "hurt enemy", what: "the hurt flash" },
    { t: "chest", a: "closed", b: "open", step: "opened chest", what: "the open chest" },
    { t: "door", a: "closed", b: "open", step: "door open", what: "the door open" },
    // The same door with its art's open frame taken away (this page only): the drawn stand-in.
    { t: "door", a: "closed", b: "open", step: "door ajar (stand-in)", what: "the door ajar", standIn: true },
  ];
  await run(30);
  await shot("regional_closed.webp");
  for (const s of steps) {
    await E((on) => window.__state.standIn(on), !!s.standIn);
    const box = await boxOf(s.t);
    const cap = {};
    for (const st of [s.a, s.b]) {
      await set(s.t, st);
      await run(12);
      // The silhouette: the same instant with and without the entity (dt advances one frame; the floor does not move).
      const withIt = await grab(box, 1, 1);
      await hide(s.t);
      const without = await grab(box, 1, 1);
      await hide(null);
      const one = await grab(box);
      const two = await grab(box);
      cap[st] = { mask: diffMask(withIt, without, MASK_THR), one, two, info: await info(s.t) };
    }
    const n = box.w * box.h;
    const mask = new Uint8Array(n);
    for (let p = 0; p < n; p++) mask[p] = cap[s.a].mask[p] | cap[s.b].mask[p];
    const px = mask.reduce((t, v) => t + v, 0);
    const nA = meanAbsDiffIn(cap[s.a].one, cap[s.a].two, mask), nB = meanAbsDiffIn(cap[s.b].one, cap[s.b].two, mask);
    const d = meanAbsDiffIn(cap[s.a].one, cap[s.b].one, mask);
    const floor = Math.max(NOISE_MIN, nA, nB);
    const ia = cap[s.a].info, ib = cap[s.b].info;
    numbers[s.step] = { box, silhouettePx: px, noise: { [s.a]: +f2(nA), [s.b]: +f2(nB) }, diff: +f2(d), x: +f2(d / floor), drawn: { [s.a]: ia, [s.b]: ib } };
    const how = s.t === "enemy" ? `flash ${ia.flash} -> ${ib.flash}` : ia.frame === ib.frame ? `same frame, body width x${ia.bodyX} -> x${ib.bodyX} (drawn stand-in)` : `frame ${ia.frame} -> ${ib.frame} (the art's open frame), body width x${ia.bodyX} -> x${ib.bodyX}`;
    // The stand-in step must also have drawn the stand-in: the same frame, narrowed toward the hinge.
    const standInDrawn = !s.standIn || (ia.frame === ib.frame && ib.bodyX < ia.bodyX * 0.6);
    result(px > 50 && d > NOISE_MARGIN * floor && standInDrawn, s.step,
      `${ia.ref}: ${s.b} vs ${s.a} inside the silhouette (${px} px) differs by ${f2(d)} (mean channel, 0 to 255), noise floor ${s.a} ${f2(nA)}, ${s.b} ${f2(nB)} (floor taken ${f2(floor)}): ${f2(d / floor)} x, needs ${NOISE_MARGIN} x; ${how}`);
  }
  await E(() => window.__state.standIn(false));
  for (const s of steps) await set(s.t, s.b);
  await run(12);
  await shot("regional_changed.webp");
} catch (e) {
  result(false, "harness", String(e?.stack ?? e).slice(0, 400));
} finally {
  await browser.close();
  server.close();
}
numbers.seconds = Math.round((Date.now() - t0) / 1000);
await writeFile(join(out, "state-regional-flow.json"), JSON.stringify(numbers, null, 1));
console.log(`${failed ? "FAIL" : "PASS"} regional state visuals: ${failed} failed, ${numbers.seconds} s (numbers and two screenshots in ${out})`);
process.exit(failed ? 1 : 0);
