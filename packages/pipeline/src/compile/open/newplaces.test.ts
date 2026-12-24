import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { missionPlan, newPlacesAt, shutPlaces } from "@gen/verify";
import { playMission, runOrder } from "@gen/verify/dynamic/open/playtest";
import { startInjection, startPlacement } from "@gen/verify/dynamic/open/start";
import { buildWorld } from "@gen/worldgen";
import { axesFromChoice, type AxisChoice } from "../../authoring/axes";
import { withAnimalPromise } from "../../stages/animals";
import { createSim } from "../../../../sim/src/index";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { settleNewPlaces } from "./newplaces";

const record = JSON.parse(readFileSync(path.resolve(__dirname, "../../../smoke-results/round-f/a_peaceful_open_world_on_an_african_savanna_with.json"), "utf8")) as { axes: { choice: AxisChoice }; sections: Authoring };
const names = ["Lion", "Elephant", "Giraffe", "Bird", "White Rhino"];
const safari = (animals: boolean) => {
  const s = structuredClone(record.sections);
  return compile({ ...s, seed: 1, axes: { ...axesFromChoice(record.axes.choice, {}), ...(animals ? { animals: names } : {}) }, ...(animals ? { brief: withAnimalPromise(s.brief as { checklist?: unknown[] }, names) } : {}) } as Authoring).spec;
};
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;
const discover = (n: number, ref = "") => ({ text: `Find ${n} new places on the map near Acacia Forest`, objective: { type: "discover", ref, to: "", n }, then: [] }) as never;
const settled = (s: GameSpec) => {
  const fixes: string[] = [];
  settleNewPlaces(s, (m) => fixes.push(m));
  return fixes;
};
const LOOKOUT = "birds_from_the_lookout";

function roamed(spec: GameSpec, seed: number, cap?: number): { outcome: string; stuck: string } {
  const world = buildWorld(spec, seed);
  const start = runOrder(missionPlan(spec)).find((m) => m.quest === LOOKOUT)!;
  const at = startPlacement(spec, world, start)!;
  const sim = createSim({ spec, world, seed, autostart: true });
  sim.inject({ ...startInjection(spec, start), area: at.area, pos: at.pos });
  const found = spec.regions.filter((r) => ["waterhole_plains", "acacia_forest"].includes(r.id)).flatMap((r) => r.landmarks.map((l) => l.id));
  let edits = 0;
  const saved = JSON.parse(sim.save(), (_k, v) => (v && typeof v === "object" && Array.isArray(v.found) && Array.isArray(v.rests) && "explored" in v ? (edits++, { ...v, found }) : v));
  expect(edits).toBe(1);
  sim.load(JSON.stringify(saved));
  const { outcome, stuck } = playMission(spec, world, seed, start, cap ? { cap } : {}, sim).run;
  return { outcome, stuck: stuck?.objective ?? "" };
}

describe("a discover stage asks only for places its mission chain has opened (#338, the stored safari)", () => {
  it("no compiled discover stage counts places behind its own mission", () => {
    for (const animals of [true, false]) {
      const s = safari(animals);
      expect(shutPlaces(s), `animals ${animals}`).toEqual([]);
      expect(quest(s, LOOKOUT).stages.map((x) => x.objective.type), `animals ${animals}`).toEqual(["reach", "activate", "talk"]);
    }
  });

  it("asks for what the newest district still has, with a line that says the same count", () => {
    const s = safari(false);
    const q = quest(s, "owls_at_night_camp");
    q.stages[1] = discover(3);
    const at = newPlacesAt(s, s.quests.indexOf(q), 1)!;
    expect(at).toMatchObject({ asked: 3, sure: 2, opened: ["riverbend_marsh"], shut: ["red_cliffs"] });
    expect(settled(s).join(" ")).toMatch(/owls_at_night_camp stage 2: discover asked for 3 new places and 2 can be new/);
    expect(q.stages[1]!.objective.n).toBe(2);
    expect(q.stages[1]!.text).toBe("Find 2 new places on the map");
    expect(settled(s)).toEqual([]);
  });

  it("counts places an earlier step of the same district may use up", () => {
    const s = safari(false);
    const q = quest(s, "owls_at_night_camp");
    q.stages.splice(1, 1, discover(1), discover(2));
    settled(s);
    expect(q.stages.slice(1, 3).map((x) => x.objective.n)).toEqual([1, 1]);
  });

  it("a mission that is only this step becomes a talk with its giver", () => {
    const s = safari(false);
    const q = quest(s, LOOKOUT);
    q.stages = [discover(2)];
    settled(s);
    expect(q.stages).toHaveLength(1);
    expect(q.stages[0]).toMatchObject({ objective: { type: "talk", ref: "zuri" } });
    expect(q.stages[0]!.text).toMatch(/^Talk to Zuri/);
  });

  it("a stage is left as written once every place can be reached, and so are hidden stashes", () => {
    const s = safari(false);
    for (const r of s.regions) for (const c of r.connections) delete c.gate;
    quest(s, LOOKOUT).stages.splice(1, 0, discover(2));
    const was = JSON.stringify(s);
    expect(settled(s)).toEqual([]);
    expect(JSON.stringify(s)).toBe(was);
    expect(quest(safari(false), "owls_at_night_camp").stages[1]!.objective).toMatchObject({ type: "discover", ref: "secret", n: 2 });
  });

  it("a second compile changes nothing", () => {
    const one = safari(true);
    const two = compile({ ...decompile(one), seed: 1 }).spec;
    expect(quest(two, LOOKOUT)).toEqual(quest(one, LOOKOUT));
  });

  it("a player who has already found every open place finishes the mission on seeds 1 to 3, and sticks on it as written", () => {
    const spec = safari(true);
    for (const seed of [1, 2, 3]) expect(roamed(spec, seed).outcome, `seed ${seed}`).toBe("done");
    const old = safari(true);
    quest(old, LOOKOUT).stages.splice(1, 0, discover(2));
    const run = roamed(old, 1, 90);
    expect(run.outcome).not.toBe("done");
    expect(run.stuck).toMatch(/birds_from_the_lookout stage 2/);
  }, 180_000);
});
