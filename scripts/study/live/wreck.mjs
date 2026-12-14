// play-live.mjs --scenario wreck: destroy a car BY PLAY in an open city and record every damage stage in
// each camera (stream J, acceptance row 2.2). The player steals a parked car, picks a second vehicle and
// rams it (backing off and ramming again) until it burns; then reverses to a safe distance and watches it
// explode and lie as a wreck. A screenshot at every change of the target's stage, a burst of frames
// around the blast, then the same for the next camera. Writes <out>/wreck-<camera>-NN-<state>.png and
// <out>/wreck.md. Each shot has a `-closeup.png`: 320x240 screen pixels around the target, scaled 2x.
// Cars are preferred over bikes and scooters, as the target and as the vehicle rammed with.
//
// Stages follow @gen/spec destruction.ts (`damageStage`): intact, dented (<= 60% hp), smoking (<= 30%),
// burning (0 hp or Flag.Wrecking), wreck (Flag.Wrecked); "gone" when the entity leaves the state (what a
// build without the destruction states does with a destroyed car).
//
// Options (play-live.mjs): --wreck-cameras overhead,chase,first (default all three, one cycle each)
//   --wreck-start-hp 0.35  start each target at this share of its health (logged; the final hits are still
//   rams by play) for when ramming from full health is too slow under software rendering.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { roadRoute, project } from "./nav.mjs";

const FLAG = { Driving: 1 << 13, Wrecking: 1 << 18, Wrecked: 1 << 23 };
const STAGE = { dented: 0.6, smoking: 0.3 };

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

/** Page side: the player, the car being driven, and vehicles near it (or one by id). */
function look([id]) {
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.state;
  if (!s) return null;
  const pe = s.entities.find((e) => e.id === s.player.entity);
  const mine = s.open?.vehicle?.entity ?? -1;
  const ve = s.entities.find((e) => e.id === mine);
  const v = (e) => e && { id: e.id, ref: e.ref, x: +e.x.toFixed(2), y: +e.y.toFixed(2), dir: +e.dir.toFixed(3), hp: e.hp, maxHp: e.maxHp, flags: e.flags, vx: +e.vx.toFixed(2), vy: +e.vy.toFixed(2), tel: e.telegraphs?.length ?? 0 };
  const kindOf = (ref) => c.spec.vehicles?.find((x) => x.id === ref)?.kind ?? "";
  const near = s.entities.filter((e) => e.kind === "vehicle" && e.id !== mine && e.hp > 0 && !(e.flags & (1 << 23)) && Math.hypot(e.x - pe.x, e.y - pe.y) < 40)
    .map((e) => ({ ...v(e), vk: kindOf(e.ref), d: +Math.hypot(e.x - pe.x, e.y - pe.y).toFixed(1) }))
    .filter((e) => e.vk !== "boat")
    // A car first (bigger on screen, and what the acceptance row is about), nearest first within each.
    .sort((a, b) => (/car/.test(b.vk) ? 1 : 0) - (/car/.test(a.vk) ? 1 : 0) || a.d - b.d);
  return {
    tick: s.tick, mode: s.mode, cam: c.view?.().mode ?? "", x: pe?.x, y: pe?.y, driving: !!s.open?.vehicle, speed: s.open?.vehicle?.speed ?? 0,
    car: ve ? { ...v(ve), vk: kindOf(ve.ref) } : null, target: id >= 0 ? v(s.entities.find((e) => e.id === id)) ?? null : null, near: near.slice(0, 8), wanted: s.open?.wanted?.level ?? 0,
  };
}

const ang = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export async function wreckScenario(h, player, { cameras, startHp, out }) {
  const { page, keys } = h;
  const L = (id = -1) => page.evaluate(look, [id]);
  const rows = [];
  const results = [];
  let n = 0;
  const snap = async (cam, state, t, note = "") => {
    const name = `wreck-${cam}-${String(++n).padStart(2, "0")}-${state}.png`;
    await page.screenshot({ path: join(out, name), timeout: 180000 }).catch(() => {});
    // A close-up: 320x240 screen pixels around the target, shown at twice the size.
    if (t?.target) await closeup(t.target, join(out, name.replace(/\.png$/, "-closeup.png")));
    const row = { shot: name, cam, state, sim: +(t?.tick / 60).toFixed(2), target: t?.target ?? null, note };
    rows.push(row);
    h.log({ kind: "wreck", ...row });
    h.say(`${name} ${note}`);
  };

  async function closeup(tg, file) {
    try {
      const p = await page.evaluate(project, [tg.x, tg.y]);
      if (!p) return;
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
    } catch (e) {
      h.log({ kind: "closeup-failed", why: e.message.slice(0, 200) });
    }
  }

  // 1. A car of our own: walk to the nearest parked one and get in (E, as the how line says).
  async function getCar() {
    for (let tries = 0; tries < 40; tries++) {
      const s = await L();
      if (s.driving) return true;
      const car = s.near.find((v) => !(v.flags & FLAG.Driving)) ?? s.near[0];
      if (!car) {
        await player.wander(await h.S());
        continue;
      }
      if (car.d > 2.2) await player.walk(await h.S(), { area: "open", x: car.x, y: car.y });
      else {
        await keys.release();
        await keys.tap("KeyE", 30);
        await h.waitTicks(20);
      }
    }
    return (await L()).driving;
  }

  // 2. Steer the car: toward a point (ram) or straight back (reverse).
  async function steerAt(p, reverse = false, ticks = 10) {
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

  for (const cam of cameras) {
    const result = { cam, seen: {}, by: "", startHp: startHp || 1 };
    results.push(result);
    // The camera the player picks in the pause menu or with its key (the controller's own camera choice).
    await page.evaluate((m) => document.querySelector("[data-gen-player]").__genPlayer.camera?.set?.(m), cam).catch(() => {});
    await h.waitTicks(10);
    if (!(await getCar())) {
      result.by = "could not get into a car";
      continue;
    }
    // 3. The target: the nearest other vehicle with health, preferring a parked one.
    let s = await L();
    let tgt = s.near.find((v) => !(v.flags & FLAG.Driving)) ?? s.near[0];
    if (!tgt) {
      // Drive along the road a while to find one.
      for (let i = 0; i < 20 && !tgt; i++) {
        const r = await page.evaluate(roadRoute, [{ x: s.car.x, y: s.car.y }, { x: s.car.x + 40, y: s.car.y }]);
        await steerAt(r[Math.min(2, r.length - 1)]);
        s = await L();
        tgt = s.near[0];
      }
    }
    if (!tgt) {
      result.by = "no second vehicle found";
      continue;
    }
    const id = tgt.id;
    if (startHp) {
      // Shortcut, logged: the target starts at a share of its health; the hits that finish it are rams.
      await page.evaluate(([i, f]) => {
        const e = document.querySelector("[data-gen-player]").__genPlayer.state.entities.find((x) => x.id === i);
        if (e) e.hp = Math.max(1, Math.round(e.maxHp * f));
      }, [id, startHp]);
      h.run.injected.push({ tick: s.tick, sim: s.tick / 60, what: `wreck: target ${tgt.ref} #${id} set to ${startHp} of its health` });
    }
    let last = "";
    let t = await L(id);
    const seen = async (note) => {
      const st = stageOf(t.target);
      if (st !== last) {
        result.seen[st] = +(t.tick / 60).toFixed(2);
        await snap(cam, st, t, note);
        last = st;
      }
      return st;
    };
    await seen(`target ${tgt.ref} #${id} at ${tgt.d} tiles`);
    // 4. Ram: back off to a run-up, then drive into it; repeat until it burns.
    const t0 = t.tick;
    let rams = 0;
    while ((t.tick - t0) / 60 < 240 && h.left() > 60000) {
      t = await L(id);
      const st = await seen(`ram ${rams}`);
      if (st === "burning" || st === "wreck" || st === "gone") break;
      if (!t.driving) {
        if (!(await getCar())) break;
        continue;
      }
      const d = Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y);
      if (d < 7) {
        // Too close for speed: reverse out to a run-up.
        for (let i = 0; i < 8 && Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < 9; i++) {
          await steerAt(t.target, true, 12);
          t = await L(id);
        }
        await keys.release();
      }
      // Run at it until contact (or it slips away).
      rams++;
      for (let i = 0; i < 30; i++) {
        t = await L(id);
        if (!t.target) break;
        await steerAt(t.target, false, 8);
        const dd = Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y);
        if (dd < 2.6) break;
      }
      await h.waitTicks(10);
      if (stageOf((await L(id)).target) !== last) result.by = `${rams} ram(s)`;
    }
    result.by ||= `${rams} ram(s)`;
    // 5. Burning: keep a safe distance (reverse away), frames around the blast, then the wreck.
    let burst = 0;
    for (let i = 0; i < 200 && h.left() > 30000; i++) {
      t = await L(id);
      const st = stageOf(t.target);
      if (st === "burning" && t.driving && t.target && Math.hypot(t.target.x - t.car.x, t.target.y - t.car.y) < 7) await steerAt(t.target, true, 10);
      else {
        await keys.release();
        await h.waitTicks(st === "burning" ? 6 : 12);
      }
      t = await L(id);
      await seen("");
      const now = stageOf(t.target);
      // A short burst: every few ticks while it burns and just after it blows.
      if ((now === "burning" || ((now === "wreck" || now === "gone") && burst < 6)) && burst < 14) {
        burst++;
        await snap(cam, `${now}-burst`, t, "");
      }
      if ((now === "wreck" || now === "gone") && burst >= 6) break;
    }
    // The wreck a little later, and once more from the next camera's view of it.
    await h.waitTicks(60);
    t = await L(id);
    await snap(cam, `${stageOf(t.target)}-after`, t, "two seconds after the blast");
    await keys.release();
    // Get out of a car that is itself burning.
    if (t.car && stageOf(t.car) === "burning") await keys.tap("KeyE", 5);
  }
  writeMd(out, rows, results, startHp, h);
  return results;
}

function writeMd(out, rows, results, startHp, h) {
  const want = ["intact", "dented", "smoking", "burning", "wreck"];
  const L = ["# Wreck scenario", "", `Page ${h.run.url}; ${new Date().toISOString()}.`, ""];
  L.push(startHp ? `Each target started at ${startHp} of its health (set directly on the entity, logged as an injection); the hits that took it from there were rams by play.` : "Each target was rammed from full health by play.");
  L.push("", "| Camera | How | " + want.map((w) => w).join(" | ") + " | gone |", "|---|---|" + want.map(() => "---|").join("") + "---|");
  for (const r of results) L.push(`| ${r.cam} | ${r.by} | ${[...want, "gone"].map((w) => (r.seen[w] !== undefined ? `seen at ${r.seen[w]} s` : "not seen")).join(" | ")} |`);
  L.push("", "## Shots", "", "| Shot | Camera | State | Sim s | Target hp / max | Flags | Position, heading | Note |", "|---|---|---|---|---|---|---|---|");
  for (const r of rows) {
    const t = r.target;
    L.push(`| [${r.shot}](${r.shot}) | ${r.cam} | ${r.state} | ${r.sim} | ${t ? `${t.hp} / ${t.maxHp}` : "(gone)"} | ${t ? t.flags : ""} | ${t ? `${t.x},${t.y} dir ${t.dir}` : ""} | ${r.note} |`);
  }
  writeFileSync(join(out, "wreck.md"), L.join("\n") + "\n");
}
