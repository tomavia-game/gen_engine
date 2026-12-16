// Node checks of the wreck scenario (live/wreck.mjs), no browser:
//   node_modules/.bin/tsx scripts/study/live/wreck-check.ts [--ref <git ref with destruction.ts>] [<bundle.json>]
// 1. stageOf agrees with the shipped damageStage (packages/spec/src/destruction.ts, read from the working
//    tree when it has it, else from --ref, default origin/claude/dazzling-turing-xmvez6) over a grid of
//    health shares and flags.
// 2. stepTicks (the blast capture) advances the sim exactly n ticks, draws the renderer once per tick with
//    1/60 s, keeps the player's loop held when asked and releases it after, on a real sim of <bundle.json>.
// 3. The blast hold of page.mjs's event tap, on a real city (the Saltmarrow fixture, or <bundle.json> when it
//    is a city): the page's own init script is run against the sim with a stand-in of the player's frame
//    loop (several steps per drawn frame, as under software rendering); a car's fuse is lit; the sim must stop
//    at the tick of its destruct "wreck" event, however late the script looks, and step on only by the
//    script. The old way (polling in the normal loop) is measured beside it.
// 4. The target is a car (look(): kinds car and fast_car, not the player's own scooter), the clock plan
//    (timePlan) against @gen/spec CLOCK, and the long-axis comparison of the pair.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stageOf, stepTicks, armBlast, timePlan, CLOCK, axisDelta, isCar, look } from "./wreck.mjs";
import { initScript } from "./page.mjs";

const argv = process.argv.slice(2);
const ri = argv.indexOf("--ref");
const ref = ri >= 0 ? argv[ri + 1]! : "origin/claude/dazzling-turing-xmvez6";
const bundle = argv.find((a, i) => a.endsWith(".json") && argv[i - 1] !== "--ref");
let bad = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// 1. Against the shipped contract.
const root = join(import.meta.dirname, "../../..");
let dir = join(root, "packages/spec/src");
if (!existsSync(join(dir, "destruction.ts"))) {
  dir = mkdtempSync(join(tmpdir(), "wreck-contract-"));
  for (const f of ["sim.ts", "tuning.ts", "destruction.ts"]) writeFileSync(join(dir, f), execFileSync("git", ["show", `${ref}:packages/spec/src/${f}`], { cwd: root }));
  console.log(`destruction.ts from ${ref}`);
}
const { damageStage } = await import(join(dir, "destruction.ts"));
const { Flag } = await import(join(dir, "sim.ts"));
let agree = 0, total = 0;
for (const share of [1, 0.9, 0.61, 0.6, 0.45, 0.31, 0.3, 0.1, 0.01, 0]) {
  for (const flags of [0, Flag.Wrecking, Flag.Wrecked, Flag.Wrecking | Flag.Wrecked]) {
    const e = { hp: Math.round(share * 200), maxHp: 200, flags };
    total++;
    if (stageOf(e) === damageStage(e)) agree++;
    else console.log(`  differs at hp ${e.hp}/200 flags ${flags}: ${stageOf(e)} vs ${damageStage(e)}`);
  }
}
check(agree === total, `stageOf equals damageStage on ${agree} of ${total} cases`);
check(stageOf(null) === "gone", "a vehicle missing from the state is gone");

// 2. The blast capture's stepping, on a real sim.
if (bundle) {
  const { buildWorld } = await import("../../../packages/worldgen/src/index.ts");
  const { createSim } = await import("../../../packages/sim/src/index.ts");
  const b = JSON.parse(readFileSync(bundle, "utf8"));
  const world = buildWorld(b.spec, b.spec.meta.seed);
  const sim = createSim({ spec: b.spec, world, seed: b.spec.meta.seed, autostart: true, balance: b.balance });
  const frames: number[] = [];
  const c = { sim, switching: false, last: 0, renderer: { frame: (_s: unknown, _e: unknown, _a: number, dt: number) => frames.push(dt) } };
  (globalThis as unknown as { document: unknown; performance: unknown }).document = { querySelector: () => ({ __genPlayer: c }) };
  const t0 = sim.state.tick;
  const r1 = stepTicks([5, true]);
  check(r1.tick === t0 + 5 && frames.length === 5 && frames.every((d) => Math.abs(d - 1 / 60) < 1e-9), `5 ticks stepped and drawn at 1/60 s each (tick ${t0} -> ${r1.tick})`);
  check(c.switching === true, "the player's loop stays held between blast frames");
  stepTicks([0, false]);
  check(c.switching === false && c.last > 0, "the loop is released after the last frame");
}
// 3. The blast hold, on a real city.
{
  const { buildWorld } = await import("../../../packages/worldgen/src/index.ts");
  const { createSim } = await import("../../../packages/sim/src/index.ts");
  const { parseSpec } = await import("../../../packages/spec/src/spec.ts");
  const { openSaltmarrow } = await import("../../../packages/spec/src/fixtures/index.ts");
  const fromBundle = bundle ? JSON.parse(readFileSync(bundle, "utf8")) : null;
  const spec = fromBundle?.spec?.open?.family === "city" ? fromBundle.spec : parseSpec(openSaltmarrow);
  const world = buildWorld(spec, spec.meta.seed);
  const none = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
  /** A city in play with a car's fuse lit (the state a few rams leave), and the page's tap installed on it. */
  const setup = () => {
    const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true, balance: fromBundle?.balance });
    for (let i = 0; i < 400 && sim.state.mode !== "playing"; i++) {
      sim.step({ ...none, ui: sim.state.mode === "title" ? { type: "start" } : { type: "dialogue_advance" } });
      sim.drainEvents();
    }
    for (let i = 0; i < 30; i++) (sim.step(none), sim.drainEvents());
    const kind = (ref: string) => spec.vehicles?.find((v: { id: string }) => v.id === ref)?.kind ?? "";
    const car = sim.state.entities.find((e) => e.kind === "vehicle" && isCar(kind(e.ref)) && !(e.flags & (1 << 17)))!;
    const drawn: number[] = [];
    const c = { sim, switching: false, last: 0, spec, state: sim.state, renderer: { frame: (_s: unknown, _e: unknown, _a: number, dt: number) => drawn.push(dt) }, view: () => ({ mode: "chase", yaw: 0 }), kind: "3d" };
    const g = globalThis as unknown as Record<string, unknown>;
    let tick: (() => void) | null = null;
    g.window = g;
    g.document = { querySelector: () => ({ __genPlayer: c }) };
    g.requestAnimationFrame = () => 0;
    g.setInterval = (f: () => void) => ((tick = f), 0);
    g.localStorage = { getItem: () => null, setItem: () => {} };
    initScript({});
    tick!();
    // The car's fuse lit as a ram leaves it (collide.ts wreck): no health, burning, about a second to go.
    car.hp = 0;
    car.flags |= 1 << 18;
    (car as unknown as { ai: Record<string, unknown> }).ai.wreckT = 0.9;
    // Its stage as play tracks it once hit (collide.ts syncStage): without it the sim emits no stage events.
    (car as unknown as { ai: Record<string, unknown> }).ai.stg = 3;
    // The player's frame loop: while not held, `per` sim steps a drawn frame, events drained after each step.
    const frame = (per: number) => {
      if (c.switching) return;
      for (let i = 0; i < per; i++) {
        sim.step(none);
        sim.drainEvents();
      }
      c.renderer.frame(null, null, 1, per / 60);
    };
    return { sim, c, car, frame, drawn, st: (g.window as { __study: Record<string, unknown> }).__study };
  };
  // New: armed; frames of 5 steps (software WebGL), the script looking only every 12 frames (a slow poll).
  {
    const { sim, c, car, frame, st } = setup();
    const seen = look([-1]) as { cars: { vk: string; ref: string; owned: boolean }[] };
    check(seen.cars.length > 0 && seen.cars.every((v) => isCar(v.vk)), `the target list holds cars only (${seen.cars.map((v) => `${v.ref}:${v.vk}`).join(", ")})`);
    check(armBlast([car.id]), "the blast hold is armed on the target");
    let looks = 0;
    for (let f = 0; f < 600 && !st.hold; f++) {
      frame(5);
      if (f % 12 === 11) looks++;
    }
    const hold = st.hold as { tick: number; id: number } | null;
    const ev = (st.events as { t: string; stage?: string; id?: number; tick: number }[]).find((e) => e.t === "destruct" && e.stage === "wreck" && e.id === car.id);
    check(!!hold && !!ev && hold.tick === ev.tick, `the hold is at the tick of the destruct "wreck" event (${hold?.tick} / ${ev?.tick})`);
    check(sim.state.tick === hold?.tick, `the sim stopped at that tick, inside the frame's batch of steps (now ${sim.state.tick})`);
    for (let f = 0; f < 30; f++) frame(5);
    sim.step(none);
    check(sim.state.tick === hold?.tick && c.switching === true, "however late the script looks (30 more frames, a stray step), the sim waits at the blast tick");
    const r = stepTicks([3, true]);
    check(r.tick === hold!.tick + 3, "the script's own steps go on from there: blast+17, +33, +50 ms are ticks +1, +2, +3");
    stepTicks([0, false]);
    armBlast([null]);
    const t1 = sim.state.tick;
    frame(5);
    check(c.switching === false && sim.state.tick === t1 + 5 && st.hold === null, "released: the loop steps again");
    // The husk: the car stays in the world as a wreck at the blast spot, on the same heading.
    const husk = sim.state.entities.find((e) => e.id === car.id);
    check(!!husk && stageOf(husk) === "wreck", `the target is a husk after the blast (${husk ? stageOf(husk) : "gone"})`);
  }
  // Old: the same blast noticed by polling the target's stage every 12 frames of 5 steps.
  {
    const { sim, car, frame, st } = setup();
    let blastTick = -1, noticed = -1;
    for (let f = 0; f < 600 && noticed < 0; f++) {
      frame(5);
      const ev = (st.events as { t: string; stage?: string; id?: number; tick: number }[]).find((e) => e.t === "destruct" && e.stage === "wreck" && e.id === car.id);
      if (ev) blastTick = ev.tick;
      if (f % 12 === 11 && blastTick >= 0) noticed = sim.state.tick;
    }
    const late = Math.round(((noticed - blastTick) / 60) * 1000);
    check(late > 0, `(without the tap's hold the same poll finds the sim ${late} sim ms past the blast: the frames before it are gone)`);
  }
}

// 4. A car, the clock, the axis.
{
  check(isCar("car") && isCar("fast_car") && !isCar("bike") && !isCar("heavy") && !isCar("boat"), "only kinds car and fast_car are cars");
  const tuning = await import(join(root, "packages/spec/src/tuning.ts"));
  const C = tuning.CLOCK;
  check(C.dawn === CLOCK.dawn && C.day === CLOCK.day && C.dusk === CLOCK.dusk && C.night === CLOCK.night && JSON.stringify(C.dayLength) === JSON.stringify(CLOCK.dayLength), "CLOCK equals @gen/spec CLOCK");
  check(timePlan(12, 3, "day").ready && timePlan(22, 3, "night").ready && timePlan(3, 3, "night").ready, "day at noon, night at 22h and 3h are ready");
  const p = timePlan(12, 3, "night");
  check(!p.ready && Math.abs(p.waitSec - (8.25 * 900) / 24) < 0.2, `night from noon at tier 3: ${p.waitSec} sim s (8.25 game hours of a 900 s day)`);
  const q = timePlan(22, 2, "day");
  check(!q.ready && Math.abs(q.waitSec - (9.25 * 600) / 24) < 0.2, `day from 22h at tier 2: ${q.waitSec} sim s`);
  check(axisDelta(0.1, 0.1 + Math.PI) === 0 && axisDelta(0, 0.05) === 2.9, "a heading turned half round is the same long axis; 0.05 rad is 2.9 degrees");
}

console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
