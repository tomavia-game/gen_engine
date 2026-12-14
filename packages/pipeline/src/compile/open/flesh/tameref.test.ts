import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { compile, type Authoring } from "../../compile";
import { decompile } from "../../decompile";
import { resolveTameRefs } from "./tameref";

const vale = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!));
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

describe("a tame stage that names no animal, and a mount held before it is given (issue #82)", () => {
  it("Woolwind's shape: the mission gives the steed's mount, so the stage tames that steed and the player does not start on it", () => {
    const s = vale();
    const q = quest(s, "q2b_hearth");
    q.stages[3] = { text: "Tame an animal", objective: { type: "tame", ref: "", to: "", n: 1 }, then: [] };
    q.rewards.push({ do: "give_vehicle", ref: "pony", n: 0, at: "", text: "" });
    s.open!.startVehicle = "pony";
    const fixes: string[] = [];
    resolveTameRefs(s, (m) => fixes.push(m));
    expect(q.stages[3]!.objective.ref).toBe("wild_pony");
    expect(q.stages[3]!.text).toBe("Tame the Wild Pony");
    expect(s.open!.startVehicle).toBe("");
    expect(fixes.join(" ")).toMatch(/started with pony, which mission q2b_hearth gives/);
  });

  it("an animal the mission's words name is the one tamed", () => {
    const s = vale();
    const q = quest(s, "s_goat");
    q.stages[0]!.objective.ref = "";
    resolveTameRefs(s, () => {});
    expect(q.stages[0]!.objective.ref).toBe("ridge_goat");
  });

  it("a start vehicle a mission needs before the one that gives it stays", () => {
    const s = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    const last = s.quests.filter((q) => q.mission?.kind === "story").pop()!;
    last.rewards.push({ do: "give_vehicle", ref: s.open!.startVehicle, n: 0, at: "", text: "" });
    resolveTameRefs(s, () => {});
    expect(s.open!.startVehicle).toBe("scooter");
  });

  it("the reference games compile as before", () => {
    for (const f of Object.values(OPEN_FIXTURES)) {
      const d = JSON.parse(JSON.stringify(decompile(f))) as ReturnType<typeof decompile>;
      const a: Authoring = { seed: f.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
      const { repairs } = compile(a);
      expect(repairs.filter((r) => /tame stage named no animal|start vehicle is removed/.test(r))).toEqual([]);
    }
  });
});
