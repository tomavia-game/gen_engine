import { describe, expect, it } from "vitest";
import { Button, GameSpec, NO_INPUT, routeFinales } from "@gen/spec";
import { LOOK, person, spot, type SpecInput } from "@gen/spec/fixtures/shapes/base";
import { staticCheck } from "../static";
import { command, idle, placeOf, play, put, startSim, told, worldOf } from "./shape-kit";

const road: SpecInput = {
  version: 1,
  meta: {
    title: "The Last Coach", tagline: "One seat left, two people waiting.", synopsis: "The last coach leaves tonight and Ada has no fare.",
    seed: 911, view: "top", render: "2d", tone: "plain", minutes: 5, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Talk, then go where it leads.", fantasy: "A traveller.", twist: "The end depends on you.", checklist: [] },
  look: LOOK,
  player: { name: "Joss", look: { tags: "traveller" }, aim: "facing", abilities: ["dash"], primary: "stick" },
  weapons: [{ id: "stick", name: "Stick", kind: "melee_swing", damage: 2, speed: 3, range: 2, count: 1 }],
  enemies: [], bosses: [], items: [], objects: [],
  npcs: [person("ada", "Ada Vane", "woman without a coat", "inn_yard", "well", "ada_talk")],
  regions: [
    { id: "inn_yard", name: "Inn Yard", biome: "village", layout: "top_town", size: "S", difficulty: 1, palette: "moonlit", beats: [{ beat: "intro" }, { beat: "landmark", ref: "well" }], landmarks: [spot("well", "Well")], connections: [{ to: "coach_road" }, { to: "back_lane" }] },
    { id: "coach_road", name: "Coach Road", biome: "village", layout: "top_overworld", size: "S", difficulty: 1, palette: "moonlit", beats: [{ beat: "intro" }, { beat: "landmark", ref: "coach" }], landmarks: [spot("coach", "Coach")], connections: [{ to: "inn_yard" }] },
    { id: "back_lane", name: "Back Lane", biome: "village", layout: "top_overworld", size: "S", difficulty: 1, palette: "moonlit", beats: [{ beat: "intro" }, { beat: "landmark", ref: "cart" }], landmarks: [spot("cart", "Cart")], connections: [{ to: "inn_yard" }] },
  ],
  start: "inn_yard",
  quests: [
    { id: "ask", title: "Speak to Ada", main: true, auto: true, stages: [{ text: "Answer Ada Vane", objective: { type: "choice", ref: "answered" } }] },
    { id: "ride", title: "Catch the coach", main: false, stages: [{ text: "Get to the coach", objective: { type: "reach", ref: "coach" } }] },
    { id: "slip", title: "Leave by the back lane", main: false, stages: [{ text: "Get to the cart", objective: { type: "reach", ref: "cart" } }] },
  ],
  dialogues: [{
    id: "ada_talk", starts: [{ node: "a" }],
    nodes: [{
      id: "a", who: "ada", text: "I have no fare, and he is an hour behind me.",
      choices: [{ text: "Pay for her seat.", next: "end", do: [{ do: "set_flag", ref: "helped_ada" }, { do: "set_flag", ref: "answered" }] }, { text: "Take her purse.", next: "end", do: [{ do: "set_flag", ref: "harmed_ada" }, { do: "set_flag", ref: "answered" }] }],
    }],
  }],
  rules: [], progression: { currency: "", xp: false, draft: [] },
  endings: [
    { id: "kind", title: "Two Seats", text: "Ada slept the whole way.", if: [{ test: "tally", ref: "helped", op: "ge", n: 1 }], tone: "bright" },
    { id: "thief", title: "A Heavy Purse", text: "Nobody at the inn would say which way you went.", if: [{ test: "tally", ref: "harmed", op: "ge", n: 1 }], tone: "dark" },
    { id: "plain", title: "Gone", text: "You left.", if: [], tone: "mixed" },
  ],
  win: { kind: "quest", ref: "ask", text: "You are on your way." },
  lose: { death: "respawn", text: "You fall in the road." },
  text: { goal: "Get out of town tonight.", intro: ["The last coach leaves tonight."], hints: [] },
};

const spec = routeFinales(GameSpec.parse(road), [
  { if: [{ test: "tally", ref: "helped", op: "ge", n: 1 }], quest: "ride" },
  { if: [], quest: "slip" },
]);

function decide(choice: number) {
  const sim = startSim(spec, 1);
  const world = worldOf(spec, 1);
  const ada = placeOf(world, "ada");
  put(sim, ada.area, ada.x, ada.y + 0.8);
  idle(sim, 0.2);
  sim.step({ ...NO_INPUT, buttons: Button.Interact });
  for (let i = 0; i < 6 && !sim.state.dialogue?.choices.length; i++) command(sim, { type: "dialogue_advance" });
  command(sim, { type: "dialogue_choice", index: choice });
  idle(sim, 0.5);
  return { sim, world };
}

describe("how the player played decides the finale", () => {
  it.each([[0, "ride", "coach", "kind", "Ada Vane"], [1, "slip", "cart", "thief", "Ada Vane"]] as const)("choice %i leads to %s", (choice, quest, place, ending, who) => {
    const { sim, world } = decide(choice);
    const active = sim.state.quests.filter((q) => q.state === "active").map((q) => q.id);
    expect(active).toEqual([quest]);
    expect(sim.state.mode).toBe("playing");
    const at = placeOf(world, place);
    put(sim, at.area, at.x, at.y);
    idle(sim, 0.5);
    expect(sim.state.mode).toBe("won");
    expect(sim.state.ending?.id).toBe(ending);
    expect(sim.state.ending?.why.join(" ")).toContain(who);
  });

  it("the check finds the game sound, and the bot finishes it", () => {
    expect(staticCheck(spec).issues.filter((i) => i.severity === "error").map((i) => `${i.code}: ${i.message}`)).toEqual([]);
    const p = play(spec, 1);
    expect(p.run.result.outcome, told(p)).toBe("won");
    expect(p.state.ending).toBeDefined();
  });
});
