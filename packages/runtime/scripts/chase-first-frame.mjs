// The chase camera's first frame (#252, src/render3d/open/rig.ts `settledChase`, `startYaw`, `snapRule`):
// on the round C game the issue names (redline-canyon, "Canyon Heat", chase camera, the start at Dee's
// Garage) the first frame must show the hero whole, above the HUD's bottom band, framed as the settled
// camera frames them. Renders frame 1, frame 2 and frame 30 after the start snap at 844x390 (a short
// landscape phone) and 1280x720, before (`chasesettle=0`, the old start) and after, and frame 1 of the
// overhead and first-person cameras after. Writes small webp shots and check.json to
// docs/feedback/streams/b-visuals/wave4/chase-first-frame/.
//
// The check projects the hero's feet (the player's position on the ground) and the top of the head
// (HERO_H = 1.2 tiles over the feet) through the renderer's camera: both inside the view, the feet above
// the bottom BAND (the HUD's place and route chips, the hint line; the harness draws no HUD), on frame 1;
// and frame 1 and frame 30 within TOL of each other. The pictures mark the band (red line) and the two
// projected points (yellow).
//
// Needs the study bundle as a harness bundle (no model call, no request to the live site):
//   pnpm exec tsx scripts/study-bundle.ts <repo>/docs/study/2026-12-16/data/redline-canyon/bundle.json redline_canyon
//   cp dev/dist/games/redline_canyon.json dev/dist/open3d/
// Usage: node scripts/chase-first-frame.mjs [--game redline_canyon] [--out DIR] [--port 5198]
// Run it through scripts/heavy.sh --browser: only one headless browser may run on the machine.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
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
const game = arg("game", "redline_canyon");
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/wave4/chase-first-frame"));
const port = Number(arg("port", "5198"));
const BAND = 0.12;
const TOL = 0.02;
const HERO_H = 1.2;
const VIEWS = [{ name: "844x390", w: 844, h: 390 }, { name: "1280x720", w: 1280, h: 720 }];

if (!existsSync(join(root, `dev/dist/open3d/${game}.json`))) throw new Error(`no bundle dev/dist/open3d/${game}.json: build it first (see the header)`);
await build({
  entryPoints: { harnessOpen: join(root, "dev/harnessOpen.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const libDir = join(repo, "library");
const logs = [];

const open = async (v) => {
  const context = await browser.newContext({ viewport: { width: v.w, height: v.h } });
  // Library art from the repo; anything else on the CDN (a game's own generated art) is not fetched.
  await context.route(/^https:\/\//, async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname.endsWith(".cloudfront.net") && url.pathname.startsWith("/lib/")) {
      const file = join(libDir, decodeURIComponent(url.pathname.slice(5)));
      if (file.startsWith(libDir) && existsSync(file)) return route.fulfill({ body: await readFile(file), contentType: url.pathname.endsWith(".json") ? "application/json" : "image/webp" });
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
  return { context, page };
};

const load = async (page, camera, q) => {
  await page.goto(`http://localhost:${port}/harnessOpen.html?game=${game}&sim=1&camera=${camera}&hour=11&t=0&pre=0&freeze=1&${q}`);
  await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
};

/**
 * Start again as the game does on its first frame (the renderer's snap at the player, the chunks already
 * streamed), then render `n` frames; returns where the hero's feet and head land on screen after each of
 * the frames asked for in `keep`.
 */
const firstFrames = (page, keep, at = null, switchFrom = null) =>
  page.evaluate(({ keep, H, at, switchFrom }) => {
    const r = window.__r3, sim = window.__sim;
    if (at) {
      sim.inject({ pos: { x: at[0], y: at[1] } });
      for (let i = 0; i < 2; i++) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
      sim.drainEvents();
    }
    const st = sim.state;
    const pe = st.entities.find((e) => e.id === st.player.entity);
    const g = r.open.stand(pe.x, pe.y);
    const proj = (cam, x, h, z) => {
      const v = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
      const vx = v[0] * x + v[4] * h + v[8] * z + v[12], vy = v[1] * x + v[5] * h + v[9] * z + v[13], vz = v[2] * x + v[6] * h + v[10] * z + v[14];
      const X = p[0] * vx + p[4] * vy + p[8] * vz + p[12], Y = p[1] * vx + p[5] * vy + p[9] * vz + p[13], W = p[3] * vx + p[7] * vy + p[11] * vz + p[15];
      return { x: (X / W + 1) / 2, y: (1 - Y / W) / 2, behind: W <= 0 };
    };
    r.open.cam.manualT = 0;
    if (switchFrom) {
      // The camera the player chose arrives after the first frame (a saved preference, the pause menu):
      // the first frames are drawn in `switchFrom`, then the switch blends to chase.
      r.setCamera(switchFrom);
      r.needSnap = true;
      for (let i = 0; i < 10; i++) r.frame(st, [], 1, 1 / 60);
      r.setCamera("chase");
    } else r.needSnap = true;
    const res = {};
    for (let i = 1; i <= Math.max(...keep); i++) {
      r.frame(st, [], 1, 1 / 60);
      if (!keep.includes(i)) continue;
      const cam = r.open.cam.cam;
      cam.updateMatrixWorld();
      const f = proj(cam, pe.x, g, pe.y), t = proj(cam, pe.x, g + H, pe.y);
      const c = cam.position;
      res[i] = { feetY: +f.y.toFixed(3), headY: +t.y.toFixed(3), feetX: +f.x.toFixed(3), behind: f.behind || t.behind, cam: [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)], yaw: +r.open.cam.yaw.toFixed(3), boom: +r.open.cam.boomLength.toFixed(2) };
    }
    return { player: [pe.x, pe.y, g], frames: res };
  }, { keep, H: HERO_H, at, switchFrom });

/** The doors of the open world's places (where a player starts, comes out, or is sent), nearest the start first. */
const doors = (page) =>
  page.evaluate(() => {
    const a = window.__r3.open.o.area, s = a.anchors.start;
    return a.open.pois.filter((p) => p.door).map((p) => ({ id: p.id, x: p.door.x, y: p.door.y })).sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y));
  });

/** A small webp of the page with the band and the projected head and feet marked. */
const shot = async (page, file, m) => {
  const png = await page.screenshot({ timeout: 300000 });
  const webp = await page.evaluate(async ([data, m, band]) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const s = document.createElement("canvas");
    s.width = 640;
    s.height = Math.round((img.height * 640) / img.width);
    const g = s.getContext("2d");
    g.drawImage(img, 0, 0, s.width, s.height);
    g.strokeStyle = "#ff3030";
    g.setLineDash([8, 6]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, (1 - band) * s.height);
    g.lineTo(s.width, (1 - band) * s.height);
    g.stroke();
    if (m) {
      g.setLineDash([]);
      g.strokeStyle = "#ffe04a";
      for (const y of [m.feetY, m.headY]) {
        g.beginPath();
        g.arc(m.feetX * s.width, y * s.height, 5, 0, Math.PI * 2);
        g.stroke();
      }
    }
    return s.toDataURL("image/webp", 0.7).split(",")[1];
  }, [png.toString("base64"), m, BAND]);
  await writeFile(join(out, file), Buffer.from(webp, "base64"));
};

const inside = (f) => !f.behind && f.headY > 0 && f.headY < 1 && f.feetY > 0 && f.feetY < 1 - BAND && f.feetX > 0.02 && f.feetX < 0.98;
const report = { game, rule: `frame 1: the hero's head and feet inside the view and the feet above the bottom ${BAND} of it; frame 1 and frame 30 within ${TOL} of each other (shares of the view height)`, runs: [] };
let ok = true;
try {
  for (const v of VIEWS) {
    const { context, page } = await open(v);
    for (const [label, q] of [["before", "chasesettle=0"], ["after", ""]]) {
      await load(page, "chase", q);
      const r = await firstFrames(page, [1]);
      await shot(page, `${label}_frame1_${v.name}.webp`, r.frames[1]);
      // Frames 2 and 30 from the same start (one run per frame asked, so each picture is that frame).
      const r2 = await firstFrames(page, [1, 2, 30]);
      await shot(page, `${label}_frame30_${v.name}.webp`, r2.frames[30]);
      const f1 = r.frames[1], f30 = r2.frames[30];
      const steady = Math.abs(f1.feetY - f30.feetY) <= TOL && Math.abs(f1.headY - f30.headY) <= TOL;
      const pass = inside(f1) && steady;
      if (label === "after") ok &&= pass;
      report.runs.push({ view: v.name, variant: label, camera: "chase", player: r.player, frame1: f1, frame2: r2.frames[2], frame30: f30, inside1: inside(f1), steady, pass });
      console.log(`  ${label} ${v.name} chase: frame1 ${JSON.stringify(f1)} frame30 feet ${f30.feetY} head ${f30.headY} -> ${pass ? "PASS" : "FAIL"}`);
    }
    // The same start where the first frame comes after a switch from overhead (frame 30 of the switch, the blend done).
    for (const [label, q] of [["before", "chasesettle=0"], ["after", ""]]) {
      await load(page, "chase", q);
      const r = await firstFrames(page, [30], null, "overhead");
      await shot(page, `${label}_switch_frame30_${v.name}.webp`, r.frames[30]);
      const pass = inside(r.frames[30]);
      if (label === "after") ok &&= pass;
      report.runs.push({ view: v.name, variant: label, camera: "overhead then chase", player: r.player, frame30: r.frames[30], pass });
      console.log(`  ${label} ${v.name} switch: frame30 ${JSON.stringify(r.frames[30])} -> ${pass ? "PASS" : "FAIL"}`);
    }
    if (v.name === "1280x720") {
      // The twelve places' doors nearest the start, each as a start: frame 1 before and after; pictures of the first door where before fails.
      const ds = (await doors(page)).slice(0, 12);
      const sweep = { before: [], after: [] };
      let pictured = false;
      for (const [label, q] of [["before", "chasesettle=0"], ["after", ""]]) {
        await load(page, "chase", q);
        for (const d of ds) {
          const r = await firstFrames(page, [1, 30], [d.x, d.y]);
          const f1 = r.frames[1], f30 = r.frames[30];
          const pass = inside(f1) && Math.abs(f1.feetY - f30.feetY) <= TOL && Math.abs(f1.headY - f30.headY) <= TOL;
          sweep[label].push({ door: d.id, at: r.player, feetY: f1.feetY, headY: f1.headY, boom: f1.boom, pass });
          if (label === "after") ok &&= pass;
        }
      }
      const failBefore = sweep.before.find((x) => !x.pass);
      if (failBefore) {
        for (const [label, q] of [["before", "chasesettle=0"], ["after", ""]]) {
          await load(page, "chase", q);
          const r = await firstFrames(page, [1], [failBefore.at[0], failBefore.at[1]]);
          await shot(page, `${label}_door_${failBefore.door}_frame1_${v.name}.webp`, r.frames[1]);
        }
        pictured = true;
      }
      report.doors = { count: ds.length, failBefore: sweep.before.filter((x) => !x.pass).length, failAfter: sweep.after.filter((x) => !x.pass).length, pictured: pictured ? failBefore.door : null, before: sweep.before, after: sweep.after };
      console.log(`  doors: ${ds.length}, before ${report.doors.failBefore} fail, after ${report.doors.failAfter} fail`);
      for (const camera of ["overhead", "first"]) {
        await load(page, camera, "");
        const r = await firstFrames(page, [1, 30]);
        await shot(page, `after_${camera}_frame1_${v.name}.webp`, camera === "overhead" ? r.frames[1] : null);
        const f1 = r.frames[1];
        // First person: the eye is over the player (nothing of the body to frame); overhead: the hero inside the view.
        const pass = camera === "first" ? Math.hypot(f1.cam[0] - r.player[0], f1.cam[2] - r.player[1]) < 0.05 : inside(f1);
        ok &&= pass;
        report.runs.push({ view: v.name, variant: "after", camera, player: r.player, frame1: f1, frame30: r.frames[30], pass });
        console.log(`  ${camera} ${v.name}: frame1 ${JSON.stringify(f1)} -> ${pass ? "PASS" : "FAIL"}`);
      }
    }
    await context.close();
  }
} finally {
  report.logs = logs;
  report.ok = ok;
  await writeFile(join(out, "check.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
  server.close();
}
console.log(ok ? "chase first frame: PASS" : "chase first frame: FAIL");
process.exit(ok ? 0 : 1);
