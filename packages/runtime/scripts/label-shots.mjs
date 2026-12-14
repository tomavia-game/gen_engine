// World labels at the screen edge (src/render3d/open/flesh/labelFit.ts): the open world's property and
// job signs drawn by the real 3D renderer with a sign's anchor just inside the left and the right screen
// edge, in the chase and the overhead camera, before (`labelfit=0`, labels drawn as they were) and after.
// Writes small webp shots and check.json to docs/feedback/streams/b-visuals/labels/.
//
// The check, per shot: the camera is turned until the target sign's anchor (its bottom centre, over the
// door) lies within EDGE px of the edge; the box each visible sign is drawn in is computed the way
// three's sprite shader places a sprite's corners (anchor in view space plus (corner - center) x scale,
// then projected), independently of labelFit's own maths. After: every visible sign's box lies inside the
// viewport. Before: the target sign's box crosses the edge (the fault, shown, not asserted as a pass).
// Then (#193) two overhead cases, before (`labelfit=0&signover=0&hudreserve=0`) and after: a sign whose
// sightline a neighbouring building blocks (after: drawn over the world, dimmed, whole), and a sign whose
// anchor lies under the wanted panel's corner (after: its box clear of the HUD's reserved corners).
//
// Needs the bundle: npx tsx scripts/build-open3d.ts open_saltmarrow (built here when missing).
// Usage: node scripts/label-shots.mjs [--out DIR] [--port 5191]
// Run it through scripts/heavy.sh --browser: only one headless browser may run on the machine.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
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
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/labels"));
const port = Number(arg("port", "5191"));
const W = 960, H = 540;
/** How close to the edge the target sign's anchor is put, CSS px. */
const EDGE = 8;
const game = "open_saltmarrow";

const bundleFile = join(root, `dev/dist/open3d/${game}.json`);
if (!existsSync(bundleFile)) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", game], { cwd: root, stdio: "inherit" });
const bundle = JSON.parse(readFileSync(bundleFile, "utf8"));
const poi = bundle.world.areas.open.open.pois.find((p) => p.id === "quay_loft");
const door = poi.door ?? { x: poi.x, y: poi.y };
await build({
  entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const logs = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

const load = async (q) => {
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&hour=12&t=0.2&pre=6&freeze=1&${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
};

// In the page: the city signs, the target (the sign over the door), and each visible sign's drawn box.
// `yaw` sets the camera's heading (rig convention: 0 looks north, -y; pi/2 looks east), `turn` turns it.
const MEASURE = ({ dx, dy, turn, yaw, frames }) => {
  const r = window.__r3, o = r.open, cam = o.cam.cam, sim = window.__sim;
  if (yaw !== undefined) r.turnCameraBy(Math.atan2(Math.sin(yaw - o.cam.yaw), Math.cos(yaw - o.cam.yaw)));
  if (turn) r.turnCameraBy(turn);
  for (let i = 0; i < frames; i++) r.frame(sim.state, [], 1, 1 / 60);
  const city = o.group.getObjectByName("city");
  const signs = city.children.filter((c) => c.isSprite && c.material.map && c.scale.x > 2);
  const target = signs.reduce((a, s) => (Math.hypot(s.position.x - dx, s.position.z - dy) < Math.hypot(a.position.x - dx, a.position.z - dy) ? s : a));
  const cv = document.getElementById("c"), cw = cv.clientWidth, ch = cv.clientHeight;
  const toCss = (v) => ({ x: (v.x * 0.5 + 0.5) * cw, y: (0.5 - v.y * 0.5) * ch });
  const box = (s) => {
    const mv = s.position.clone().applyMatrix4(cam.matrixWorldInverse);
    const xs = [], ys = [];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const p = mv.clone();
      p.x += (u - s.center.x) * s.scale.x;
      p.y += (v - s.center.y) * s.scale.y;
      const q = toCss(p.applyMatrix4(cam.projectionMatrix));
      xs.push(q.x);
      ys.push(q.y);
    }
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  const anchorOf = (s) => {
    const mv = s.position.clone().applyMatrix4(cam.matrixWorldInverse);
    return { ...toCss(s.position.clone().project(cam)), front: mv.z < 0, depth: -mv.z };
  };
  const visible = signs.filter((s) => s.visible && anchorOf(s).front).map((s) => ({ ...box(s), anchor: anchorOf(s) }));
  const a = anchorOf(target), e = target.position.clone();
  e.x += 1;
  const perTile = toCss(e.project(cam)).x - a.x;
  const pe = sim.state.entities.find((x) => x.id === sim.state.player.entity);
  // Share of the target's sightlines (foot, middle, top of the card) through a building, sampled here
  // from the world's own solid test, independently of city.ts.
  const up = cam.up.clone().applyQuaternion(cam.quaternion).normalize();
  let hit = 0;
  for (const k of [0.15, 0.5, 0.85]) {
    const p = target.position.clone().addScaledVector(up, target.scale.y * k), c = cam.position;
    const len = p.distanceTo(c);
    for (let d = 0.5; d < len - 1; d += 0.5) {
      const q = c.clone().lerp(p, d / len);
      if (o.solidAt(q.x, q.y, q.z)) {
        hit++;
        break;
      }
    }
  }
  const reserved = window.__hudReserved(cw / ch).map((r) => ({ left: r.x0 * cw, top: r.y0 * ch, right: r.x1 * cw, bottom: r.y1 * ch }));
  return { cw, ch, yaw: o.cam.yaw, cam: cam.position.toArray().map((v) => +v.toFixed(1)), perTile, player: pe ? [pe.x, pe.y] : null, reserved, target: { anchor: a, visible: target.visible, depthTest: target.material.depthTest, opacity: +target.material.opacity.toFixed(2), occluded: +(hit / 3).toFixed(2), ...box(target) }, visible };
};
const measure = (o = {}) => page.evaluate(MEASURE, { dx: door.x, dy: door.y, frames: 1, ...o });
const deg = Math.PI / 180;
const ok3 = (a) => a.front && a.depth > 6 && a.y > H * 0.15 && a.y < H * 0.85 && a.x >= 0 && a.x <= W;

/** Small turns until the target's anchor is within EDGE / 2 of `want` (keeps the turn that helps). */
async function fine(want, m) {
  for (let i = 0; i < 80; i++) {
    const a = m.target.anchor;
    if (ok3(a) && Math.abs(a.x - want) <= EDGE / 2) return m;
    const s = (a.x > want ? 1 : -1) * 0.25 * deg;
    const n = await measure({ turn: s });
    m = Math.abs(n.target.anchor.x - want) > Math.abs(a.x - want) ? await measure({ turn: -2 * s }) : n;
  }
  return m;
}

/**
 * Chase: the player stands in the street 9 tiles along from the door and the camera looks along the
 * street, so the sign hangs at the side of the view; a sweep of headings finds the one that puts the
 * sign's anchor at the edge. Overhead (north up): the player stands beside the door, offset along the
 * street by the number of tiles that carries the sign's anchor to the edge (from its on-screen pixels
 * per tile), then small turns finish the aim.
 */
async function aim(camera, side, fit) {
  const want = side === "left" ? EDGE / 2 : W - EDGE / 2;
  if (camera === "chase") {
    const px = door.x + (side === "left" ? -9 : 9), py = door.y + 2.5;
    await load(`camera=chase&at=${px},${py}&labelfit=${fit}`);
    const face = Math.atan2(door.x - px, -(door.y - py));
    let best = null;
    const seen = [];
    for (let o = -60; o <= 60; o += 1.5) {
      const m = await measure({ yaw: face + o * deg });
      const a = m.target.anchor;
      seen.push(`${o}:p${m.player?.map((v) => v.toFixed(1))}c${m.cam}y${m.yaw.toFixed(2)}:${Math.round(a.x)},${Math.round(a.y)},${a.depth.toFixed(1)}`);
      if (ok3(a) && (!best || Math.abs(a.x - want) < best.d)) best = { d: Math.abs(a.x - want), yaw: face + o * deg };
    }
    if (!best) throw new Error(`chase: no heading puts the sign at the ${side} edge: ${seen.filter((_, i) => i % 8 === 0).join(" ")}`);
    return fine(want, await measure({ yaw: best.yaw }));
  }
  const py = door.y + 3;
  await load(`camera=overhead&at=${door.x},${py}&labelfit=${fit}`);
  const m0 = await measure({ yaw: 0, frames: 30 });
  const k = (m0.target.anchor.x - want) / m0.perTile;
  await load(`camera=overhead&at=${(door.x + k).toFixed(2)},${py}&labelfit=${fit}`);
  return fine(want, await measure({ yaw: 0, frames: 30 }));
}

const inside = (b) => b.left >= -0.5 && b.right <= W + 0.5 && b.top >= -0.5 && b.bottom <= H + 0.5;
const r1 = (b) => [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v)).join(",");
const report = { game, sign: "quay_loft", viewport: `${W}x${H}`, rule: "after: every visible sign's drawn box inside the viewport, with the target's anchor within 8 px of the edge", shots: [] };
let ok = true;
try {
  for (const camera of ["chase", "overhead"]) {
    for (const side of ["left", "right"]) {
      for (const fit of [0, 1]) {
        await aim(camera, side, fit);
        await page.evaluate(() => window.__frames(2));
        const m2 = await measure({ frames: 0 });
        const name = `${fit ? "after" : "before"}_${camera}_${side}.webp`;
        const png = await page.screenshot({ timeout: 300000 });
        const small = await page.evaluate(async (data) => {
          const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
          const s = document.createElement("canvas");
          s.width = 720;
          s.height = Math.round((img.height * 720) / img.width);
          s.getContext("2d").drawImage(img, 0, 0, s.width, s.height);
          return s.toDataURL("image/webp", 0.7).split(",")[1];
        }, png.toString("base64"));
        await writeFile(join(out, name), Buffer.from(small, "base64"));
        const t = m2.target;
        const allIn = m2.visible.every(inside);
        // A moved sign is drawn over the world (not cut by the building it now overlaps).
        const pass = fit ? t.visible && inside(t) && allIn && !t.depthTest : null;
        if (fit && !pass) ok = false;
        const row = { shot: name, camera, side, fit: !!fit, anchor: `${Math.round(t.anchor.x)},${Math.round(t.anchor.y)}`, targetVisible: t.visible, targetBox: r1(t), targetInside: inside(t), drawnOver: !t.depthTest, visibleSigns: m2.visible.length, allInside: allIn, pass };
        report.shots.push(row);
        console.log(`${fit ? (pass ? "PASS" : "FAIL") : "BEFORE"} ${name} anchor ${row.anchor} box ${row.targetBox} inside=${row.targetInside} signs=${row.visibleSigns} allInside=${allIn}`);
      }
    }
  }
  // #193: an overhead shot where a building stands between the camera and the sign (it was cut in
  // half), and one with the sign's anchor under the wanted panel's corner (bottom left, where the
  // minimap cluster is). Before: `labelfit=0&signover=0&hudreserve=0`. After: the target is drawn whole,
  // inside the viewport, outside the HUD's reserved corners, over the world, and dimmed when occluded.
  const signsAt = [...(bundle.spec.properties ?? []).map((p) => p.at), ...(bundle.spec.jobs ?? []).map((j) => j.at).filter(Boolean)];
  const doors = [...new Set(signsAt)].map((id) => bundle.world.areas.open.open.pois.find((p) => p.id === id)).filter(Boolean).map((p) => ({ id: p.id, ...(p.door ?? { x: p.x, y: p.y }) }));
  const step = (x, y) => page.evaluate(({ x, y }) => {
    const sim = window.__sim;
    sim.inject({ pos: { x, y } });
    for (let i = 0; i < 2; i++) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  }, { x, y });
  await load(`camera=overhead&at=${doors[0].x},${doors[0].y + 3}`);
  let behind = null;
  for (const d of doors)
    for (const k of [3, 5, 7, 9]) {
      await step(d.x, d.y + k);
      const m = await page.evaluate(MEASURE, { dx: d.x, dy: d.y, frames: 40, yaw: 0 });
      const a = m.target.anchor;
      if (a.front && a.x > W * 0.3 && a.x < W * 0.7 && a.y > H * 0.2 && a.y < H * 0.7 && (!behind || m.target.occluded > behind.occ)) behind = { d, k, occ: m.target.occluded };
    }
  console.log(`  behind a building: ${behind ? `${behind.d.id} from ${behind.k} tiles south, occluded ${behind.occ}` : "none found"}`);
  const extra = [];
  if (behind && behind.occ > 0) extra.push({ name: "behind", door: behind.d, at: [behind.d.x, behind.d.y + behind.k] });
  // Under the wanted panel: the player offset so the sign's anchor lands at 12% of the width, 80% of the height.
  {
    const d = doors.find((x) => x.id === "quay_loft") ?? doors[0];
    await load(`camera=overhead&at=${d.x},${d.y + 3}`);
    const m0 = await page.evaluate(MEASURE, { dx: d.x, dy: d.y, frames: 40, yaw: 0 });
    const kx = (m0.target.anchor.x - W * 0.12) / m0.perTile, ky = (m0.target.anchor.y - H * 0.8) / m0.perTile;
    extra.push({ name: "hudcorner", door: d, at: [+(d.x + kx).toFixed(2), +(d.y + 3 + ky).toFixed(2)] });
  }
  for (const e of extra)
    for (const fit of [0, 1]) {
      await load(`camera=overhead&at=${e.at[0]},${e.at[1]}${fit ? "" : "&labelfit=0&signover=0&hudreserve=0"}`);
      const m = await page.evaluate(MEASURE, { dx: e.door.x, dy: e.door.y, frames: 40, yaw: 0 });
      const name = `${fit ? "after" : "before"}_overhead_${e.name}.webp`;
      const png = await page.screenshot({ timeout: 300000 });
      const small = await page.evaluate(async (data) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const s = document.createElement("canvas");
        s.width = 720;
        s.height = Math.round((img.height * 720) / img.width);
        const g = s.getContext("2d");
        g.drawImage(img, 0, 0, s.width, s.height);
        // The HUD's reserved corners, outlined (the harness has no HUD).
        g.strokeStyle = "rgba(255,80,80,.9)";
        g.setLineDash([6, 4]);
        g.lineWidth = 2;
        for (const r of window.__hudReserved(img.width / img.height)) g.strokeRect(r.x0 * s.width + 1, r.y0 * s.height + 1, (r.x1 - r.x0) * s.width - 2, (r.y1 - r.y0) * s.height - 2);
        return s.toDataURL("image/webp", 0.7).split(",")[1];
      }, png.toString("base64"));
      await writeFile(join(out, name), Buffer.from(small, "base64"));
      const t = m.target;
      const clear = m.reserved.every((r) => !(t.left < r.right && t.right > r.left && t.top < r.bottom && t.bottom > r.top));
      const pass = fit ? t.visible && inside(t) && clear && !t.depthTest && (t.occluded > 0 ? t.opacity < 1 : true) : null;
      if (fit && !pass) ok = false;
      const row = { shot: name, camera: "overhead", case: e.name, sign: e.door.id, fit: !!fit, anchor: `${Math.round(t.anchor.x)},${Math.round(t.anchor.y)}`, targetVisible: t.visible, targetBox: r1(t), targetInside: inside(t), clearOfHud: clear, drawnOver: !t.depthTest, occluded: t.occluded, opacity: t.opacity, pass };
      report.shots.push(row);
      console.log(`${fit ? (pass ? "PASS" : "FAIL") : "BEFORE"} ${name} anchor ${row.anchor} box ${row.targetBox} inside=${row.targetInside} clearOfHud=${clear} over=${row.drawnOver} occluded=${t.occluded} opacity=${t.opacity}`);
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
