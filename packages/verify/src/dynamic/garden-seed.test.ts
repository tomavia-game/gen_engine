import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

describe("a hidden pickup nothing reveals (moonlit garden)", () => {
  it("is there to pick up in the Hedge Garden", () => {
    const file = path.join(__dirname, "../../../pipeline/smoke-results/a_peaceful_game_about_tending_a_moonlit_garden_w.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    const world = buildWorld(spec, 9153);
    const area = Object.values(world.areas).find((a) => a.spawns.some((s) => s.ref === "hedge_seed_pickup"))!;
    const sp = area.spawns.find((s) => s.ref === "hedge_seed_pickup")!;
    const sim = createSim({ spec, world, seed: 9153, autostart: true });
    sim.inject({ area: area.id });
    const here = sim.state.entities.filter((e) => e.kind === "pickup" && e.ref === "moonseed" && Math.abs(e.x - sp.x) < 0.01 && Math.abs(e.y - sp.y) < 0.01);
    expect(here.length).toBe(1);
  });
});
