// D2: screenshots of every fleshing-out system in the 3D open world from each camera (overhead,
// chase, first person), in the real player shell (<GamePlayer>, the real sim, the real HUD) on the
// dev variants with every system on (dev/flesh.ts, bundles <game>_flesh from build-open3d.ts --flesh).
//
// Each scene is reached by state injection and key presses (a ladder climbed with G, a zip line
// ridden, a street event started), then the sim is held still while the camera is switched through
// the modes, so all three show the same moment. Shots are <out>/<game>_<scene>_<mode>.png; the
// renderer's counters for each are in <out>/<game>_report.json.
//
// Usage (one browser at a time on the build machine):
//   scripts/heavy.sh --browser node packages/runtime/scripts/flesh-shots.mjs --game open_saltmarrow --out DIR
// Options: --size 1280x720, --modes overhead,chase,first, --only scene,scene, --fakeart (animals drawn from
//   stand-in library art through `creature:<id>` slots, dev/player.tsx), --seed n.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const game = arg("game", "open_saltmarrow");
const out = arg("out", "/tmp/gen-flesh-shots");
const [W, H] = arg("size", "1280x720").split("x").map(Number);
const modes = arg("modes", "overhead,chase,first").split(",");
const only = arg("only", "");
const seed = Number(arg("seed", "1"));
const fakeart = process.argv.includes("--fakeart");
const port = Number(arg("port", "5189"));
const city = game === "open_saltmarrow";
const bundle = `${game}_flesh`;

await mkdir(out, { recursive: true });
if (!existsSync(join(root, `dev/dist/open3d/${bundle}.json`))) execFileSync("npx", ["tsx", "scripts/build-open3d.ts", "--flesh"], { cwd: root, stdio: "inherit" });
await import("./build-dev.mjs");
const server = await serve(port);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const report = { game, seed, size: `${W}x${H}`, shots: {} };
const tag = game.replace("open_", "");

try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack || e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // The camera choice is remembered per game (player/camera.ts): answer every game's key.
  await page.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith("gx.camera:") ? "overhead" : g.call(this, k); }; });
  await page.goto(`http://localhost:${port}/player.html?bundle=../open3d/${bundle}&seed=${seed}&renderer=3d&quality=high${fakeart ? "&fakeart=1" : ""}`);

  const ctl = (fn, a) => page.evaluate(fn, a);
  const P = "document.querySelector('[data-gen-player]').__genPlayer";
  const S = () => ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const s = c.state;
    const pe = s?.entities.find((e) => e.id === s.player.entity);
    const r = c.renderer;
    return {
      mode: s?.mode, tick: s?.tick ?? 0, area: s?.areaId, x: pe?.x, y: pe?.y, z: pe?.z, level: pe?.level ?? 0, anim: pe?.anim,
      cam: c.view().mode ?? "overhead", yaw: c.view().yaw, info: r?.info, prompt: s?.open?.explore?.prompt ?? "", dlg: !!s?.dialogue,
      ents: s?.entities.length ?? 0, creatures: s?.entities.filter((e) => e.kind === "creature").length ?? 0,
    };
  });
  const waitTicks = async (n) => {
    const t0 = (await S()).tick;
    await page.waitForFunction((t) => (document.querySelector("[data-gen-player]")?.__genPlayer?.state?.tick ?? 0) >= t, t0 + n, { timeout: 300000, polling: 200 });
  };
  const frames = async (n) => {
    // Real frames: the renderer runs even while the sim is held (blends, streaming, art loading).
    await ctl((k) => new Promise((res) => {
      let left = k;
      const f = () => (--left <= 0 ? res() : requestAnimationFrame(f));
      requestAnimationFrame(f);
    }), n);
  };
  const settle = async () => {
    await page.waitForFunction(() => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const o = c.renderer?.open;
      const wantOpen = !!c.builtWorld?.areas[c.state?.areaId]?.open;
      if (wantOpen && !o) return false;
      return !!c.renderer && (!o || o.pending(o.cam.fx, o.cam.fy) === 0);
    }, null, { timeout: 600000, polling: 500 });
  };
  // Hold the sim still (the renderer keeps drawing with real time) or let it run.
  const hold = (on) => ctl((h) => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    if (h) {
      if (!c.__adv) c.__adv = c.clock.advance.bind(c.clock);
      c.clock.advance = () => ({ steps: 0, alpha: 1 });
    } else if (c.__adv) c.clock.advance = c.__adv;
  }, on);
  const setMode = (m) => ctl((mode) => document.querySelector("[data-gen-player]").__genPlayer.camera.set(mode), m);
  const look = (yaw, pitch) => ctl(([y, p]) => {
    const r = document.querySelector("[data-gen-player]").__genPlayer.renderer;
    const cam = r.open?.cam;
    if (!cam) return;
    if (y !== null) cam.yaw = y;
    if (p !== null) cam.lookPitch = p;
  }, [yaw, pitch]);
  const inject = (inj) => ctl((i) => document.querySelector("[data-gen-player]").__genPlayer.sim.inject(i), inj);
  const press = async (key, ticks = 4) => {
    if (key === "KeyG") await ctl(() => (window.__jump = true));
    await page.keyboard.down(key);
    await waitTicks(ticks);
    await page.keyboard.up(key);
    if (key === "KeyG") await ctl(() => (window.__jump = false));
  };

  /** Take the scene in every mode, the sim held still. `aim(mode)` may turn the camera first. */
  const scene = async (name, aim) => {
    if (only && !only.split(",").includes(name)) return;
    await hold(true);
    for (const m of modes) {
      await setMode(m);
      if (aim) await aim(m);
      await frames(4);
      await settle();
      await frames(Math.ceil(0.6 * 60 / 6) + 2);
      const s = await S();
      const file = join(out, `${tag}_${name}_${m}.png`);
      await page.screenshot({ path: file, timeout: 240000 });
      report.shots[`${name}_${m}`] = { file, ...s };
      console.log(file, JSON.stringify({ tick: s.tick, cam: s.cam, pos: [s.x?.toFixed(1), s.y?.toFixed(1), s.z?.toFixed(2)], level: s.level, anim: s.anim, calls: s.info?.calls, tris: s.info?.triangles, ents: s.ents, creatures: s.creatures }));
    }
    await setMode("overhead");
    await hold(false);
  };

  await page.waitForFunction(() => document.querySelector("[data-gen-player]")?.__genPlayer?.state, null, { timeout: 300000 });
  for (let i = 0; i < 40; i++) {
    const s = await S();
    if (s.mode === "playing" && !s.dlg) break;
    await page.keyboard.press(s.dlg ? "KeyE" : "Enter");
    await page.waitForTimeout(700);
  }
  await page.focus("[data-gen-player]", { timeout: 300000 });
  // The open-world input drops the Jump bit on foot (input/camera.ts, `readFrame`), so G never
  // reaches the explore system's climb, zip and drop. Until that is fixed there, the bit is held
  // in on the frames the sim steps while `press("KeyG")` holds the key.
  await ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const step = c.sim.step.bind(c.sim);
    c.sim.step = (f) => step(window.__jump ? { ...f, buttons: f.buttons | 1 } : f);
  });
  await inject({ noTutorial: true });
  await settle();
  console.log("playing:", JSON.stringify(await S()));

  // The open world's places this run needs, read from the built world.
  const W0 = await ctl(() => {
    const c = document.querySelector("[data-gen-player]").__genPlayer;
    const a = c.builtWorld.areas.open;
    const o = a.open;
    const climbs = o.climbs ?? [];
    const inB = (b, x, y) => x >= b.rect.x && x < b.rect.x + b.rect.w && y >= b.rect.y && y < b.rect.y + b.rect.h;
    // A ladder (else any way up) whose roof also starts a zip line, else any.
    const ups = climbs.filter((k) => k.kind !== "zipline");
    const zips = climbs.filter((k) => k.kind === "zipline");
    const fromOf = (z) => o.buildings.findIndex((b) => b.walkRoof && inB(b, z.x, z.y));
    const pick = ups.find((u) => u.kind === "ladder" && zips.some((z) => fromOf(z) === u.building)) ?? ups.find((u) => zips.some((z) => fromOf(z) === u.building)) ?? ups.find((u) => u.kind === "ladder") ?? ups[0];
    const zip = pick ? zips.find((z) => fromOf(z) === pick.building) ?? zips[0] : zips[0];
    const b = pick ? o.buildings[pick.building] : null;
    const door = o.buildings.find((x) => x.door && x.interior);
    const pois = o.pois.map((p) => ({ id: p.id, x: p.x, y: p.y, door: p.door, district: p.district }));
    const districts = o.districts.map((d) => d.regionId);
    return { climb: pick, zip, roof: b ? { x: b.rect.x, y: b.rect.y, w: b.rect.w, h: b.rect.h, floors: b.floors } : null, door: door ? { door: door.door, interior: door.interior } : null, pois, districts, start: a.anchors.start };
  });
  console.log("world:", JSON.stringify({ climb: W0.climb, zip: W0.zip, roof: W0.roof, door: W0.door }));
  const yawTo = (fx, fy, tx, ty) => Math.atan2(tx - fx, -(ty - fy));

  // 1. The start: the mission beacon, route chevrons, giver badges.
  await scene("start");

  if (city) {
    // 2. A companion (ring and chevron) and a street event's beacon.
    await inject({ companions: ["benny_quill"] });
    await waitTicks(60);
    await inject({ worldEvent: "mugging" });
    await waitTicks(30);
    await scene("companion_event");
  }

  if (W0.climb) {
    const c = W0.climb;
    const foot = { x: c.x + 0.5, y: c.y + 0.5 };
    // 3. At the foot of the ladder, facing the wall.
    // Climbing is an ability; the reference games grant it in a mission, so give it here.
    await inject({ pos: foot, hour: 11, abilities: ["climb", "vault"] });
    await waitTicks(20);
    const face = yawTo(foot.x, foot.y, c.to.x + 0.5, c.to.y + 0.5);
    await scene("ladder_foot", () => look(face, 0.1));
    // 4. Half way up the ladder.
    await look(face, null);
    await press("KeyG", 3);
    const floors = W0.roof?.floors ?? 2;
    await waitTicks(Math.max(6, Math.round(floors * 0.45 * 60 * 0.5)));
    await scene("climbing", () => look(face, null));
    await waitTicks(90);
    // 5. On the roof, looking back over the street.
    await scene("roof", () => look(face + Math.PI, -0.15));
    // 6. Riding the zip line from this roof (or any).
    if (W0.zip) {
      const z = W0.zip;
      await inject({ pos: { x: z.x + 0.5, y: z.y + 0.5 } });
      await waitTicks(10);
      const along = yawTo(z.x, z.y, z.to.x, z.to.y);
      await look(along, null);
      await press("KeyG", 3);
      const len = Math.hypot(z.to.x - z.x, z.to.y - z.y);
      await waitTicks(Math.max(8, Math.round((len / 11) * 60 * 0.4)));
      await scene("zipline", () => look(along, null));
      await waitTicks(120);
      await scene("zip_end");
      // 7. A drop from the roof's edge to the street.
      await press("KeyG", 3);
      await waitTicks(12);
      await scene("drop");
      await waitTicks(90);
    }
  }

  if (city) {
    // 8. Property for sale and a side job's sign (from the street).
    for (const id of ["quay_loft", "cab_rank"]) {
      const p = W0.pois.find((x) => x.id === id);
      if (!p) continue;
      const d = p.door ?? { x: p.x, y: p.y };
      const off = { x: d.x + (p.x < d.x ? 4 : -4), y: d.y + (p.y < d.y ? 4 : -4) };
      await inject({ pos: off });
      await waitTicks(20);
      await scene(`sign_${id}`, () => look(yawTo(off.x, off.y, d.x, d.y), 0.08));
    }
    // 9. Night in the street with the hands.
    await inject({ pos: W0.start, hour: 22.5 });
    await waitTicks(30);
    await scene("night");
    await inject({ hour: 11 });
    // 10. An interior: walls, ceiling, light.
    if (W0.door) {
      await inject({ area: W0.door.interior });
      await waitTicks(90);
      await scene("interior");
      await scene("interior_up", (m) => (m === "overhead" ? null : ctl(() => {
        const r = document.querySelector("[data-gen-player]").__genPlayer.renderer;
        r.lookBy(0, 0.6);
      })));
      await inject({ hour: 22.5 });
      await scene("interior_night");
      await inject({ hour: 11 });
    }
  } else {
    // Survival: animals in their district, a crop planted, a line cast, night with a torch.
    const green = W0.pois.find((p) => p.district === "greenhollow") ?? W0.pois[0];
    await inject({ pos: { x: green.x + 3, y: green.y + 3 }, hour: 10, items: { wheat_seeds: 4, fishing_rod: 1, torch_item: 3, roast_venison: 2, wood_pick: 1 } });
    for (let i = 0; i < 12; i++) {
      await waitTicks(60);
      if ((await S()).creatures >= 2) break;
    }
    const near = await ctl(() => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      const s = c.state, pe = s.entities.find((e) => e.id === s.player.entity);
      const cr = s.entities.filter((e) => e.kind === "creature").sort((a, b) => Math.hypot(a.x - pe.x, a.y - pe.y) - Math.hypot(b.x - pe.x, b.y - pe.y))[0];
      return cr ? { x: cr.x, y: cr.y, px: pe.x, py: pe.y, ref: cr.ref } : null;
    });
    console.log("nearest animal:", JSON.stringify(near));
    if (near) {
      // Stand a few tiles off the animal, looking at it.
      // From where the player stands when it is near (a spot moved to can be inside a rock),
      // else a few tiles off it on the line back to the player.
      const dx = near.px - near.x, dy = near.py - near.y, l = Math.hypot(dx, dy) || 1;
      const at = l < 12 ? { x: near.px, y: near.py } : { x: near.x + (dx / l) * 4, y: near.y + (dy / l) * 4 };
      if (l >= 12) await inject({ pos: at });
      await waitTicks(2);
      await scene("animals", () => look(yawTo(at.x, at.y, near.x, near.y), -0.12));
    }
    // Eating in first person: the food rises to the mouth (its library picture). Shot at once,
    // without the settle, since the bite lasts about a second of render time.
    if (modes.includes("first") && (!only || only.split(",").includes("eat"))) {
      await setMode("first");
      await inject({ needs: { hunger: 0.3 } });
      await frames(20);
      await ctl(() => document.querySelector("[data-gen-player]").__genPlayer.input.pushUi({ type: "eat", item: "roast_venison" }));
      await waitTicks(2);
      await hold(true);
      // Three shots a few frames apart: the bite lasts about a second of render time.
      for (const k of [1, 2, 3]) {
        await frames(3);
        const file = join(out, `${tag}_eat${k}_first.png`);
        await page.screenshot({ path: file, timeout: 240000 });
        report.shots[`eat${k}_first`] = { file, ...(await S()) };
        console.log(file);
      }
      await hold(false);
      await setMode("overhead");
    }
    await scene("night_torch", async () => {
      await inject({ hour: 23 });
    });
    await inject({ hour: 10 });
  }
  report.errors = [...new Set(errors)].slice(0, 12);
  for (const e of report.errors) console.log("   ", e.slice(0, 300));
} finally {
  await writeFile(join(out, `${tag}_report.json`), JSON.stringify(report, null, 1));
  await browser.close();
  server.close();
}
