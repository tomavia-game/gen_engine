/**
 * Review B3: a top arena whose first fight beat is not the waves (beats combat_room, waves, boss) holds its boss
 * for the waves too. The room's entry must not wake it, and the last wave must not bring a second one.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

function pumpkinWatch(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

describe("a boss held for the waves behind another fight beat", () => {
  it("appears once, only after the last wave", () => {
    const spec = pumpkinWatch();
    const r = spec.regions[0]!;
    const wi = r.beats.findIndex((b) => b.beat === "waves");
    r.beats.splice(wi, 0, { beat: "combat_room", ref: "" });
    r.waves = { count: 2, seconds: 20 };
    spec.quests[0]!.stages = spec.quests[0]!.stages.filter((s) => s.objective.type !== "survive");
    const world = buildWorld(spec, spec.meta.seed);
    const area = world.areas[r.id]!;
    expect(area.spawns.filter((s) => s.kind === "boss").map((s) => !!s.dormant)).toEqual([true]);
    const room = area.rooms.find((x) => area.spawns.some((s) => s.kind === "boss" && s.room === x.id));
    expect(room?.beat).toBe("combat_room");
    const sim = createSim({ spec, world, seed: spec.meta.seed, autostart: true });
    sim.inject({ area: r.id, anchor: "waves", godMode: true });
    const bosses = () => sim.state.entities.filter((e) => e.kind === "boss").length;
    const idle = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
    let maxBefore = 0;
    let wavesDone = false;
    for (let t = 0; t < 60 * 200 && !wavesDone; t++) {
      sim.step(idle);
      if (t % 30 === 0) sim.inject({ clearEnemies: true });
      wavesDone = !sim.state.wave && t > 120 && bosses() > 0;
      if (!wavesDone) maxBefore = Math.max(maxBefore, bosses());
    }
    for (let t = 0; t < 120; t++) sim.step(idle);
    expect(maxBefore).toBe(0);
    expect(bosses()).toBe(1);
  }, 60_000);
});
