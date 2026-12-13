/**
 * A nine-wave night arena whose mix holds a heavy brute and shooters (issue #11): wave 1
 * fields only the region's easiest enemies, so the low-skill bot clears it without falling.
 */
import { describe, expect, it } from "vitest";
import { Flag, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { createSim } from "@gen/sim";
import { waveRoster } from "@gen/sim/logic/roster";
import { DEFEND } from "@gen/sim/logic/defend";
import { Bot } from "./bot";
import { staticCheck } from "../static";

function arena(waves: number): GameSpec {
  const s: GameSpec = structuredClone(FIXTURES.top_lanternfox!);
  const r = structuredClone(s.regions.find((x) => x.id === "marsh_road")!);
  Object.assign(r, {
    layout: "top_arena", lighting: "night", beats: [{ beat: "intro", ref: "" }, { beat: "waves", ref: "" }], waves: { count: 9, seconds: 45 },
    enemies: [{ enemy: "mill_rat", weight: 2 }, { enemy: "paper_wraith", weight: 3 }, { enemy: "seal_golem", weight: 3 }],
    connections: [], boss: "", landmarks: [],
  });
  Object.assign(s, { regions: [r], start: r.id, npcs: [], dialogues: [], rules: [], objects: [], bosses: [] });
  s.text.hints = [];
  s.text.intro = [];
  s.brief.checklist = [];
  s.quests = [{ id: "hold", title: "Hold the road", desc: "", main: true, auto: true, rewards: [], next: "",
    stages: [{ text: "Survive the waves", objective: { type: "survive", ref: "", to: "", n: waves }, then: [] }] }];
  s.win = { kind: "quest", ref: "hold", n: 0, text: "You held the road." };
  return s;
}

describe("wave 1 of a nine-wave arena", () => {
  it("fields neither the brute nor the shooter", () => {
    const spec = arena(1);
    expect(waveRoster(spec, spec.regions[0]!, 1).map((e) => e.id)).toEqual(["mill_rat"]);
  });

  it("is cleared by the low-skill bot without a fall, and so are the next waves", () => {
    for (const [seed, waves] of [[1, 1], [2, 1], [3, 1], [1, 4]] as const) {
      const spec = staticCheck(arena(waves)).spec;
      const sim = createSim({ spec, world: buildWorld(spec, seed), seed });
      const r = new Bot(sim, spec, { seed, skill: "low", maxSeconds: 240 }).run().result;
      expect(`${seed}/${waves}: ${r.outcome} ${r.deaths}`).toBe(`${seed}/${waves}: won 0`);
    }
  });
});

describe("a defend stage against the bot (#9)", () => {
  it("is held while attackers come at the pylon (its seconds all under attack), and the low-skill bot holds it", () => {
    for (const seed of [1, 2]) {
      const base = arena(1);
      base.objects = [{ id: "road_pylon", type: "pylon", name: "Road Pylon", region: "marsh_road", at: "", item: "", flag: "", text: "", hidden: false }];
      base.quests[0]!.stages = [{ text: "Protect the Road Pylon", objective: { type: "defend", ref: "road_pylon", to: "", n: 20 }, then: [] }];
      const spec = staticCheck(base).spec;
      const sim = createSim({ spec, world: buildWorld(spec, seed), seed });
      // The stage's clock runs only while hostiles are at the pylon (DEFEND.threat): count the seconds they were.
      let threatened = 0;
      const step = sim.step.bind(sim);
      sim.step = (input) => {
        step(input);
        const p = sim.state.entities.find((e) => e.ref === "road_pylon");
        if (p && sim.state.entities.some((e) => e.kind === "enemy" && e.hp > 0 && e.flags & Flag.Hostile && Math.hypot(e.x - p.x, e.y - p.y) <= DEFEND.threat)) threatened += 1 / 60;
      };
      const r = new Bot(sim, spec, { seed, skill: "low", maxSeconds: 240 }).run().result;
      expect(`${seed}: ${r.outcome} ${r.kills > 0}`).toBe(`${seed}: won true`);
      // Held for its 20 seconds under attack, not by standing beside it with nothing coming.
      expect(threatened, `seed ${seed}`).toBeGreaterThanOrEqual(20 - 0.5);
    }
  });
});
