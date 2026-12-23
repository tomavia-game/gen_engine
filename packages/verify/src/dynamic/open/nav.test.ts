import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { OpenNav } from "./nav";
import { along } from "./roads";

describe("the route the bot follows on foot", () => {
  it("is not swapped for a longer one planned from where the bot stands, until the bot gives it up", () => {
    const spec = parseSpec(OPEN_FIXTURES.open_sundered_vale);
    const world = buildWorld(spec, 1);
    const sim = createSim({ spec, world, seed: 1, autostart: true });
    const me = { x: 87.8, y: 86.3 };
    const host = { sim, tick: 0, me: () => me, hasAbility: () => false, canFight: () => false };
    const nav = new OpenNav(host, world.areas.open!);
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
