import { readFileSync } from "node:fs";
import { Button } from "../../../packages/spec/src/index.ts";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../packages/sim/src/index.ts";
import { driveIntent, driveVector } from "../../../packages/runtime/src/input/drive.ts";
import { routeTop, roadRoute, stepAlong, axisKeys } from "./nav.mjs";
import { pickRide, steerPlan, routeLength, needsFeet, dismountNow, Approach, RIDE_OVER, RUN_OVER, DISMOUNT } from "./travel.mjs";

const argv = process.argv.slice(2);
const [bundle, fx, fy, tx, ty] = argv;
const mi = argv.indexOf("--mode");
const mode = mi >= 0 ? argv[mi + 1] : "new";
const b = JSON.parse(readFileSync(bundle!, "utf8"));
const spec = b.spec;
const world = buildWorld(spec, spec.meta.seed);
const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true, balance: b.balance });
const opt = (n: string) => (argv.indexOf(n) >= 0 ? argv[argv.indexOf(n) + 1] : undefined);
if (opt("--state")) sim.load(JSON.parse(readFileSync(opt("--state")!, "utf8")).sim);
sim.inject({ area: "open", pos: { x: +fx!, y: +fy! }, godMode: true, noTutorial: true, hour: 10, ...(opt("--mounted") ? { vehicle: opt("--mounted") } : {}) });
sim.drainEvents();
(globalThis as unknown as { document: unknown }).document = { querySelector: () => ({ __genPlayer: { state: sim.state, sim, builtWorld: world, spec } }) };
const to = { x: +tx!, y: +ty! };
const entityRef = opt("--entity");
const stepText = opt("--step") ?? "";
const footTarget = !!entityRef || argv.includes("--on-foot");
let followId = -1;
const follow = () => {
  if (!entityRef) return;
  if (followId < 0) followId = sim.state.entities.filter((x) => x.ref === entityRef && x.hp > 0).sort((a, b) => Math.hypot(a.x - to.x, a.y - to.y) - Math.hypot(b.x - to.x, b.y - to.y))[0]?.id ?? -2;
  const e = sim.state.entities.find((x) => x.id === followId);
  if (e) (to.x = e.x), (to.y = e.y);
};
const P = () => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
const kindOf = (ref: string) => spec.vehicles?.find((v: { id: string }) => v.id === ref)?.kind ?? "";
let crashes = 0, skids = 0, ridden = 0, onFoot = 0, ticks = 0;
const step = (frame: { moveX: number; moveY: number; buttons: number }, n: number) => {
  for (let i = 0; i < n; i++) {
    sim.step({ aimX: 0, aimY: 0, ...frame });
    for (const e of sim.drainEvents()) {
      if (e.t === "crash") crashes++;
      if (e.t === "vehicle" && e.state === "skid") skids++;
    }
    ticks++;
    if (sim.state.open?.vehicle) ridden++;
    else onFoot++;
  }
};
const keysToMove = (k: string[]) => {
  const x = (k.includes("KeyD") ? 1 : 0) - (k.includes("KeyA") ? 1 : 0), y = (k.includes("KeyS") ? 1 : 0) - (k.includes("KeyW") ? 1 : 0);
  const l = Math.hypot(x, y) || 1;
  return { moveX: x / l, moveY: y / l };
};
const driveFrame = (k: string[]) => {
  const o = sim.state.open!.vehicle!;
  const ve = sim.state.entities.find((e) => e.id === o.entity)!;
  const raw = { keyX: (k.includes("KeyD") ? 1 : 0) - (k.includes("KeyA") ? 1 : 0), keyY: (k.includes("KeyS") ? 1 : 0) - (k.includes("KeyW") ? 1 : 0), rt: 0, lt: 0, padMove: { x: 0, y: 0 }, touchBrake: false, touchMove: { x: 0, y: 0 } };
  const intent = driveIntent(raw as never);
  const v = intent ? driveVector(intent, { heading: ve.dir, speed: o.speed, maxSpeed: o.maxSpeed }) : { x: 0, y: 0 };
  return { moveX: v.x, moveY: v.y, buttons: 0 };
};

let walkRoute: { x: number; y: number }[] | null = null, driveRoute: { x: number; y: number }[] | null = null;
let blocked = 0, last = { x: NaN, y: NaN }, rideTried = false, minHp = Infinity, maxHp = 0, rideRef = "";
let dismounts = 0;
const approach = new Approach();
const maxSlices = Number(opt("--slices") ?? 3000);
for (let slice = 0; slice < maxSlices; slice++) {
  follow();
  const p = P();
  if (argv.includes("--verbose") && slice % 10 === 0) console.log(`slice ${slice} t ${(ticks / 60).toFixed(1)} at ${p.x.toFixed(1)},${p.y.toFixed(1)} ${sim.state.open?.vehicle ? `riding ${sim.state.open.vehicle.ref} speed ${sim.state.open.vehicle.speed.toFixed(1)}` : "on foot"} target ${to.x.toFixed(1)},${to.y.toFixed(1)}`);
  const here = sim.state.open?.vehicle ? sim.state.entities.find((e) => e.id === sim.state.open!.vehicle!.entity)! : p;
  if (Math.hypot(here.x - to.x, here.y - to.y) < 1.6 && (!footTarget || !sim.state.open?.vehicle)) break;
  if (sim.state.open?.vehicle) {
    const o = sim.state.open.vehicle;
    minHp = Math.min(minHp, o.hp);
    maxHp = o.maxHp;
    rideRef = o.ref;
    const dTo = Math.hypot(here.x - to.x, here.y - to.y);
    const guide = { how: stepText, text: stepText };
    const off = mode === "olddismount" ? dTo < DISMOUNT && Math.abs(o.speed) < 2.5 && !/drive|steer|race|deliver it|park|lose|escape|chase|ram|wreck|tail/i.test(stepText) : stepText ? dismountNow({ dist: dTo, feet: needsFeet(guide, footTarget ? { entity: 1 } : null), stalled: approach.stalled("t", dTo, sim.state.tick) }) : dTo < DISMOUNT && Math.abs(o.speed) < 2;
    if (off) {
      for (let k = 0; k < 8 && mode !== "olddismount" && Math.abs(sim.state.open!.vehicle?.speed ?? 0) > 1.2; k++) step(driveFrame(["KeyS"]), 6);
      step({ moveX: 0, moveY: 0, buttons: Button.Interact }, 2);
      step({ moveX: 0, moveY: 0, buttons: 0 }, 20);
      dismounts++;
      continue;
    }
    if (!driveRoute || slice % 40 === 0) driveRoute = roadRoute([{ x: here.x, y: here.y }, to]);
    if (mode === "oldsteer") {
      while (driveRoute.length > 1 && Math.hypot(driveRoute[0]!.x - here.x, driveRoute[0]!.y - here.y) < 5) driveRoute.shift();
      const q = driveRoute[0]!;
      let d = Math.atan2(q.y - here.y, q.x - here.x) - here.dir;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const k = [Math.abs(d) > 1.4 && Math.abs(o.speed) > 6 ? "KeyS" : "KeyW"];
      if (d > 0.12) k.push("KeyD");
      else if (d < -0.12) k.push("KeyA");
      step(driveFrame(k), 12);
    } else {
      const plan = steerPlan({ x: here.x, y: here.y, dir: here.dir, speed: o.speed, maxSpeed: o.maxSpeed }, driveRoute, 12);
      for (const ph of plan.phases) step(driveFrame(ph.keys), ph.ticks);
    }
    continue;
  }
  if (!walkRoute || slice % 24 === 0 || blocked >= 6) {
    walkRoute = null;
    for (const m of [14, 48, 140]) if ((walkRoute = routeTop([{ x: p.x, y: p.y }, to, m, 260000]))) break;
    walkRoute ??= [to];
    blocked = 0;
  }
  const routeLeft = routeLength(p, walkRoute);
  if (mode !== "foot" && !rideTried && routeLeft > RIDE_OVER) {
    const near = sim.state.entities.filter((e) => e.kind === "vehicle").map((e) => ({ id: e.id, kind: "vehicle", vk: kindOf(e.ref), flags: e.flags, hp: e.hp, d: Math.hypot(e.x - p.x, e.y - p.y), x: e.x, y: e.y }));
    const ride = pickRide(near, { routeLeft });
    if (ride) {
      for (let k = 0; k < 400 && Math.hypot(P().x - ride.x, P().y - ride.y) > 1.8; k++) {
        const r = routeTop([{ x: P().x, y: P().y }, { x: ride.x, y: ride.y }, 30, 260000]) ?? [{ x: ride.x, y: ride.y }];
        const st = stepAlong({ x: P().x, y: P().y }, r, 0);
        step({ ...keysToMove(axisKeys(st.dx, st.dy)), buttons: Button.Dash }, 10);
      }
      step({ moveX: 0, moveY: 0, buttons: Button.Interact }, 2);
      step({ moveX: 0, moveY: 0, buttons: 0 }, 20);
      rideTried = true;
      if (sim.state.open?.vehicle) continue;
    } else rideTried = true;
  }
  blocked = Math.hypot(p.x - last.x, p.y - last.y) < 0.04 ? blocked + 1 : 0;
  last = { x: p.x, y: p.y };
  const st = stepAlong({ x: p.x, y: p.y }, walkRoute, blocked);
  const run = mode === "foot" ? routeLeft > 25 : routeLeft > RUN_OVER;
  step({ ...keysToMove(axisKeys(st.dx, st.dy)), buttons: run ? Button.Dash : 0 }, 10);
}
const here = sim.state.open?.vehicle ? sim.state.entities.find((e) => e.id === sim.state.open!.vehicle!.entity)! : P();
const arrived = Math.hypot(here.x - to.x, here.y - to.y) < 1.6 && (!footTarget || !sim.state.open?.vehicle);
console.log(JSON.stringify({
  mode, arrived, simSec: +(ticks / 60).toFixed(1), riddenSec: +(ridden / 60).toFixed(1), footSec: +(onFoot / 60).toFixed(1), ride: rideRef || "none",
  onFoot: !sim.state.open?.vehicle, dismounts, crashes, skids, condition: maxHp ? `${minHp}/${maxHp}` : "-", left: +Math.hypot(here.x - to.x, here.y - to.y).toFixed(1),
}));
process.exit(arrived ? 0 : 1);
