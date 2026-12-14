/**
 * Stages the ice-shelf models wrote that could never be played (study round A, issue #34): a win action before the
 * finale's boss stage, and an item brought to a door.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { settleStages } from "./missions";

const fromVale = (): Authoring => {
  const spec = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};

describe("an open world is won by finishing its finale", () => {
  it("a win action on a stage before the boss stage compile adds goes, and the win stays reachable", () => {
    const a = fromVale();
    type Stage = { type: string; then: { do: string; ref: string; n: number; at: string }[] };
    const fin = (a.open!.missions as unknown as { missions: { kind: string; stages: Stage[] }[] }).missions.find((m) => m.kind === "finale")!;
    // As the ice-shelf finale was written: no boss stage, a win on the last stage the model wrote.
    fin.stages = fin.stages.filter((st) => st.type !== "defeat");
    fin.stages.at(-1)!.then = [{ do: "win", ref: "", n: 0, at: "" }];
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.mission?.kind === "finale")!;
    expect(q.stages.at(-1)!.objective).toMatchObject({ type: "defeat", ref: "hollow_king" });
    expect(q.stages.flatMap((st) => st.then).filter((x) => x.do === "win")).toEqual([]);
    expect(repairs).toContainEqual(expect.stringMatching(/^mission q6_hollow_king stage 2: its win action went/));
    const errs = staticCheck(spec).issues.filter((i) => i.severity === "error").map((i) => i.code);
    expect(errs).not.toContain("win.unreachable");
    expect(errs).not.toContain("quest.stage_unreachable");
  });
});

describe("an item is brought to someone or an altar", () => {
  const world = () => ({
    player: { items: [] }, enemies: [], bosses: [], dialogues: [], factions: [], blocks: [], recipes: [],
    npcs: [{ id: "finch", region: "saddle", shop: [] }],
    regions: [{ id: "saddle", landmarks: [{ id: "hut" }] }, { id: "bow", landmarks: [{ id: "crane" }] }],
    objects: [
      { id: "ridge_seal", type: "door", region: "bow", at: "crane", gate: { kind: "tool", ref: "pick", n: 3 } },
      { id: "coil_socket", type: "altar", region: "saddle", at: "hut", gate: { kind: "key", ref: "mast_coil", n: 1 } },
    ],
    quests: [{ id: "cable", mission: { kind: "story", giver: "finch", at: "" }, stages: [
      { text: "", objective: { type: "reach", ref: "crane", to: "", n: 1 }, then: [] },
      { text: "", objective: { type: "deliver", ref: "mast_coil", to: "ridge_seal", n: 1 }, then: [] },
    ] }],
  });

  it("a delivery to a door goes to the altar that takes the item", () => {
    const s = world();
    const fixes: string[] = [];
    settleStages(s as never, (m) => fixes.push(m));
    expect(s.quests[0]!.stages[1]!.objective.to).toBe("coil_socket");
    expect(fixes).toEqual(["mission cable stage 2: mast_coil was to be brought to ridge_seal, a door, which takes nothing; it goes to the altar coil_socket"]);
  });

  it("with no altar for it, the delivery goes to the mission's giver", () => {
    const s = world();
    s.objects = s.objects.filter((o) => o.type !== "altar");
    settleStages(s as never, () => {});
    expect(s.quests[0]!.stages[1]!.objective.to).toBe("finch");
  });
});
