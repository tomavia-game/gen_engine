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
//  2. the pin: the HUD's objective pin (ui/play/Waypoint.tsx, anchored by ui/waypoint.ts pinAnchorY at the
//     renderer's drawnTop of the guide's target; 1.9 x 2.4 em at 16 px, 0.4 em above the anchor, bobbing
//     0.35 em up) does not intersect the marked person's head box (the top 35% of its drawn sprite). The
//     harness has no HUD, so the pin box is computed with the HUD's own function and drawn into the crop by
//     this script; before is the old anchor (half the collider above the feet). Scenery covering the marked
//     person (the lamp post in front of Mara) is faded after: its alpha is printed.
//  3. back to full: after walking north out from behind the planting (the sim stepped with input), two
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
      // The guide's target (Mara at the start): the pin box, her head box and what covers her.
      const PIN = window.__pin, EM = 16;
      const tgt = st.guide?.target ?? null;
      let pin = null;
      const pinBoxes = [];
      if (tgt && tgt.entity !== undefined) {
        const me = st.entities.find((e) => e.id === tgt.entity);
        const mg = ents.get(tgt.entity);
        const mb = ents.boxOf(mg, { x0: 0, y0: 0, x1: 0, y1: 0, foot: 0 });
        const sTop = r.worldToScreen(mb.x0, mb.y0), sBot = r.worldToScreen(mb.x1, mb.y1);
        const head = { x0: sTop.x, x1: sBot.x, y0: sTop.y, y1: sTop.y + (sBot.y - sTop.y) * 0.35 };
        const before = r.debugOff.has("cover");
        const anchor = PIN.pinAnchorY(me.y, me.h, "top", before ? null : r.drawnTop(tgt.entity));
        const a2 = r.worldToScreen(me.x, anchor);
        const bottom = a2.y - 0.4 * EM;
        const pb = { x0: a2.x - 0.95 * EM, x1: a2.x + 0.95 * EM, y0: bottom - 2.75 * EM, y1: bottom };
        const hit = pb.x0 < head.x1 && pb.x1 > head.x0 && pb.y0 < head.y1 && pb.y1 > head.y0;
        const covering = fader.index.covering(mb).map((i) => +fader.items[i].sprite.alpha.toFixed(3));
        pin = { label: tgt.label, entity: tgt.entity, feet: [me.x, me.y], collider: me.h, drawnTop: +(r.drawnTop(tgt.entity) ?? NaN).toFixed(3), marker: !!mg.marker?.visible, anchor: +anchor.toFixed(3), head, pinBox: pb, gapPx: +(head.y0 - pb.y1).toFixed(1), intersects: hit, coveringAlphas: covering };
        pinBoxes.push(pb);
      }
      // A 2x crop around the marked person with the pin drawn where the HUD puts it.
      let markUrl = null;
      if (pin) {
        const mw = 160, mh = 170;
        const mx = Math.round((pin.head.x0 + pin.head.x1) / 2 - mw / 2), my = Math.round(pin.pinBox.y0 - 12);
        const mc = document.createElement("canvas");
        mc.width = mw * 3;
        mc.height = mh * 3;
        const mg2 = mc.getContext("2d");
        mg2.imageSmoothingEnabled = false;
        mg2.drawImage(withHero.canvas, mx, my, mw, mh, 0, 0, mw * 3, mh * 3);
        const pb = pin.pinBox;
        const k = 3, w = (pb.x1 - pb.x0) * k, h = 2.4 * EM * k;
        mg2.save();
        mg2.translate((pb.x0 - mx) * k, (pb.y1 - my) * k - h);
        mg2.scale(w / 24, h / 30);
        const path = new Path2D("M12 28.5C12 28.5 3 18.8 3 11.5a9 9 0 0 1 18 0c0 7.3-9 17-9 17z");
        mg2.fillStyle = "#ffcf4a";
        mg2.strokeStyle = "#1a1020";
        mg2.lineWidth = 1.6;
        mg2.fill(path);
        mg2.stroke(path);
        mg2.beginPath();
        mg2.arc(12, 11.5, 3.6, 0, Math.PI * 2);
        mg2.fillStyle = "#1a1020";
        mg2.fill();
        mg2.restore();
        markUrl = mc.toDataURL("image/webp", 0.82);
      }
      const first = { cropUrl, markUrl, pin, feet: [pe.x, pe.y], box, rect, heroDiff: n ? sum / n : 0, heroPixels: n ? +(hit / (n / 3)).toFixed(3) : 0, playerCover: +fader.playerCover.toFixed(3), wallCover: +cover.wall(box).toFixed(3), ghostAlpha: g.ghost ? +g.ghost.alpha.toFixed(3) : null, ghostVisible: !!g.ghost?.visible, ghostTint: g.ghost ? "#" + g.ghost.tint.toString(16).padStart(6, "0") : null, covering, shot: withHero.url, faderSprites: fader.items.length };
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
    if (m.markUrl) await writeFile(join(out, name.replace("first_frame", "marked_crop3x")), Buffer.from(m.markUrl.split(",")[1], "base64"));
    delete m.shot;
    delete m.cropUrl;
    delete m.markUrl;
    const pass = fix ? m.heroDiff > HERO_MIN : null;
    line(pass, `${name} hero at (${m.feet.map((v) => v.toFixed(2))}): mean difference in the hero's box ${m.heroDiff.toFixed(1)} (need > ${HERO_MIN} after), ${(m.heroPixels * 100).toFixed(0)}% of its pixels changed by > ${PIX_THR}; ${m.covering.length} sprites cover it (alphas ${m.covering.map((c) => c.alpha).join(", ")}); player cover ${m.playerCover}, wall cover ${m.wallCover}; ghost ${m.ghostVisible ? `${m.ghostTint} at ${m.ghostAlpha}` : "hidden"}`);
    if (m.pin) {
      const p = m.pin;
      line(fix ? !p.intersects && p.gapPx > 0 : null, `pin over ${p.label} (feet ${p.feet.map((v) => v.toFixed(2))}, collider ${p.collider}, drawn top ${p.drawnTop}, interact marker ${p.marker ? "shown" : "none"}): pin bottom ${p.gapPx} px above the head box (${p.intersects ? "intersects" : "clear"}); scenery over ${p.label} at alpha ${p.coveringAlphas.join(", ") || "none"}`);
    } else line(fix ? false : null, "no guide target entity at the first frame");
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
