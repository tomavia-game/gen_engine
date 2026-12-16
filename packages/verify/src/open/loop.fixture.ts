/**
 * A reduced fixture of the Last Ferry Out failure (issues #216, #217), made from the survival reference game with
 * new names and nothing but the loop: the first story mission asks for Rivets; Rivets come from a Rusted Hulk that
 * needs a pick, the only pick is made at a Rivet Press, and the Rivet Press costs Rivets; a side mission the story
 * never requires rewards 4 Rivets; a recipe turning planks into Rivets at the Rivet Press comes first in the
 * crafting list (the tool-named recipe of the record). With `dropper`, the Stone Beetle also lives in Greenhollow
 * by day and always drops a Rivet (the Runners of the record, made certain for a test).
 *
 * For tests only (pipeline and verify); the creator's game itself never enters the repository.
 */
import { Quest, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";

export function rivetLoop(opts: { dropper?: boolean } = {}): GameSpec {
  const s = parseSpec(JSON.parse(JSON.stringify(OPEN_FIXTURES.open_sundered_vale)));
  s.items.push(
    { ...s.items.find((i) => i.id === "stone")!, id: "rivet", name: "Rivet", desc: "A rusted rivet. Craft gear with it at the Rivet Press." },
    { ...s.items.find((i) => i.id === "workbench_item")!, id: "rivet_press_item", name: "Rivet Press", ref: "rivet_press", desc: "Place it at home to craft picks." },
  );
  const base = s.blocks!.find((b) => b.id === "stone_rock")!;
  s.blocks!.push({ ...base, id: "rusted_hulk", name: "Rusted Hulk", tool: "pick", tier: 1, drops: [{ item: "rivet", n: 2 }], abundance: 3, regions: ["greenhollow"] });
  const bench = s.blocks!.find((b) => b.id === "workbench")!;
  s.blocks!.push({ ...bench, id: "rivet_press", name: "Rivet Press", item: "rivet_press_item", drops: [{ item: "rivet_press_item", n: 1 }] });
  // The looping recipe first, as the record's r_pick1 was.
  s.recipes!.unshift({ id: "r_rivet", item: "rivet", n: 1, inputs: [{ item: "plank", n: 2 }], station: "rivet_press", known: true });
  s.recipes!.push({ id: "r_rivet_press", item: "rivet_press_item", n: 1, inputs: [{ item: "plank", n: 2 }, { item: "rivet", n: 2 }], station: "", known: true });
  s.recipes!.find((r) => r.id === "r_wood_pick")!.station = "rivet_press";
  // The first story mission: collect Rivets, then the rest of the vale's first mission without its pick.
  const q1 = s.quests.find((q) => q.id === "q1_first_light")!;
  q1.stages = [{ text: "Collect 1 Rivet", objective: { type: "collect", ref: "rivet", n: 1, to: "" }, then: [] }, ...q1.stages.slice(0, 2)];
  // A later side mission's reward: not required by the story, so not held at the first mission.
  s.quests.push(Quest.parse({
    id: "s_scrapyard", title: "The Scrapyard", desc: "Clear the scrapyard in Greenhollow.",
    stages: [{ text: "Talk to Bramble", objective: { type: "talk", ref: "bramble", n: 1 } }],
    rewards: [{ do: "give_item", ref: "rivet", n: 4 }],
    mission: { kind: "side", giver: "bramble", requires: [{ kind: "quest", ref: "q2_shelter", n: 1 }] },
  }));
  if (opts.dropper) {
    s.enemies.find((e) => e.id === "stone_beetle")!.drops = [{ item: "rivet", chance: 1 }];
    s.regions.find((r) => r.id === "greenhollow")!.enemies.push({ enemy: "stone_beetle", weight: 3, when: "any" });
  }
  return parseSpec(s);
}
