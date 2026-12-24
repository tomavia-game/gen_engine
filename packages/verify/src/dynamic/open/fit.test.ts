import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_PATH_WIDTH, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { createSim } from "@gen/sim";
import { missionPlan } from "../../open/plan";
import type { OpenBot } from "./bot";
import { Driver } from "./drive";
import { fitRoute } from "./fit";
import { playMission, runOrder } from "./playtest";

const file = path.resolve(__dirname, "../../../../../docs/study/2026-12-23/bundles/savanna-lens.json");

function safari(ride: string, gen?: number): GameSpec {
  const s = (JSON.parse(readFileSync(file, "utf8")) as { spec: GameSpec }).spec;
  if (gen) s.meta.gen = gen;
  const eagle = s.quests.find((q) => q.id === "crowned_eagle")!;
  eagle.stages = [{ text: "Drive to Eagle Ledge on the Red Cliffs", objective: { type: "drive", ref: "", to: "eagle_ledge", n: 1 }, then: [], begin: [] }] as never;
  for (const id of ["owls_at_night_camp", "the_trackers_rope", "crowned_eagle"]) {
    const st = s.quests.find((q) => q.id === id)!.stages.find((x) => x.objective.type === "drive")!;
    st.begin = [...(st.begin ?? []), { do: "give_vehicle", ref: ride, n: 1, at: "", text: "" }] as never;
  }
  return parseSpec(s);
}

function play(spec: GameSpec, seed: number, quest: string) {
  const start = runOrder(missionPlan(spec)).find((m) => m.quest === quest)!;
  return playMission(spec, buildWorld(spec, seed), seed, start).run;
}

describe("a vehicle too wide for the way its route takes", () => {
  it.each([
    [3, "owls_at_night_camp"],
    [3, "the_trackers_rope"],
    [5, "crowned_eagle"],
  ])("world %i, %s: the bot goes round", (seed, quest) => {
    const run = play(safari("old_jeep"), seed, quest);
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
    expect(run.log.join("\n")).toContain("the way is too narrow for the old_jeep");
  }, 120_000);

  it("world 3, crowned_eagle: no way is wide enough, and the bot leaves the jeep and says why", () => {
    const run = play(safari("old_jeep"), 3, "crowned_eagle");
    expect(run.outcome).not.toBe("done");
    expect(run.log.join("\n")).toMatch(/no way to [\d.,]+ is wide enough for the old_jeep\n.*getting out to walk/);
    expect(run.stuck?.note).toContain("wide enough for the old_jeep");
  }, 120_000);

  it.each([3, 5])("world %i of generator version 3: the jeep and the truck both reach Eagle Ledge", (seed) => {
    for (const ride of ["old_jeep", "ranger_truck"]) {
      const run = play(safari(ride, GEN_PATH_WIDTH), seed, "crowned_eagle");
      expect(run.outcome, `${ride} ${JSON.stringify(run.stuck)}`).toBe("done");
    }
  }, 120_000);

  it("a route keeps the whole body off walls and water, and there is none through a gap too narrow", () => {
    const spec = safari("old_jeep");
    const world = buildWorld(spec, 3);
    const area = world.areas.open!;
    const sim = createSim({ spec, world, seed: 3, autostart: true });
    const from = { x: 84, y: 141.5, kind: "car" };
    const camp = area.open!.pois.find((p) => p.id === "night_camp")!.door!;
    const walker = fitRoute(area, sim, { ...from, size: 0.8 }, camp, 3)!;
    const jeep = fitRoute(area, sim, { ...from, size: 1.45 }, camp, 3)!;
    expect(walker.length).toBeLessThan(60);
    expect(jeep.length).toBeGreaterThan(100);
    const ledge = area.open!.pois.find((p) => p.id === "eagle_ledge")!.door!;
    expect(fitRoute(area, sim, { ...from, size: 0.8 }, ledge, 6)).not.toBeNull();
    expect(fitRoute(area, sim, { ...from, size: 1.45 }, ledge, 6)).toBeNull();
  });
});

describe("a person behind a cliff the ride cannot pass", () => {
  const island = path.resolve(__dirname, "../../../../pipeline/smoke-results/flesh-e/a_survival_game_on_a_frozen_island_where_you_hun.json");
  const spec = parseSpec((JSON.parse(readFileSync(island, "utf8")) as { spec: GameSpec }).spec);
  const world = buildWorld(spec, 9153);

  it("no way round ends on the wrong side of the cliff", () => {
    const sim = createSim({ spec, world, seed: 9153, autostart: true });
    expect(fitRoute(world.areas.open!, sim, { x: 207.6, y: 227, size: 1.15, kind: "mount" }, { x: 132.5, y: 97.5 }, 14)).toBeNull();
  });

  it("the bot leaves the sled and finishes the talk, played after the missions before it", () => {
    let prev: Parameters<typeof playMission>[5];
    for (const m of runOrder(missionPlan(spec)).filter((x) => x.kind === "story")) {
      const { run, sim } = playMission(spec, world, 9153, m, {}, prev);
      expect(run.outcome, `${m.quest} ${JSON.stringify(run.stuck)}`).toBe("done");
      prev = sim;
      if (m.quest === "the_ore_that_woke_it") return;
    }
    expect.unreachable("the mission is not in the plan");
  }, 180_000);
});

describe("a ride the bot cannot get into", () => {
  function chasing(mustDrive: boolean): number {
    const spec = safari("old_jeep");
    const truck = { id: 9, kind: "vehicle", ref: "ranger_truck", x: 11.5, y: 10, vx: 6, vy: 0, w: 2.05, h: 2.05, hp: 700, flags: 0 };
    let presses = 0;
    const bot = {
      tick: 0, spec, quest: "",
      state: { get tick() { return bot.tick; }, entities: [truck], quests: [], player: { abilities: ["hotwire"] } },
      me: () => ({ x: 10, y: 10 }),
      driving: () => false,
      say: () => undefined,
      step: (i: { buttons: number }) => { bot.tick++; if (i.buttons) presses++; },
    };
    const driver = new Driver(bot as unknown as OpenBot);
    while (bot.tick < 60 * 60) if (driver.driveTo(100, 100, 3, { mustDrive }) === "walk") break;
    return presses;
  }

  it("it runs beside a truck that keeps rolling for a few presses and then walks, unless it needs the ride", () => {
    expect(chasing(false)).toBeLessThanOrEqual(6);
    expect(chasing(true)).toBeGreaterThan(40);
  });
});
