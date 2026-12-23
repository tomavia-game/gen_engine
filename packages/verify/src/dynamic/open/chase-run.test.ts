import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { OpenBot } from "./bot";
import { missionDirector } from "./director";
import { startInjection, startPlacement } from "./start";

function city(driver: string): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as unknown as { quests: { id: string; stages: unknown[] }[]; vehicles: { id: string; kind: string; speed: number; traffic: number }[] };
  for (const v of raw.vehicles) {
    if (v.id === "scooter") Object.assign(v, { kind: "hover", speed: 2, traffic: 3 });
    else v.traffic = 0;
  }
  const q = raw.quests.find((x) => x.id === "m3_runner")!;
  q.stages = [{
    text: "Wreck the Street Racer",
    objective: { type: "chase", ref: "street_racer", to: "lighthouse_point" },
    begin: [{ do: "spawn_vehicle", ref: "street_racer", n: 1, at: "glass_plaza", text: driver }],
    fail: [{ kind: "target_escapes", ref: "street_racer" }],
  }];
  return parseSpec(raw);
}

function play(spec: GameSpec, seed: number): string {
  const world = buildWorld(spec, seed);
  for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((s) => s.kind !== "vehicle" || s.ref === "scooter");
  const start = structuredClone(missionPlan(spec).missions.find((x) => x.quest === "m3_runner")!);
  for (const id of Object.keys(start.injection.items ?? {})) delete start.injection.items![id];
  const sim = createSim({ spec, world, seed, autostart: true });
  const place = startPlacement(spec, world, start);
  if (!place) return "no start placement";
  const inj = startInjection(spec, start);
  inj.area = place.area;
  inj.pos = place.pos;
  sim.inject(inj);
  sim.drainEvents();
  const bot = new OpenBot(sim, spec, { seed });
  bot.quest = start.quest;
  bot.director = missionDirector(start.quest);
  bot.accept = (q) => q === start.quest;
  const done = () => sim.state.quests.find((q) => q.id === start.quest)?.state === "done";
  const res = bot.run(done, 300);
  return done() ? "done" : `${res.outcome}: ${JSON.stringify(res.stuck)}`;
}

describe("a chase of a faster car on the slowest ride, without a gun (#42, base seam)", () => {
  it("the bot wins it against a crewless and a crewed Street Racer", () => {
    expect(play(city(""), 1)).toBe("done");
    expect(play(city("syndicate_driver"), 1)).toBe("done");
  }, 240_000);
});
