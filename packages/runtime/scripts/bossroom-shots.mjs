// A side-view boss room's floor against the bottom edge (src/render2d/camera.ts, FLOOR_MARGIN): the
// regional harness on two side-view boss rooms with the real sim and the real 2D renderer: "clockwork",
// the Brass Owl's room in the study game Tick Tock Climb (scripts/fixtures/study/clockwork-mouse.bundle.json,
// the game of feedback #126: its room's bounds end at the floor the fight is on), and "emberwake", the
// Rime Warden's room of the side_emberwake fixture (its floor is two tiles above its bounds' bottom), before (`floorfix=0`, the clamp as it was) and after,
// on a desktop (1280 x 720) and a phone held sideways (844 x 390). Writes small webp shots and
// check.json to docs/feedback/streams/b-visuals/bossroom/.
//
// The check: the fight is started (the player stands in the room until the sim locks the camera to the
// boss's arena), the player stands still on the floor for two seconds of frames so the camera settles,
// then the floor line under the player (the top of the first solid tile below its feet) is projected with
// the renderer's own worldToScreen. After: the floor line is at least FLOOR_MARGIN of the view height
// above the bottom edge. Before: the distance is printed (the fault).
//
// Usage: node scripts/bossroom-shots.mjs [--out DIR] [--port 5193]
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
const out = arg("out", join(repo, "docs/feedback/streams/b-visuals/bossroom"));
const port = Number(arg("port", "5193"));
/** As camera.ts FLOOR_MARGIN: the fraction of the view height the floor must clear. */
const FLOOR_MARGIN = 0.12;
const SIZES = [["desktop", 1280, 720], ["phone", 844, 390]];
const COMMON = "anchor=boss&god=1&t=0&pre=0&freeze=1&quality=low";
const ROOMS = [
  // Tick Tock Climb's clock_face: the Brass Owl's room x 80..122, y 10..24, its floor on row 24.
  ["clockwork", `bundle=clockwork_mouse&area=clock_face&${COMMON}`],
  // side_emberwake (seed 1), summit: the Rime Warden's room x 19..53, y 10..24, its floor on row 22.
  ["emberwake", `game=side_emberwake&world=real&sim=real&area=summit&${COMMON}`],
];
// The study bundle (spec, assets, balance; the harness builds its world), with its art from the repo's library.
const study = JSON.parse(await readFile(join(root, "scripts/fixtures/study/clockwork-mouse.bundle.json"), "utf8"));
study.assets.base = "/library/";
await mkdir(join(root, "dev/dist/games"), { recursive: true });
await writeFile(join(root, "dev/dist/games/clockwork_mouse.json"), JSON.stringify({ spec: study.spec, assets: study.assets }));

await build({
  entryPoints: { harness: join(root, "dev/harness.ts") }, outdir: join(root, "dev/dist"), bundle: true, format: "esm", platform: "browser",
  target: "es2022", sourcemap: true, define: { "process.env.NODE_ENV": '"development"' }, banner: { js: "globalThis.process ??= { env: {} };" }, logLevel: "warning",
});
await mkdir(out, { recursive: true });
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const logs = [];
const report = { rule: `after: the floor line under the player is at least ${FLOOR_MARGIN} of the view height above the bottom edge`, shots: [] };
let ok = true;
try {
  for (const [room, Q] of ROOMS) for (const [label, W, H] of SIZES) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
    for (const fix of [0, 1]) {
      await page.goto(`http://localhost:${port}/?${Q}&floorfix=${fix}`);
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 900000 });
      const err = await page.evaluate(() => window.__error);
      if (err) throw new Error(err);
      const m = await page.evaluate(() => {
        const r = window.__renderer, s = window.__sim, none = window.__noInput;
        const step = (n, draw) => {
          for (let i = 0; i < n; i++) {
            s.step(none);
            if (draw) r.frame(s.state, s.drainEvents(), 1, 1 / 60);
          }
        };
        // Start the fight: stand in the room until the camera is locked to the arena (the boss wakes).
        let t = 0;
        for (; t < 1200 && !(s.state.boss && s.state.camera.bounds && s.state.camera.bounds.h < 30); t++) step(1, t % 10 === 0);
        // Two seconds standing still: the camera settles. The boss is held still too (god mode keeps the player up).
        step(120, true);
        const st = s.state, pe = st.entities.find((e) => e.id === st.player.entity);
        const area = window.__world.areas[st.areaId];
        const solid = (x, y) => { const v = area.tiles[y * area.w + x]; return v === 1 || v === 2 || v === 7; };
        let fy = Math.floor(pe.y);
        while (fy < area.h && !solid(Math.floor(pe.x), fy)) fy++;
        const floor = r.worldToScreen(pe.x, fy);
        const cv = document.getElementById("c");
        const ppt = r.stats.ppt;
        return { started: !!st.boss, boss: st.boss?.name ?? null, bounds: st.camera.bounds, feet: [+pe.x.toFixed(2), +pe.y.toFixed(2)], floorRow: fy, floorY: floor.y, cssH: cv.clientHeight, ppt, viewH: cv.clientHeight / ppt, grounded: (pe.flags & 2) !== 0 };
      });
      const clear = m.cssH - m.floorY;
      const need = FLOOR_MARGIN * m.cssH;
      const name = `${fix ? "after" : "before"}_${room}_${label}.webp`;
      const png = await page.screenshot({ timeout: 300000 });
      const small = await page.evaluate(async (data) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const c = document.createElement("canvas");
        c.width = Math.min(720, img.width);
        c.height = Math.round((img.height * c.width) / img.width);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL("image/webp", 0.72).split(",")[1];
      }, png.toString("base64"));
      await writeFile(join(out, name), Buffer.from(small, "base64"));
      const pass = fix ? m.started && clear >= need - 1 : null;
      if (fix && !pass) ok = false;
      const row = { shot: name, room, size: `${W}x${H}`, fix: !!fix, ...m, floorY: +m.floorY.toFixed(1), clearPx: +clear.toFixed(1), needPx: +need.toFixed(1), clearTiles: +(clear / m.ppt).toFixed(2), pass };
      report.shots.push(row);
      console.log(`${fix ? (pass ? "PASS" : "FAIL") : "BEFORE"} ${name} boss=${m.boss} bounds=${JSON.stringify(m.bounds)} floor ${clear.toFixed(1)} px above the bottom (${(clear / m.ppt).toFixed(2)} tiles; need ${need.toFixed(1)} px) grounded=${m.grounded}`);
    }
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
