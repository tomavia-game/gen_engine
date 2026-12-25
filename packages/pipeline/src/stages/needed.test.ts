import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue, VerifyReport } from "@gen/spec";
import { parseSpec } from "@gen/spec";
import { REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { checkWorldCounts } from "@gen/verify/dynamic/world";
import { buildWorld } from "@gen/worldgen";
import type { Run, Sections } from "./context";
import { creatorChanges, endingCut } from "./changes";
import { build, degrade, settleCounts, settleThenDegrade } from "./repair";
import { neededFor } from "./needed";
import { deadLocks } from "./locks";
import { tidyAfterCut } from "./tidy";

const report = (issues: Issue[]): VerifyReport => ({ ok: false, issues, playtests: [], checklist: [], balance: {} }) as unknown as VerifyReport;
const err = (code: string, path: string, message = ""): Issue => ({ code, severity: "error", path, message });

const FILE = "../../smoke-results/round-f/i_wash_up_alone_on_a_tropical_island_after_a_shi.json";
const stored = JSON.parse(readFileSync(new URL(FILE, import.meta.url), "utf8")) as { sections: Sections; axes: Run["axes"]; spec: GameSpec };
const written = (): GameSpec => build({ seed: stored.spec.meta.seed, axes: stored.axes }, structuredClone(stored.sections)).spec;
const counted = (s: GameSpec): Issue[] => checkWorldCounts(s, buildWorld(s, s.meta.seed), { fix: true }).issues.filter((i) => i.severity === "error" && !i.fixed && i.code === "world.count_short");
const object = (s: GameSpec, id: string) => s.objects.find((o) => o.id === id);

function altarGame(): GameSpec {
  const s = structuredClone(REGIONAL_FIXTURES.top_lanternfox!);
  const main = s.quests.find((q) => q.main)!;
  s.items.push({ ...s.items[0]!, id: "raft_plank", name: "Raft Plank", kind: "quest", ref: "", n: 0 });
  s.regions[0]!.beats.push({ beat: "treasure", ref: "raft_plank" }, { beat: "treasure", ref: "raft_plank" });
  s.objects.push({ ...structuredClone(s.objects[0]!), id: "slipway", type: "altar", name: "Slipway", region: s.regions[0]!.id, at: "", item: "", flag: "", text: "", hidden: false, gate: { kind: "items", ref: "raft_plank", n: 9 } });
  main.stages.push({ text: "Bring 2 Raft Planks to the Slipway", objective: { type: "deliver", ref: "raft_plank", to: "slipway", n: 2 }, then: [] });
  return parseSpec(s);
}

describe("no repair removes an object the story needs (#346)", () => {
  it("Raft Home keeps the altar and ends at the Raft Dock", () => {
    const s = written();
    expect(counted(s)).toEqual([]);
    object(s, "raft_altar")!.gate!.n = 40;
    const short = counted(s);
    expect(short.map((i) => i.path)).toEqual([`objects[${s.objects.findIndex((o) => o.id === "raft_altar")}].gate.n`]);
    const alone = degrade(s, report(short));
    expect(object(alone.spec, "raft_altar")).toBeDefined();
    const d = settleThenDegrade(s, report(short), (i) => i.code.startsWith("world."));
    expect(object(d.spec, "raft_altar")).toBeDefined();
    expect(object(d.spec, "raft_altar")!.gate).toBeUndefined();
    const finale = d.spec.quests.find((q) => q.id === d.spec.win.ref)!;
    expect(finale.stages.at(-1)!.objective).toMatchObject({ type: "deliver", ref: "raft_part", to: "raft_altar", n: 3 });
    expect(d.spec.quests.map((q) => q.stages.length)).toEqual(s.quests.map((q) => q.stages.length));
    expect(counted(d.spec)).toEqual([]);
    expect(endingCut(s, d.spec)).toBeNull();
    expect(creatorChanges(s, d.spec).join("\n")).not.toMatch(/was removed|now ends/);
  });

  it("a count short on one way leaves the same item's other gates shut", () => {
    const s = altarGame();
    s.regions[1]!.connections[0]!.gate = { kind: "items", ref: "raft_plank", n: 1 };
    const oi = s.objects.findIndex((o) => o.id === "slipway");
    const out = settleCounts(s, report([err("world.count_short", `objects[${oi}].gate.n`, "The altar slipway needs 9 × raft_plank; none can be held when the player gets there.")]));
    expect(object(out.spec, "slipway")!.gate).toBeUndefined();
    expect(out.spec.regions[1]!.connections[0]!.gate).toMatchObject({ ref: "raft_plank" });
  });

  it("a regional game's static cut opens the altar and keeps the last step", () => {
    const s = altarGame();
    const oi = s.objects.findIndex((o) => o.id === "slipway");
    const d = degrade(s, report([err("item.count_short", `objects[${oi}].gate.n`)]));
    expect(object(d.spec, "slipway")).toBeDefined();
    expect(object(d.spec, "slipway")!.gate).toBeUndefined();
    expect(d.spec.quests.find((q) => q.main)!.stages).toHaveLength(s.quests.find((q) => q.main)!.stages.length);
    expect(d.removed.join()).toMatch(/slipway: no longer waits for items raft_plank/);
  });

  it("an object nothing needs still goes", () => {
    const s = altarGame();
    s.objects.push({ ...structuredClone(object(s, "slipway")!), id: "spare_stone", name: "" });
    expect(neededFor(s, "spare_stone")).toBe("");
    const d = degrade(s, report([err("item.count_short", `objects[${s.objects.length - 1}].gate.n`)]));
    expect(object(d.spec, "spare_stone")).toBeUndefined();
    expect(d.removed).toContain("objects removed: spare_stone");
  });

  it("needs: the only chest of a story item, a named promise, one of a family only when the count asks for it", () => {
    const s = altarGame();
    delete object(s, "slipway")!.gate;
    for (const r of s.regions) r.beats = r.beats.filter((b) => b.ref !== "raft_plank");
    const chest = (id: string) => ({ ...structuredClone(object(s, "slipway")!), id, type: "chest" as const, name: "", item: "raft_plank" });
    s.objects.push(chest("crate_a"), chest("crate_b"));
    expect(neededFor(s, "crate_a")).toMatch(/raft_plank/);
    s.objects.push(chest("crate_c"));
    expect(neededFor(s, "crate_a")).toBe("");
    s.objects.push({ ...chest("bell"), type: "sign", name: "Harbour Bell", item: "", text: "A bell." });
    expect(neededFor(s, "bell")).toBe("");
    s.brief.checklist.push({ id: "c_bell", text: "A Harbour Bell stands by the sea.", check: "manual", ref: "", n: 0 });
    expect(neededFor(s, "bell")).toMatch(/Harbour Bell/);
    const lamp = (id: string) => ({ ...chest(id), type: "torch" as const, item: "", flag: `${id}_lit` });
    s.objects.push(lamp("lamp_a"), lamp("lamp_b"), lamp("lamp_c"));
    const main = s.quests.find((q) => q.main)!;
    main.stages.push({ text: "Light 2 lamps", objective: { type: "activate", ref: "lamp", to: "", n: 2 }, then: [] });
    expect(neededFor(s, "lamp_a")).toBe("");
    main.stages.at(-1)!.objective.n = 3;
    expect(neededFor(s, "lamp_a")).toMatch(/quest/);
  });

  it("the tidy steps after a cut keep what a stage names by kind", () => {
    const s = altarGame();
    const altar = object(s, "slipway")!;
    delete altar.gate;
    s.quests.find((q) => q.main)!.stages.at(-1)!.objective = { type: "activate", ref: "altar", to: "", n: 1 };
    expect(object(tidyAfterCut(s, s).spec, "slipway")).toBeDefined();
    const p = altarGame();
    p.objects.push({ ...structuredClone(altar), id: "step_plate", type: "pressure_plate", name: "Step Plate", flag: "step_down" });
    p.quests.find((q) => q.main)!.stages.at(-1)!.objective = { type: "activate", ref: "step_plate", to: "", n: 1 };
    expect(object(deadLocks(p).spec, "step_plate")).toBeDefined();
  });

  it("a side quest or a rule at fault keeps what the story needs of it", () => {
    const s = altarGame();
    for (const r of s.regions) r.beats = r.beats.filter((b) => b.ref !== "raft_plank");
    const stage = (text: string) => ({ text, objective: { type: "reach" as const, ref: s.regions[0]!.id, to: "", n: 1 }, then: [] });
    const gift = { do: "give_item" as const, ref: "raft_plank", n: 2, at: "", text: "" };
    s.quests.push({ ...structuredClone(s.quests[0]!), id: "favour", title: "A Favour", main: false, auto: true, next: "", stages: [stage("Go there"), stage("Go again")], rewards: [gift] });
    const d = degrade(s, report([err("quest.stage_unreachable", `quests[${s.quests.length - 1}].stages[0]`)]));
    expect(d.spec.quests.find((q) => q.id === "favour")?.stages.map((x) => x.text)).toEqual(["Go again"]);
    s.quests.pop();
    s.rules.push({ id: "planks", on: "enter_region", ref: s.regions[0]!.id, n: 0, once: true, if: [{ test: "flag", ref: "never", op: "is", n: 0 }], do: [gift] });
    const r = degrade(s, report([err("rule.condition", `rules[${s.rules.length - 1}].if[0].ref`)]));
    expect(r.spec.rules.find((x) => x.id === "planks")).toMatchObject({ if: [], do: [{ ref: "raft_plank" }] });
  });

  it("the creator is told when the last step is cut after all", () => {
    const s = written();
    const cut = structuredClone(s);
    cut.quests.find((q) => q.id === cut.win.ref)!.stages.pop();
    const last = cut.quests.find((q) => q.id === cut.win.ref)!.stages.at(-1)!.text;
    const was = s.quests.find((q) => q.id === s.win.ref)!.stages.at(-1)!.text;
    expect(was).toMatch(/^Bring .*Raft Parts to (the )?Raft Dock$/);
    expect(creatorChanges(s, cut)).toContain(`The game now ends with "${last}", not with "${was}" as first written: that last step was removed to make the game playable.`);
  });
});
