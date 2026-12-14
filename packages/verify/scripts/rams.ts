/**
 * What repeated rams do, measured headless on a game's own vehicles and world.
 *
 *   pnpm --filter @gen/verify exec tsx scripts/rams.ts <bundle.json>
 *
 * A car is driven at top speed into a parked car half a width off centre and into a parked heavy
 * vehicle, again and again; each ram prints both vehicles' speed after the hit, how far each was
 * turned, the damage of that ram and the damage state reached. The tables are in
 * docs/feedback/streams/c-mechanics/rams.md.
 */
import { readFileSync } from "node:fs";
import { NO_INPUT, damageStage, parseSpec, type BuiltWorld } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim";
import type { Entity } from "@gen/sim/entity";
import { enterVehicle, forwardSpeed, spawnVehicle, speedOf, statsOf, wrecked } from "@gen/sim/open/vehicles/index";
const spec = parseSpec(JSON.parse(readFileSync(process.argv[2]!, "utf8")).spec);
const seed = spec.meta.seed ?? 1;
function world(): BuiltWorld { const w = buildWorld(spec, seed); const a = w.areas.open!; for (const d of a.open!.districts) d.traffic = d.peds = 0; a.spawns = []; for (const l of a.open!.chunkSpawns) l.length = 0; return w; }
const r = world().areas.open!.open!.roads;
let road = { x: 0, y: 0, dx: 1, dy: 0, len: 0 };
for (const e of r.edges) { if (e.kind !== "street" && e.kind !== "avenue") continue; const a = r.nodes[e.a]!, b = r.nodes[e.b]!; const dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > 0.01 && Math.abs(dy) > 0.01) continue; const len = Math.abs(dx) + Math.abs(dy); if (len > road.len) road = { x: a.x, y: a.y, dx: Math.sign(dx), dy: Math.sign(dy), len }; }
const DIR = Math.atan2(road.dy, road.dx);
const deg = (a: number) => Math.round((Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI);
function rams(mineRef: string, targetRef: string, side: number) {
  const g = new Game({ spec, world: world(), seed, autostart: true });
  g.inject({ godMode: true });
  for (const e of g.state.entities as Entity[]) if (e.kind === "vehicle" || e.kind === "ped" || e.kind === "enemy") g.remove(e);
  g.compact();
  const at = (al: number, s = 0) => ({ x: road.x + road.dx * al - road.dy * s, y: road.y + road.dy * al + road.dx * s });
  const p0 = at(4);
  const mine = spawnVehicle(g, mineRef, p0.x, p0.y, { dir: DIR })!;
  g.player.x = mine.x; g.player.y = mine.y;
  if (!g.has("hotwire")) g.inject({ abilities: ["hotwire"] } as never);
  enterVehicle(g, mine, true);
  const t0 = at(16, 0);
  const target = spawnVehicle(g, targetRef, t0.x, t0.y, { dir: DIR })!;
  const top = statsOf(g, mine).top;
  const out: string[] = [];
  for (let n = 1; n <= 8 && !wrecked(target) && target.alive && !target.gone; n++) {
    // Back off 8 tiles behind the target along the road, then drive at it at top speed.
    const b = { x: target.x - road.dx * 9, y: target.y - road.dy * 9 };
    mine.x = b.x - road.dy * side; mine.y = b.y + road.dx * side; mine.dir = DIR; mine.ai.spin = 0;
    mine.vx = Math.cos(mine.dir) * top; mine.vy = Math.sin(mine.dir) * top; target.vx = target.vy = 0; target.ai.spin = 0;
    g.player.x = mine.x; g.player.y = mine.y;
    const hp0 = mine.hp, thp0 = target.hp, d0 = mine.dir, td0 = target.dir;
    let hit = -1, after = 0, tAfter = 0;
    g.drainEvents();
    for (let i = 0; i < 120; i++) {
      g.step({ ...NO_INPUT, moveX: Math.cos(d0), moveY: Math.sin(d0) });
      if (hit < 0 && g.drainEvents().some((e) => e.t === "crash")) { hit = i; after = speedOf(mine); tAfter = speedOf(target); }
      if (hit >= 0 && i > hit + 45) break;
    }
    out.push(`| ${n} | ${top.toFixed(1)} → ${after.toFixed(1)} | ${deg(mine.dir - d0)} | ${Math.round(((hp0 - mine.hp) / mine.maxHp) * 100)}% (${damageStage(mine)}) | 0 → ${tAfter.toFixed(1)} | ${deg(target.dir - td0)} | ${Math.round(((thp0 - Math.max(0, target.hp)) / target.maxHp) * 100)}% (${damageStage(target)}) |`);
  }
  console.log(`\n${mineRef} (mass ${statsOf(g, mine).mass}) at top speed into a parked ${targetRef} (mass ${statsOf(g, target).mass}), ${side ? "half a car's width off centre" : "centred from behind"}:`);
  console.log("| Ram | Rammer speed, tiles/s | Rammer turned, degrees | Rammer damage this ram (state) | Target speed | Target turned, degrees | Target damage this ram (state) |\n|---|---|---|---|---|---|---|");
  console.log(out.join("\n"));
  // After the last ram: let it burn out and see what is left.
  for (let i = 0; i < 60 * 6; i++) g.step(NO_INPUT);
  console.log(`after six more seconds the ${targetRef} is: ${target.gone ? "gone" : wrecked(target) ? "a burnt wreck" : damageStage(target)}`);
  return { g, mine, target };
}
const ids = (spec.vehicles ?? []).map((v) => v.id);
const pick = (k: string) => (spec.vehicles ?? []).find((v) => v.kind === k)?.id;
const car = ids.includes("street_sedan") ? "street_sedan" : pick("car")!;
const bike = pick("bike")!;
rams(car, car, 0.7);
rams(car, pick("heavy")!, 0);
