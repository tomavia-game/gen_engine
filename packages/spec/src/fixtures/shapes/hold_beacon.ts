import { LOOK, person, spot, type SpecInput } from "./base";

export const holdBeacon: SpecInput = {
  version: 1,
  meta: {
    title: "Keep the Lamp Lit", tagline: "The fleet is coming in, and something in the reeds wants it dark.",
    synopsis: "Forty boats are out past the bar. If the harbour lamp goes out tonight they will not find the way in.",
    seed: 905, view: "top", render: "2d", tone: "tense and plain", minutes: 9, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Build by the lamp, stand by it, build again.", fantasy: "The last keeper.", twist: "They come from another side each time.", checklist: [] },
  look: LOOK,
  player: { name: "Orla", look: { tags: "lamp keeper in a heavy coat" }, aim: "facing", abilities: ["dash"], primary: "boathook" },
  weapons: [{ id: "boathook", name: "Boathook", kind: "melee_swing", damage: 3, speed: 3, range: 3, count: 2 }],
  enemies: [
    { id: "reed_runner", name: "Reed Runner", archetype: "chaser", look: { tags: "thin wet thing with long legs" }, toughness: 1, speed: 3, power: 1 },
    { id: "gull_wight", name: "Gull Wight", archetype: "flyer", look: { tags: "pale gull with a torn wing" }, toughness: 1, speed: 3, power: 1, flying: true },
    { id: "mud_hulk", name: "Mud Hulk", archetype: "brute", look: { tags: "huge slow shape of mud" }, toughness: 4, speed: 1, power: 3 },
  ],
  bosses: [],
  npcs: [person("wim", "Wim Dekker", "old pilot with one glove", "lamp_yard", "pilot_bench", "wim_talk")],
  items: [{ id: "plank", name: "Plank", kind: "quest", desc: "", look: { tags: "ship's plank" } }],
  objects: [{ id: "harbour_lamp", type: "pylon", name: "Harbour Lamp", region: "lamp_yard", at: "lamp_mound" }],
  regions: [
    {
      id: "lamp_yard", name: "Lamp Yard", biome: "village", layout: "top_arena", size: "M", difficulty: 2, palette: "moonlit", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "wim" }, { beat: "landmark", ref: "lamp_mound" }],
      enemies: [{ enemy: "reed_runner", weight: 3 }, { enemy: "gull_wight" }, { enemy: "mud_hulk" }],
      landmarks: [spot("lamp_mound", "Lamp Mound"), spot("pilot_bench", "Pilot Bench")],
      connections: [],
    },
  ],
  start: "lamp_yard",
  quests: [],
  dialogues: [{ id: "wim_talk", starts: [{ node: "a" }], nodes: [{ id: "a", who: "wim", text: "My son is on one of those boats. Whatever you need to break up for planks, break it up." }] }],
  rules: [],
  progression: { currency: "", xp: false, draft: [] },
  shape: {
    kind: "hold", heart: "harbour_lamp", region: "lamp_yard", rounds: 5, calm: 2, material: "plank",
    builds: [
      { id: "palisade", name: "Palisade", desc: "Holds walkers until they beat it down.", kind: "wall", cost: 1 },
      { id: "bolt_thrower", name: "Bolt Thrower", desc: "Shoots the nearest thing it can see.", kind: "turret", cost: 3 },
      { id: "spike_bed", name: "Spike Bed", desc: "Cuts and slows what walks over it.", kind: "trap", cost: 2 },
      { id: "tar_lamp", name: "Tar Lamp", desc: "They move slowly in its light.", kind: "lamp", cost: 2 },
      { id: "plank_pile", name: "Plank Pile", desc: "Gives planks after every attack.", kind: "source", cost: 2 },
    ],
  },
  endings: [
    { id: "dark", title: "The Lamp Went Out", text: "Eleven boats found the harbour. The rest found the bar.", if: [{ test: "flag", ref: "hold_lost" }], tone: "dark" },
    { id: "fortress", title: "Forty Boats", text: "All forty boats came in. In the morning they used your palisade for firewood.", if: [{ test: "tally", ref: "built", op: "ge", n: 3 }], tone: "bright" },
    { id: "alone", title: "One Woman and a Boathook", text: "All forty boats came in. Wim Dekker counted them twice and then sat down beside you.", if: [], tone: "mixed" },
  ],
  win: { kind: "quest", ref: "", text: "The fleet is in." },
  lose: { death: "respawn", text: "The lamp is out." },
  text: { goal: "Keep the harbour lamp burning until the fleet is in.", intro: ["Forty boats are out past the bar."], hints: [] },
};
