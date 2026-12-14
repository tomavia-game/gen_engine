// One strip per camera and light of a car destroyed by the real sim on the real 3D renderer
// (docs/feedback/streams/b-visuals/strip/README.md): whole, dented, smoking, burning, the blast, the husk
// just after and the husk one minute later, with a caption under each, as one WebP; plus pixel checks.
//
// Heat Run's published bundle (scripts/fixtures/heat-run.bundle.json) with the library's painted fire and
// smoke (fx:fire, fx:smoke, as state-flow.mjs --fire-art), the harness dev/strip.ts: the car is spawned into
// the sim and damaged there; the blast frame is the frame on which the sim fires the car's `destruct`
// "wreck" event (the sim stepped one frame at a time, never a clock), plus the next three frames, the
// brightest kept; "one minute later" is 3600 sim ticks after the blast. No model or image calls.
//
//   scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs [--out DIR] [--cameras overhead,chase,first]
//     [--light day,night,lamp] [--veh street_sedan] [--tag before|after] [--no-strip]
//   --out DIR   strips and numbers (default docs/feedback/streams/b-visuals/strip)   --json NAME   the numbers file (default strip-<tag>.json)
//   --husk30    also save the single frame 30 s after the blast as husk30_<camera>_<light>.webp (the capture size)
//               and a 3x crop around the car (_crop3x), and print what is at the car then (the README's lamp case)
//   camera "2d": the 2D fallback renderer (dev/strip.ts r2d=1); its silhouettes are the frame against the ground
//   before the car was spawned, so the husk's also holds its scorch mark (the share check is weaker there)
//
// Checks (PASS or FAIL lines; exit 1 when any fails), per camera and light:
//   sequence    every adjacent pair of frames differs, in the body mask (mean colour difference) or in the
//               region above it (smoke and fire), by more than NOISE_MARGIN times the larger noise floor
//               of the two (two captures of one state, the world frozen)
//   blast       the brightest blast frame's crop is brighter than burning by FLASH_MIN luminance
//   husk        the husk differs from the whole car in the body mask (over the noise margin), and its
//               silhouette (drawn with and without the vehicle layer) keeps HUSK_AREA of the whole car's
//               area and its long axis within AXIS_TOL_DEG
// Readability numbers (printed and in strip-<tag>.json): smoke and husk contrast against the ground.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { serve } from "./serve.mjs";
import { axisDeltaDeg, bytes, clipMask, diffMask, luminance, maskBox, meanAbsDiffIn, principalAxis, smokeRegion } from "./pixels.mjs";
import { contrastIn, ringAround, lumaQuantileDiff } from "./strip-metrics.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const sharp = require(join(repo, "node_modules/.pnpm/node_modules/sharp"));
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/strip"));
const cameras = arg("cameras", "overhead,chase").split(",");
const lights = arg("light", "day,night,lamp").split(",");
const veh = arg("veh", "street_sedan");
const tag = arg("tag", "after");
const W = 640, H = 360;
const NOISE_MARGIN = 2;
const FLASH_MIN = 25; // as state-flow.mjs
const MASK_THR = 40; // as state-flow.mjs
const HUSK_AREA = 0.5; // the husk's silhouette keeps at least half the whole car's pixels
const AXIS_TOL_DEG = 20; // as state-flow.mjs
const HOURS = { day: 13, night: 1, lamp: 1 };
const SPOT = { day: "any", night: "dark", lamp: "lamp" };
const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
const t0 = Date.now();

let failed = 0;
const result = (ok, step, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${step}: ${detail}`);
};
const f1 = (n) => n.toFixed(1);

await mkdir(join(root, "dev/dist/wreck"), { recursive: true });
await mkdir(out, { recursive: true });
const bundle = JSON.parse(readFileSync(join(root, "scripts/fixtures/heat-run.bundle.json"), "utf8"));
bundle.assets.base = "/library/";
const lib = JSON.parse(readFileSync(join(repo, "library/manifest.json"), "utf8"));
for (const [slot, id] of [["fx:fire", "fx_fire_loop"], ["fx:smoke", "fx_smoke_seq"]]) {
  const a = lib.assets.find((x) => x.id === id);
  if (!a) throw new Error(`${id} is not in the library`);
  bundle.assets.assets[id] = a;
  bundle.assets.slots[slot] = { asset: id };
}
await writeFile(join(root, "dev/dist/wreck/heat_run_strip.json"), JSON.stringify(bundle));
await build({
  entryPoints: { strip: join(root, "dev/strip.ts") },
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
const numbers = { commit, veh, tag, runs: {} };

/** A sub-image { x, y, w, h } of a whole-canvas image. */
function crop(img, b) {
  const d = bytes(img), o = new Uint8Array(b.w * b.h * 4);
  for (let y = 0; y < b.h; y++) o.set(d.subarray(((b.y + y) * img.w + b.x) * 4, ((b.y + y) * img.w + b.x + b.w) * 4), y * b.w * 4);
  return { w: b.w, h: b.h, data: o };
}

/** Encode an RGBA image (base64 or bytes) as WebP, optionally a box of it scaled by k with no smoothing. */
async function webp(img, file, box = null, k = 1) {
  const d = bytes(img);
  let p = sharp(Buffer.from(d.buffer, d.byteOffset, d.byteLength), { raw: { width: img.w, height: img.h, channels: 4 } }).removeAlpha();
  if (box) p = sharp(await p.extract({ left: box.x, top: box.y, width: box.w, height: box.h }).png().toBuffer()).resize(box.w * k, box.h * k, { kernel: "nearest" });
  await p.webp({ quality: 80 }).toFile(file);
}

/** The husk 30 s after the blast as pictures, and what is at the car then. */
async function saveHusk30(key, img, pair, s0, s1, near, info) {
  const side = Math.round(Math.max(48, s0.half * 2.6));
  const box = { x: Math.max(0, Math.min(W - side, Math.round(s1.x - side / 2))), y: Math.max(0, Math.min(H - side, Math.round(s1.y - side * 0.6))), w: side, h: side };
  const base = join(out, `husk30_${key}`);
  await webp(img, `${base}.webp`);
  await webp(img, `${base}_crop3x.webp`, box, 3);
  const diag = arg("diag", "");
  if (diag) {
    await mkdir(diag, { recursive: true });
    if (pair?.without) await webp(pair.without, join(diag, `husk30_${key}_novehicles_crop3x.webp`), box, 3);
    if (pair?.with) await webp(pair.with, join(diag, `husk30_${key}_pairwith_crop3x.webp`), box, 3);
  }
  // How much of the box the vehicle layer changes at all, at three thresholds (the strip's mask uses 40).
  const counts = pair?.without ? [40, 20, 10].map((t) => diffMask(crop(pair.with, box), crop(pair.without, box), t).filter(Boolean).length) : null;
  console.log(`   ${key} husk30: car on screen at (${f1(s1.x)}, ${f1(s1.y)}), at the spawn it was (${f1(s0.x)}, ${f1(s0.y)}); vehicle-layer pixels in the crop box over 40/20/10: ${counts?.join("/") ?? "n/a"}; in sim ${info.inSim}, alive ${info.alive}, light ${info.light}; near ${JSON.stringify(near)}`);
  numbers.husk30 ??= {};
  numbers.husk30[key] = { screenAtSpawn: { x: +f1(s0.x), y: +f1(s0.y) }, screenAt30: { x: +f1(s1.x), y: +f1(s1.y) }, box, layerPixels: counts, info, near };
}

try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  const E = (fn, a) => page.evaluate(fn, a);
  for (const light of lights)
    for (const cam of cameras) {
      const tc = Date.now();
      const key = `${cam}_${light}`;
      const r2d = cam === "2d";
      await page.goto(`http://localhost:${port}/strip.html?bundle=dist/wreck/heat_run_strip.json&camera=${r2d ? "overhead" : cam}&quality=low&veh=${veh}&hour=${HOURS[light]}&spot=${r2d ? "any" : SPOT[light]}${r2d ? "&r2d=1" : ""}`);
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 600000 });
      const err = await E(() => window.__error);
      if (err) throw new Error(err);
      await E(() => window.__strip.freeze(true));
      await E(() => window.__strip.run(60));
      const info0 = await E(() => window.__strip.info());
      const s = await E(() => window.__strip.screen());
      const half = Math.ceil(s.half * 1.25 + 6);
      // The measuring box (state-flow's) and the strip's frame: wider, with room above for the smoke.
      const clampBox = (x, y, w, h) => {
        const bx = Math.max(0, Math.min(W - w, Math.round(x))), by = Math.max(0, Math.min(H - h, Math.round(y)));
        return { x: bx, y: by, w: Math.min(w, W), h: Math.min(h, H) };
      };
      const tile = clampBox(s.x - half * 1.6, s.y - half * 2.6, Math.round(half * 3.2), Math.round(half * 3.4));
      const shot = () => E(() => window.__strip.shot());
      const two = async (gap) => {
        const a = await shot();
        await E((n) => window.__strip.run(n), gap);
        return [a, await shot()];
      };
      const F = {};
      F.whole = await two(30);
      // The car's silhouette: the same instant drawn with and without the vehicle layer (3D); in 2D the frame
      // against the canvas before the car was spawned (the world frozen since), which also counts scorch and smoke.
      const ground2d = r2d ? await E(() => window.__strip.ground()) : null;
      const pairOf = async (img) => (r2d ? { with: img, without: ground2d } : await E(() => window.__strip.pair()));
      const pairWhole = await pairOf(F.whole[0]);
      const ev = {};
      ev.dented = await E(() => window.__strip.hit("dented"));
      await E(() => window.__strip.run(120));
      F.dented = await two(30);
      ev.smoking = await E(() => window.__strip.hit("smoking"));
      await E(() => window.__strip.run(120));
      F.smoking = await two(30);
      ev.burning = await E(() => window.__strip.hit("burning"));
      await E(() => window.__strip.run(60)); // frozen: the fuse holds, the fire builds
      F.burning = await two(30);
      const blast = await E(() => window.__strip.blast(900, 3));
      if (!blast) throw new Error(`${key}: the sim fired no destruct "wreck" in 900 frames`);
      const mbox = clampBox(s.x - half, s.y - half * 1.6, half * 2, Math.round(half * 2.4));
      const lum = blast.shots.map((im) => luminance(crop(im, mbox)));
      const pick = lum.indexOf(Math.max(...lum));
      F.blast = [blast.shots[pick], blast.shots[pick]];
      // The husk 1.5 s after the blast, then 60 s after it (sim ticks; the renderer drawn every 4).
      const gone1 = await E(() => window.__strip.advance(90, 1));
      F.husk = await two(30);
      const pairHusk = await pairOf(F.husk[0]);
      // 30 s after: measured (not in the strip), the husk smouldering after its fresh fire; then 60 s.
      // Frozen captures do not advance the sim: the blast frame and the 3 after it, then 90, 1707 and 1800 ticks.
      const gone15 = await E(() => window.__strip.advance(1800 - 93, 4));
      F.husk30 = await two(30);
      const pairHusk30 = await pairOf(F.husk30[0]);
      if (process.argv.includes("--husk30")) await saveHusk30(key, F.husk30[0], pairHusk30, s, await E(() => window.__strip.screen()), await E(() => window.__strip.near()), await E(() => window.__strip.info()));
      const gone30 = await E(() => window.__strip.advance(1800, 4));
      const gone2 = [...gone15.map((e) => ({ ...e })), ...gone30.map((e) => ({ ...e, s: e.s + (1800 - 93) / 60 }))];
      F.minute = await two(30);
      const pairMinute = await pairOf(F.minute[0]);
      const info1 = await E(() => window.__strip.info());
      // The sim takes a husk away (destruct "gone") after VEHICLE.wreckLinger out of sight, or wreckLingerMax anyway.
      const goneEv = gone2.find((e) => e.stage === "gone");
      const goneAt = goneEv ? Math.round(1.5 + goneEv.s) : null;

      // Masks and regions inside the tile.
      const C = (im) => crop(im, tile);
      const body = diffMask(C(pairWhole.with), C(pairWhole.without), MASK_THR);
      const above = smokeRegion(body, tile.w, 1.5);
      const order = ["whole", "dented", "smoking", "burning", "blast", "husk", "minute"];
      const noiseB = {}, noiseA = {};
      for (const k of order) {
        noiseB[k] = meanAbsDiffIn(C(F[k][0]), C(F[k][1]), body);
        noiseA[k] = meanAbsDiffIn(C(F[k][0]), C(F[k][1]), above);
      }
      const seq = [];
      for (let i = 0; i + 1 < order.length; i++) {
        const a = order[i], b = order[i + 1];
        const db = meanAbsDiffIn(C(F[a][0]), C(F[b][0]), body), da = meanAbsDiffIn(C(F[a][0]), C(F[b][0]), above);
        const nb = Math.max(0.05, noiseB[a], noiseB[b]), na = Math.max(0.05, noiseA[a], noiseA[b]);
        seq.push({ pair: `${a}/${b}`, body: +f1(db), bodyX: +(db / nb).toFixed(2), above: +f1(da), aboveX: +(da / na).toFixed(2), ok: db > NOISE_MARGIN * nb || da > NOISE_MARGIN * na });
      }
      result(seq.every((p) => p.ok), `sequence ${key}`, seq.map((p) => `${p.pair} body ${p.body} (${p.bodyX}x) above ${p.above} (${p.aboveX}x)${p.ok ? "" : " LOW"}`).join("; "));
      const burnL = luminance(crop(F.burning[0], mbox));
      result(lum[pick] - burnL >= FLASH_MIN, `blast ${key}`,
        `sim fired destruct "wreck" (explosion event ${blast.explosion ? "with it" : "MISSING"}) on stepped frame ${blast.frame} (tick ${blast.tick}); luminance on that frame and the next three ${lum.map(f1).join(" ")}, kept frame +${pick}; burning ${f1(burnL)} (+${f1(lum[pick] - burnL)}, at least ${FLASH_MIN})`);
      const hb = meanAbsDiffIn(C(F.whole[0]), C(F.husk[0]), body), hn = Math.max(0.05, noiseB.whole, noiseB.husk);
      const bb = maskBox(body, tile.w) ?? { x: 0, y: 0, w: tile.w, h: tile.h };
      const huskMask = clipMask(diffMask(C(pairHusk.with), C(pairHusk.without), MASK_THR), tile.w, bb);
      const aW = principalAxis(body, tile.w), aH = principalAxis(huskMask, tile.w);
      const share = aH.n / Math.max(1, aW.n), dAx = axisDeltaDeg(aW.angle, aH.angle);
      // In 2D the silhouette is the frame against the ground before the spawn, so it also holds the scorch mark and
      // any car that drove into the box: the share and axis are printed there, not checked.
      result(hb > NOISE_MARGIN * hn && (r2d || (share >= HUSK_AREA && dAx <= AXIS_TOL_DEG)), `husk ${key}`,
        `body differs from the whole car by ${f1(hb)} (${f1(hb / hn)}x noise);${r2d ? " (2D: silhouette printed, not checked)" : ""} silhouette ${aH.n} px against ${aW.n} (${(share * 100).toFixed(0)}%, at least ${HUSK_AREA * 100}%), long axis ${f1((aW.angle * 180) / Math.PI)} vs ${f1((aH.angle * 180) / Math.PI)} deg (delta ${f1(dAx)}, tolerance ${AXIS_TOL_DEG})`);

      // Readability: luminance contrast (0 to 255).
      const ring = (m) => ringAround(m, tile.w, tile.h, 0.35);
      const cWhole = contrastIn(C(pairWhole.with), body, ring(body));
      const cHusk = contrastIn(C(pairHusk.with), huskMask, ring(huskMask));
      const minuteMask = clipMask(diffMask(C(pairMinute.with), C(pairMinute.without), MASK_THR), tile.w, bb);
      const husk30Mask = clipMask(diffMask(C(pairHusk30.with), C(pairHusk30.without), MASK_THR), tile.w, bb);
      const cHusk30 = husk30Mask.some((v) => v) ? contrastIn(C(pairHusk30.with), husk30Mask, ring(husk30Mask)) : null;
      const cMinute = minuteMask.some((v) => v) ? contrastIn(C(pairMinute.with), minuteMask, ring(minuteMask)) : null;
      // Smoke: the column above the car against the same pixels with no smoke (the whole car's frame).
      const smoke = (k) => lumaQuantileDiff(C(F[k][0]), C(F.whole[0]), above);
      const readability = {
        wholeBody: cWhole, huskBody: cHusk, husk30Body: cHusk30, minuteBody: cMinute,
        smokeDented: smoke("dented"), smokeSmoking: smoke("smoking"), smokeBurning: smoke("burning"), smokeHusk: smoke("husk"), smokeHusk30: smoke("husk30"), smokeMinute: smoke("minute"),
        noiseAbove: { whole: +f1(lumaQuantileDiff(C(F.whole[0]), C(F.whole[1]), above).mean), smoking: +f1(lumaQuantileDiff(C(F.smoking[0]), C(F.smoking[1]), above).mean) },
      };
      console.log(`   ${key} readability: whole body ${JSON.stringify(cWhole)}; husk body ${JSON.stringify(cHusk)}; husk 30 s ${JSON.stringify(cHusk30)} smoke ${JSON.stringify(readability.smokeHusk30)}; minute ${JSON.stringify(cMinute)}; smoke smoking ${JSON.stringify(readability.smokeSmoking)}, burning ${JSON.stringify(readability.smokeBurning)}, husk ${JSON.stringify(readability.smokeHusk)}, minute ${JSON.stringify(readability.smokeMinute)}; noise above ${JSON.stringify(readability.noiseAbove)}`);
      numbers.runs[key] = {
        info0, info1, tile, events: { dented: ev.dented.map((e) => e.stage), smoking: ev.smoking.map((e) => e.stage), burning: ev.burning.map((e) => e.stage), afterBlast: [...gone1, ...gone2.map((e) => ({ ...e, s: +(e.s + 1.5).toFixed(2) }))], huskGoneAt: goneAt },
        blast: { frame: blast.frame, tick: blast.tick, lum: lum.map((v) => +f1(v)), kept: pick, burning: +f1(burnL) }, seq, husk: { diff: +f1(hb), share: +share.toFixed(2), axisDelta: +f1(dAx) }, readability,
        seconds: Math.round((Date.now() - tc) / 1000),
      };

      // The strip: the seven frames side by side, a caption under each, a title above.
      if (!process.argv.includes("--no-strip")) {
        const TW = 200, TH = Math.round((tile.h * TW) / tile.w), CAP = 34, HEAD = 24;
        const caps = [
          ["1 whole", "spawned in the sim"], ["2 dented", "hit to 50% hp"], ["3 smoking", "hit to 20% hp"], ["4 burning", "hit to 0: the fuse"],
          ["5 blast", `sim event frame +${pick}`], ["6 husk", "1.5 s after"], goneAt === null ? ["7 husk", "60 s after (sim)"] : ["7 60 s after", `sim took husk at ${goneAt} s`],
        ];
        const tiles = await Promise.all(order.map(async (k) => {
          const c = C(F[k][0]);
          return { input: await sharp(Buffer.from(c.data), { raw: { width: c.w, height: c.h, channels: 4 } }).removeAlpha().resize(TW, TH).png().toBuffer() };
        }));
        const total = TW * order.length + 4 * (order.length - 1);
        const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
        const title = `Heat Run, ${veh} (car), ${r2d ? "2D fallback renderer" : `${cam} camera`}, ${light === "day" ? "day 13:00" : r2d ? "night 01:00" : light === "night" ? "night 01:00, away from lamps" : "night 01:00, under a street lamp"}; real sim and ${r2d ? "2D" : "3D"} renderer, painted fire and smoke; ${commit}${tag === "after" ? "" : ` (${tag})`}`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${HEAD + TH + CAP}"><rect width="100%" height="100%" fill="#111"/>
<text x="6" y="16" font-family="DejaVu Sans" font-size="12" fill="#ddd">${esc(title)}</text>
${caps.map(([a, b], i) => `<text x="${i * (TW + 4) + 6}" y="${HEAD + TH + 14}" font-family="DejaVu Sans" font-size="13" font-weight="bold" fill="#fff">${esc(a)}</text><text x="${i * (TW + 4) + 6}" y="${HEAD + TH + 29}" font-family="DejaVu Sans" font-size="11" fill="#bbb">${esc(b)}</text>`).join("\n")}
</svg>`;
        const file = join(out, `strip_${cam}_${light}${tag === "after" ? "" : `_${tag}`}.webp`);
        await sharp(Buffer.from(svg)).composite(tiles.map((t, i) => ({ ...t, left: i * (TW + 4), top: HEAD }))).webp({ quality: 78 }).toFile(file);
        console.log(`   wrote ${file} (${Math.round((Date.now() - tc) / 1000)} s)`);
      }
    }
} catch (e) {
  result(false, "harness", String(e?.stack ?? e).slice(0, 600));
} finally {
  await browser.close();
  server.close();
}
numbers.seconds = Math.round((Date.now() - t0) / 1000);
await writeFile(join(out, arg("json", `strip-${tag}.json`)), JSON.stringify(numbers, null, 1));
console.log(`${failed ? "FAIL" : "PASS"} wreck strip: ${failed} failed, ${numbers.seconds} s`);
process.exit(failed ? 1 : 0);
