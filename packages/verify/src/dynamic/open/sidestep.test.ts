/**
 * A vehicle boarded behind a row of posts (replay of a stored city game, seed 1234: a van taken in a lot
 * ringed by Low tiles; the route's straight line to the road crossed a post). Backing straight off and
 * driving at the same post again never gets past it: from the second reverse in a row the driver comes
 * forward to one side. Without the sidestep this scene ends with the van still behind the posts.
 */
import { describe, expect, it } from "vitest";
import { NO_INPUT, Tile, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim/game";
import type { Entity } from "@gen/sim/entity";
import { OpenBot } from "./bot";

describe("the driving bot gets past a row of posts across its line", () => {
  it("a van facing four posts with open ground either side is beyond them within twenty seconds", () => {
    const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    const world = buildWorld(spec, 1);
    const a = world.areas.open!;
    for (const d of a.open!.districts) d.traffic = d.peds = 0;
    // The longest axis-aligned street.
    const r = a.open!.roads;
    let best = { x: 0, y: 0, dx: 1, dy: 0, len: 0 };
    for (const e of r.edges) {
      if (e.kind !== "street" && e.kind !== "avenue") continue;
      const p = r.nodes[e.a]!;
      const q = r.nodes[e.b]!;
      if (Math.abs(q.x - p.x) > 0.01 && Math.abs(q.y - p.y) > 0.01) continue;
      const len = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      if (len > best.len) best = { x: p.x, y: p.y, dx: Math.sign(q.x - p.x), dy: Math.sign(q.y - p.y), len };
    }
    expect(best.len).toBeGreaterThan(30);
    const g = new Game({ spec, world, seed: 1, autostart: true });
    g.inject({ godMode: true });
    for (const e of g.state.entities as Entity[]) if (e.kind === "vehicle" || e.kind === "ped" || e.kind === "enemy") g.remove(e);
    g.compact();
    const px = -best.dy;
    const py = best.dx;
    const at = (along: number, side: number) => ({ x: Math.floor(best.x + best.dx * along + px * side), y: Math.floor(best.y + best.dy * along + py * side) });
    // Open ground 9 tiles to each side for the first 22 tiles, then four posts across the van's line 9 tiles ahead.
    for (let al = 2; al <= 22; al++) for (let s = -9; s <= 9; s++) g.grid.set(at(al, s).x, at(al, s).y, Tile.Empty);
    for (let s = -2; s <= 1; s++) g.grid.set(at(13, s).x, at(13, s).y, Tile.Low);
    g.player.x = best.x + best.dx * 4 + 0.5;
    g.player.y = best.y + best.dy * 4 + 0.5;
    const van = spec.vehicles!.find((v) => v.kind === "heavy")!;
    g.inject({ vehicle: van.id });
    const v = (g.state.entities as Entity[]).find((e) => e.kind === "vehicle" && e.ai.drv === "player")!;
    v.dir = Math.atan2(best.dy, best.dx);
    g.drainEvents();
    const bot = new OpenBot(g, spec, { seed: 1 });
    const tx = best.x + best.dx * 30;
    const ty = best.y + best.dy * 30;
    const along = () => (v.x - best.x) * best.dx + (v.y - best.y) * best.dy;
    let t = 0;
    for (; t < 20 * 60 && along() < 16; t++) {
      if (bot.driver.driveTo(tx, ty, 3, { mustDrive: true, stay: true }) === "walk") g.step(NO_INPUT);
    }
    expect(along(), `after ${(t / 60).toFixed(1)} s the van is at ${along().toFixed(1)} tiles along; the posts are at 13`).toBeGreaterThanOrEqual(16);
  }, 60_000);
});
