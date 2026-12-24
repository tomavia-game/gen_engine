import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSim } from "../../../sim/src/index";
import { Button, NO_INPUT, parseSpec, type GameBundle, type GameSpec, type UiCommand } from "@gen/spec";
import { mechanicPromiseHits, namesPhrase, plainTextIssues, quotedPriceHits, reachableStates, readableText, staticCheck, targetOf } from "@gen/verify";
import { usedEnemies } from "@gen/verify/structure";
import { buildWorld } from "@gen/worldgen";
import { entityNeeds } from "../assets/offline";
import { ineligible } from "../assets/onscreen";
import { madeSlots, unseenSprites } from "../assets/placed";
import { clipBanner } from "../compile/banners";
import { compile, regionBanner } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { withMakePromise } from "../stages/making";
import { artSpec, peaceFix } from "../stages/promises";
import { applyTextFixes } from "./keys";
import { refreshText } from "./stale";
import { stepPhrase } from "./templates";

const bundle = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/ramen-run.json", import.meta.url), "utf8")) as GameBundle;
const stored = () => parseSpec(bundle.spec);
const written = (): GameSpec => {
  const s = stored();
  s.regions[1]!.enemies = [{ enemy: "grumpy_goat", weight: 2 }];
  s.regions[2]!.enemies = [{ enemy: "gull_pest", weight: 2 }, { enemy: "pinch_crab", weight: 1 }];
  s.regions[4]!.enemies = [{ enemy: "puddle_frog", weight: 1 }];
  return s;
};
const rebuilt = () => {
  const d = decompile(written());
  return compile({ seed: 7, axes: d.axes, brief: d.brief, skeleton: d.skeleton, encounters: d.encounters, narrative: d.narrative, tables: d.tables }).spec;
};
const creatures = stored().enemies.map((e) => e.name);
const naming = (s: GameSpec) => readableText(s).filter((t) => !/^enemies\[/.test(t.path) && creatures.some((n) => namesPhrase(t.text, n))).map((t) => t.path);
const taro = (s: GameSpec) => s.dialogues.find((d) => d.id === "grandpa_taro_talk")!;

describe("Lantern Broth: creatures taken out are gone from the game and its text (#322)", () => {
  it("covered since #61: no creature is a candidate for a picture, and the two drawn ones are reported", () => {
    const d = decompile(written());
    const settled = artSpec(written(), d.brief, {}, (brief) => compile({ seed: 7, axes: d.axes, brief, skeleton: d.skeleton, encounters: d.encounters }).spec);
    for (const s of [stored(), settled]) for (const n of entityNeeds(s).filter((x) => x.key.startsWith("enemy:"))) expect(ineligible(s, n), n.key).toBeDefined();
    expect(unseenSprites(stored(), madeSlots(bundle.assets)).join(" ")).toMatch(/grumpy_goat.*puddle_frog/);
  });

  it("the look of the game lists no state of a creature that never appears", () => {
    expect(reachableStates(stored()).filter((n) => n.state.startsWith("enemy."))).toEqual([]);
    expect(reachableStates(written()).some((n) => n.state === "enemy.hurt" && n.subject === "grumpy_goat")).toBe(true);
  });

  it("a rebuilt game has no unplaced enemy and no line that names one, singular or plural", () => {
    const s = rebuilt();
    expect(s.enemies).toEqual([]);
    expect(naming(s)).toEqual([]);
  });

  it("the ladder's peace repair does the same to the stored game", () => {
    const { spec } = peaceFix(false).apply(stored());
    expect(spec.enemies.filter((e) => !usedEnemies(spec).has(e.id))).toEqual([]);
    expect(naming(spec)).toEqual([]);
    expect(spec.dialogues[3]!.nodes[1]!.text).toBe("The Sea Kelp is at the Kelp Beds, young cook. Swim there. Mind the tide.");
    expect(peaceFix(false).apply(spec).changes).toEqual([]);
  });

  it("the final text pass takes the four lines out of the stored game", () => {
    const s = stored();
    expect(naming(s)).toHaveLength(4);
    refreshText(s, stored());
    expect(naming(s)).toEqual([]);
  });

  it("a name matches in the plural, a one-word name only as written", () => {
    expect(namesPhrase("Watch for Gull Pests.", "Gull Pest")).toBe(true);
    expect(namesPhrase("Watch for gull pesters.", "Gull Pest")).toBe(false);
    expect(namesPhrase("The Crows wait.", "Crow")).toBe(true);
    expect(namesPhrase("He crows about it.", "Crow")).toBe(false);
  });

  it("a creature listed beside something the game has goes alone, with the order that leans on it", () => {
    const say = (text: string) => {
      const s = stored();
      s.objects[1]!.text = text;
      refreshText(s, stored());
      return s.objects[1]!.text;
    };
    expect(say("Talk to Juno. Stay away from falling ice and Gull Pests.")).toBe("Talk to Juno. Stay away from falling ice.");
    expect(say("Carry letters through the caves, dodge Gull Pests, and hand each one over.")).toBe("Carry letters through the caves, and hand each one over.");
    expect(say("Gull Pests swoop on a beat. Dash past between swoops. Talk to Juno.")).toBe("Talk to Juno.");
  });
});

describe("Lantern Broth: prices, places and a cut banner (#324)", () => {
  it("covered since #320: both directions of the Harbour Sign are put right, and the gate asks only for what it takes (#86)", () => {
    const s = stored();
    expect(s.regions.flatMap((r) => r.connections).filter((c) => c.to === "lantern_square").map((c) => c.gate)).toEqual([{ kind: "items", ref: "lantern_charm", n: 5 }]);
    expect(s.objects.find((o) => o.id === "square_gate")!.gate).toEqual({ kind: "items", ref: "lantern_charm", n: 5 });
    refreshText(s, stored());
    expect(s.objects[1]!.text).toBe("North: Clover Farm for eggs. North: Gull Pier for kelp. Lantern Square needs 5 Lantern Charms.");
  });

  it("a price in an item's text follows the shop, whatever the balance made of it", () => {
    expect(staticCheck(stored()).issues.filter((i) => i.code === "text.price_mismatch").map((i) => i.path)).toEqual(["items[6].desc"]);
    const s = stored();
    s.npcs[1]!.shop.find((x) => x.item === "iron_stove")!.price = 25;
    refreshText(s, stored());
    expect(s.items[6]!.desc).toBe("Lets ingredients fly to you. Buy it at Mabel's Market Stall for 10 Coins.");
    expect(s.items[9]!.desc).toContain("for 25 Coins");
    expect(readableText(s).some((t) => t.text.includes("The Iron Stove costs 25 Coins"))).toBe(true);
    expect(quotedPriceHits(s)).toEqual([]);
  });

  it("a price a conversation takes itself is not the shop's", () => {
    const s = stored();
    const d = s.dialogues.find((x) => x.id === s.npcs[1]!.dialogue)!;
    d.nodes[0]!.text = "Would you like a Big Basket for 1 Coin?";
    expect(quotedPriceHits(s).filter((h) => h.path.startsWith("dialogues"))).toHaveLength(1);
    d.nodes[0]!.do.push({ do: "take_item", ref: s.progression.currency, n: 1, at: "", text: "" });
    expect(quotedPriceHits(s).filter((h) => h.path.startsWith("dialogues"))).toEqual([]);
  });

  it("three eggs in two places are sent for in both, the fuller first", () => {
    const eggs = stored().quests[0]!.stages[2]!.objective;
    expect(stepPhrase(stored(), eggs)).toBe("Find 3 Farm Eggs in Clover Farm and in the Kettle Harbour");
    expect(targetOf(stored(), eggs).place).toBe("Clover Farm");
    expect(targetOf(stored(), { ...eggs, n: 1 }).place).toBe("Kettle Harbour");
  });

  it("a banner too long ends at a sentence, a clause or the region's name, never inside a name", () => {
    const line = "Tide Caves: carry the Paper Lantern. Catch the Silver Fish at the Silver Fish Spring.";
    expect(regionBanner("Tide Caves", line)).toBe("Tide Caves: carry the Paper Lantern.");
    expect(clipBanner("Tide Caves", "Tide Caves: carry the Paper Lantern, then catch the Silver Fish at the Silver Fish Spring", 80)).toBe("Tide Caves: carry the Paper Lantern");
    expect(clipBanner("Tide Caves", "Tide Caves: catch the great old Silver Fish by the light of the lamp at the Silver Fish Spring", 80)).toBe("Tide Caves");
    const s = stored();
    applyTextFixes(s, { "regions{tide_caves}.intro": line });
    expect(s.regions[3]!.intro).toBe("Tide Caves: carry the Paper Lantern.");
  });

  it("the stored cut banner is reported and ends at its whole sentence", () => {
    const cut = (s: GameSpec) => plainTextIssues(s).filter((i) => i.code === "text.cut_off" && i.path.startsWith("regions")).map((i) => i.path);
    const s = stored();
    expect(cut(s)).toEqual(["regions[3].intro"]);
    refreshText(s, stored());
    expect(s.regions[3]!.intro).toBe("Tide Caves: carry the Paper Lantern.");
    expect(cut(s)).toEqual([]);
  });

  it("Taro stops asking for the noodles once they are served (#138)", () => {
    const s = rebuilt();
    const starts = taro(s).starts.map((x) => x.node);
    const start = taro(s).starts.find((x) => x.if.some((c) => c.ref === "main_lantern_broth_s2_done"))!;
    expect(starts.indexOf(start.node)).toBeLessThan(starts.indexOf("repeat"));
    expect(taro(s).nodes.find((n) => n.id === start.node)!.text).toBe("Find 3 Farm Eggs at Clover Farm.");
    expect(s.quests[0]!.stages[1]!.then.some((a) => a.do === "set_flag" && a.ref === "main_lantern_broth_s2_done")).toBe(true);
    expect(taro(s).starts.at(-1)!.node).toBe("first");
    const errors = (x: GameSpec) => staticCheck(x).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);
    expect(errors(s)).toEqual([]);
  });

  it("played: the noodles are asked for until they are handed over, then the eggs, then the recipe (#138, #315)", () => {
    const s = rebuilt();
    const world = buildWorld(s, s.meta.seed);
    const sim = createSim({ spec: s, world, seed: s.meta.seed, autostart: true });
    const step = (buttons = 0, ui?: UiCommand) => sim.step({ ...NO_INPUT, buttons, ...(ui ? { ui } : {}) });
    const quest = () => sim.state.quests.find((q) => q.id === s.win.ref)!.stage;
    const visit = () => {
      const npc = sim.state.entities.find((e) => e.kind === "npc" && e.ref === "grandpa_taro")!;
      sim.inject({ pos: { x: npc.x + 0.9, y: npc.y + 0.1 } });
      const heard: string[] = [];
      for (let i = 0; i < 900; i++) {
        const d = sim.state.dialogue;
        if (!d) {
          if (heard.length) break;
          step(i % 8 < 4 ? Button.Interact : 0);
          continue;
        }
        if (heard.at(-1) !== d.text) heard.push(d.text);
        if (i % 30 !== 29) step();
        else step(0, d.choices.length ? { type: "dialogue_choice", index: 0 } : { type: "dialogue_advance" });
      }
      for (let i = 0; i < 60; i++) step();
      return heard.join(" ");
    };
    for (let i = 0; i < 60; i++) step();
    expect(visit()).toContain("Fresh Noodles");
    expect(visit()).toContain("Fresh Noodles");
    expect(quest()).toBe(1);
    sim.inject({ items: { fresh_noodles: 1 } });
    visit();
    expect(quest()).toBe(2);
    expect(visit()).toBe("Find 3 Farm Eggs at Clover Farm.");
    sim.inject({ items: { farm_egg: 3, sea_kelp: 1, silver_fish: 1 } });
    for (let i = 0; i < 60; i++) step();
    expect(visit()).toContain("Which recipe will you cook for her?");
    expect(visit()).toBe("Reach the Critic's Table in Lantern Square.");
  });

  it("a cooking game's longer quest is followed to its end, and a rebuild keeps every line (#138, #321)", () => {
    const d = decompile(written());
    const one = compile({ ...d, brief: withMakePromise(d.brief, "cook ramen bowl"), seed: 7 }).spec;
    const { stages, id } = one.quests[0]!;
    expect(stages.length).toBe(11);
    const flags = taro(one).starts.flatMap((x) => x.if.filter((c) => c.ref.startsWith(`${id}_s`)).map((c) => c.ref));
    expect(flags).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2].map((n) => `${id}_s${n}_done`));
    const two = compile({ ...decompile(one), seed: 7 }).spec;
    expect([taro(two), two.quests]).toEqual([taro(one), one.quests]);
  });
});
