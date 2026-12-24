import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GEN_SHUT_ROOMS, SIM_BOSS_ROOM, parseSpec, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { Bot } from "./bot";
import { playthrough } from "./playtest";
import { planHints } from "./shared";

function hollowOrbit(seed: number, gen: number | undefined, sim: number | undefined, edit: (spec: GameSpec) => void = () => {}) {
  const file = new URL(`../../../../docs/study/2026-12-23/data/derelict-nine/repro/specs/base-s${seed > 4 ? 1 : seed}.json`, import.meta.url);
  const raw = parseSpec(JSON.parse(readFileSync(file, "utf8")).spec);
  if (gen) raw.meta.gen = gen;
  if (sim) raw.meta.sim = sim;
  raw.meta.seed = seed;
  edit(raw);
  const st = runStatic(raw, {});
  return { spec: st.spec, world: buildWorld(st.spec, seed), hints: planHints({ static: st }) };
}

describe("a sealed room in side view", () => {
  it("the bot knows it is shut in when the room has no door of its own, as in a stored hub", () => {
    const { spec, world } = hollowOrbit(3, undefined, undefined);
    let tried = 0;
    for (const area of Object.values(world.areas).filter((a) => a.layout === "side_hub")) {
      for (const room of area.rooms.filter((r) => r.seal && r.beat === "ambush")) {
        const sim = createSim({ spec, world, seed: 3, autostart: true });
        sim.inject({ area: area.id, pos: { x: room.rect.x + room.rect.w / 2, y: room.rect.y + room.rect.h }, godMode: true });
        const bot = new Bot(sim, spec, { seed: 3 });
        (bot as unknown as { enterArea(): void }).enterArea();
        for (let i = 0; i < 60; i++) sim.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
        if (!sim.state.sealFoes?.length) continue;
        tried++;
        expect((bot as unknown as { sealedIn(): boolean }).sealedIn(), `${area.id} ${room.id}`).toBe(true);
      }
    }
    expect(tried).toBeGreaterThan(0);
  });

  for (const seed of [1, 2, 3, 4]) {
    it(`Hollow Orbit rebuilt as a new game, world seed ${seed}: the mid bot gets from the start to the last region`, () => {
      const { spec, world, hints } = hollowOrbit(seed, GEN_SHUT_ROOMS, SIM_BOSS_ROOM);
      const { run } = playthrough(spec, world, { seed, skill: "mid", hints });
      expect(run.result.regionsVisited, JSON.stringify(run.result.stuck)).toContain("reactor_core");
    }, 180_000);
  }
});

describe("Hollow Orbit rebuilt as a new game: ways the mid bot gave up on", () => {
  it("climbs a ladder two floors high (world seed 7920)", () => {
    const { spec, world, hints } = hollowOrbit(7920, GEN_SHUT_ROOMS, SIM_BOSS_ROOM);
    const { run } = playthrough(spec, world, { seed: 7920, skill: "mid", hints, maxSeconds: 200 });
    expect(run.result.regionsVisited, JSON.stringify(run.result.stuck)).toContain("hydro_bay");
  }, 180_000);

  it("jumps at a foe that hangs over the ledge and keeps the room shut (world seed 7920)", () => {
    const { spec, world, hints } = hollowOrbit(7920, GEN_SHUT_ROOMS, SIM_BOSS_ROOM);
    const { run } = playthrough(spec, world, { seed: 7920, skill: "mid", hints });
    expect(run.result.regionsVisited, JSON.stringify(run.result.stuck)).toContain("med_lab");
  }, 180_000);

  it("presses the switch that opens the way to a foe it hunts in the same region", () => {
    const { spec, world, hints } = hollowOrbit(1, GEN_SHUT_ROOMS, SIM_BOSS_ROOM, (s) => {
      const main = s.quests.find((q) => q.main)!;
      const last = main.stages.at(-1)!;
      main.stages.splice(-1, 0, { ...structuredClone(last), text: "Defeat a Bloom Brute", objective: { ...last.objective, type: "defeat", ref: "bloom_brute", n: 1 } });
    });
    const { run } = playthrough(spec, world, { seed: 1, skill: "mid", hints });
    expect(run.result.regionsVisited, JSON.stringify(run.result.stuck)).toContain("reactor_core");
  }, 180_000);
});
