// play-live.mjs --scenario wreck: destroy a vehicle BY PLAY in an open city and record each damage state
// in each camera, framed the way stream B's sheets are (docs/feedback/streams/b-visuals/heat-run/), for the
// before/after record of acceptance row 2.2.
//
// Per camera (--wreck-cameras chase,overhead,first):
//   1. Get into a car (cars before bikes and scooters), pick a second vehicle (a car first, parked first).
//   2. "intact": drive to 4 to 8 tiles of it, facing it, before any hit.
//   3. Ram it again and again; after each ram reverse straight back to 4 to 8 tiles (still facing it) and
//      take a shot whenever its state changes: "dented", "smoking", "burning" (the fuse).
//   4. The blast: when the fuse is nearly out, the player's own frame loop is held and the script steps the
//      sim one tick at a time and renders each tick itself (renderer.frame with 1/60 s), so the frames show
//      exact sim times: "blast+17ms" ... "blast+500ms" (each labelled with sim milliseconds since the
//      explosion event). Under software rendering a frame of the normal loop spans up to 250 sim ms, so
//      this is the only way to see the first 100 ms. The loop is released afterwards. wreck.md says so.
//   5. "husk" a second and a half later; then the player gets out and walks round it to two other sides
//      (about 120 degrees apart), faces it and takes "husk-side-1" and "husk-side-2", recording the
//      wreck's heading from the sim each time.
//   6. Whether other vehicles near the target were caught in the blast (their fuse started).
// After the last camera, if --wreck-2d: the graphics setting switched to 2D for a frame of the husk.
//
// States follow destruction.ts (damageStage): intact, dented (<= 60% hp), smoking (<= 30%), burning
// (0 hp or Flag.Wrecking), wreck (Flag.Wrecked); "gone" when the entity leaves the state (builds without
// the destruction states). Every shot also has a 2x close-up of 320x240 screen pixels around the target.
// --wreck-start-hp F starts each target at F of its health AFTER its intact shot (stated in wreck.md); the
// hits that take it from there are rams by play.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { project } from "./nav.mjs";

const FLAG = { Driving: 1 << 13, Wrecking: 1 << 18, Wrecked: 1 << 23 };
const STAGE = { dented: 0.6, smoking: 0.3 };
const NEAR = [4, 8];

/** The damage stage of a vehicle view (destruction.ts damageStage, with "gone" for a missing entity). */
export function stageOf(e) {
  if (!e) return "gone";
  if (e.flags & FLAG.Wrecked) return "wreck";
  if (e.flags & FLAG.Wrecking) return "burning";
  const share = e.maxHp > 0 ? e.hp / e.maxHp : 1;
  if (share <= 0) return "burning";
  if (share <= STAGE.smoking) return "smoking";
  if (share <= STAGE.dented) return "dented";
  return "intact";
}

/** The shots stream B asks for, per camera, in order. */
export const WANTED = ["intact", "dented", "smoking", "burning", "blast<100ms", "blast~300ms", "husk", "husk-side-1", "husk-side-2"];

/** Page side: the player, the car being driven, vehicles near it, and one vehicle by id with its fuse. */
function look([id]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.state;
  if (!s) return null;
  const pe = s.entities.find((e) => e.id === s.player.entity);
  const mine = s.open?.vehicle?.entity ?? -1;
  const ve = s.entities.find((e) => e.id === mine);
  const kindOf = (ref) => c.spec.vehicles?.find((x) => x.id === ref)?.kind ?? "";
  const v = (e) => e && {
    id: e.id, ref: e.ref, vk: kindOf(e.ref), x: +e.x.toFixed(2), y: +e.y.toFixed(2), dir: +e.dir.toFixed(3), hp: e.hp, maxHp: e.maxHp, flags: e.flags,
    // Seconds of fuse left while burning (the sim's own counter when reachable, else the blast telegraph's progress).
    fuse: e.ai && typeof e.ai.wreckT === "number" ? +e.ai.wreckT.toFixed(3) : null, tel: e.telegraphs?.[0]?.t ?? null,
  };
  const near = s.entities.filter((e) => e.kind === "vehicle" && e.id !== mine && e.hp > 0 && !(e.flags & (1 << 23)) && pe && Math.hypot(e.x - pe.x, e.y - pe.y) < 40)
    .map((e) => ({ ...v(e), d: +Math.hypot(e.x - pe.x, e.y - pe.y).toFixed(1) }))
    .filter((e) => e.vk !== "boat")
    .sort((a, b) => (/car/.test(b.vk) ? 1 : 0) - (/car/.test(a.vk) ? 1 : 0) || a.d - b.d);
  const t = id >= 0 ? s.entities.find((e) => e.id === id) : null;
  const around = t ? s.entities.filter((e) => e.kind === "vehicle" && e.id !== id && e.id !== mine && Math.hypot(e.x - t.x, e.y - t.y) < 4.5).map(v) : [];
  return {
    tick: s.tick, mode: s.mode, cam: c.view?.().mode ?? "", yaw: c.view?.().yaw ?? 0, x: pe?.x, y: pe?.y, driving: !!s.open?.vehicle, speed: s.open?.vehicle?.speed ?? 0,
    car: v(ve), target: t ? v(t) : null, near: near.slice(0, 8), around, kind: c.kind,
  };
}

/** Page side: hold the player's frame loop and step sim and renderer one tick at a time, from the script. */
export function stepTicks([n, hold]) {
  const c = document.querySelector("[data-gen-player]").__genPlayer;
  c.switching = true;
  const none = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
  const seen = [];
  for (let i = 0; i < n; i++) {
    c.sim.step(none);
    const ev = c.sim.drainEvents();
    for (const e of ev) if (e.t === "explosion" || e.t === "destruct" || (e.t === "vehicle" && e.state === "wreck")) seen.push({ tick: c.sim.state.tick, ...e });
    c.renderer.frame(c.sim.state, ev, 1, 1 / 60);
    c.store?.publish?.(c.sim.state, ev, false);
  }
  if (!hold) {
    c.last = performance.now();
    c.switching = false;
  }
  return { tick: c.sim.state.tick, seen };
}

const ang = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export async function wreckScenario(h, player, { cameras, startHp, out, also2d }) {
  const { page, keys } = h;
  const L = (id = -1) => page.evaluate(look, [id]);
  const rows = [];
  const results = [];
  let n = 0;

  async function closeup(tg, file) {
    try {
      const p = await page.evaluate(project, [tg.x, tg.y]);
      if (!p || !p.visible) return "";
      const vw = page.viewportSize();
      const x = Math.max(0, Math.min(vw.width - 320, Math.round(p.x - 160))), y = Math.max(0, Math.min(vw.height - 240, Math.round(p.y - 120)));
      const buf = await page.screenshot({ clip: { x, y, width: 320, height: 240 }, timeout: 120000 });
      // Scaled 2x in a plain page of the same browser (no image library needed).
      const zoom = await page.context().newPage();
      await zoom.setViewportSize({ width: 640, height: 480 });
      await zoom.setContent(`<body style="margin:0"><img style="width:640px;height:480px;display:block" src="data:image/png;base64,${buf.toString("base64")}"></body>`);
      await zoom.waitForTimeout(100);
      await zoom.screenshot({ path: file });
      await zoom.close();
      return file.replace(/^.*\//, "");
    } catch (e) {
      h.log({ kind: "closeup-failed", why: e.message.slice(0, 200) });
      return "";
    }
  }

  const snap = async (cam, state, t, note = "", extra = {}) => {
    const name = `wreck-${cam}-${String(++n).padStart(2, "0")}-${state.replace(/[^a-z0-9+~<-]+/gi, "_")}.png`;
    // At the shot size when the page plays smaller (--play-size); the close-up is projected at that size too.
    const atShot = h.atShotSize ?? ((f) => f());
    const close = await atShot(async () => {
      await page.screenshot({ path: join(out, name), timeout: 180000 }).catch(() => {});
      return t?.target ? await closeup(t.target, join(out, name.replace(/\.png$/, "-closeup.png"))) : "";
    });
    const d = t?.target && t.x !== undefined ? +Math.hypot(t.target.x - t.x, t.target.y - t.y).toFixed(1) : null;
    const row = { shot: name, close, cam, state, sim: +((t?.tick ?? 0) / 60).toFixed(3), dist: d, view: t?.cam, renderer: t?.kind, target: t?.target ?? null, note, ...extra };
    rows.push(row);
    h.log({ kind: "wreck", ...row });
    h.say(`${name} ${note}`);
    return row;
  };

  /** Walk to the nearest parked vehicle (cars first) and get in with the game's interact key. */
  async function getCar(skipIds = []) {
    // Bounded by sim time, not tries: under software rendering a walk slice is a few ticks of game time.
    const t0 = (await L()).tick;
    let pick = null;
    while (((await L()).tick - t0) / 60 < 90 && h.left() > 60000) {
      const s = await L();
      if (s.driving) {
        h.log({ kind: "wreck-getcar", ok: true, riding: s.car, sim: (s.tick - t0) / 60 });
        return true;
      }
      const free = s.near.filter((v) => !(v.flags & FLAG.Driving) && !skipIds.includes(v.id));
      // A car within 25 tiles if there is one (the near list puts cars first), else the nearest of any kind.
      const car = (pick && free.find((v) => v.id === pick)) ?? free.find((v) => /car/.test(v.vk) && v.d < 25) ?? [...free].sort((a, b) => a.d - b.d)[0];
      if (!car) {
        await player.wander(await h.S());
        continue;
      }
      pick = car.id;
      if (car.d > 2.2) await player.walk(await h.S(), { area: "open", x: car.x, y: car.y });
      else {
        await keys.release();
        await keys.tap("KeyE", 30);
        await h.waitTicks(20);
      }
    }
    const ok = (await L()).driving;
    h.log({ kind: "wreck-getcar", ok, picked: pick, sim: ((await L()).tick - t0) / 60 });
    return ok;
  }

  /** One slice of driving: toward p (W, steering A/D), or straight back (S). */
  async function steer(p, reverse = false, ticks = 8) {
    const s = await L();
    if (!s.car) return s;
    const want = Math.atan2(p.y - s.car.y, p.x - s.car.x);
    const d = ang(want - s.car.dir);
    const k = [reverse ? "KeyS" : "KeyW"];
    if (!reverse) {
      if (d > 0.1) k.push("KeyD");
      else if (d < -0.1) k.push("KeyA");
    }
    await keys.hold(k);
    await h.waitTicks(ticks);
    return s;
  }

  /** Bring the player's view to 4 to 8 tiles of the target, facing it (in the car: reverse or creep). */
  /**
   * Bring the player's view to 4 to 8 tiles of the target with the target on screen. In a vehicle the chase
   * and first-person views look along the vehicle, so for a state shot the player stops and gets out (the
   * next ram gets back in); on foot it walks to a spot 6 tiles off and turns the view to face the target.
   */
  async function frameAt(id, { getOut = true } = {}) {
    let t = await L(id);
    if (!t.target) return t;
    if (t.driving && getOut) {
      for (let k = 0; k < 8 && Math.abs(t.speed) > 1; k++) {
        await keys.hold(["KeyS"]);
        await h.waitTicks(6);
        t = await L(id);
      }
      await keys.release();
      await keys.tap("@exit", 3);
      await h.waitTicks(20);
      t = await L(id);
    }
    for (let i = 0; i < 40; i++) {
      t = await L(id);
      if (!t.target) return t;
      const px = t.driving ? t.car.x : t.x, py = t.driving ? t.car.y : t.y;
      const d = Math.hypot(t.target.x - px, t.target.y - py);
      if (d >= NEAR[0] && d <= NEAR[1]) break;
      if (t.driving) await steer(t.target, d < NEAR[0], 6);
      else await player.walk(await h.S(), { area: "open", x: t.target.x + (px - t.target.x) * (6 / Math.max(d, 0.1)), y: t.target.y + (py - t.target.y) * (6 / Math.max(d, 0.1)) });
    }
    await keys.release();
    for (let k = 0; k < 6 && Math.abs((await L(id)).speed) > 1; k++) await h.waitTicks(6);
    t = await L(id);
    if (t.target && !t.driving) {
      await player.face(await h.S(), t.target);
      const p = await page.evaluate(project, [t.target.x, t.target.y]);
      if (p && !p.visible) await player.face(await h.S(), t.target);
    }
    return L(id);
  }

  for (const cam of cameras) {
    const result = { cam, seen: {}, by: "", blast: "", chain: [] };
    results.push(result);
    // The camera the player picks in the pause menu or with its key (the controller's own camera choice).
    await page.evaluate((m) => document.querySelector("[data-gen-player]").__genPlayer.camera?.set?.(m), cam).catch(() => {});
    await h.waitTicks(10);
    if (!(await getCar())) {
      result.by = "could not get into a vehicle";
      continue;
    }
    // The target: a second vehicle still there when the view has been brought to it. A target that leaves
    // the world before the first hit (taken away by the world's own traffic or streaming) is logged and
    // replaced, up to three times.
    let s = await L();
    let tgt = null;
    const skip = new Set();
    for (let k = 0; k < 4 && !tgt; k++) {
      s = await L();
      const c = s.near.find((v) => !(v.flags & FLAG.Driving) && !skip.has(v.id)) ?? s.near.find((v) => !skip.has(v.id));
      if (!c) break;
      const f = await frameAt(c.id);
      if (f.target) tgt = c;
      else {
        skip.add(c.id);
        result.vanished = [...(result.vanished ?? []), `${c.ref} #${c.id} (was ${c.d} tiles away)`];
        h.log({ kind: "wreck-target-vanished", target: c, tick: f.tick });
      }
    }
    if (!tgt) {
      result.by = result.vanished ? `every target left the world before the first hit: ${result.vanished.join(", ")}` : "no second vehicle within 40 tiles";
      continue;
    }
    const id = tgt.id;
    result.target = `${tgt.ref} (${tgt.vk}) #${id}`;
    result.rammer = s.car ? `${s.car.ref} (${s.car.vk})` : "";
    const mark = (st, t) => {
      if (result.seen[st] === undefined) result.seen[st] = { sim: +((t?.tick ?? 0) / 60).toFixed(2) };
    };
    // 1. Intact, before any hit.
    let t = await frameAt(id);
    let last = "";
    const shotState = async (note = "") => {
      t = await frameAt(id);
      const st = stageOf(t.target);
      if (st !== last) {
        const r = await snap(cam, st, t, note);
        mark(st, t);
        result.seen[st].shot = r.shot;
        result.seen[st].close = r.close;
        last = st;
      }
      return st;
    };
    await shotState(`target ${result.target}, rammed with ${result.rammer}`);
    if (startHp) {
      // The stated shortcut: weaker from here on; the hits that take it on are rams by play.
      await page.evaluate(([i, f]) => {
        const e = document.querySelector("[data-gen-player]").__genPlayer.state.entities.find((x) => x.id === i);
        if (e) e.hp = Math.max(1, Math.round(e.maxHp * f));
      }, [id, startHp]);
      h.run.injected.push({ tick: t.tick, sim: t.tick / 60, what: `wreck: target ${tgt.ref} #${id} set to ${startHp} of its health after its intact shot` });
    }
    // 2. Ram until it burns; after each ram back off to 4..8 tiles and shoot a new state.
    const t0 = t.tick;
    let rams = 0;
    while ((t.tick - t0) / 60 < 240 && h.left() > 90000) {
      t = await L(id);
      const st = stageOf(t.target);
      if (st === "burning" || st === "wreck" || st === "gone") break;
      if (!t.driving && !(await getCar([id]))) break;
      t = await L(id);
      // The target left the world between two reads (despawned, or destroyed with no husk): record it as gone.
      if (!t.target) break;
      if (!t.car) continue;
      const d = Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y);
      if (d < 7) for (let i = 0; i < 10 && Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < 9; i++) (await steer(t.target, true, 10)), (t = await L(id));
      rams++;
      for (let i = 0; i < 30; i++) {
        t = await L(id);
        if (!t.target || Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < 2.6) break;
        await steer(t.target, false, 8);
      }
      await h.waitTicks(8);
      // Rolled into it: back off to frame it, and shoot if the state moved.
      if (stageOf((await L(id)).target) !== last) await shotState(`after ram ${rams}`);
    }
    result.by = `${rams} ram(s)${startHp ? ` from ${startHp} of its health` : ""}`;
    // Neighbours a blast may catch.
    t = await L(id);
    const neighbours = (t.around ?? []).map((v) => ({ id: v.id, ref: v.ref, stage: stageOf(v) }));
    // 3. Burning: framed at a safe distance (the blast radius is 2.5 tiles).
    if (stageOf(t.target) === "burning") await shotState("burning, the fuse running");
    // 4. The blast, stepped tick by tick from the script (see the header).
    let blastTick = null;
    for (let i = 0; i < 400 && blastTick === null && h.left() > 30000; i++) {
      t = await L(id);
      const st = stageOf(t.target);
      if (st === "wreck" || st === "gone") {
        // Missed the moment in the normal loop: say how late.
        const ev = await page.evaluate(() => (window.__study?.events ?? []).filter((e) => e.t === "explosion").slice(-1)[0] ?? null);
        blastTick = ev?.tick ?? t.tick;
        result.blast = `noticed ${Math.round(((t.tick - blastTick) / 60) * 1000)} sim ms after the explosion in the normal loop`;
        break;
      }
      const fuseLeft = t.target?.fuse ?? (t.target?.tel !== null && t.target?.tel !== undefined ? (1 - t.target.tel) * 3 : null);
      if (st === "burning" && fuseLeft !== null && fuseLeft < 0.5) {
        // Hold the loop and step until the explosion event; the loop is always released after.
        try {
        let r = { seen: [] };
        for (let k = 0; k < 60 && !r.seen.some((e) => e.t === "explosion"); k++) r = await page.evaluate(stepTicks, [1, true]);
        const ex = r.seen.find((e) => e.t === "explosion");
        blastTick = ex ? ex.tick : r.tick;
        result.blast = "frames rendered by the script: the player's loop held, the sim stepped and the renderer drawn one tick (1/60 s) at a time";
        // Frames at these sim milliseconds after the blast (the tick of the explosion event is 0).
        const at = [17, 50, 100, 167, 300, 400, 500];
        let now = r.tick;
        for (const ms of at) {
          const want = blastTick + Math.round((ms / 1000) * 60);
          if (want > now) {
            const rr = await page.evaluate(stepTicks, [want - now, true]);
            now = rr.tick;
          }
          const tt = await L(id);
          const label = ms <= 100 ? `blast+${ms}ms` : `blast+${ms}ms`;
          const row = await snap(cam, label, { ...tt, target: tt.target ?? t.target }, `${Math.round(((now - blastTick) / 60) * 1000)} sim ms after the explosion event`, { msAfter: Math.round(((now - blastTick) / 60) * 1000) });
          if (ms <= 100 && !result.seen["blast<100ms"]) result.seen["blast<100ms"] = { sim: row.sim, shot: row.shot, close: row.close };
          if (ms === 300) result.seen["blast~300ms"] = { sim: row.sim, shot: row.shot, close: row.close };
        }
        } finally {
          await page.evaluate(stepTicks, [0, false]).catch(() => {});
        }
        break;
      }
      // Burning but not yet near the end: keep clear and wait a little (the normal loop runs).
      if (t.driving && t.target && Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < NEAR[0]) await steer(t.target, true, 6);
      else {
        await keys.release();
        await h.waitTicks(st === "burning" && fuseLeft !== null && fuseLeft < 1.2 ? 3 : 10);
      }
    }
    // 5. The husk on its scorch mark, then two other sides on foot.
    await h.waitTicks(90);
    t = await frameAt(id);
    const huskState = stageOf(t.target);
    const hr = await snap(cam, huskState === "wreck" ? "husk" : `husk-${huskState}`, t, `wreck heading ${t.target?.dir ?? "-"} rad`);
    result.seen.husk = huskState === "wreck" ? { sim: hr.sim, shot: hr.shot, close: hr.close, note: `heading ${t.target?.dir}` } : undefined;
    result.husk = t.target ? { x: t.target.x, y: t.target.y, dir: t.target.dir } : null;
    result.chain = neighbours.map((v) => {
      const now = (t.around ?? []).find((a) => a.id === v.id);
      return { ...v, after: now ? stageOf(now) : "out of 4.5 tiles or gone", fuse: now?.fuse ?? null };
    });
    if (t.target) {
      if (t.driving) {
        await keys.release();
        await keys.tap("@exit", 5);
        await h.waitTicks(30);
      }
      const base = Math.atan2((t.y ?? t.car?.y) - t.target.y, (t.x ?? t.car?.x) - t.target.x);
      for (const [k, turn] of [[1, (2 * Math.PI) / 3], [2, (-2 * Math.PI) / 3]]) {
        const a = base + turn;
        const spot = { area: "open", x: t.target.x + Math.cos(a) * 6, y: t.target.y + Math.sin(a) * 6 };
        for (let i = 0; i < 40; i++) {
          const s2 = await h.S();
          if (Math.hypot(spot.x - s2.x, spot.y - s2.y) < 1.2) break;
          await player.walk(s2, spot);
        }
        await keys.release();
        const s3 = await h.S();
        await player.face(s3, t.target);
        const tt = await L(id);
        const r = await snap(cam, `husk-side-${k}`, tt, `from ${Math.round((a * 180) / Math.PI)} deg round it; wreck heading ${tt.target?.dir ?? "-"} rad`);
        result.seen[`husk-side-${k}`] = { sim: r.sim, shot: r.shot, close: r.close, note: `heading ${tt.target?.dir}` };
      }
    }
    await keys.release();
  }

  // The 2D renderer's look of the husk (the graphics setting, as a player switches it).
  if (also2d) {
    const last = results[results.length - 1];
    try {
      await page.evaluate(() => document.querySelector("[data-gen-player]").__genPlayer.graphics?.set?.("2d"));
      await page.waitForTimeout(4000);
      await h.waitTicks(20);
      const t = await L();
      const r = await snap("2d", "husk", { ...t, target: last?.husk ? { ...last.husk } : null }, "graphics set to 2D");
      last.seen2d = r.shot;
      await page.evaluate(() => document.querySelector("[data-gen-player]").__genPlayer.graphics?.set?.("3d"));
      await page.waitForTimeout(4000);
    } catch (e) {
      h.log({ kind: "wreck-2d-failed", why: e.message.slice(0, 200) });
    }
  }
  writeMd(out, rows, results, startHp, h);
  return results;
}

function writeMd(out, rows, results, startHp, h) {
  const L = ["# Wreck scenario", "", `Page ${h.run.url}; ${new Date().toISOString()}.`, ""];
  L.push(startHp ? `Each target's intact shot was taken first; then it was set to ${startHp} of its health (directly on the entity, logged as an injection), and the hits that took it from there were rams by play.` : "Each target was rammed from full health by play.");
  L.push("", "Blast frames: the player's own frame loop was held and the script stepped the sim one tick and drew the renderer one tick (1/60 s) at a time, so each frame is at an exact sim time after the explosion event (under software rendering one frame of the normal loop spans up to 250 sim ms). The loop was released after the last blast frame.", "");
  L.push("State shots are framed from 4 to 8 tiles, the view facing the target (in the car: reversed straight back from the ram; on foot: turned to face it).", "");
  for (const r of results) {
    L.push(`## ${r.cam}`, "", `Target ${r.target ?? "-"}, rammed with ${r.rammer ?? "-"}: ${r.by}. Blast: ${r.blast || "not reached"}.${r.vanished ? ` Targets that left the world before the first hit: ${r.vanished.join(", ")}.` : ""}`, "");
    L.push("| State | Seen | Sim s | Full frame | Close-up (2x) | Reads at default zoom (yes/no) | Note |", "|---|---|---|---|---|---|---|");
    for (const w of [...WANTED, "gone"]) {
      const v = r.seen[w];
      if (w === "gone" && !v) continue;
      L.push(`| ${w} | ${v ? "seen" : "not seen"} | ${v?.sim ?? ""} | ${v?.shot ? `[${v.shot}](${v.shot})` : ""} | ${v?.close ? `[${v.close}](${v.close})` : ""} |  | ${v?.note ?? ""} |`);
    }
    if (r.chain?.length) L.push("", `Vehicles within 4.5 tiles of the target before the blast: ${r.chain.map((c) => `${c.ref} #${c.id} ${c.stage} -> ${c.after}${c.fuse !== null && c.fuse !== undefined ? ` (fuse ${c.fuse} s)` : ""}`).join("; ")}.`);
    else L.push("", "No other vehicle stood within 4.5 tiles of the target before the blast.");
    if (r.seen2d) L.push("", `2D renderer, the husk: [${r.seen2d}](${r.seen2d}).`);
    L.push("");
  }
  L.push("## Every shot", "", "| Shot | Close-up | Camera | State | Sim s | ms after blast | View distance | Target hp / max | Flags | Position, heading | Note |", "|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const t = r.target;
    L.push(`| [${r.shot}](${r.shot}) | ${r.close ? `[close](${r.close})` : ""} | ${r.cam} | ${r.state} | ${r.sim} | ${r.msAfter ?? ""} | ${r.dist ?? ""} | ${t ? `${t.hp} / ${t.maxHp}` : "(gone)"} | ${t ? t.flags : ""} | ${t ? `${t.x},${t.y} dir ${t.dir}` : ""} | ${r.note} |`);
  }
  writeFileSync(join(out, "wreck.md"), L.join("\n") + "\n");
}
