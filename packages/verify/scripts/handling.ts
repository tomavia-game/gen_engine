/**
 * How a game's vehicles handle, measured headless with scripted input.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/handling.ts <fixture name | bundle.json> [seed] [--json]
 *
 * Builds the game's own world (the bundle's seed unless one is given), finds its
 * longest straight road, and for every land vehicle of the spec drives it there:
 * time to half and to nine tenths of top speed, coasting and braking distances, a
 * right-angle corner at full speed, a head-on crash into a wall and into a parked
 * twin, and the sequence from fatal damage to the blast and what is left afterwards.
 * Ambient traffic and pedestrians are switched off so the numbers are the vehicle's.
 * The table is the before and after record of docs/feedback/streams/c-mechanics.md.
 */
import { readFileSync } from "node:fs";
import { Button, Flag, NO_INPUT, parseSpec, type BuiltWorld, type GameSpec, type SimEvent } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim";
import type { Entity } from "@gen/sim/entity";
import { damageVehicle, enterVehicle, forwardSpeed, spawnVehicle, speedOf, statsOf, boxBlocked } from "@gen/sim/open/vehicles/index";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const [name = "open_saltmarrow", seedArg] = args;
const asJson = process.argv.includes("--json");
const raw = name.endsWith(".json") ? ((j) => j.spec ?? j.bundle?.spec ?? j)(JSON.parse(readFileSync(name, "utf8"))) : OPEN_FIXTURES[name];
const spec: GameSpec = parseSpec(raw);
const seed = seedArg ? Number(seedArg) : (spec.meta.seed ?? 1);

function quietWorld(): BuiltWorld {
  const w = buildWorld(spec, seed);
  const a = w.areas.open!;
  for (const d of a.open!.districts) d.traffic = d.peds = 0;
  a.spawns = [];
  for (const l of a.open!.chunkSpawns) l.length = 0;
  return w;
}

/** The longest axis-aligned street or avenue: start point, unit direction, length. */
function straight(w: BuiltWorld): { x: number; y: number; dx: number; dy: number; len: number } {
  const r = w.areas.open!.open!.roads;
  let best = { x: 0, y: 0, dx: 1, dy: 0, len: 0 };
  for (const e of r.edges) {
    if (e.kind !== "street" && e.kind !== "avenue") continue;
    const a = r.nodes[e.a]!;
    const b = r.nodes[e.b]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) > 0.01 && Math.abs(dy) > 0.01) continue;
    const len = Math.abs(dx) + Math.abs(dy);
    if (len > best.len) best = { x: a.x, y: a.y, dx: Math.sign(dx), dy: Math.sign(dy), len };
  }
  return best;
}

function game(): Game {
  const g = new Game({ spec, world: quietWorld(), seed, autostart: true });
  g.inject({ godMode: true });
  for (const e of g.state.entities as Entity[]) if (e.kind === "vehicle" || e.kind === "ped" || e.kind === "enemy") g.remove(e);
  g.compact();
  g.drainEvents();
  return g;
}

const road = straight(quietWorld());
const DIR = Math.atan2(road.dy, road.dx);

function ride(g: Game, ref: string, at: number): Entity {
  const v = spawnVehicle(g, ref, road.x + road.dx * at, road.y + road.dy * at, { dir: DIR })!;
  g.player.x = v.x;
  g.player.y = v.y;
  if (!g.has("hotwire")) g.inject({ abilities: ["hotwire"] } as never);
  enterVehicle(g, v, true);
  return v;
}

const step = (g: Game, mx: number, my: number, buttons = 0) => g.step({ ...NO_INPUT, moveX: mx, moveY: my, buttons });
const r2 = (n: number) => Math.round(n * 100) / 100;

interface Row {
  vehicle: string;
  kind: string;
  top: number;
  t50: number;
  t90: number;
  t99: number;
  coastDist: number;
  coastTime: number;
  brakeDist: number;
  handbrakeDist: number;
  /** Right-angle corner from top speed: seconds until the heading is within 10 degrees, lowest speed on the way, how far it ran wide. */
  cornerTime: number;
  cornerMinSpeed: number;
  cornerWide: number;
  /** Steady turning circle radius holding the stick 60 degrees off the nose at full throttle. */
  circleR: number;
  /** Head-on into a wall at top speed: share of hit points lost, speed just after. */
  wallDmgPct: number;
  wallSpeedAfter: number;
  /** A 30 degree glance along a wall at top speed with the stick held: share of speed kept a third of a second after the contact, hit points lost, heading change in degrees. */
  glanceKept: number;
  glanceDmgPct: number;
  glanceTurn: number;
  /** Head-on into a parked twin at top speed. */
  twinDmgPct: number;
  twinPushed: number;
  /** Seconds from fatal damage to the blast; what remains two seconds later. */
  fuse: number;
  after: string;
  events: string;
}

/** At top speed along the road at once: a street is too short to measure a stop after a real run-up. */
function upToSpeed(g: Game, v: Entity, top: number): void {
  v.vx = road.dx * top;
  v.vy = road.dy * top;
  step(g, road.dx, road.dy);
}

function measure(ref: string): Row | null {
  let g = game();
  let v = ride(g, ref, 6);
  const st = statsOf(g, v);
  if (st.impl.blocks === undefined || boxBlocked(g, st, v.x, v.y)) return null;
  const top = st.top;
  // Acceleration.
  let t50 = -1;
  let t90 = -1;
  let t99 = -1;
  for (let i = 0; i < 60 * 15 && t99 < 0; i++) {
    step(g, road.dx, road.dy);
    const s = forwardSpeed(v);
    if (t50 < 0 && s >= top * 0.5) t50 = (i + 1) / 60;
    if (t90 < 0 && s >= top * 0.9) t90 = (i + 1) / 60;
    if (t99 < 0 && s >= top * 0.99) t99 = (i + 1) / 60;
  }
  // Stopping: coast, footbrake (stick straight back), handbrake.
  const stop = (mx: number, my: number, b: number) => {
    g = game();
    v = ride(g, ref, 3);
    upToSpeed(g, v, top);
    const x0 = v.x;
    const y0 = v.y;
    let i = 0;
    for (; i < 60 * 30 && speedOf(v) > 0.3; i++) step(g, mx, my, b);
    return { d: Math.abs(v.x - x0) + Math.abs(v.y - y0), t: i / 60 };
  };
  const coast = stop(0, 0, 0);
  const brake = stop(-road.dx, -road.dy, 0);
  const hand = stop(0, 0, Button.Dash);
  // Corner: at top speed push the stick 90 degrees to the right of travel, on an open stretch (collisions with the kerb included, as a player meets them).
  g = game();
  v = ride(g, ref, 6);
  upToSpeed(g, v, top);
  const px = -road.dy;
  const py = road.dx;
  const want = Math.atan2(py, px);
  const cx = v.x;
  const cy = v.y;
  let cornerTime = -1;
  let low = Infinity;
  let wide = 0;
  for (let i = 0; i < 180; i++) {
    step(g, px, py);
    low = Math.min(low, speedOf(v));
    const dd = Math.abs(Math.atan2(Math.sin(v.dir - want), Math.cos(v.dir - want)));
    if (cornerTime < 0 && dd < (10 * Math.PI) / 180) cornerTime = (i + 1) / 60;
    wide = Math.max(wide, (v.x - cx) * road.dx + (v.y - cy) * road.dy);
  }
  // Turning circle: free of walls is not guaranteed on a street, so integrate the model's own yaw rate at full throttle instead.
  g = game();
  v = ride(g, ref, 6);
  upToSpeed(g, v, top);
  let yaw = 0;
  let sp = 0;
  let n = 0;
  for (let i = 0; i < 90; i++) {
    const h0 = v.dir;
    const a = v.dir + 1.05;
    step(g, Math.cos(a), Math.sin(a));
    if (v.hits) break;
    if (i >= 30) {
      yaw += Math.abs(Math.atan2(Math.sin(v.dir - h0), Math.cos(v.dir - h0))) * 60;
      sp += speedOf(v);
      n++;
    }
  }
  const circleR = n ? sp / n / Math.max(1e-6, yaw / n) : -1;
  // Head-on into a wall: find the first blocking tile to the side of the road and drive straight at it.
  const wall = (angleDeg: number) => {
    g = game();
    g.inject({ godMode: true });
    v = ride(g, ref, Math.min(60, road.len / 2));
    // Walk sideways from the road until blocked.
    let d = 0;
    while (d < 40 && !boxBlocked(g, st, v.x + px * d, v.y + py * d)) d += 0.25;
    if (d >= 40) return null;
    // Start far enough back along the approach line to be at speed: put the vehicle on the road and aim at the wall point.
    const hitX = v.x + px * d;
    const hitY = v.y + py * d;
    const a = (angleDeg * Math.PI) / 180;
    // Approach direction: toward the wall, rotated so the contact angle with the wall is `angleDeg` (90 = square on).
    const ax = px * Math.sin(a) + road.dx * Math.cos(a);
    const ay = py * Math.sin(a) + road.dy * Math.cos(a);
    // Teleport to speed just short of the wall: set the velocity directly (a street is too narrow to build top speed across it).
    const back = 1.2;
    v.x = hitX - px * (0.3 + back * Math.sin(a)) - road.dx * back * Math.cos(a);
    v.y = hitY - py * (0.3 + back * Math.sin(a)) - road.dy * back * Math.cos(a);
    while (boxBlocked(g, st, v.x, v.y)) (v.x -= px * 0.1), (v.y -= py * 0.1);
    v.dir = Math.atan2(ay, ax);
    v.vx = ax * top;
    v.vy = ay * top;
    g.player.x = v.x;
    g.player.y = v.y;
    const hp0 = v.hp;
    const h0 = v.dir;
    let after = -1;
    let kept = -1;
    let turn = 0;
    let since = -1;
    // The glance is read a third of a second after the first contact: later the car may meet the next building along the kerb.
    for (let i = 0; i < 90 && kept < 0; i++) {
      step(g, ax, ay);
      if (after < 0 && v.hits) (after = speedOf(v)), (since = 0);
      else if (since >= 0 && ++since >= 20) {
        kept = speedOf(v) / top;
        turn = (Math.abs(Math.atan2(Math.sin(v.dir - h0), Math.cos(v.dir - h0))) * 180) / Math.PI;
      }
    }
    return { dmg: ((hp0 - v.hp) / v.maxHp) * 100, after, kept, turn };
  };
  const head = wall(90);
  const glance = wall(30);
  // Head-on into a parked twin.
  g = game();
  v = ride(g, ref, 6);
  const twin = spawnVehicle(g, ref, v.x + road.dx * 10, v.y + road.dy * 10, { dir: DIR })!;
  const tx0 = twin.x;
  const ty0 = twin.y;
  const hp0 = v.hp;
  upToSpeed(g, v, top);
  for (let i = 0; i < 60 * 3; i++) {
    step(g, road.dx, road.dy);
    if (Math.abs(twin.x - tx0) + Math.abs(twin.y - ty0) > 0.05) {
      for (let k = 0; k < 20; k++) step(g, 0, 0);
      break;
    }
  }
  const twinDmg = ((hp0 - v.hp) / v.maxHp) * 100;
  const twinPushed = Math.abs(twin.x - tx0) + Math.abs(twin.y - ty0);
  // Fatal damage to blast.
  g = game();
  g.inject({ godMode: true });
  v = ride(g, ref, 6);
  const other = spawnVehicle(g, ref, v.x + road.dx * 30, v.y + road.dy * 30, { dir: DIR })!;
  g.drainEvents();
  damageVehicle(g, other, 99999, 0);
  const id = other.id;
  let fuse = -1;
  const seen: string[] = [];
  const note = (e: SimEvent) => {
    const k = e.t === "vehicle" ? `vehicle:${e.state}` : e.t === "destruct" ? `destruct:${e.stage}` : e.t;
    if ((e.t === "vehicle" || e.t === "explosion" || e.t === "destruct" || e.t === "death") && !seen.includes(k)) seen.push(k);
  };
  for (let i = 0; i < 60 * 12; i++) {
    step(g, 0, 0);
    for (const e of g.drainEvents()) {
      note(e);
      if (e.t === "explosion" && fuse < 0) fuse = (i + 1) / 60;
    }
    if (fuse >= 0 && i > (fuse + 2) * 60) break;
  }
  const left = (g.state.entities as Entity[]).find((e) => e.id === id && !e.gone);
  const after = !left ? "nothing (entity removed)" : left.flags & Flag.Wrecked ? "burnt wreck (solid)" : `entity anim ${left.anim}${left.flags & Flag.Wrecking ? " burning" : ""}`;
  return {
    vehicle: ref, kind: st.kind, top: r2(top), t50: r2(t50), t90: r2(t90), t99: r2(t99),
    coastDist: r2(coast.d), coastTime: r2(coast.t), brakeDist: r2(brake.d), handbrakeDist: r2(hand.d),
    cornerTime: r2(cornerTime), cornerMinSpeed: r2(low), cornerWide: r2(wide), circleR: r2(circleR),
    wallDmgPct: r2(head?.dmg ?? -1), wallSpeedAfter: r2(head?.after ?? -1),
    glanceKept: r2(glance?.kept ?? -1), glanceDmgPct: r2(glance?.dmg ?? -1), glanceTurn: r2(glance?.turn ?? -1),
    twinDmgPct: r2(twinDmg), twinPushed: r2(twinPushed), fuse: r2(fuse), after, events: seen.join(" "),
  };
}

const rows: Row[] = [];
for (const v of spec.vehicles ?? []) {
  if (v.kind === "boat") continue;
  const r = measure(v.id);
  if (r) rows.push(r);
}
if (asJson) console.log(JSON.stringify({ game: spec.meta.title, seed, road: road.len, rows }, null, 1));
else {
  console.log(`${spec.meta.title} seed ${seed}: straight road of ${road.len} tiles. Speeds in tiles/s, distances in tiles, times in seconds.`);
  const cols = Object.keys(rows[0] ?? {}) as (keyof Row)[];
  console.log(`| ${cols.join(" | ")} |`);
  console.log(`|${cols.map(() => "---").join("|")}|`);
  for (const r of rows) console.log(`| ${cols.map((c) => r[c]).join(" | ")} |`);
}
