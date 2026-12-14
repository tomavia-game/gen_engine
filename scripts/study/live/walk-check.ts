// The live player's walking (nav.mjs: routeTop, stepAlong, axisKeys) against the real sim in Node, many
// times faster than the browser, to tell a clumsy script from a place a person could not get through.
//
//   node_modules/.bin/tsx scripts/study/live/walk-check.ts <bundle.json> <area> <x> <y> <to-x> <to-y> [--seed N] [--verbose] [--block x,y]
//
// Starts the player at (x, y) in <area> (god mode, enemies cleared), walks toward (to-x, to-y) in
// 10-tick slices exactly as play-live.mjs does, and prints whether it arrived, where it got blocked
// and the route it planned. Exit code 1 when it did not arrive.
import { readFileSync } from "node:fs";
import { buildWorld } from "../../../packages/worldgen/src/index.ts";
import { createSim } from "../../../packages/sim/src/index.ts";
import { routeTop, stepAlong, axisKeys } from "./nav.mjs";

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
sim.inject({ area, pos: { x: +sx, y: +sy }, godMode: true, clearEnemies: true });
sim.drainEvents();
// nav.mjs reads the player the way the page exposes it.
(globalThis as unknown as { document: unknown }).document = { querySelector: () => ({ __genPlayer: { state: sim.state, sim, builtWorld: world, spec } }) };
const P = () => sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
const to = { x: +tx, y: +ty };
let route: ({ x: number; y: number; partial?: boolean })[] | null = null;
let blocked = 0, last = { x: NaN, y: NaN }, blocks = 0;
const avoid: { cells: number[][]; ends: number[][] } = { cells: [], ends: [] };
// --block x,y: a cell made solid for the walker's first route only (a person standing in a doorway), so
// the re-route around it is exercised.
const bi = argv.indexOf("--block");
const blockCell = bi >= 0 ? argv[bi + 1]!.split(",").map(Number) : null;
let reroutes = 0;
for (let slice = 0; slice < 1200; slice++) {
  const p = { x: P().x, y: P().y };
  blocked = Math.hypot(p.x - last.x, p.y - last.y) < 0.04 ? blocked + 1 : 0;
  if (blocked === 1) blocks++;
  last = p;
  // The same re-route rule as act.mjs walk().
  if (blocked >= 6) {
    const end = route?.[route.length - 1];
    if (end?.partial && Math.hypot(end.x - p.x, end.y - p.y) < 1.5) avoid.ends.push([Math.floor(end.x), Math.floor(end.y)]);
    else for (const c of (route ?? []).slice(0, 2)) if (!c.partial && Math.hypot(c.x - to.x, c.y - to.y) > 1) avoid.cells.push([Math.floor(c.x), Math.floor(c.y)]);
    route = null;
    blocked = 0;
    reroutes++;
  }
  if (slice % 24 === 0 || !route) {
    const opts = { avoid: avoid.cells, skipEnds: avoid.ends };
    route = null;
    for (const m of [14, 48, 140]) if ((route = routeTop([p, to, m, 260000, opts]))) break;
    route ??= routeTop([p, to, 140, 260000, { ...opts, nearest: true }]);
    if (slice === 0) console.log(route ? `route: ${route.length} cells${route[route.length - 1]?.partial ? " (to the nearest reachable cell)" : ""}` : "no route: walking straight at it");
    route ??= [to];
  }
  const st = stepAlong(p, route, blocked);
  let k = axisKeys(st.dx, st.dy);
  // The made-up obstacle: walking into its cell does nothing until the walker has re-routed once.
  if (blockCell && reroutes === 0) {
    if (Math.floor(st.q.x) === blockCell[0] && Math.floor(st.q.y) === blockCell[1]) k = [];
  }
  const mx = (k.includes("KeyD") ? 1 : 0) - (k.includes("KeyA") ? 1 : 0), my = (k.includes("KeyS") ? 1 : 0) - (k.includes("KeyW") ? 1 : 0);
  for (let t = 0; t < 10; t++) {
    sim.step({ moveX: mx, moveY: my, aimX: 0, aimY: 0, buttons: 0 });
    sim.drainEvents();
  }
  if (verbose || blocked) console.log(`${blocked ? "blocked " : ""}slice ${slice} at ${p.x.toFixed(2)},${p.y.toFixed(2)} toward ${st.q.x},${st.q.y} keys ${k.join("+") || "-"}`);
  const n = P();
  if (sim.state.areaId !== area || Math.hypot(n.x - to.x, n.y - to.y) < 1.2) {
    console.log(`arrived after ${(((slice + 1) * 10) / 60).toFixed(1)} sim s${sim.state.areaId !== area ? ` (now in ${sim.state.areaId})` : ""}, blocked ${blocks} time(s), re-routed ${reroutes} time(s)`);
    process.exit(0);
  }
}
console.log(`did not arrive: at ${P().x.toFixed(2)},${P().y.toFixed(2)}, blocked ${blocks} time(s)`);
process.exit(1);
