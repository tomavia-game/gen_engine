/**
 * A room that shuts its doors until its foes are down, with the stage's goal beyond a shut door and a foe that
 * will not come: the bot must go to that foe and finish it, not wait at the door. Guards fight only who comes
 * near their post; one that was wounded and walked back to it stays there. In a published city game's finale
 * (a dungeon tower of combat rooms, "reach the penthouse" after "defeat the guards") the bot stood at the shut
 * door nearest the goal, six tiles from such a guard, until the run was called a softlock: the guard was too far
 * for the bot's way-side fighting, and the bot gave up on it after eight seconds without a hit.
 *
 * Here: the city reference game with its tower's guards made post-holding guards of the lowest aggression, a
 * "reach the penthouse" stage added before the boss, and the bot dropped inside the combat room's door on the
 * penthouse side, out of both guards' reach: neither comes, and the door opens only when both are down.
 */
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
  // One combat room of two guards (the lowest difficulty), then the penthouse and the boss.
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
    // No money: the bot would otherwise go shopping first, and its walk to the other door starts the fight.
    sim.inject({ ...inj, items: { ...inj.items, chits: 0 }, area: "nightjar_tower", pos: { x: 14.5, y: 20.5 }, quests: { ...inj.quests, m6_finale: 1 } });
    sim.drainEvents();
    const quest = () => sim.state.quests.find((q) => q.id === "m6_finale")!;
    const bot = new OpenBot(sim, spec, { seed });
    bot.quest = "m6_finale";
    bot.director = missionDirector("m6_finale");
    bot.idle();
    // The scene: shut in a room of guards, with the stage's goal outside it.
    expect(sim.state.sealFoes?.length ?? 0).toBeGreaterThan(0);
    const room = world.areas.nightjar_tower!.rooms.find((r) => r.id === sim.state.roomId)!;
    const t = quest().target!;
    expect(t.x >= room.rect.x && t.x <= room.rect.x + room.rect.w && t.y >= room.rect.y && t.y <= room.rect.y + room.rect.h).toBe(false);
    // What a person is told there (#135, now in open worlds too): the room itself is the step, and the marker is
    // on a foe that keeps it shut, not on the goal beyond the shut door.
    expect(sim.state.guide?.instruction).toBe(SEALED_ROOM_LINE);
    expect(sim.state.sealFoes).toContain(sim.state.guide?.target?.entity);
    const run = bot.run(() => quest().stage >= 2, 60);
    expect(run.outcome, `${JSON.stringify(run.stuck)} seal ${JSON.stringify(sim.state.sealFoes ?? null)}`).toBe("done");
    // The doors are open: the guide is the mission's own step again.
    expect(sim.state.guide?.instruction ?? "").not.toBe(SEALED_ROOM_LINE);
  }, 60_000);

  // The other half of the same rule: going to those foes must not mean hugging one that cannot be hurt up close.
  // A shield-bearer blocks from the front, turns with the player and opens only after its charge, which it starts
  // from a distance. A first form of the fix hunted the room's foes with no giving up: in this stored game the bot
  // circled the last one, a riot officer, a tile away for a minute and the run was called a softlock, where the
  // bot before it had stepped away after eight seconds without a hit, been charged, and won.
  it("steps away from a foe it cannot hurt up close, so a shield-bearer charges and opens (stored neon courier city, seed 9153)", () => {
    const file = fileURLToPath(new URL("../../../../pipeline/smoke-results/flesh-c/a_neon_city_where_you_are_a_courier_who_climbs_r.json", import.meta.url));
    const j = JSON.parse(readFileSync(file, "utf8"));
    const spec = parseSpec(j.spec ?? j.bundle?.spec ?? j);
    const seed = 9153;
    const world = buildWorld(spec, seed);
    // The story in order on one simulation, as the playtest plays it: the state the bot reaches the tower in
    // (its health, what it carries) is what leaves the riot officer standing last.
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
