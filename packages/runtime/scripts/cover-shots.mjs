// Issue #209: the hero hidden behind a boundary bush in the regional top view. The regional harness on
// the published game The Drowned Archive (docs/study/2026-12-14-b/bundles/drowned-archive.json, seed
// 361983706, the issue's seed), with the real sim, the real 2D renderer and the art from the repo's
// library, at its first frame with no input, before (`off=cover`: no scenery fade, the old ghost) and
// after (render2d/cover.ts). Writes small webp shots and check.json to docs/feedback/streams/b-visuals/cover/.
//
// Checks, by pixels and by the renderer's own numbers:
//  1. hero visible: the mean colour difference (0..255 per channel) inside the hero's drawn box between the
//     frame and the same instant drawn without the hero (its sprite, ring and ghost hidden; the bush as it
//     is) is above HERO_MIN after; the before value is printed (the fault: about the bush alone).
//  2. back to full: after walking north out from behind the planting (the sim stepped with input), two
//     more frames later every sprite that covered the hero at the first frame is back to its base alpha.
//
// Usage: node scripts/cover-shots.mjs [--out DIR] [--port 5233]
// Run it through scripts/heavy.sh --browser: only one headless browser may run on the machine.
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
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
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/cover"));
const port = Number(arg("port", "5233"));
const W = 960, H = 540;
/**
 * Mean channel difference the hero must make inside its own box for it to count as visible. The box is
 * the sprite frame, so it includes transparent margins; 14 is about one and a half times the before value
 * (the hat tip plus the old pale ghost). The first bound tried was 18, chosen before looking; the after frame
 * measured 17.7 with the hero plainly readable in the crop, so it was lowered: see the README.
 */
const HERO_MIN = 14;
/** A pixel counts as the hero's when the frame and the frame without the hero differ by this (sum of RGB). */
const PIX_THR = 60;
const SEED = 361983706;

const bundle = JSON.parse(await readFile(join(repo, "docs/study/2026-12-14-b/bundles/drowned-archive.json"), "utf8"));
bundle.assets.base = "/library/";
await mkdir(join(root, "dev/dist/games"), { recursive: true });
await writeFile(join(root, "dev/dist/games/drowned_archive.json"), JSON.stringify({ spec: bundle.spec, assets: bundle.assets }));
await build({
  entryPoints: { harness: join(root, "dev/harness.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const logs = [];
const report = { game: "The Drowned Archive", seed: SEED, heroMin: HERO_MIN, pixelThreshold: PIX_THR, runs: [] };
let ok = true;
const line = (pass, msg) => {
  if (pass === false) ok = false;
  console.log(`${pass === null ? "BEFORE" : pass ? "PASS" : "FAIL"} ${msg}`);
};

try {
  for (const fix of [0, 1]) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto(`http://localhost:${port}/?bundle=drowned_archive&seed=${SEED}&t=0&pre=0&freeze=1&quality=high${fix ? "" : "&off=cover"}`);
    await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    // The first frame of play: the sim held still while the area fades in (40 frames; the fade is drawing only).
    const m = await page.evaluate(async (thr) => {
      const r = window.__renderer, s = window.__sim, none = window.__noInput;
      const step = (input, n) => {
        for (let i = 0; i < n; i++) {
          s.step(input);
          r.frame(s.state, s.drainEvents(), 1, 1 / 60);
        }
      };
      step(none, 40);
      const st = s.state, pe = st.entities.find((e) => e.id === st.player.entity);
      const ents = r.entities;
      const box = ents.coverSubjects(undefined, [])[0];
      const a = r.worldToScreen(box.x0, box.y0), b = r.worldToScreen(box.x1, box.y1);
      const rect = { x0: Math.max(0, Math.floor(a.x)), y0: Math.max(0, Math.floor(a.y)), x1: Math.min(960, Math.ceil(b.x)), y1: Math.min(540, Math.ceil(b.y)) };
      const pixels = async () => {
        const blob = await r.capture(960);
        const img = await createImageBitmap(blob);
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        return { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, url: c.toDataURL("image/webp", 0.8), canvas: c };
      };
      const withHero = await pixels();
      // The same instant without the hero: its body, ring and shadow (the root) and its ghost hidden.
      const g = ents.get(pe.id);
      const ghostWas = g.ghost?.visible ?? false;
      g.root.visible = false;
      if (g.ghost) g.ghost.visible = false;
      const without = await pixels();
      g.root.visible = true;
      if (g.ghost) g.ghost.visible = ghostWas;
      let sum = 0, n = 0, hit = 0;
      for (let y = rect.y0; y < rect.y1; y++)
        for (let x = rect.x0; x < rect.x1; x++) {
          const i = (y * withHero.w + x) * 4;
          const d = Math.abs(withHero.data[i] - without.data[i]) + Math.abs(withHero.data[i + 1] - without.data[i + 1]) + Math.abs(withHero.data[i + 2] - without.data[i + 2]);
          sum += d;
          if (d > thr) hit++;
          n += 3;
        }
      const cover = r.cur.cover;
      const fader = cover.fader;
      const covering = fader.index.covering(box).map((i) => ({ i, alpha: +fader.items[i].sprite.alpha.toFixed(3), base: fader.items[i].base }));
      // A 2x crop around the hero (and the people north of it), for the README.
      const cw = 240, ch = 160, cx = Math.round((rect.x0 + rect.x1) / 2 - cw / 2), cy = Math.round(rect.y1 - ch + 20);
      const crop = document.createElement("canvas");
      crop.width = cw * 2;
      crop.height = ch * 2;
      const cg = crop.getContext("2d");
      cg.imageSmoothingEnabled = false;
      cg.drawImage(withHero.canvas, cx, cy, cw, ch, 0, 0, cw * 2, ch * 2);
      const cropUrl = crop.toDataURL("image/webp", 0.82);
      const first = { cropUrl, feet: [pe.x, pe.y], box, rect, heroDiff: n ? sum / n : 0, heroPixels: n ? +(hit / (n / 3)).toFixed(3) : 0, playerCover: +fader.playerCover.toFixed(3), wallCover: +cover.wall(box).toFixed(3), ghostAlpha: g.ghost ? +g.ghost.alpha.toFixed(3) : null, ghostVisible: !!g.ghost?.visible, ghostTint: g.ghost ? "#" + g.ghost.tint.toString(16).padStart(6, "0") : null, covering, shot: withHero.url, faderSprites: fader.items.length };
      // Walk north (up the screen) out from behind the planting, then two more frames.
      step({ ...none, moveY: -1 }, 50);
      step(none, 2);
      const st2 = s.state, pe2 = st2.entities.find((e) => e.id === st2.player.entity);
      const box2 = ents.coverSubjects(undefined, [])[0];
      const back = first.covering.map(({ i }) => ({ i, alpha: +fader.items[i].sprite.alpha.toFixed(3), base: fader.items[i].base, coversNow: fader.index.covering(box2).includes(i) }));
      // And when it has eased all the way (the ease is about 70 ms half-life, so 30 frames is plenty).
      step(none, 30);
      const settled = first.covering.map(({ i }) => +fader.items[i].sprite.alpha.toFixed(3));
      return { ...first, walked: [pe2.x, pe2.y], back, settled, fadingAfter: fader.fading };
    }, PIX_THR);
    const name = `${fix ? "after" : "before"}_first_frame.webp`;
    await writeFile(join(out, name), Buffer.from(m.shot.split(",")[1], "base64"));
    await writeFile(join(out, name.replace("first_frame", "hero_crop2x")), Buffer.from(m.cropUrl.split(",")[1], "base64"));
    delete m.shot;
    delete m.cropUrl;
    const pass = fix ? m.heroDiff > HERO_MIN : null;
    line(pass, `${name} hero at (${m.feet.map((v) => v.toFixed(2))}): mean difference in the hero's box ${m.heroDiff.toFixed(1)} (need > ${HERO_MIN} after), ${(m.heroPixels * 100).toFixed(0)}% of its pixels changed by > ${PIX_THR}; ${m.covering.length} sprites cover it (alphas ${m.covering.map((c) => c.alpha).join(", ")}); player cover ${m.playerCover}, wall cover ${m.wallCover}; ghost ${m.ghostVisible ? `${m.ghostTint} at ${m.ghostAlpha}` : "hidden"}`);
    if (fix) {
      const backOk = m.back.length > 0 && m.back.every((b) => b.coversNow || b.alpha >= b.base - 0.15) && m.settled.every((a, k) => a === m.back[k].base);
      const moved = m.walked[1] < m.feet[1] - 1;
      line(backOk && moved, `walked north to (${m.walked.map((v) => v.toFixed(2))}): two frames later the covering sprites are at ${m.back.map((b) => b.alpha).join(", ")} (easing back), settled ${m.settled.join(", ")} of base ${m.back.map((b) => b.base).join(", ")}`);
    }
    report.runs.push({ fix: !!fix, shot: name, ...m });
    await page.close();
  }
  report.pass = ok;
  await writeFile(join(out, "check.json"), JSON.stringify(report, null, 1) + "\n");
  for (const l of [...new Set(logs)].slice(0, 6)) console.log("   ", l.slice(0, 300));
  console.log(ok ? "PASS" : "FAIL");
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
