/**
 * An exit shut by a `clear` gate (round C, Fox Fold c-pf-04): when the step is past that exit and the enemies
 * around it are still up, the guide says the way opens when they are defeated, instead of sending the player to
 * a shut exit ("Reach the Shredder Pit in Shred Hall. Take the north exit from Ink Study.").
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type InputFrame } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

const idle: InputFrame = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
const foxFold = (): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-16/data/paper-fox/bundle.json"), "utf8")) as { spec: unknown }).spec);

describe("a clear-gated exit in the guide (c-pf-04)", () => {
  it("at \"Reach the Shredder Pit\" with the Ink Study's foes up, the guide says the way opens when they are defeated", () => {
    const spec = foxFold();
    const q = spec.quests[0]!;
    const stage = q.stages.findIndex((s) => s.objective.type === "reach" && s.objective.ref === "shredder_pit");
    expect(stage).toBeGreaterThan(0);
    const world = buildWorld(spec, spec.meta.seed);
    const area = Object.entries(world.areas).find(([, a]) => a.regionId === "ink_study")![0];
    const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true });
    sim.inject({ godMode: true, area, quests: { [q.id]: stage } });
    for (let t = 0; t < 30; t++) sim.step(idle);
    const guide = sim.state.guide!;
    expect(guide.instruction).toBe("Defeat the enemies here.");
    expect(guide.reason).toBe("The way to Shred Hall opens when the enemies nearby are defeated.");
  });
});
