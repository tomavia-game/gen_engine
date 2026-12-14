/**
 * Issue #85 (Woolwind, "Tamsin's Bun Run"): a talk target far away streams in and out of the world as the bot
 * travels, so the guide's target gains and loses its entity and `guideGoal` flips between a `talk` goal and a
 * `go` goal. The bot walked every talk goal (feet) and rode every far go goal, so it dismounted and remounted
 * every second about 65 tiles out and the run timed out. Now a far talk target is ridden to like any far place,
 * and the bot gets down only within the distance it walks anyway.
 */
import { describe, expect, it } from "vitest";
import { OPEN, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim/game";
import type { Entity } from "@gen/sim/entity";
import { OpenBot } from "./bot";

describe("a far person to talk to is ridden to, not walked to (issue #85)", () => {
  it("with the target streaming in and out, the bot mounts once and gets down only near the person", () => {
    const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    const world = buildWorld(spec, 1);
    const a = world.areas.open!;
    for (const d of a.open!.districts) d.traffic = d.peds = 0;
    const g = new Game({ spec, world, seed: 1, autostart: true });
    g.inject({ godMode: true });
    for (const e of g.state.entities as Entity[]) if (e.kind === "vehicle" || e.kind === "ped" || e.kind === "enemy") g.remove(e);
    g.compact();
    g.drainEvents();
    // The person: the first character whose place lies 60 to 120 tiles from the start.
    const pois = a.open!.pois;
    const p0 = { x: g.player.x, y: g.player.y };
    const npc = spec.npcs.map((n) => ({ n, poi: pois.find((p) => p.id === n.at) }))
      .find(({ poi }) => poi && Math.hypot(poi.x - p0.x, poi.y - p0.y) > 60 && Math.hypot(poi.x - p0.x, poi.y - p0.y) < 120)!;
    expect(npc, "a person 60 to 120 tiles away").toBeDefined();
    const car = spec.vehicles!.find((v) => v.kind === "car") ?? spec.vehicles![0]!;
    g.inject({ vehicle: car.id });
    const bot = new OpenBot(g, spec, { seed: 1 });
    const tx = npc.poi!.x;
    const ty = npc.poi!.y;
    // What guideGoal returns as the person streams in and out beyond the live radius: a talk goal, then a plain go
    // goal, each half a second; within it they are always live, so the goal is a talk.
    const near = () => Math.hypot(g.player.x - tx, g.player.y - ty) < OPEN.activeRadius;
    bot.director = (b) => (near() || Math.floor(b.state.tick / 30) % 2 === 0
      ? { goal: { kind: "talk", area: "open", npc: npc.n.id, x: tx, y: ty, why: "guide: talk" }, label: "guide" }
      : { goal: { kind: "go", area: "open", x: tx, y: ty, r: 1.5, why: "guide: go" }, label: "guide" });
    let mounts = 0;
    let gotDownAt = -1;
    let was = bot.driving();
    const dist = () => Math.hypot(g.player.x - tx, g.player.y - ty);
    const res = bot.run(() => {
      const now = bot.driving();
      if (now && !was) mounts++;
      if (!now && was && gotDownAt < 0) gotDownAt = dist();
      was = now;
      return dist() < 6;
    }, 120);
    expect(res.outcome, res.stuck?.note).toBe("done");
    expect(mounts, "boardings after the first").toBe(0);
    // It gets down within the distance it would walk anyway (driveOver), not out at the edge of the stream.
    expect(gotDownAt, "the distance the bot first got down at").toBeLessThan(bot.opts.driveOver + 4);
  }, 120_000);
});
