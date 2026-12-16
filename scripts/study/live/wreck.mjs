// play-live.mjs --scenario wreck: destroy a vehicle BY PLAY in an open city and record each damage state
// in each camera, framed the way stream B's sheets are (docs/feedback/streams/b-visuals/heat-run/), for the
// before/after record of acceptance row 2.2.
//
// First, --wreck-time day|night: the game clock brought to that time the way a player can (waiting; for day,
// also sleeping at a safehouse or bed nearby, which runs the clock to morning), or the reason it could not.
// Per camera (--wreck-cameras chase,overhead,first):
//   1. Get into a car (cars before bikes and scooters); the target is a CAR (kind car or fast car, parked and
//      not the player's own first), searched for by driving about when none is near.
//   2. "intact": drive to 4 to 8 tiles of it, facing it, before any hit.
//   3. Ram it again and again; after each ram reverse straight back to 4 to 8 tiles (still facing it) and
//      take a shot whenever its state changes: "dented", "smoking", "burning" (the fuse).
//   4. The blast. The page's event tap is armed with the target (page.mjs): the step whose destruct event
//      says "wreck" freezes the sim at that tick and holds the player's frame loop, however late the
//      script looks (the normal loop noticed the blast 1.0 and 1.6 s late in the last two runs). When the
//      fuse is readable the script holds the loop itself a moment earlier and steps tick by tick for a
//      "pre-blast" frame (the car the tick before). From the blast tick the script steps the sim and draws
//      the renderer one tick (1/60 s) at a time: "blast+0ms" (the blast frame), +17, +33, +50 ms, then
//      "husk+1.5s"; the loop is released and "husk+30s" is taken at rest. wreck.md puts the pre-blast frame
//      and the husk+1.5s frame side by side (wreck-<camera>-pair.png), with the headings of both.
//   5. Then the player walks round the husk to two other sides (about 120 degrees apart), faces it and takes
//      "husk-side-1" and "husk-side-2", recording the wreck's heading from the sim each time.
//   6. Whether other vehicles near the target were caught in the blast (their fuse started).
// After the last camera, if --wreck-2d: the graphics setting switched to 2D for a frame of the husk.
//
// States follow destruction.ts (damageStage): intact, dented (<= 60% hp), smoking (<= 30%), burning
// (0 hp or Flag.Wrecking), wreck (Flag.Wrecked); "gone" when the entity leaves the state (builds without
// the destruction states). Every shot also has a 2x close-up of 320x240 screen pixels around the target.
// --wreck-start-hp F starts each target at F of its health AFTER its intact shot (stated in wreck.md); the
// hits that take it from there are rams by play.
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { project } from "./nav.mjs";

const FLAG = { Driving: 1 << 13, Owned: 1 << 17, Wrecking: 1 << 18, Wrecked: 1 << 23 };
/** Vehicle kinds that are cars (@gen/spec vehicle kinds): not bikes, scooters, heavies, boats or mounts. */
export const isCar = (vk) => vk === "car" || vk === "fast_car";
/** @gen/spec CLOCK (tuning.ts): phase start hours and seconds per day by spec.open.clock.dayLength tier. */
export const CLOCK = { dawn: 5, day: 7, dusk: 18, night: 20, dayLength: [360, 600, 900, 1200, 1800] };

/**
 * How to get the clock to `want` ("day" or "night") from `hour`: ready now, or the sim seconds to wait (to
 * CLOCK.night for night, CLOCK.day for day, a little past the hour so the phase has changed).
 */
export function timePlan(hour, tier, want) {
  const daySec = CLOCK.dayLength[Math.max(0, Math.min(4, Math.round(tier ?? 3) - 1))];
  const night = hour >= CLOCK.night || hour < CLOCK.dawn;
  const day = hour >= CLOCK.day && hour < CLOCK.dusk;
  if (want === "night" ? night : day) return { ready: true, waitSec: 0, daySec };
  const to = (want === "night" ? CLOCK.night : CLOCK.day) + 0.25;
  const hours = (to - hour + 24) % 24;
  return { ready: false, waitSec: +((hours * daySec) / 24).toFixed(1), hours: +hours.toFixed(2), daySec };
}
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
export const WANTED = ["intact", "dented", "smoking", "burning", "pre-blast", "blast+0ms", "blast+17ms", "blast+33ms", "blast+50ms", "husk+1.5s", "husk+30s", "husk-side-1", "husk-side-2"];

/** Page side: the player, the car being driven, vehicles near it, and one vehicle by id with its fuse. */
export function look([id]) {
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
  // Cars anywhere in the state (streamed near the player), parked and not the player's own first.
  const cars = s.entities.filter((e) => e.kind === "vehicle" && e.id !== mine && e.hp > 0 && !(e.flags & ((1 << 23) | (1 << 18))) && pe && (kindOf(e.ref) === "car" || kindOf(e.ref) === "fast_car"))
    .map((e) => ({ ...v(e), d: +Math.hypot(e.x - pe.x, e.y - pe.y).toFixed(1), owned: !!(e.flags & (1 << 17)), moving: !!(e.flags & (1 << 13)) }))
    .sort((a, b) => Number(a.owned) - Number(b.owned) || Number(a.moving) - Number(b.moving) || a.d - b.d);
  const t = id >= 0 ? s.entities.find((e) => e.id === id) : null;
  const around = t ? s.entities.filter((e) => e.kind === "vehicle" && e.id !== id && e.id !== mine && Math.hypot(e.x - t.x, e.y - t.y) < 4.5).map(v) : [];
  return {
    tick: s.tick, mode: s.mode, cam: c.view?.().mode ?? "", yaw: c.view?.().yaw ?? 0, x: pe?.x, y: pe?.y, driving: !!s.open?.vehicle, speed: s.open?.vehicle?.speed ?? 0,
    car: v(ve), target: t ? v(t) : null, near: near.slice(0, 8), around, kind: c.kind, cars: cars.slice(0, 6),
    clock: s.open?.clock ? { hour: +s.open.clock.hour.toFixed(2), phase: s.open.clock.phase, day: s.open.clock.day } : null, dayTier: c.spec.open?.clock?.dayLength ?? 3,
  };
}

/** Page side: hold the player's frame loop and step sim and renderer one tick at a time, from the script. */
export function stepTicks([n, hold]) {
  const c = document.querySelector("[data-gen-player]").__genPlayer;
  c.switching = true;
  const none = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
  const seen = [];
  // The page's tap may have frozen the loop's steps at the blast (page.mjs): the script's own steps go on.
  const step = c.sim.__realStep ?? c.sim.step.bind(c.sim);
  for (let i = 0; i < n; i++) {
    step(none);
    const ev = c.sim.drainEvents();
    for (const e of ev) if (e.t === "explosion" || e.t === "destruct" || (e.t === "vehicle" && e.state === "wreck")) seen.push({ tick: c.sim.state.tick, ...e });
    c.renderer.frame(c.sim.state, ev, 1, 1 / 60);
    c.store?.publish?.(c.sim.state, ev, false);
  }
  if (!hold) {
    if (window.__study) window.__study.hold = null;
    c.last = performance.now();
    c.switching = false;
  }
  return { tick: c.sim.state.tick, seen, hold: window.__study?.hold ?? null };
}

/** Page side: draw the held state once more without advancing anything (after a resize for the shot size). */
export function renderNow() {
  const c = document.querySelector("[data-gen-player]").__genPlayer;
  c.renderer.frame(c.sim.state, [], 1, 0);
}

/** Page side: arm (id) or disarm (null) the blast hold of page.mjs's event tap. */
export function armBlast([id]) {
  const st = window.__study;
  if (!st) return false;
  st.wreckArm = id === null ? null : { id };
  if (id === null) st.hold = null;
  return true;
}

const ang = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export async function wreckScenario(h, player, { cameras, startHp, out, also2d, time: timeWant = "", waitMax = 900 }) {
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

  /** The two frames side by side in one picture (scaled to 640 wide each, labelled), via a plain page of the same browser. */
  async function pairImage(cam, a, b) {
    const file = `wreck-${cam}-pair.png`;
    try {
      const img = (f) => `data:image/png;base64,${readFileSync(join(out, f)).toString("base64")}`;
      if (!existsSync(join(out, a.shot)) || !existsSync(join(out, b.shot))) return "";
      const pg = await page.context().newPage();
      await pg.setViewportSize({ width: 1280, height: 400 });
      const cap = (x, label) => `<figure style="margin:0;width:640px"><img style="width:640px;height:360px;display:block" src="${img(x.shot)}"><figcaption style="font:14px sans-serif;padding:8px;color:#222;background:#eee;height:24px">${label}</figcaption></figure>`;
      await pg.setContent(`<body style="margin:0;display:flex">${cap(a, `before: ${a.shot} (heading ${a.dir ?? "?"} rad)`)}${cap(b, `husk ${b.ms ?? ""} ms after: ${b.shot} (heading ${b.dir ?? "?"} rad)`)}</body>`);
      await pg.waitForTimeout(200);
      await pg.screenshot({ path: join(out, file) });
      await pg.close();
      return file;
    } catch (e) {
      h.log({ kind: "pair-failed", why: e.message.slice(0, 200) });
      return "";
    }
  }

  const snap = async (cam, state, t, note = "", { held = false, ...extra } = {}) => {
    const name = `wreck-${cam}-${String(++n).padStart(2, "0")}-${state.replace(/[^a-z0-9+~<-]+/gi, "_")}.png`;
    // At the shot size when the page plays smaller (--play-size); the close-up is projected at that size too.
    // While the loop is held nothing redraws by itself: draw the held state again at the shot size.
    const atShot = h.atShotSize ?? ((f) => f());
    if (!held) await keys.release();
    const close = await atShot(async () => {
      if (held) await page.evaluate(renderNow).catch(() => {});
      await page.screenshot({ path: join(out, name), timeout: 180000 }).catch(() => {});
      return t?.target ? await closeup(t.target, join(out, name.replace(/\.png$/, "-closeup.png"))) : "";
    });
    const d = t?.target && t.x !== undefined ? +Math.hypot(t.target.x - t.x, t.target.y - t.y).toFixed(1) : null;
    const row = { shot: name, close, cam, state, sim: +((t?.tick ?? 0) / 60).toFixed(3), dist: d, view: t?.cam, renderer: t?.kind, target: t?.target ?? null, clock: t?.clock ?? null, note, ...extra };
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

  const time = timeWant ? await setTime(timeWant) : null;

  /**
   * The clock to `want` as a player can get it there: already there; wait (standing still, keys up) when the
   * wait is within --wreck-wait-max sim seconds; for day, sleep at a safehouse or bed within 60 tiles (sleep
   * runs the clock to morning); otherwise say why not and go on at the time it is.
   */
  async function setTime(want) {
    const s0 = await L();
    if (!s0.clock) return { want, ok: false, why: "this game has no clock (not an open world)" };
    const plan = timePlan(s0.clock.hour, s0.dayTier, want);
    const rec = { want, from: `${s0.clock.phase} ${s0.clock.hour}h day ${s0.clock.day}`, plan };
    h.log({ kind: "wreck-time", ...rec, tick: s0.tick });
    if (plan.ready) return { ...rec, ok: true, how: "already" };
    if (plan.waitSec > waitMax && want === "day") {
      const bed = await page.evaluate(() => {
        const c = document.querySelector("[data-gen-player]").__genPlayer, s = c.state;
        const pe = s.entities.find((e) => e.id === s.player.entity);
        return s.entities.filter((e) => e.kind === "object" && (e.variant === "safehouse" || e.variant === "bed") && pe && Math.hypot(e.x - pe.x, e.y - pe.y) < 60)
          .map((e) => ({ x: e.x, y: e.y, v: e.variant, d: Math.hypot(e.x - pe.x, e.y - pe.y) })).sort((a, b) => a.d - b.d)[0] ?? null;
      });
      if (bed) {
        for (let i = 0; i < 200 && h.left() > 60000; i++) {
          const s = await h.S();
          if (s.mode === "sleep") break;
          if (Math.hypot(bed.x - s.x, bed.y - s.y) < 1.4) {
            await keys.release();
            await keys.tap("KeyE", 4);
            await h.waitTicks(20);
          } else await player.walk(s, { area: "open", x: bed.x, y: bed.y });
        }
        for (let i = 0; i < 120 && h.left() > 60000 && (await h.S()).mode === "sleep"; i++) await h.waitTicks(60);
        const s1 = await L();
        if (s1.clock && timePlan(s1.clock.hour, s1.dayTier, want).ready) return { ...rec, ok: true, how: `slept at the ${bed.v} (${bed.d.toFixed(0)} tiles away)`, at: `${s1.clock.phase} ${s1.clock.hour}h` };
        rec.tried = `slept at the ${bed.v}, still ${s1.clock?.phase}`;
      }
    }
    if (plan.waitSec > waitMax) {
      const why = `${want} is ${plan.waitSec} sim s away (${plan.hours} game hours at ${plan.daySec} s a day), over --wreck-wait-max ${waitMax}${want === "day" ? "; no safehouse or bed within 60 tiles to sleep in" : "; a player can only wait for night"}`;
      h.log({ kind: "wreck-time", ok: false, why });
      return { ...rec, ok: false, why };
    }
    // Wait it out where the player stands, keys up; cards and calls are closed as a player would.
    h.say(`waiting ${plan.waitSec} sim s for ${want}`);
    const t0 = s0.tick;
    while (h.left() > 120000 && (((await L()).tick - t0) / 60) < plan.waitSec + 30) {
      const s = await h.S();
      if (s.mode !== "playing") {
        await keys.press("Escape");
        await page.waitForTimeout(600);
      }
      await keys.release();
      await h.waitTicks(600);
      const c = (await L()).clock;
      if (c && timePlan(c.hour, s0.dayTier, want).ready) break;
    }
    const s2 = await L();
    const ok = !!s2.clock && timePlan(s2.clock.hour, s2.dayTier, want).ready;
    return { ...rec, ok, how: `waited ${((s2.tick - t0) / 60).toFixed(0)} sim s`, at: `${s2.clock?.phase} ${s2.clock?.hour}h`, ...(ok ? {} : { why: "the wait ran out of budget" }) };
  }

  /** A car to wreck: the nearest parked car that is not the player's own; drives or walks about until one is near. */
  async function findCar(skip, t0) {
    for (;;) {
      const s = await L();
      const c = s.cars.find((v) => !skip.has(v.id) && !v.owned && !v.moving) ?? s.cars.find((v) => !skip.has(v.id) && !v.owned);
      if (c) return c;
      if ((s.tick - t0) / 60 > 120 || h.left() < 120000) return null;
      // None in the streamed world near here: move on along the road as a person looking for one would.
      if (s.driving) await steer({ x: s.car.x + Math.cos(s.car.dir) * 20, y: s.car.y + Math.sin(s.car.dir) * 20 }, false, 30);
      else await player.wander(await h.S());
    }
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
    // The target: a CAR still there when the view has been brought to it (never a bike or a scooter: two
    // runs picked rust_scooter). A target that leaves the world before the first hit (taken away by the
    // world's own traffic or streaming) is logged and replaced, up to three times.
    let s = await L();
    let tgt = null;
    const skip = new Set();
    const tf = s.tick;
    for (let k = 0; k < 4 && !tgt; k++) {
      s = await L();
      const c = await findCar(skip, tf);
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
      result.by = result.vanished ? `every target left the world before the first hit: ${result.vanished.join(", ")}` : "no car (kind car or fast car) found within two sim minutes of looking";
      continue;
    }
    const id = tgt.id;
    result.target = `${tgt.ref} (${tgt.vk}) #${id}`;
    // From here the blast of this car freezes the sim at its tick (page.mjs), whenever the script looks.
    await page.evaluate(armBlast, [id]);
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
        result.seen[st].dir = t.target?.dir;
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
      // The rider can be thrown or the rammer wrecked between two reads: then there is no car to steer, and the
      // outer loop fetches another one.
      if (d < 7) for (let i = 0; i < 10 && t.target && t.car && Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < 9; i++) (await steer(t.target, true, 10)), (t = await L(id));
      if (!t.target || !t.car) continue;
      rams++;
      for (let i = 0; i < 30; i++) {
        t = await L(id);
        if (!t.target || !t.car || Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < 2.6) break;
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
    // 4. The blast (see the header): the tap freezes the sim at the blast tick; a readable fuse lets the script
    // hold a moment earlier and take the frame just before.
    let blast = null;
    let pre = null;
    const held = async () => page.evaluate(() => window.__study?.hold ?? null);
    for (let i = 0; i < 600 && !blast && h.left() > 30000; i++) {
      blast = await held();
      if (blast) break;
      t = await L(id);
      const st = stageOf(t.target);
      if (st === "gone" || st === "wreck") {
        // A wreck the tap did not catch (armed late, or a build without the destruct event): say so.
        const ev = await page.evaluate(() => (window.__study?.events ?? []).filter((e) => e.t === "explosion").slice(-1)[0] ?? null);
        result.blast = `the tap did not hold the blast; noticed ${ev ? Math.round(((t.tick - ev.tick) / 60) * 1000) : "?"} sim ms after the explosion in the normal loop`;
        break;
      }
      const fuseLeft = t.target?.fuse ?? (t.target?.tel !== null && t.target?.tel !== undefined ? (1 - t.target.tel) * 3 : null);
      if (st === "burning" && fuseLeft !== null && fuseLeft < 0.35) {
        // Hold the loop and step tick by tick: the frame of the tick before the blast is the "pre-blast" one.
        await keys.release();
        for (let k = 0; k < 60 && !blast; k++) {
          const r = await page.evaluate(stepTicks, [1, true]);
          if (r.hold) {
            blast = r.hold;
            break;
          }
          const tt = await L(id);
          const fl = tt.target?.fuse;
          if (fl !== null && fl !== undefined && fl <= 1.5 / 60) {
            pre = await snap(cam, "pre-blast", tt, `the tick before the blast (fuse ${fl} s)`, { held: true });
            result.seen["pre-blast"] = { sim: pre.sim, shot: pre.shot, close: pre.close, note: `heading ${tt.target?.dir}`, dir: tt.target?.dir };
          }
        }
        break;
      }
      // Burning but not yet near the end: keep clear and let the normal loop run (the tap catches the blast).
      if (t.driving && t.target && Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < NEAR[0]) await steer(t.target, true, 6);
      else {
        await keys.release();
        await h.waitTicks(st === "burning" && fuseLeft !== null && fuseLeft < 1.2 ? 3 : 10);
      }
    }
    if (blast) {
      try {
        const B = blast.tick;
        result.blast = `held at the blast tick by the page's event tap (destruct "wreck", tick ${B}); frames drawn by the script one tick (1/60 s) at a time`;
        result.blastAt = { tick: B, dir: blast.dir, x: blast.x, y: blast.y };
        let now = (await L(id)).tick;
        const shoot = async (label, key = label) => {
          const tt = await L(id);
          const ms = Math.round(((tt.tick - B) / 60) * 1000);
          const row = await snap(cam, label, { ...tt, target: tt.target ?? t.target }, `${ms} sim ms after the blast tick`, { held: true, msAfter: ms });
          result.seen[key] = { sim: row.sim, shot: row.shot, close: row.close, note: `heading ${tt.target?.dir}`, dir: tt.target?.dir, ms };
          return row;
        };
        await shoot("blast+0ms");
        for (const ms of [17, 33, 50]) {
          const r = await page.evaluate(stepTicks, [1, true]);
          now = r.tick;
          await shoot(`blast+${ms}ms`);
        }
        // The husk a second and a half on, still drawn one tick at a time.
        const want = B + 90;
        if (want > now) now = (await page.evaluate(stepTicks, [want - now, true])).tick;
        await shoot("husk+1.5s");
      } finally {
        await page.evaluate(stepTicks, [0, false]).catch(() => {});
        await page.evaluate(armBlast, [null]).catch(() => {});
      }
      // At rest half a minute on, in the normal loop (keys up), framed again.
      const B = blast.tick;
      for (let k = 0; k < 400 && h.left() > 60000 && (await L(id)).tick < B + 1800; k++) {
        await keys.release();
        await h.waitTicks(60);
      }
      t = await frameAt(id);
      const ms = Math.round(((t.tick - B) / 60) * 1000);
      const r30 = await snap(cam, "husk+30s", t, `${(ms / 1000).toFixed(1)} sim s after the blast; heading ${t.target?.dir ?? "-"} rad`, { msAfter: ms });
      result.seen["husk+30s"] = { sim: r30.sim, shot: r30.shot, close: r30.close, note: `heading ${t.target?.dir}`, dir: t.target?.dir, ms };
      // The pair that settles it: the car just before (or, without a readable fuse, burning) beside the husk.
      const before = result.seen["pre-blast"] ?? result.seen.burning;
      const after = result.seen["husk+1.5s"];
      if (before?.shot && after?.shot) result.pair = { file: await pairImage(cam, before, after), before, after, beforeIs: result.seen["pre-blast"] ? "pre-blast" : "burning" };
    } else {
      await page.evaluate(stepTicks, [0, false]).catch(() => {});
      await page.evaluate(armBlast, [null]).catch(() => {});
    }
    // 5. Two other sides of the husk, on foot.
    t = await frameAt(id);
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
  writeMd(out, rows, results, startHp, h, time);
  return results;
}

/** Signed difference of two headings in degrees, folded so a car's long axis reads the same either way round. */
export function axisDelta(a, b) {
  if (typeof a !== "number" || typeof b !== "number") return null;
  let d = ((b - a) * 180) / Math.PI;
  d = ((d % 180) + 180) % 180;
  return +(d > 90 ? d - 180 : d).toFixed(1);
}

function writeMd(out, rows, results, startHp, h, time) {
  const L = ["# Wreck scenario", "", `Page ${h.run.url}; ${new Date().toISOString()}.`, ""];
  if (time) L.push(`Time of day: wanted ${time.want}; started at ${time.from}; ${time.ok ? `${time.how}${time.at ? `, now ${time.at}` : ""}` : `not reached: ${time.why}`}.`, "");
  // The frame that settles it: the chase camera's (else the first camera's) car before the blast beside its husk.
  const settle = results.find((r) => r.cam === "chase" && r.pair?.file) ?? results.find((r) => r.pair?.file);
  if (settle) {
    const p = settle.pair, d = axisDelta(p.before.dir, p.after.dir);
    L.push(`## The frame that settles it (${settle.cam} camera)`, "");
    L.push(`![${p.beforeIs} beside the husk](${p.file})`, "");
    L.push(`| ${p.beforeIs === "pre-blast" ? "The car the tick before the blast" : "The car burning (no readable fuse for the tick before)"} | The husk ${p.after.ms} ms after the blast |`, "|---|---|");
    L.push(`| ![before](${p.before.shot}) | ![husk](${p.after.shot}) |`);
    L.push(`| sim ${p.before.sim} s, heading ${p.before.dir ?? "?"} rad | sim ${p.after.sim} s, heading ${p.after.dir ?? "?"} rad |`, "");
    L.push(`Long axis: ${d === null ? "headings not read" : `${Math.abs(d)} degrees apart (${Math.abs(d) <= 5 ? "the same axis" : "turned"})`}. Charred body and the scorch under it: look at the two frames.`, "");
  } else L.push("## The frame that settles it", "", "No pair: the blast was not held (see each camera below).", "");
  L.push(startHp ? `Each target's intact shot was taken first; then it was set to ${startHp} of its health (directly on the entity, logged as an injection), and the hits that took it from there were rams by play.` : "Each target was rammed from full health by play.");
  L.push("", "Blast frames: the page's event tap froze the sim at the tick of the target's destruct \"wreck\" event and held the player's frame loop; the script then drew the renderer and stepped the sim one tick (1/60 s) at a time, so blast+0ms is the blast tick itself and each later frame is at an exact sim time after it (under software rendering one frame of the normal loop spans up to 250 sim ms). The pre-blast frame is the tick before, stepped the same way when the fuse was readable. The loop was released after husk+1.5s; husk+30s is from the normal loop.", "");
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
  L.push("## Every shot", "", "| Shot | Close-up | Camera | State | Sim s | ms after blast | View distance | Target hp / max | Flags | Position, heading | Clock | Note |", "|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const t = r.target;
    L.push(`| [${r.shot}](${r.shot}) | ${r.close ? `[close](${r.close})` : ""} | ${r.cam} | ${r.state} | ${r.sim} | ${r.msAfter ?? ""} | ${r.dist ?? ""} | ${t ? `${t.hp} / ${t.maxHp}` : "(gone)"} | ${t ? t.flags : ""} | ${t ? `${t.x},${t.y} dir ${t.dir}` : ""} | ${r.clock ? `${r.clock.phase} ${r.clock.hour}h` : ""} | ${r.note} |`);
  }
  writeFileSync(join(out, "wreck.md"), L.join("\n") + "\n");
}
