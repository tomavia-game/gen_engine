import { describe, expect, it } from "vitest";
import { Flag } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { fixture } from "../testkit";
import { Bot } from "./bot";
import type { SideNav } from "./nav-side";

describe("a loose moving platform level with the floor", () => {
  it("the bot knows it stands on the floor while the platform slides under its feet", () => {
    const raw = fixture("side_emberwake");
    raw.objects.push({ ...raw.objects[0]!, id: "ob_lift", type: "moving_platform", name: "Lift", region: "pinewood", at: "", item: "", flag: "", text: "", hidden: false, gate: undefined });
    const st = runStatic(raw, {});
    const world = buildWorld(st.spec, 1);
    const spawn = world.areas.pinewood!.spawns.find((s) => s.ref === "ob_lift")!;
    expect(spawn.props?.path).toBeUndefined();
    const sim = createSim({ spec: st.spec, world, seed: 1, autostart: true });
    sim.inject({ area: "pinewood", pos: { x: spawn.x + 2, y: spawn.y }, godMode: true, clearEnemies: true });
    const bot = new Bot(sim, st.spec, { seed: 1 });
    (bot as unknown as { enterArea(): void }).enterArea();
    const nav = bot.nav as SideNav;
    nav.refresh();
    const seen = new Set<number>();
    let over = 0;
    for (let i = 0; i < 480; i++) {
      sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
      (bot as unknown as { meCache: null }).meCache = null;
      const me = bot.me();
      if (!(me.flags & Flag.Grounded) || Math.abs(me.y - spawn.y) > 0.06) continue;
      const lift = sim.state.entities.find((e) => e.ref === "ob_lift")!;
      if (Math.abs(me.x - lift.x) < lift.w / 2) over++;
      seen.add(nav.current());
    }
    expect(over).toBeGreaterThan(60);
    expect(seen.size).toBe(1);
  });
});
