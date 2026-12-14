// Node checks of the wreck scenario (live/wreck.mjs), no browser:
//   node_modules/.bin/tsx scripts/study/live/wreck-check.ts [--ref <git ref with destruction.ts>] [<bundle.json>]
// 1. stageOf agrees with the shipped damageStage (packages/spec/src/destruction.ts, read from the working
//    tree when it has it, else from --ref, default origin/claude/dazzling-turing-xmvez6) over a grid of
//    health shares and flags.
// 2. stepTicks (the blast capture) advances the sim exactly n ticks, draws the renderer once per tick with
//    1/60 s, keeps the player's loop held when asked and releases it after, on a real sim of <bundle.json>.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stageOf, stepTicks } from "./wreck.mjs";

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
console.log(bad ? `${bad} check(s) failed` : "all checks passed");
process.exit(bad ? 1 : 0);
