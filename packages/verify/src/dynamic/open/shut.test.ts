import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Sim } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim, SEALED_ROOM_LINE } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { OpenBot } from "./bot";
import { missionDirector } from "./director";
import { playMission, runOrder, type MissionRun } from "./playtest";
import { startInjection } from "./start";

function towerOfGuards(): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow) as GameSpec;
  for (const e of raw.enemies) if (e.id === "tower_guard") Object.assign(e, { archetype: "guard", aggression: 1 });
  const tower = raw.regions.find((r) => r.id === "nightjar_tower")!;
  tower.enemies = [{ enemy: "tower_guard", weight: 1 }];
  tower.difficulty = 1;
  tower.beats = [{ beat: "intro", ref: "" }, { beat: "combat_room", ref: "" }, { beat: "landmark", ref: "queen_office" }, { beat: "boss", ref: "" }];
  const finale = raw.quests.find((q) => q.id === "m6_finale")!;
  finale.stages.splice(1, 0, { text: "Reach the Penthouse", objective: { type: "reach", ref: "queen_office" } } as GameSpec["quests"][number]["stages"][number]);
  return parseSpec(raw);
}

describe("shut in a room with the goal beyond its door", () => {
  it("goes to the foes that keep it shut, even one standing at its post, and goes on", () => {
    const spec = towerOfGuards();
    const seed = 1;
    const world = buildWorld(spec, seed);
    const start = missionPlan(spec).missions.find((m) => m.quest === "m6_finale")!;
    const sim = createSim({ spec, world, seed, autostart: true });
    const inj = startInjection(spec, start);
    sim.inject({ ...inj, items: { ...inj.items, chits: 0 }, area: "nightjar_tower", pos: { x: 14.5, y: 20.5 }, quests: { ...inj.quests, m6_finale: 1 } });
    sim.drainEvents();
    const quest = () => sim.state.quests.find((q) => q.id === "m6_finale")!;
    const bot = new OpenBot(sim, spec, { seed });
    bot.quest = "m6_finale";
    bot.director = missionDirector("m6_finale");
    bot.idle();
    expect(sim.state.sealFoes?.length ?? 0).toBeGreaterThan(0);
    const room = world.areas.nightjar_tower!.rooms.find((r) => r.id === sim.state.roomId)!;
    const t = quest().target!;
    expect(t.x >= room.rect.x && t.x <= room.rect.x + room.rect.w && t.y >= room.rect.y && t.y <= room.rect.y + room.rect.h).toBe(false);
    expect(sim.state.guide?.instruction).toBe(SEALED_ROOM_LINE);
    expect(sim.state.sealFoes).toContain(sim.state.guide?.target?.entity);
    const run = bot.run(() => quest().stage >= 2, 60);
    expect(run.outcome, `${JSON.stringify(run.stuck)} seal ${JSON.stringify(sim.state.sealFoes ?? null)}`).toBe("done");
    expect(sim.state.guide?.instruction ?? "").not.toBe(SEALED_ROOM_LINE);
  }, 60_000);

  it("steps away from a foe it cannot hurt up close, so a shield-bearer charges and opens (stored neon courier city, seed 9153)", () => {
    const file = fileURLToPath(new URL("../../../../pipeline/smoke-results/flesh-c/a_neon_city_where_you_are_a_courier_who_climbs_r.json", import.meta.url));
    const j = JSON.parse(readFileSync(file, "utf8"));
    const spec = parseSpec(j.spec ?? j.bundle?.spec ?? j);
    const seed = 9153;
    const world = buildWorld(spec, seed);
    let from: Sim | undefined;
    let last: MissionRun | undefined;
    for (const m of runOrder(missionPlan(spec))) {
      if (m.kind !== "story" && m.kind !== "finale") continue;
      const { run, sim } = playMission(spec, world, seed, m, {}, from);
      expect(run.outcome, `${m.quest}: ${JSON.stringify(run.stuck)}`).toBe("done");
      from = sim;
      last = run;
    }
    expect(last).toBeDefined();
  }, 240_000);
});
