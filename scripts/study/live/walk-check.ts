// The live player's walking (nav.mjs: routeTop, stepAlong, axisKeys) against the real sim in Node, many
// times faster than the browser, to tell a clumsy script from a place a person could not get through.
//
//   node_modules/.bin/tsx scripts/study/live/walk-check.ts <bundle.json> <area> <x> <y> <to-x> <to-y> [--seed N] [--verbose] [--block x,y] [--state FILE]
//
// Starts the player at (x, y) in <area> (god mode, enemies cleared), walks toward (to-x, to-y) in
// 10-tick slices exactly as play-live.mjs does, and prints whether it arrived, where it got blocked
// and the route it planned. Exit code 1 when it did not arrive.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../packages/sim/src/index.ts";
import { routeTop, roadRoute, axisKeys } from "./nav.mjs";
import { Walker } from "./walker.mjs";

const argv = process.argv.slice(2);
const [bundle, area, sx, sy, tx, ty] = argv;
if (!ty) {
  console.error("usage: walk-check.ts <bundle.json> <area> <x> <y> <to-x> <to-y> [--seed N] [--verbose]");
  process.exit(2);
}
const si = argv.indexOf("--seed");
const verbose = argv.includes("--verbose");
const b = JSON.parse(readFileSync(bundle, "utf8"));
const spec = b.spec ?? b;
const seed = si >= 0 ? Number(argv[si + 1]) : spec.meta.seed;
const world = buildWorld(spec, seed);
const sim = createSim({ spec, world, seed, autostart: true, balance: b.balance });
// --state FILE: start from a saved state (botplay's gen-study-state/1 files: the sim's own save), then put
// the player at (x, y), so doors, seals and world edits are as they were in that run.
const sti = argv.indexOf("--state");
if (sti >= 0) sim.load(JSON.parse(readFileSync(argv[sti + 1]!, "utf8")).sim);
sim.inject({ area, pos: { x: +sx, y: +sy }, godMode: true, clearEnemies: true });
sim.drainEvents();
// nav.mjs reads the player the way the page exposes it.
(globalThis as unknown as { document: unknown }).document = { querySelector: () => ({ __genPlayer: { state: sim.state, sim, builtWorld: world, spec } }) };
const P = () => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
const to = { x: +tx, y: +ty };
let last = { x: NaN, y: NaN }, blocks = 0, reroutes = 0, backoffs = 0, announced = false;
// --block x,y: a cell made solid for the walker's first route only (a person standing in a doorway), so
// the re-route around it is exercised.
const bi = argv.indexOf("--block");
const blockCell = bi >= 0 ? argv[bi + 1]!.split(",").map(Number) : null;
const pi = argv.indexOf("--pin");
const pinSlices = pi >= 0 ? Number(argv[pi + 1]) : 0;
// The live player's own walker (walker.mjs), with the same route and road searches.
const walker = new Walker(
  async (a: unknown[]) => routeTop(a as never),
  world.areas[area]!.open ? async (a: unknown[]) => roadRoute(a as never) : null,
  (r: { kind: string }) => {
    if (r.kind === "reroute") reroutes++;
    if (r.kind === "backoff") backoffs++;
  },
);
for (let slice = 0; slice < 1200; slice++) {
  const p = { x: P().x, y: P().y, tick: sim.state.tick };
  if (Math.hypot(p.x - last.x, p.y - last.y) < 0.04 && slice > 0) blocks++;
  last = p;
  const st = await walker.next(p, to, area);
  if (!announced) {
    announced = true;
    console.log(`route: ${walker.route?.length ?? 0} points (${walker.via})`);
  }
  let k = axisKeys(st.dx, st.dy);
  // --pin N: for the first N slices the player cannot move at all (a companion and a wall at the start,
  // as in Rain Courier's stitched pass).
  if (slice < pinSlices) k = [];
  // The made-up obstacle: walking into its cell does nothing until the walker has re-routed once.
  if (blockCell && reroutes + backoffs === 0) {
    if (Math.floor(st.q.x) === blockCell[0] && Math.floor(st.q.y) === blockCell[1]) k = [];
  }
  const mx = (k.includes("KeyD") ? 1 : 0) - (k.includes("KeyA") ? 1 : 0), my = (k.includes("KeyS") ? 1 : 0) - (k.includes("KeyW") ? 1 : 0);
  for (let t = 0; t < 10; t++) {
    sim.step({ moveX: mx, moveY: my, aimX: 0, aimY: 0, buttons: 0 });
    sim.drainEvents();
  }
  if (verbose) console.log(`slice ${slice} at ${p.x.toFixed(2)},${p.y.toFixed(2)} toward ${st.q.x},${st.q.y} keys ${k.join("+") || "-"}`);
  const n = P();
  // Into another area: arrived when the marker is that area's way in (an exit), else walked through a
  // door by mistake (a failure: a person would not have meant to).
  if (sim.state.areaId !== area && !world.areas[area]!.exits.some((e) => Math.hypot(e.rect.x + e.rect.w / 2 - to.x, e.rect.y + e.rect.h / 2 - to.y) < 2)) {
    console.log(`did not arrive: walked into ${sim.state.areaId} by mistake after ${(((slice + 1) * 10) / 60).toFixed(1)} sim s`);
    process.exit(1);
  }
  if (sim.state.areaId !== area || Math.hypot(n.x - to.x, n.y - to.y) < 1.2) {
    console.log(`arrived after ${(((slice + 1) * 10) / 60).toFixed(1)} sim s${sim.state.areaId !== area ? ` (now in ${sim.state.areaId})` : ""}, blocked ${blocks} slice(s), re-routed ${reroutes} time(s), backed off ${backoffs} time(s)`);
    process.exit(0);
  }
}
console.log(`did not arrive: at ${P().x.toFixed(2)},${P().y.toFixed(2)}, blocked ${blocks} time(s)`);
process.exit(1);
