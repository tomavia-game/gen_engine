import { describe, expect, it } from "vitest";
import { parseSpec, Tile, type Area } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { OpenNav } from "./nav";
import { along, RoadMap } from "./roads";

describe("the route the bot follows on foot", () => {
  it("is not swapped for a longer one planned from where the bot stands, until the bot gives it up", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_sundered_vale);
    const world = buildWorld(spec, 1);
    const sim = createSim({ spec, world, seed: 1, autostart: true });
    const me = { x: 87.8, y: 86.3 };
    const host = { sim, tick: 0, me: () => me, hasAbility: () => false, canFight: () => false };
    const nav = new OpenNav(host, world.areas.open!);
    nav.hold = true;
    const anvil = { x: 180.5, y: 162.5 };
    const first = nav.routeTo(anvil.x, anvil.y)!;
    let trap = -1;
    for (let at = 10; at < first.length - 10 && trap < 0; at += 2) {
      const q = along(first.points, at);
      const fresh = nav.roads!.route(q.x, q.y, anvil.x, anvil.y, "foot");
      if (fresh && fresh.length > first.length - at + 20) trap = at;
    }
    expect(trap).toBeGreaterThan(0);
    Object.assign(me, along(first.points, trap));
    host.tick = 700;
    expect(nav.routeTo(anvil.x, anvil.y)).toBe(first);
    nav.release();
    host.tick = 1400;
    const fresh = nav.routeTo(anvil.x, anvil.y)!;
    expect(fresh).not.toBe(first);
    expect(fresh.length).toBeGreaterThan(first.length - trap + 20);

    const plain = new OpenNav(host, world.areas.open!);
    Object.assign(me, { x: 87.8, y: 86.3 });
    host.tick = 2000;
    const before = plain.routeTo(anvil.x, anvil.y)!;
    Object.assign(me, along(before.points, trap));
    host.tick = 2700;
    expect(plain.routeTo(anvil.x, anvil.y)).not.toBe(before);
  });

  it("does not plan a leg across water for a walker who cannot swim", () => {
    const tiles = new Uint8Array(1600);
    for (let y = 10; y < 30; y++) for (let x = 18; x < 22; x++) tiles[y * 40 + x] = Tile.Water;
    const area = { id: "open", w: 40, h: 40, tiles, exits: [], rooms: [], spawns: [] } as unknown as Area;
    const graph = {
      nodes: [{ x: 24, y: 20 }, { x: 35, y: 20 }, { x: 5, y: 20 }, { x: 5, y: 2 }, { x: 35, y: 2 }],
      edges: [
        { a: 0, b: 1, kind: "street", w: 2 },
        { a: 2, b: 3, kind: "street", w: 2 },
        { a: 3, b: 4, kind: "street", w: 2 },
        { a: 4, b: 1, kind: "street", w: 2 },
      ],
    } as unknown as ConstructorParameters<typeof RoadMap>[1];
    const roads = new RoadMap(area, graph);
    const wet = roads.route(15, 20, 35, 21, "foot")!;
    expect(wet.points.every((p) => p.y > 10)).toBe(true);
    roads.dry = true;
    const dry = roads.route(15, 20, 35, 21, "foot")!;
    expect(dry.points.some((p) => p.y < 5)).toBe(true);
  });

  it("is replaced by a plan that is no longer than what is left of it", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow);
    const world = buildWorld(spec, 1);
    const area = world.areas.open!;
    const sim = createSim({ spec, world, seed: 1, autostart: true });
    const pois = area.open!.pois;
    const from = pois[0]!;
    const to = [...pois].sort((p, q) => Math.hypot(q.x - from.x, q.y - from.y) - Math.hypot(p.x - from.x, p.y - from.y))[0]!;
    const me = { x: from.door?.x ?? from.x, y: from.door?.y ?? from.y };
    const host = { sim, tick: 0, me: () => me, hasAbility: () => false, canFight: () => false };
    const nav = new OpenNav(host, area);
    const first = nav.routeTo(to.x, to.y)!;
    Object.assign(me, along(first.points, first.length / 2));
    host.tick = 700;
    const second = nav.routeTo(to.x, to.y)!;
    expect(second).not.toBe(first);
    expect(second.length).toBeLessThanOrEqual(first.length / 2 + 6);
  });
});
