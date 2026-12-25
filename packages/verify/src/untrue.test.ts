import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { hiddenCount, untrueLines } from "./untrue";
import { textKinds } from "./text-style";

const city = (): GameSpec => {
  const s = parseSpec(FIXTURES.open_saltmarrow!);
  s.meta.text = { voice: "plain", density: "lean", rules: 2 };
  return s;
};

const wrongIn = (s: GameSpec, path: string): string => untrueLines(s, textKinds(s)).filter((u) => u.path === path).map((u) => u.is).join(" ");

function speaker(s: GameSpec, giver: boolean) {
  const gives = (id: string) => s.quests.some((q) => q.mission?.giver === id);
  const i = s.npcs.findIndex((n) => gives(n.id) === giver && s.dialogues.some((d) => d.id === n.dialogue));
  const npc = s.npcs[i]!;
  const di = s.dialogues.findIndex((d) => d.id === npc.dialogue);
  const d = s.dialogues[di]!;
  d.nodes = [{ ...d.nodes[0]!, id: "first", who: "npc", text: "", choices: [], do: [], next: "end" }];
  d.starts = [{ node: "first", if: [] }];
  return { npc, d, node: d.nodes[0]!, path: `dialogues[${di}].nodes[0].text` };
}

describe("what code can tell is false", () => {
  it("a speaker who sends the player to the place they both stand in", () => {
    const s = city();
    const { npc, node, path } = speaker(s, true);
    const spot = s.regions.find((r) => r.id === npc.region)!.landmarks[0]!;
    npc.at = spot.id;
    spot.name = "Heron Lookout";
    node.text = "They have my brother. Meet me at the Lookout and I'll pay you.";
    expect(wrongIn(s, path)).toContain("Heron Lookout");
    node.text = "Vane's men dragged me out of Heron Lookout.";
    expect(wrongIn(s, path)).toContain("standing in it");
    node.text = "They took my brother off this lookout.";
    expect(wrongIn(s, path)).toBe("");
    node.text = "Win the race, then come back to my lookout.";
    expect(wrongIn(s, path)).toBe("");
    npc.at = "";
    node.text = "Meet me at the Lookout and I'll pay you.";
    expect(wrongIn(s, path)).toBe("");
  });

  it("a line that can be heard before a job and tells its result", () => {
    const s = city();
    const { d, node, path } = speaker(s, false);
    const stage = s.quests[0]!.stages[0]!;
    s.vehicles![0]!.name = "Supply Wagon";
    stage.objective = { ...stage.objective, type: "destroy", ref: s.vehicles![0]!.id, n: 3 };
    for (const text of ["Three wagons. He wants somebody's head for them.", "You burned my wagons.", "Those wagons are gone."]) {
      node.text = text;
      expect(wrongIn(s, path), text).toContain("before that job");
    }
    node.text = "He has three wagons at the tower, and I load them.";
    expect(wrongIn(s, path)).toBe("");
    node.text = "You burned my wagons.";
    d.starts = [{ node: "first", if: [{ test: "quest", ref: s.quests[0]!.id, op: "done", n: 0 }] }];
    expect(wrongIn(s, path)).toBe("");
  });

  it("a giver who asks for a thing none of their jobs has, and one who asks for a thing another job finds", () => {
    const s = city();
    const { npc, node, path } = speaker(s, true);
    const mine = s.quests.filter((q) => q.mission?.giver === npc.id);
    for (const q of mine) q.stages = [{ ...q.stages[0]!, objective: { ...q.stages[0]!.objective, type: "reach", ref: s.regions[0]!.id, to: "" } }];
    node.text = "She owes me for a horse. Fetch it for me.";
    expect(wrongIn(s, path)).toContain("anything to fetch");
    const item = s.items.find((i) => i.kind === "quest") ?? s.items[0]!;
    item.name = "Rail Ledger";
    const other = s.quests.find((q) => !mine.includes(q))!;
    other.stages[0]!.objective = { ...other.stages[0]!.objective, type: "collect", ref: item.id, to: "", n: 1 };
    node.text = "That ledger could hang him. Bring it to me.";
    expect(wrongIn(s, path)).toBe("");
  });

  it("money handed over as something else", () => {
    const s = city();
    const { node, path } = speaker(s, false);
    const coin = s.items.find((i) => i.kind === "currency")!;
    node.do = [{ do: "give_item", ref: coin.id, n: 10, at: "", text: "" }];
    node.text = "Give it here, please, and take a lantern.";
    expect(wrongIn(s, path)).toContain("which is money");
    for (const text of ["Take a look around.", "Take a few coins with you.", "Take my money and go."]) {
      node.text = text;
      expect(wrongIn(s, path), text).toBe("");
    }
  });

  it("somebody with a title who speaks of that title as another person", () => {
    const s = city();
    const { npc, node, path } = speaker(s, false);
    npc.name = "Sheriff Brand";
    node.text = "Does the Sheriff get it, or Rosa?";
    expect(wrongIn(s, path)).toContain("somebody else");
    node.text = "Do I get it, or Rosa?";
    expect(wrongIn(s, path)).toBe("");
  });

  it("a hidden count, \"all\" and a delivery the game does not have", () => {
    const s = city();
    const i = s.items.findIndex((x) => x.id === s.open!.explore!.collectible);
    const item = s.items[i]!;
    item.kind = "collectible";
    const path = `items[${i}].desc`;
    const all = hiddenCount(s);
    s.quests[0]!.stages[0]!.objective = { ...s.quests[0]!.stages[0]!.objective, type: "collect", ref: item.id, to: "", n: all - 1 };
    item.desc = `${all + 2} are hidden.`;
    expect(wrongIn(s, path)).toContain(`hides ${all}`);
    item.desc = "Find them all.";
    expect(wrongIn(s, path)).toContain(`${all - 1} of the ${all}`);
    item.desc = "Bring them to the lighthouse.";
    expect(wrongIn(s, path)).toContain("nothing in the game takes it there");
    item.desc = `${all} are hidden in the city.`;
    expect(wrongIn(s, path)).toBe("");
  });

  it("a shield banner that names what is not on the screen", () => {
    const s = city();
    const boss = s.bosses[0]!;
    boss.phases[1] = { ...structuredClone(boss.phases[0]!), attacks: [{ ...boss.phases[0]!.attacks[0]!, pattern: "shield_phase", minion: "" }] };
    s.rules = [{ id: "two", on: "boss_phase", ref: boss.id, n: 2, if: [], once: true, do: [{ do: "banner", ref: "", n: 0, at: "", text: "Break the shield generators" }] }];
    const path = "rules[0].do[0].text";
    expect(wrongIn(s, path)).toContain("glowing pylon");
    s.rules[0]!.do[0]!.text = "Break the pylons";
    expect(wrongIn(s, path)).toBe("");
    boss.phases[1]!.attacks[0]!.minion = s.enemies[0]!.id;
    s.enemies[0]!.name = "Iron Guard";
    expect(wrongIn(s, path)).toContain("Iron Guard");
    s.rules[0]!.do[0]!.text = "Defeat the Iron Guards";
    expect(wrongIn(s, path)).toBe("");
  });

  it("a losing text that tells of winning", () => {
    const s = city();
    s.win.text = "Ana lights the harbour lamp and calls her brother home.";
    s.lose.text = "Ana lights the harbour lamp, and her brother comes home again.";
    expect(wrongIn(s, "lose.text")).toContain("losing");
    s.lose.text = "The harbour stays dark tonight.";
    expect(wrongIn(s, "lose.text")).toBe("");
  });
});
