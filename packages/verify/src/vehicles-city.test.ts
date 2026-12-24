import { describe, expect, it } from "vitest";
import { NO_INPUT, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim";
import type { Entity } from "@gen/sim/entity";
import { onScreen } from "@gen/sim/open/core/index";
import {
  boxBlocked, enterVehicle, forwardSpeed, nearestEdge, nodePath, roadNet, statsOf, vdata,
} from "@gen/sim/open/vehicles/index";

const spec = (): GameSpec => {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
  s.rules = [];
  s.quests = [];
  s.text.intro = [];
  return s;
};

function game(seed: number): Game {
  const s = spec();
  const g = new Game({ spec: s, world: buildWorld(s, seed), seed, autostart: true });
  g.inject({ godMode: true });
  g.drainEvents();
  return g;
}

describe("vehicles on the generated city", () => {
  for (const seed of [1, 2, 3]) {
    it(`seed ${seed}: the drivable road net is one connected component and keeps most generated edges`, () => {
      const g = game(seed);
      const net = roadNet(g)!;
      const src = g.area.open!.roads;
      expect(net.edges.length).toBeGreaterThan(src.edges.length * 0.9);
      const land = ["street", "avenue", "path"] as const;
      const nodes = net.nodes.map((_, i) => i).filter((i) => net.adj[i]!.some((e) => land.includes(net.edges[e]!.kind as never)));
      expect(nodes.length).toBeGreaterThan(10);
      for (let k = 1; k < nodes.length; k += Math.max(1, Math.floor(nodes.length / 25))) {
        expect(nodePath(net, nodes[0]!, nodes[k]!, land), `node ${nodes[k]}`).not.toBeNull();
      }
    });

    it(`seed ${seed}: parked vehicles and boats can move where they stand; the start vehicle is owned`, () => {
      const g = game(seed);
      const a = g.area;
      const parked = a.spawns.filter((s) => s.kind === "vehicle");
      expect(parked.length).toBeGreaterThan(3);
      const start = parked.find((s) => s.ref === g.spec.open!.startVehicle && s.props?.owned);
      expect(start).toBeDefined();
      expect(vdata(g).dyn.filter((r) => r.key === "start").length).toBe(0);
      for (const sp of parked) {
        const st = statsOf(g, { ref: sp.ref } as Entity);
        if (st.kind === "boat") expect(boxBlocked(g, st, sp.x, sp.y), `generated at ${sp.ref} ${sp.uid} ${sp.x},${sp.y}`).toBe(false);
        g.inject({ pos: { x: sp.x, y: sp.y + 0.01 } });
        const v = (g.state.entities as Entity[]).find((e) => e.kind === "vehicle" && e.uid === sp.uid);
        expect(v, sp.uid).toBeDefined();
        expect(boxBlocked(g, st, v!.x, v!.y), `${sp.ref} ${sp.uid} at ${sp.x},${sp.y}`).toBe(false);
        expect(Math.hypot(v!.x - sp.x, v!.y - sp.y)).toBeLessThan(3);
      }
    });

    it(`seed ${seed}: every parked kind drives away along its road`, () => {
      const g = game(seed);
      const a = g.area;
      const seen = new Set<string>();
      for (const sp of a.spawns.filter((s) => s.kind === "vehicle")) {
        const kind = statsOf(g, { ref: sp.ref } as Entity).kind;
        if (seen.has(kind)) continue;
        seen.add(kind);
        g.player.x = sp.x;
        g.player.y = sp.y;
        g.inject({ pos: { x: sp.x, y: sp.y } });
        for (let i = 0; i < 20; i++) g.step(NO_INPUT);
        const v = (g.state.entities as Entity[]).find((e) => e.kind === "vehicle" && e.uid === sp.uid);
        expect(v, sp.uid).toBeDefined();
        expect(enterVehicle(g, v!, true)).toBe(true);
        const hp = v!.hp;
        const x0 = v!.x;
        const y0 = v!.y;
        const mx = Math.cos(v!.dir);
        const my = Math.sin(v!.dir);
        let top = 0;
        let firstCrash = Infinity;
        g.drainEvents();
        for (let i = 0; i < 90; i++) {
          g.step({ ...NO_INPUT, moveX: mx, moveY: my });
          top = Math.max(top, forwardSpeed(v!));
          if (g.drainEvents().some((e) => e.t === "crash" && e.id === v!.id)) firstCrash = Math.min(firstCrash, i / 60);
        }
        expect(Math.hypot(v!.x - x0, v!.y - y0), `${kind} moved`).toBeGreaterThan(2.5);
        expect(top).toBeGreaterThan(3);
        expect(firstCrash, `${kind} crashed straight away`).toBeGreaterThan(0.6);
        void hp;
        g.step({ ...NO_INPUT, buttons: 32 });
        for (let i = 0; i < 20; i++) g.step(NO_INPUT);
      }
      expect(seen.has("car")).toBe(true);
    });
  }

  it("traffic and pedestrians appear off screen and keep to roads and sidewalks", () => {
    const g = game(1);
    const net = roadNet(g)!;
    const seenCars = new Set<number>();
    const seenPeds = new Set<number>();
    let off = 0;
    let samples = 0;
    for (let i = 0; i < 60 * 40; i++) {
      g.step({ ...NO_INPUT, moveX: i % 1200 < 600 ? 0.4 : -0.4, moveY: 0 });
      g.drainEvents();
      for (const e of g.state.entities as Entity[]) {
        if (e.ai?.amb === "traffic" && !seenCars.has(e.id)) {
          seenCars.add(e.id);
          expect(onScreen(g, e.x, e.y)).toBe(false);
        }
        if (e.ai?.amb === "ped" && !seenPeds.has(e.id)) {
          seenPeds.add(e.id);
          expect(onScreen(g, e.x, e.y)).toBe(false);
        }
        if (e.ai?.amb === "traffic" && i % 30 === 0) {
          samples++;
          const ep = nearestEdge(net, e.x, e.y, 12);
          if (!ep || ep.d > ep.edge.w / 2 + 1.5) off++;
        }
      }
    }
    expect(seenCars.size).toBeGreaterThan(2);
    expect(seenPeds.size).toBeGreaterThan(2);
    expect(off / Math.max(1, samples)).toBeLessThan(0.05);
  });
});
