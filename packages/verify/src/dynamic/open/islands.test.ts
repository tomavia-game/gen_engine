/**
 * The islands layout (`spec.open.layout: "islands"`, worldgen open/islands.ts) for
 * the bot and traffic: every district is its own island and bridges are the only
 * land between them, so road routes, the bot's driving and ambient traffic must
 * all use the bridges. Built from the city reference game with the layout set.
 */
import { describe, expect, it } from "vitest";
import { AMBIENT, NO_INPUT, Tile, districtAt, parseSpec, type Area, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { Game } from "@gen/sim/game";
import type { Entity } from "@gen/sim/entity";
import { kindBlocksAt, kindImpl } from "@gen/sim/open/vehicles/kinds";
import { buildWorld, unlockedDistricts } from "@gen/worldgen";
import { OpenBot } from "./bot";
import { RoadMap } from "./roads";

const spec: GameSpec = parseSpec({ ...OPEN_FIXTURES.open_saltmarrow!, open: { ...OPEN_FIXTURES.open_saltmarrow!.open!, layout: "islands" } });

/** The road node of a district furthest along the road from a point, among those a car can reach. */
function farNode(a: Area, roads: RoadMap, district: string, from: { x: number; y: number }) {
  let best: { x: number; y: number; len: number } | undefined;
  for (const n of roads.nodes) {
    if (districtAt(a, n.x, n.y) !== district) continue;
    const r = roads.route(from.x, from.y, n.x, n.y, "car");
    if (r && (!best || r.length > best.len)) best = { x: n.x, y: n.y, len: r.length };
  }
  return best;
}

describe("islands city: roads, the bot and traffic over the bridges", () => {
  for (const seed of [1, 2, 3]) {
    it(`seed ${seed}: a car route runs from home to every district the start opens, crossing onto its island`, () => {
      const a = buildWorld(spec, seed).areas.open!;
      const roads = new RoadMap(a);
      const st = a.anchors.start!;
      const home = districtAt(a, st.x, st.y);
      for (const d of unlockedDistricts(spec)) {
        if (d === home) continue;
        const n = farNode(a, roads, d, st);
        expect(n, `seed ${seed}: ${d} reachable by car`).toBeDefined();
        const r = roads.route(st.x, st.y, n!.x, n!.y, "car")!;
        const seen = new Set(r.points.map((p) => districtAt(a, p.x, p.y)));
        expect(seen.has(home) && seen.has(d), `seed ${seed}: ${[...seen].join(",")}`).toBe(true);
      }
    });
  }

  it("the bot drives from home to the far side of another island", () => {
    const seed = 1;
    const world = buildWorld(spec, seed);
    const a = world.areas.open!;
    const roads = new RoadMap(a);
    const st = a.anchors.start!;
    const home = districtAt(a, st.x, st.y);
    // The unlocked district whose far node is longest by road: the drive crosses at least one bridge.
    const far = [...unlockedDistricts(spec)].filter((d) => d !== home).map((d) => ({ d, n: farNode(a, roads, d, st)! })).sort((p, q) => q.n.len - p.n.len)[0]!;
    const sim = createSim({ spec, world, seed, autostart: true });
    sim.inject({ godMode: true });
    sim.drainEvents();
    const bot = new OpenBot(sim, spec, { seed, softlockSeconds: 240 });
    bot.director = () => ({ goal: { kind: "go", area: "open", x: far.n.x, y: far.n.y, r: 3, why: `drive to ${far.d}` }, label: "drive" });
    const visited = new Set<string>();
    let drove = false;
    const there = () => {
      const p = sim.state.entities.find((e) => e.kind === "player")!;
      visited.add(districtAt(a, p.x, p.y));
      if (bot.driving()) drove = true;
      return Math.hypot(p.x - far.n.x, p.y - far.n.y) <= 4;
    };
    const res = bot.run(there, 240);
    expect(res.outcome, `${far.d} ${far.n.len.toFixed(0)} tiles by road: ${res.stuck?.note ?? ""}`).toBe("done");
    expect(drove).toBe(true);
    expect(visited.has(home) && visited.has(far.d)).toBe(true);
  }, 120_000);

  it("ambient traffic keeps moving on the islands city", () => {
    const seed = 1;
    const world = buildWorld(spec, seed);
    const g = new Game({ spec, world, seed, autostart: true });
    g.inject({ godMode: true });
    const a = world.areas.open!;
    const busiest = a.open!.districts.slice().sort((x, y) => y.traffic - x.traffic)[0]!;
    const node = a.open!.roads.nodes.find((p) => districtAt(a, p.x, p.y) === busiest.regionId)!;
    g.player.x = node.x + 0.5;
    g.player.y = node.y + 0.5;
    let cars = 0, moving = 0, maxBlock = 0;
    const traffic = () => (g.state.entities as Entity[]).filter((e) => e.kind === "vehicle" && e.ai.amb === "traffic" && !e.gone);
    for (let s = 0; s < 120; s++) {
      for (let i = 0; i < 60; i++) {
        g.step(NO_INPUT);
        for (const v of traffic()) maxBlock = Math.max(maxBlock, v.ai.blockT ?? 0);
      }
      g.drainEvents();
      if (s < 30) continue;
      const amb = traffic();
      cars += amb.length;
      moving += amb.filter((v) => Math.hypot(v.vx, v.vy) > 0.5).length;
    }
    expect(cars / 90, "cars around the player").toBeGreaterThan(4);
    expect(moving / Math.max(1, cars)).toBeGreaterThanOrEqual(0.5);
    expect(maxBlock).toBeLessThanOrEqual(AMBIENT.giveUp + 0.1);
  }, 60_000);
});

describe("islands city: no vessel lands past a gate", () => {
  // Review M1: the channel is one body of water round every island, so a boat or hover vehicle in it reached
  // the shore of every sealed island. With the sim's own rules for each kind (and its live grid, where shut
  // gate doors are solid), nothing that floats or hovers gets from the channel onto a sealed island's land.
  for (const seed of [1, 2, 3, 4, 5]) {
    it(`seed ${seed}: from the channel by home, a boat and a hover vehicle reach only the districts the start opens`, () => {
      const world = buildWorld(spec, seed);
      const g = createSim({ spec, world, seed }) as Game;
      const a = g.area;
      const open = new Set(unlockedDistricts(spec));
      const st = a.anchors.start!;
      // The channel tile nearest home.
      let from = -1, bd = Infinity;
      for (let i = 0; i < a.w * a.h; i++) {
        if (g.grid.tiles[i] !== Tile.Water) continue;
        const d = Math.hypot((i % a.w) - st.x, Math.floor(i / a.w) - st.y);
        if (d < bd) (bd = d), (from = i);
      }
      expect(from).toBeGreaterThanOrEqual(0);
      // Gate doors stream in with their chunk and write Solid when they do; far ones are not live yet, so they
      // are taken as shut here, as the sim holds them once the vessel comes near.
      const shut = new Uint8Array(a.w * a.h);
      for (const o of a.spawns) {
        if (o.kind !== "object" || !o.props?.gate) continue;
        const w = Number(o.props.w ?? 1), h = Number(o.props.h ?? 1);
        for (let y = Math.floor(o.y - h / 2 + 0.01); y <= Math.floor(o.y + h / 2 - 0.01); y++)
          for (let x = Math.floor(o.x - w / 2 + 0.01); x <= Math.floor(o.x + w / 2 - 0.01); x++) shut[y * a.w + x] = 1;
      }
      for (const kind of ["boat", "hover"]) {
        const impl = kindImpl(kind);
        const seen = new Uint8Array(a.w * a.h);
        const stack = [from];
        seen[from] = 1;
        const landed = new Set<string>();
        while (stack.length) {
          const c = stack.pop()!;
          const x = c % a.w, y = (c - x) / a.w;
          if (g.grid.tiles[c] === Tile.Empty) landed.add(districtAt(a, x + 0.5, y + 0.5));
          for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
            if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
            const j = ny * a.w + nx;
            if (seen[j] || shut[j] || kindBlocksAt(impl, g.grid.tiles[j]!, a, nx, ny)) continue;
            seen[j] = 1;
            stack.push(j);
          }
        }
        expect([...landed].filter((d) => !open.has(d)), `seed ${seed} ${kind}`).toEqual([]);
      }
    });
  }
});
