// One strip per game, camera and light of a car destroyed by the real sim on the real renderer
// (docs/feedback/streams/b-visuals/wave4/README.md): whole, dented, smoking, burning, the blast, the husk 1.5 s
// after and the husk 30 s after (at rest, its fresh fire out), with a caption under each, as one WebP; plus pixel
// checks. No model or image calls, no network: a stored bundle, the repo's library served locally.
//
//   scripts/heavy.sh --browser node packages/runtime/scripts/wreck-strip.mjs [--bundle PATH] [--game NAME]
//     [--veh ID] [--cameras overhead,chase,first] [--light day,night] [--out DIR] [--tag after|before] [--no-strip]
//   --bundle PATH  a stored bundle ({ spec, assets }) of an open world (default: Heat Run's published bundle,
//                  scripts/fixtures/heat-run.bundle.json); its assets are served from the repo's library/
//   --game NAME    the file-name label (default: the bundle's title in lower case, dashes for spaces)
//   --veh ID       the game's vehicle (default: the start vehicle when it is a car, else the first car)
//   --traffic      keep the game's ambient traffic (off by default in the harness's copy: passing cars hid and shoved
//                  the husk); the vehicle under test is spawned by the harness either way
//   --fire-art     add the library's painted fire and smoke (fx:fire, fx:smoke) when the bundle has none (as
//                  state-flow.mjs --fire-art); off by default, so a bundle is drawn as it was published
//   --light        day (13:00), night (01:00, the least lit clear spot near the player), lamp (01:00, under a
//                  street lamp, the car's whole body clear of the post and other solids)
//   --at X,Y       the car's spot for every light of this run (default: the first camera's run picks it per light)
//   --merge        keep the runs of an earlier numbers file of the same name that this run does not redo
//   --lamp-old     the lamp spot as picked before wave 4 (the pool's middle), kept to show why that husk moved
//   --sheet        only compose husk_before_after.webp from crops already saved (no browser): rows overhead night,
//                  chase night, first person night, overhead day; columns whole car, husk 30 s before, after
//                  (`--before TAG` and `--after TAG` name the crops' tags, `--game` the game)
//   Every run saves 3x crops round the car where the sim has it: crops/whole_<game>_<key>_<tag>_crop3x.webp and
//   crops/husk30_<game>_<key>_<tag>_crop3x.webp, and every number in <game>-<tag>.json (`--json NAME` to rename).
//
// Checks (PASS or FAIL lines; exit 1 when any fails), per camera and light; every noise floor is the same
// measure between two captures of one state (the world frozen, the renderer's effects running on):
//   sequence    each adjacent pair of the seven frames differs, in the car's mask (mean colour difference) or in
//               the region above it (smoke and fire), by more than NOISE_MARGIN times the larger noise floor
//   blast       the frame of the tick on which the sim fires the car's destruct "wreck" is brighter than burning
//               by FLASH_MIN luminance (the flow's margin)
//   husk 30 s stays     the sim has the husk within STAY_TILES of the blast point (fails loudly with its moves)
//   husk 30 s outline   (3D) the husk's outline: luminance in a 2 px band just inside its silhouette against a
//               2 px band just outside, at least EDGE_MIN and over NOISE_MARGIN times its noise
//   husk 30 s not parked (3D) inside the husk's silhouette, the husk against the same car whole at the same spot
//               and light: mean luminance difference at least PARKED_MIN and over NOISE_MARGIN times its noise
//   husk 30 s axis      (3D) the husk silhouette's long axis within AXIS_TOL_DEG of the whole car's
//   camera "2d": the 2D fallback renderer (dev/strip.ts r2d=1): the sequence and blast checks only.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { serve } from "./serve.mjs";
import { axisDeltaDeg, bytes, diffMask, luminance, maskBox, meanAbsDiffIn, principalAxis, smokeRegion } from "./pixels.mjs";
import { diffInside, edgeContrast, solidShape } from "./strip-metrics.mjs";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(root, "../..");
const sharp = require(join(repo, "node_modules/.pnpm/node_modules/sharp"));
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const has = (name) => process.argv.includes(`--${name}`);
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/wave4"));
const cropDir = join(out, "crops");
const cameras = arg("cameras", "chase,overhead,first").split(",");
const lights = arg("light", "day,night").split(",");
const tag = arg("tag", "after");
const W = 640, H = 360;
const NOISE_MARGIN = 2;
const FLASH_MIN = 25; // as state-flow.mjs
const MASK_THR = 40; // as state-flow.mjs
const AXIS_TOL_DEG = 20; // as state-flow.mjs
const STAY_TILES = 1;
/**
 * The husk at rest. Derived from the daylight values of the wave 4 runs (README "Bounds"): the weakest daylight
 * outline of the whole car is about 30 (Heat Run first person) and of the husk about 45; EDGE_MIN is a third of the
 * whole car's weakest, the least contrast at which an outline still reads at this size. The weakest daylight
 * husk-against-whole difference inside the silhouette is about 40; PARKED_MIN is half of it.
 */
const EDGE_MIN = 10;
const PARKED_MIN = 20;
const HOURS = { day: 13, night: 1, lamp: 1 };
const SPOT = { day: "any", night: "dark", lamp: has("lamp-old") ? "lampold" : "lamp" };
const LIGHT_NAME = { day: "day 13:00", night: "night 01:00, away from lamps", lamp: "night 01:00, under a street lamp" };
const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
const t0 = Date.now();

let failed = 0;
const result = (ok, step, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${step}: ${detail}`);
};
const f1 = (n) => n.toFixed(1);
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const bundlePath = arg("bundle", join(root, "scripts/fixtures/heat-run.bundle.json"));
const bundle = JSON.parse(readFileSync(bundlePath, "utf8"));
const title = bundle.spec.meta.title;
const game = arg("game", title.toLowerCase().replace(/[^a-z0-9]+/g, "-"));

await mkdir(cropDir, { recursive: true });
if (has("sheet")) {
  await sheet();
  process.exit(0);
}

/** The contact sheet of the husk at rest: whole car, husk 30 s before, husk 30 s after, one row per camera and light. */
async function sheet() {
  const before = arg("before", "before"), after = arg("after", "after");
  const rows = [["overhead_night", "overhead, night, away from lamps"], ["chase_night", "chase, night, away from lamps"], ["first_night", "first person, night, away from lamps"], ["overhead_day", "overhead, day 13:00"]];
  const cols = [["whole", after, "whole car"], ["husk30", before, "husk 30 s, before"], ["husk30", after, "husk 30 s, after"]];
  const S = 240, CAP = 18, HEAD = 22, GAP = 4;
  const comps = [];
  for (const [r, [key]] of rows.entries())
    for (const [c, [name, t]] of cols.entries()) {
      const f = join(cropDir, `${name}_${game}_${key}_${t}_crop3x.webp`);
      try {
        comps.push({ input: await sharp(readFileSync(f)).resize(S, S, { kernel: "nearest" }).png().toBuffer(), left: c * (S + GAP), top: HEAD + r * (S + CAP + GAP) + CAP });
      } catch {
        console.log(`   no ${f}`);
      }
    }
  const Wd = cols.length * (S + GAP), Hd = HEAD + rows.length * (S + CAP + GAP);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Hd}"><rect width="100%" height="100%" fill="#111"/>
<text x="4" y="15" font-family="DejaVu Sans" font-size="11" fill="#ddd">${esc(`${title}, ${arg("veh", "")} at rest; columns: ${cols.map((c) => c[2]).join(" | ")}`)}</text>
${rows.map(([, label], r) => `<text x="4" y="${HEAD + r * (S + CAP + GAP) + 13}" font-family="DejaVu Sans" font-size="11" fill="#fff">${esc(label)}</text>`).join(" ")}
</svg>`;
  const file = join(out, arg("sheet-name", "husk_before_after.webp"));
  await sharp(Buffer.from(svg)).composite(comps).webp({ quality: 80 }).toFile(file);
  console.log(`   wrote ${file}`);
}

// The game's vehicle: the start vehicle when it is a car, else the first car.
const vehs = bundle.spec.vehicles ?? [];
const carLike = (k) => k === "car" || k === "fast_car" || k === "heavy";
const start = vehs.find((v) => v.id === bundle.spec.open?.startVehicle);
const veh = arg("veh", start && carLike(start.kind) ? start.id : vehs.find((v) => v.kind === "car")?.id);
const vdef = vehs.find((v) => v.id === veh);
if (!vdef) throw new Error(`${game} has no vehicle ${veh}`);
const vRole = veh === bundle.spec.open?.startVehicle ? "the start vehicle" : (vdef.traffic ?? 0) > 0 ? "a traffic car" : "a vehicle of the game";
// Where its burnt body comes from (wreckPlan.wreckArt): its own or its class's directional wreck art, else derived.
const slots = bundle.assets.slots;
const dirArt = (key) => {
  const a = slots[key] && bundle.assets.assets[slots[key].asset];
  return a?.frames && "dir" in a.frames ? slots[key].asset : null;
};
const cls = vdef.kind === "heavy" ? ["heavy", "truck"] : vdef.kind === "bike" ? ["bike"] : ["car"];
const wreckFrom = dirArt(`vehicle:${veh}#wreck`) ? `its own wreck art (${dirArt(`vehicle:${veh}#wreck`)})` : cls.map((c) => dirArt(`vehicle:_wreck_${c}`)).find(Boolean) ? `class wreck art ${cls.map((c) => dirArt(`vehicle:_wreck_${c}`)).find(Boolean)}` : "derived from its own art";
const carried = { fire: !!slots["fx:fire"], smoke: !!slots["fx:smoke"], explosion: !!slots["fx:explosion"], scorch: !!slots["fx:scorch"], debris: !!slots["fx:debris_metal"], wreck: Object.keys(slots).filter((k) => k.includes("#wreck") || k.startsWith("vehicle:_wreck")).map((k) => `${k}=${slots[k].asset}`) };
console.log(`   ${title}: vehicle ${veh} (${vdef.kind}, ${vRole}, art ${slots[`vehicle:${veh}`]?.asset}); burnt body: ${wreckFrom}; carries ${JSON.stringify(carried)}`);

bundle.assets.base = "/library/";
// No ambient traffic in the harness's copy unless `--traffic`: passing cars drove into the box, hid the husk at 30 s
// and shoved it (README "Why the husk moved"). The car under test is still the game's own, spawned by the harness.
const trafficOff = !has("traffic");
if (trafficOff) for (const v of bundle.spec.vehicles ?? []) v.traffic = 0;
if (has("fire-art")) {
  const lib = JSON.parse(readFileSync(join(repo, "library/manifest.json"), "utf8"));
  for (const [slot, id] of [["fx:fire", "fx_fire_loop"], ["fx:smoke", "fx_smoke_seq"]]) {
    if (slots[slot]) continue;
    const a = lib.assets.find((x) => x.id === id);
    if (!a) throw new Error(`${id} is not in the library`);
    bundle.assets.assets[id] = a;
    slots[slot] = { asset: id };
  }
}
await mkdir(join(root, "dev/dist/wreck"), { recursive: true });
await writeFile(join(root, `dev/dist/wreck/${game}_strip.json`), JSON.stringify(bundle));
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

const { chromium } = require("playwright");
const server = await serve(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const numbers = { commit, game, title, bundle: bundlePath.replace(repo + "/", ""), veh, kind: vdef.kind, role: vRole, art: slots[`vehicle:${veh}`]?.asset, wreckFrom, carried, fireArtAdded: has("fire-art"), trafficOff, tag, bounds: { NOISE_MARGIN, FLASH_MIN, EDGE_MIN, PARKED_MIN, AXIS_TOL_DEG, STAY_TILES }, runs: {} };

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
  await p.webp({ quality: 82 }).toFile(file);
}

try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("   [page]", (e.stack || e.message).slice(0, 300)));
  const E = (fn, a) => page.evaluate(fn, a);
  // One spot per light: the first camera's run picks it, the others spawn the car there too (dev/strip.ts `at`).
  const spotOf = {};
  // `--at x,y`: the spot for every light of this run (to re-run one camera at the spot the others used).
  if (arg("at", "")) for (const l of lights) spotOf[l] = arg("at", "");
  for (const light of lights)
    for (const cam of cameras) {
      const tc = Date.now();
      const key = `${cam}_${light}`;
      const r2d = cam === "2d";
      await page.goto(`http://localhost:${port}/strip.html?bundle=dist/wreck/${game}_strip.json&camera=${r2d ? "overhead" : cam}&quality=low&veh=${veh}&hour=${HOURS[light]}&spot=${r2d ? "any" : SPOT[light]}${r2d ? "&r2d=1" : spotOf[light] ? `&at=${spotOf[light]}` : ""}`);
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 600000 });
      const err = await E(() => window.__error);
      if (err) throw new Error(err);
      await E(() => window.__strip.freeze(true));
      await E(() => window.__strip.run(60));
      const info0 = await E(() => window.__strip.info());
      if (!r2d) spotOf[light] ??= `${info0.at.x.toFixed(3)},${info0.at.y.toFixed(3)}`;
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
      const pairWhole = r2d ? { with: F.whole[0], without: ground2d } : await E(() => window.__strip.pair());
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
      // The blast: the canvas of the very tick on which the sim fires the car's destruct "wreck" (and three after, measured).
      const blast = await E(() => window.__strip.blast(900, 3));
      if (!blast) throw new Error(`${key}: the sim fired no destruct "wreck" in 900 frames`);
      const mbox = clampBox(s.x - half, s.y - half * 1.6, half * 2, Math.round(half * 2.4));
      const lum = blast.shots.map((im) => luminance(crop(im, mbox)));
      F.blast = [blast.shots[0], blast.shots[0]];
      // The husk 1.5 s after the blast, then 30 s after it (sim ticks: 3 in the blast capture, 90, then 1707, drawn every 4).
      const gone1 = await E(() => window.__strip.advance(90, 1));
      F.husk = await two(30);
      const gone2 = await E(() => window.__strip.advance(1800 - 93, 4));
      F.husk30 = await two(30);
      const info1 = await E(() => window.__strip.info());

      // Masks and regions inside the tile (the spawn spot).
      const C = (im) => crop(im, tile);
      const body = diffMask(C(pairWhole.with), C(pairWhole.without), MASK_THR);
      const above = smokeRegion(body, tile.w, 1.5);
      const order = ["whole", "dented", "smoking", "burning", "blast", "husk", "husk30"];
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
      result(seq.every((p) => p.ok), `sequence ${game} ${key}`, seq.map((p) => `${p.pair} body ${p.body} (${p.bodyX}x) above ${p.above} (${p.aboveX}x)${p.ok ? "" : " LOW"}`).join("; "));
      const burnL = luminance(crop(F.burning[0], mbox));
      result(lum[0] - burnL >= FLASH_MIN, `blast ${game} ${key}`,
        `sim fired destruct "wreck" (explosion event ${blast.explosion ? "with it" : "MISSING"}) on stepped frame ${blast.frame} (tick ${blast.tick}); luminance on that frame ${f1(lum[0])} (the next three ${lum.slice(1).map(f1).join(" ")}); burning ${f1(burnL)} (+${f1(lum[0] - burnL)}, at least ${FLASH_MIN})`);

      // The husk at rest, 30 s after the blast: measured where the sim has it now.
      const where = await E(() => window.__strip.where());
      const stays = where.d !== null && where.d <= STAY_TILES;
      result(stays, `husk 30 s stays ${game} ${key}`, `the sim has the husk ${where.d} tiles from the blast point (at most ${STAY_TILES})${stays ? "" : `; moves: ${JSON.stringify(where.moves.slice(0, 8))}`}`);
      const sNow = await E(() => window.__strip.screen());
      const rest = { where: { d: where.d, at: { x: +where.x.toFixed(2), y: +where.y.toFixed(2) }, spawn: where.spawn, blast: where.blast, moves: where.moves.slice(0, 20), lampPost: where.lampPost ?? null, solidAtSpawn: where.solidAtSpawn ?? null }, screen: { x: +f1(sNow.x), y: +f1(sNow.y) } };
      // Crops round the husk where it is now, and the whole car in the same box (the contact sheet's columns).
      const side = Math.round(Math.max(48, sNow.half * 2.6));
      const cb = { x: Math.max(0, Math.min(W - side, Math.round(sNow.x - side / 2))), y: Math.max(0, Math.min(H - side, Math.round(sNow.y - side * 0.6))), w: side, h: side };
      await webp(F.husk30[0], join(cropDir, `husk30_${game}_${key}_${tag}_crop3x.webp`), cb, 3);
      await webp(F.whole[0], join(cropDir, `whole_${game}_${key}_${tag}_crop3x.webp`), cb, 3);
      if (!r2d) {
        // A box round where the husk is drawn now; its body's silhouette (debris hidden, the pixels the vehicle layer
        // changes, one solid shape) and the whole car's in the same box.
        const box = clampBox(sNow.x - half * 1.6, sNow.y - half * 2.6, tile.w, tile.h);
        const Cb = (im) => crop(im, box);
        const bodyNow = await E(() => window.__strip.body());
        // The part nearest where the sim has the husk (another vehicle may stand in the box by then); the whole car's
        // nearest where it was spawned.
        const mask = solidShape(diffMask(Cb(bodyNow.with), Cb(bodyNow.without), 12), box.w, box.h, { x: sNow.x - box.x, y: sNow.y - box.y, r: sNow.half * 0.5 });
        const wholeMask = solidShape(diffMask(Cb(pairWhole.with), Cb(pairWhole.without), 12), box.w, box.h, { x: s.x - box.x, y: s.y - box.y, r: s.half * 0.5 });
        const edge = edgeContrast(Cb(F.husk30[0]), mask, box.w, box.h, 2), edge2 = edgeContrast(Cb(F.husk30[1]), mask, box.w, box.h, 2);
        const edgeNoise = Math.abs(edge.contrast - edge2.contrast);
        const edgeWhole = edgeContrast(Cb(F.whole[0]), wholeMask, box.w, box.h, 2);
        const parked = diffInside(Cb(F.whole[0]), Cb(F.husk30[0]), mask), parkedNoise = diffInside(Cb(F.husk30[0]), Cb(F.husk30[1]), mask);
        const aW = principalAxis(wholeMask, box.w), aH = principalAxis(mask, box.w);
        const dAx = axisDeltaDeg(aW.angle, aH.angle);
        const share = aH.n / Math.max(1, aW.n);
        Object.assign(rest, { edge, edgeNoise: +f1(edgeNoise), edgeWhole, parked, parkedNoise, axis: { whole: +f1((aW.angle * 180) / Math.PI), husk: +f1((aH.angle * 180) / Math.PI), delta: +f1(dAx), share: +share.toFixed(2) } });
        result(mask.some(Boolean) && edge.contrast >= EDGE_MIN && edge.contrast > NOISE_MARGIN * edgeNoise, `husk 30 s outline ${game} ${key}`,
          `inside ${edge.inside} / outside ${edge.outside}: contrast ${edge.contrast} (at least ${EDGE_MIN}; noise ${f1(edgeNoise)}); the whole car's outline ${edgeWhole.contrast}`);
        result(parked.luma >= PARKED_MIN && parked.luma > NOISE_MARGIN * parkedNoise.luma, `husk 30 s not parked ${game} ${key}`,
          `inside the silhouette (${parked.px} px) the husk differs from the whole car by ${parked.luma} luminance, ${parked.rgb} RGB (at least ${PARKED_MIN}; noise ${parkedNoise.luma})`);
        result(aH.n > 0 && dAx <= AXIS_TOL_DEG, `husk 30 s axis ${game} ${key}`, `long axis ${f1((aW.angle * 180) / Math.PI)} (whole) vs ${f1((aH.angle * 180) / Math.PI)} deg (husk): delta ${f1(dAx)} (tolerance ${AXIS_TOL_DEG}); silhouette ${aH.n} px against ${aW.n} (${(share * 100).toFixed(0)}%)`);
      }
      numbers.runs[key] = {
        info0, info1, tile, events: { dented: ev.dented.map((e) => e.stage), smoking: ev.smoking.map((e) => e.stage), burning: ev.burning.map((e) => e.stage), afterBlast: [...gone1, ...gone2.map((e) => ({ ...e, s: +(e.s + 1.55).toFixed(2) }))] },
        blast: { frame: blast.frame, tick: blast.tick, at: blast.at, explosion: blast.explosion, lum: lum.map((v) => +f1(v)), burning: +f1(burnL) }, seq, rest,
        seconds: Math.round((Date.now() - tc) / 1000),
      };

      // The strip: the seven frames side by side, a caption under each, a title above.
      if (!has("no-strip")) {
        const TW = 200, TH = Math.round((tile.h * TW) / tile.w), CAP = 34, HEAD = 24;
        const caps = [
          ["1 whole", "spawned in the sim"], ["2 dented", "hit to 50% hp"], ["3 smoking", "hit to 20% hp"], ["4 burning", "hit to 0: the fuse"],
          ["5 blast", `tick of destruct "wreck"`], ["6 husk", "1.5 s after"], ["7 husk", "30 s after, at rest"],
        ];
        const tiles = await Promise.all(order.map(async (k) => {
          const c = C(F[k][0]);
          return { input: await sharp(Buffer.from(c.data), { raw: { width: c.w, height: c.h, channels: 4 } }).removeAlpha().resize(TW, TH).png().toBuffer() };
        }));
        const total = TW * order.length + 4 * (order.length - 1);
        const head = `${title}, ${veh} (${vdef.kind}, ${vRole}; burnt body ${wreckFrom.startsWith("derived") ? "derived" : "from class wreck art"}), ${r2d ? "2D fallback" : cam === "first" ? "first person" : `${cam} camera`}, ${LIGHT_NAME[light]}; ${commit}${tag === "after" ? "" : ` (${tag})`}`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${HEAD + TH + CAP}"><rect width="100%" height="100%" fill="#111"/>
<text x="6" y="16" font-family="DejaVu Sans" font-size="12" fill="#ddd">${esc(head)}</text>
${caps.map(([a, b], i) => `<text x="${i * (TW + 4) + 6}" y="${HEAD + TH + 14}" font-family="DejaVu Sans" font-size="13" font-weight="bold" fill="#fff">${esc(a)}</text><text x="${i * (TW + 4) + 6}" y="${HEAD + TH + 29}" font-family="DejaVu Sans" font-size="11" fill="#bbb">${esc(b)}</text>`).join("\n")}
</svg>`;
        const file = join(out, `strip_${game}_${cam}_${light}${tag === "after" ? "" : `_${tag}`}.webp`);
        await sharp(Buffer.from(svg)).composite(tiles.map((t, i) => ({ ...t, left: i * (TW + 4), top: HEAD }))).webp({ quality: 80 }).toFile(file);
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
const jsonFile = join(out, arg("json", `${game}-${tag}.json`));
// `--merge`: keep the runs of an earlier file under the same name that this run did not redo (a camera re-run).
if (has("merge")) {
  try {
    const old = JSON.parse(readFileSync(jsonFile, "utf8"));
    numbers.runs = { ...old.runs, ...numbers.runs };
    numbers.rerun = [...(old.rerun ?? []), { commit, keys: lights.flatMap((l) => cameras.map((c) => `${c}_${l}`)) }];
    numbers.seconds += old.seconds ?? 0;
  } catch {
    // no earlier file: this run's numbers alone
  }
}
await writeFile(jsonFile, JSON.stringify(numbers, null, 1));
console.log(`${failed ? "FAIL" : "PASS"} wreck strip ${game}: ${failed} failed, ${numbers.seconds} s`);
process.exit(failed ? 1 : 0);
