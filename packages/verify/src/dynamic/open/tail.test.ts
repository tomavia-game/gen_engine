import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";
import type { OpenBot } from "./bot";
import { Driver } from "./drive";
import { tailGoal } from "./tail";

function onRoad(mine: { x: number; dir: number; vx?: number }, car: { x: number; vx: number; dir: number }, handled = true, ref = "sedan") {
  const me = { id: 1, kind: "player", x: mine.x, y: 50, vx: mine.vx ?? 0, vy: 0, dir: mine.dir };
  const ride = { id: 2, kind: "vehicle", ref, x: mine.x, y: 50, vx: mine.vx ?? 0, vy: 0, dir: mine.dir };
  const target = { id: 3, kind: "vehicle", x: car.x, y: 50, vx: car.vx, vy: 0, dir: car.dir };
  const bot = {
    state: { areaId: "open", entities: [me, ride, target], open: { stealth: { target: 3, near: 9, far: 34 }, vehicle: { entity: 2 } } },
    me: () => me,
    progress: () => undefined,
    spec: { vehicles: [{ id: "sedan", kind: "car" }, { id: "van", kind: "heavy" }] },
    handled,
  } as unknown as OpenBot;
  return tailGoal(bot, { type: "tail", ref: "vesper_kade" } as never)!;
}


function rideFor(tailing: boolean, handled = true) {
  const me = { id: 1, kind: "player", x: 50, y: 50, vx: 0, vy: 0, dir: 0 };
  const car = (id: number, x: number) => ({ id, kind: "vehicle", ref: "sedan", x, y: 50, vx: 0, vy: 0, dir: 0, hp: 100, maxHp: 100, flags: 0, w: 2, h: 1 });
  const bot = {
    state: { tick: 100, areaId: "open", entities: [me, car(3, 52), car(4, 58)], player: { abilities: ["hotwire"] }, quests: [], open: { stealth: tailing ? { target: 3, near: 9, far: 34 } : null } },
    spec: { vehicles: [{ id: "sedan", kind: "car", speed: 3 }], quests: [] },
    me: () => me,
    handled,
  } as unknown as OpenBot;
  return new Driver(bot).candidate({ mustDrive: true });
}

function city(stages: Record<string, unknown>[], abilities: string[] = []): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as unknown as { quests: { id: string; stages: unknown[]; rewards: unknown[] }[]; player: { abilities: string[] } };
  const m4 = raw.quests.find((q) => q.id === "m4_witness")!;
  m4.stages = stages;
  raw.player.abilities.push(...abilities);
  return parseSpec(raw);
}

function play(spec: GameSpec, seed = 1) {
  const m = missionPlan(spec).missions.find((x) => x.quest === "m4_witness")!;
  expect(m).toBeTruthy();
  return playMission(spec, buildWorld(spec, seed), seed, m);
}

describe("the bot tails and sneaks", () => {
  it("never takes the car it tails as its own ride", () => {
    expect(rideFor(false)!.id).toBe(3);
    expect(rideFor(true)!.id).toBe(4);
  });

  it("keeps both rules to games that carry a handling model, so a stored game is played as before", () => {
    expect(rideFor(true, false)!.id).toBe(3);
    expect(onRoad({ x: 100, dir: 0, vx: 12 }, { x: 125, vx: -10, dir: Math.PI }, false).why).not.toMatch(/turn round|let it by/);
  });


  it("follows the witness on foot to the gazebo at a distance", () => {
    const spec = city([{ text: "Follow Ines", objective: { type: "tail", ref: "ines_larkspur", to: "palm_gazebo" } }]);
    const { run } = play(spec);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
    expect(run.retries).toBe(0);
  }, 120_000);

  it("follows the witness's car across town", () => {
    const spec = city([{
      text: "Follow Ines's car", objective: { type: "tail", ref: "ines_larkspur", to: "gull_hall" },
      begin: [{ do: "spawn_vehicle", ref: "courier_van", n: 1, at: "larkspur_house" }],
    }]);
    const { run } = play(spec);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
  }, 120_000);

  for (const seed of [2, 5]) {
    it(`follows Vesper Kade's car from the Velvet Room to Pier Four, seed ${seed}`, () => {
      const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
      const m = missionPlan(spec).missions.find((x) => x.quest === "m5b_ledger")!;
      const { run } = playMission(spec, buildWorld(spec, seed), seed, m);
      expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
      expect(run.log.some((l) => l.includes("advanced") && l.includes("Nightjar Shooters"))).toBe(true);
    }, 180_000);
  }

  it("turns round at once when the car it tails comes head-on, and waits when it already faces the car's way", () => {
    const headOn = onRoad({ x: 100, dir: 0, vx: 12 }, { x: 125, vx: -10, dir: Math.PI });
    expect(headOn.why).toMatch(/turn round$/);
    expect(headOn.kind === "go" && headOn.x).toBeLessThan(95);
    expect(headOn.kind === "go" && !!headOn.brake).toBe(false);
    expect(onRoad({ x: 100, dir: 0, vx: 12 }, { x: 125, vx: -10, dir: Math.PI }, true, "van").why, "a long van would block the street").toMatch(/let it by$/);
    const turned = onRoad({ x: 100, dir: Math.PI }, { x: 125, vx: -10, dir: Math.PI });
    expect(turned.why).toMatch(/let it by$/);
    expect(turned.kind === "go" && turned.brake).toBe(true);
    const close = onRoad({ x: 100, dir: 0 }, { x: 108, vx: -10, dir: Math.PI });
    expect(close.why).toMatch(/let it by$/);
    const leaving = onRoad({ x: 100, dir: 0 }, { x: 125, vx: 10, dir: 0 });
    expect(leaving.why).not.toMatch(/:/);
    expect(leaving.kind === "go" && leaving.x).toBe(125);
    const parked = onRoad({ x: 100, dir: 0, vx: 12 }, { x: 135, vx: 0, dir: Math.PI });
    expect(parked.why).not.toMatch(/:/);
  });

  it("passes a stage that fails when the Syndicate sees the player", () => {
    const spec = city([
      { text: "Meet Ines at Larkspur House", objective: { type: "talk", ref: "ines_larkspur" } },
      { text: "Go to Gull Hall unseen", objective: { type: "reach", ref: "gull_hall" }, fail: [{ kind: "spotted", ref: "nightjar" }] },
    ], ["sneak"]);
    const { run } = play(spec);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-25).join("\n")}`).toBe("done");
  }, 120_000);
});
