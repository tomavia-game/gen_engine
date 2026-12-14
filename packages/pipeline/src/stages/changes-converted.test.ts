/**
 * A converted step is told as converted, not as removed (independent review of the Milestone 2 tip): a gather
 * that became a pick-up of items the mission puts down, and a mission whose only stage became a talk with its giver.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { earlyKeys, staticCheck } from "@gen/verify";
import { missionLines } from "./changes-missions";

const vale = () => parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!));

describe("change lines for converted steps", () => {
  it("a gather that became a collect of items put down says so, and why", () => {
    const before = vale();
    const q = before.quests.find((x) => x.mission && x.stages.some((s) => s.objective.type === "gather"))!;
    const si = q.stages.findIndex((s) => s.objective.type === "gather");
    const after = structuredClone(before);
    const st = after.quests.find((x) => x.id === q.id)!.stages[si]!;
    st.objective = { ...st.objective, type: "collect" };
    st.begin = [...(st.begin ?? []), { do: "spawn_item", ref: st.objective.ref, n: st.objective.n, at: "", text: "" }];
    const lines = missionLines(before, after).steps;
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/are now picked up where the mission puts them instead of gathered: nothing in this world gives .+ to gather\.$/);
    expect(lines[0]).not.toMatch(/was removed/);
  });

  it("a mission whose only stage became a talk with its giver says so", () => {
    const before = vale();
    const q = before.quests.find((x) => x.mission?.giver && x.stages[0]!.objective.type !== "talk")!;
    q.stages = [q.stages[0]!];
    const after: GameSpec = structuredClone(before);
    const a = after.quests.find((x) => x.id === q.id)!;
    a.stages[0]!.objective = { type: "talk", ref: a.mission!.giver, to: "", n: 1 };
    const lines = missionLines(before, after).steps;
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/became a talk with .+: it was already done the moment the mission began\.$/);
    expect(lines[0]).not.toMatch(/was removed/);
  });
});

describe("open.key_early names each source in its path", () => {
  it("a shop and a drop each get an issue with their own path, never an empty one", () => {
    const s = vale();
    s.quests.find((q) => q.id === "q5_sunkey")!.rewards.push({ do: "give_item", ref: "sunkey", n: 1, at: "", text: "" });
    const npc = s.npcs[0]!;
    npc.shop = [...npc.shop, { item: "sunkey", price: 1 }];
    const drop = structuredClone(s.enemies.flatMap((e) => e.drops ?? [])[0]!);
    s.enemies[0]!.drops = [...(s.enemies[0]!.drops ?? []), { ...drop, item: "sunkey" }];
    const spec = parseSpec(s);
    expect(earlyKeys(spec).find((k) => k.item === "sunkey")).toMatchObject({ shops: [npc.id], drops: [spec.enemies[0]!.id] });
    const paths = staticCheck(spec).issues.filter((i) => i.code === "open.key_early").map((i) => i.path);
    expect(paths).toContain(`npcs[${spec.npcs.findIndex((n) => n.id === npc.id)}].shop[${npc.shop.length - 1}].item`);
    expect(paths).toContain("enemies[0].drops");
    expect(paths).not.toContain("");
  });
});
