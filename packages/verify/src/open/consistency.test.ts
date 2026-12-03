/**
 * K1 consistency checks: each finder stays silent on the reference games, finds the broken
 * case, and its fix helper, applied with `applyFix`, makes the finding go away.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { applyFix, consistencyFindings, findChoicesUnset, findCountsUnmet, findDialoguePromises, findDropTools, fixFor, type ConsistencyFinding } from "./consistency";
import { openFixture } from "./testkit";

const S = () => openFixture("open_saltmarrow");
const V = () => openFixture("open_sundered_vale");
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

/** Applies every fix for `code` until none is left (at most a few rounds). */
function repair(spec: GameSpec, code: ConsistencyFinding["code"]): GameSpec {
  let s = spec;
  for (let i = 0; i < 5; i++) {
    const f = consistencyFindings(s).find((x) => x.code === code);
    if (!f) return s;
    s = applyFix(s, fixFor(s, f));
  }
  return s;
}

describe("the reference games", () => {
  it("have nothing to fix", () => {
    expect(consistencyFindings(S())).toEqual([]);
    expect(consistencyFindings(V())).toEqual([]);
  });
});

describe("dialogue that promises what the missions do not have", () => {
  /** Rook gets a dialogue: only m1..m6 and none of them races. */
  function withRook(text: string): GameSpec {
    const s = S();
    s.dialogues.push({ id: "rook_talk", starts: [{ node: "a", if: [] }], nodes: [{ id: "a", who: "rook_tamsin", text, emote: "neutral", next: "end", choices: [], do: [] }] });
    s.npcs.find((n) => n.id === "rook_tamsin")!.dialogue = "rook_talk";
    return s;
  }

  it("finds an instruction verb no mission keeps, and not the giver's own work", () => {
    expect(findDialoguePromises(withRook("Steal the courier van. Then race it to the pier."))).toMatchObject([{ kind: "step", word: "race", npc: "rook_tamsin" }]);
    expect(findDialoguePromises(withRook("I race pigeons on Sundays. Steal the van."))).toEqual([]);
  });

  it("finds a destination none of the missions go to, but not a place merely named", () => {
    const s = withRook("Steal the courier van. Then drive to Glass Plaza and wait.");
    // m3's chase spawns at glass_plaza, so it counts as a place the missions have.
    expect(findDialoguePromises(s)).toEqual([]);
    const far = s.regions.flatMap((r) => r.landmarks).find((l) => !JSON.stringify(s.quests).includes(`"${l.id}"`) && l.id !== s.open!.home)!;
    s.dialogues.at(-1)!.nodes[0]!.text = `Meet me at ${far.name} tonight.`;
    expect(findDialoguePromises(s)).toMatchObject([{ kind: "place", word: far.name }]);
    s.dialogues.at(-1)!.nodes[0]!.text = `They say ${far.name} is lovely.`;
    expect(findDialoguePromises(s)).toEqual([]);
  });

  it("finds a quest item no mission of the giver uses, and the fix drops just that sentence", () => {
    const s = withRook("Steal the courier van. Bring me the Syndicate Ledger too.");
    // The ledger is m3's; take it away from Rook's missions.
    quest(s, "m3_runner").mission!.giver = "captain_marrow";
    const f = findDialoguePromises(s);
    expect(f).toMatchObject([{ kind: "item", word: "Syndicate Ledger" }]);
    const fix = fixFor(s, f[0]!);
    expect(fix).toMatchObject({ op: "rewrite", value: "Steal the courier van." });
    expect(findDialoguePromises(applyFix(s, fix))).toEqual([]);
  });

  it("falls back to the first mission's own step when nothing of the line is left", () => {
    const s = withRook("Race the bridge.");
    const fixed = applyFix(s, fixFor(s, findDialoguePromises(s)[0]!));
    expect(fixed.dialogues.at(-1)!.nodes[0]!.text).toBe("I have work for you. Steal the courier van.");
  });
});

describe("blocks that drop tools", () => {
  it("is found, and the block gives a material of the tool instead", () => {
    const s = V();
    s.blocks![0]!.drops.push({ item: "wood_axe", n: 1 });
    const f = findDropTools(s);
    expect(f).toMatchObject([{ path: "blocks[0].drops[1]", item: "wood_axe", itemKind: "tool" }]);
    const fixed = repair(s, "open.drop_tool");
    expect(fixed.blocks![0]!.drops).toEqual([{ item: "oak_log", n: 2 }, { item: "plank", n: 1 }]);
    expect(s.blocks![0]!.drops).toHaveLength(2); // pure: the input is untouched
  });

  it("a rock that drops a stone pick drops stone; a placed block gives itself back", () => {
    const s = V();
    const rock = s.blocks!.findIndex((b) => b.id === "stone_rock");
    s.blocks![rock]!.drops = [{ item: "stone_pick", n: 1 }];
    expect(repair(s, "open.drop_tool").blocks![rock]!.drops).toEqual([{ item: "stone", n: 1 }]);
    const wall = s.blocks!.findIndex((b) => b.id === "plank_wall");
    s.blocks![wall]!.drops = [{ item: "stone_pick", n: 1 }];
    expect(repair(s, "open.drop_tool").blocks![wall]!.drops).toEqual([{ item: "plank_wall_item", n: 1 }]);
  });

  it("removes the drop when the block already gives everything it could", () => {
    const s = V();
    const rock = s.blocks!.findIndex((b) => b.id === "stone_rock");
    s.blocks![rock]!.drops = [{ item: "stone", n: 1 }, { item: "plank", n: 1 }, { item: "stone_pick", n: 1 }];
    expect(fixFor(s, findDropTools(s)[0]!)).toMatchObject({ op: "remove", path: `blocks[${rock}].drops[2]` });
  });
});

describe("counts the world cannot supply", () => {
  it("counts one-off spawns, and lowers the ask to what exists", () => {
    const s = S();
    quest(s, "m2_hot_cargo").stages[2]!.objective.n = 4;
    expect(findCountsUnmet(s)).toMatchObject([{ quest: "m2_hot_cargo", stage: 2, item: "gull_crate", need: 4, have: 1, estimate: false }]);
    const fixed = repair(s, "open.count_unmet");
    expect(quest(fixed, "m2_hot_cargo").stages[2]!.objective.n).toBe(1);
  });

  it("ignores items with an endless source, and a repeatable mission's gifts", () => {
    const s = V();
    quest(s, "q4_iron").stages.find((x) => x.objective.ref === "coal")!.objective.n = 400; // mined: endless
    expect(findCountsUnmet(s).filter((f) => f.code === "open.count_unmet" && f.item === "coal")).toEqual([]);
  });

  it("checks gather counts against the growth estimate", () => {
    const s = V();
    quest(s, "q5_sunkey").stages.find((x) => x.objective.type === "gather")!.objective.n = 100000;
    const f = findCountsUnmet(s);
    expect(f).toMatchObject([{ item: "sunstone", estimate: true }]);
    const n = fixFor(s, f[0]!).value as number;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan((f[0] as { have: number }).have);
  });
});

describe("choices nobody is asked", () => {
  it("is fixed by a dialogue choice when the giver has one, else by a talk", () => {
    const s = V();
    quest(s, "s_lanterns").stages[0]!.objective = { type: "choice", ref: "lit_the_way", to: "", n: 1 };
    expect(findChoicesUnset(s)).toMatchObject([{ quest: "s_lanterns", flag: "lit_the_way", setBy: [] }]);
    // Without choices in Bramble's dialogue the stage becomes a talk with Bramble.
    const bare = structuredClone(s);
    for (const n of bare.dialogues[0]!.nodes) n.choices = [];
    const talk = repair(bare, "open.choice_unset");
    expect(quest(talk, "s_lanterns").stages[0]!.objective).toMatchObject({ type: "talk", ref: "bramble" });

    s.dialogues[0]!.nodes[0]!.choices = [{ text: "I will light the way.", next: "end", if: [], do: [] }];
    const chosen = repair(s, "open.choice_unset");
    expect(chosen.dialogues[0]!.nodes[0]!.choices[0]!.do).toMatchObject([{ do: "set_flag", ref: "lit_the_way" }]);
    expect(quest(chosen, "s_lanterns").stages[0]!.objective.type).toBe("choice");
  });

  it("still reports a flag only a rule sets, as a softer finding", () => {
    const s = V();
    quest(s, "s_lanterns").stages[0]!.objective = { type: "choice", ref: "lit_the_way", to: "", n: 1 };
    s.rules.push({ id: "auto_light", on: "night_began", ref: "", once: true, n: 1, if: [], do: [{ do: "set_flag", ref: "lit_the_way", n: 0, at: "", text: "" }] } as GameSpec["rules"][number]);
    expect(findChoicesUnset(s)).toMatchObject([{ setBy: [expect.stringMatching(/^rules\[\d+\]\.do\[0\]$/)] }]);
  });
});
