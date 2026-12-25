import { LOOK, person, spot, type SpecInput } from "./base";

export const clockDam: SpecInput = {
  version: 1,
  meta: {
    title: "One Pump for Varnholt", tagline: "The dam will go tonight, and there is one pump.",
    synopsis: "The dam above Varnholt is failing. Sanne has one pump and an hour, and the school and the infirmary both flood first.",
    seed: 903, view: "top", render: "2d", tone: "plain flood night", minutes: 6, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Run where you are needed and choose who gets the pump.", fantasy: "The only one with a pump.", twist: "It floods whether you are there or not.", checklist: [] },
  look: LOOK,
  player: { name: "Sanne", look: { tags: "engineer in yellow oilskins" }, aim: "facing", abilities: ["dash"], primary: "wrench" },
  weapons: [{ id: "wrench", name: "Wrench", kind: "melee_swing", damage: 3, speed: 3, range: 2, count: 2 }],
  enemies: [{ id: "river_rat", name: "River Rat", archetype: "chaser", look: { tags: "wet brown rat" }, toughness: 1, speed: 3, power: 1 }],
  bosses: [],
  npcs: [
    person("anna", "Anna Brink", "teacher with wet sleeves", "school_road", "school_gate", "anna_talk"),
    person("bo", "Bo Hasselt", "nurse with a lamp", "infirmary_hill", "infirmary_door", "bo_talk"),
  ],
  items: [{ id: "pump", name: "Hand Pump", kind: "quest", desc: "", look: { tags: "iron hand pump" } }],
  objects: [
    { id: "pump_crate", type: "chest", name: "Pump Crate", region: "varnholt", at: "pump_shed", item: "pump" },
    { id: "boom_lever", type: "switch", name: "Boom Lever", region: "school_road", at: "river_boom", flag: "boom_shut" },
  ],
  regions: [
    {
      id: "varnholt", name: "Varnholt", biome: "village", layout: "top_town", size: "S", difficulty: 1, palette: "moonlit", lighting: "night", weather: "rain",
      beats: [{ beat: "intro" }, { beat: "landmark", ref: "pump_shed" }, { beat: "exit" }],
      landmarks: [spot("pump_shed", "Pump Shed")],
      connections: [{ to: "school_road" }, { to: "infirmary_hill" }],
    },
    {
      id: "school_road", name: "School Road", biome: "village", layout: "top_overworld", size: "S", difficulty: 1, palette: "moonlit", lighting: "night", weather: "rain",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "anna" }, { beat: "ambush" }, { beat: "landmark", ref: "river_boom" }],
      enemies: [{ enemy: "river_rat" }],
      landmarks: [spot("school_gate", "School Gate"), spot("river_boom", "River Boom")],
      connections: [{ to: "varnholt" }],
    },
    {
      id: "infirmary_hill", name: "Infirmary Hill", biome: "village", layout: "top_overworld", size: "S", difficulty: 1, palette: "moonlit", lighting: "night", weather: "rain",
      beats: [{ beat: "intro" }, { beat: "ambush" }, { beat: "npc", ref: "bo" }],
      enemies: [{ enemy: "river_rat" }],
      landmarks: [spot("infirmary_door", "Infirmary Door")],
      connections: [{ to: "varnholt" }],
    },
  ],
  start: "varnholt",
  quests: [],
  dialogues: [
    {
      id: "anna_talk", starts: [{ node: "after", if: [{ test: "flag", ref: "school_dry" }] }, { node: "a" }],
      nodes: [
        {
          id: "a", who: "anna", text: "There are thirty children in the cellar and the water is at the third step.",
          choices: [
            { text: "Give Anna the pump.", next: "after", if: [{ test: "has_item", ref: "pump", op: "ge", n: 1 }], do: [{ do: "take_item", ref: "pump", n: 1 }, { do: "set_flag", ref: "school_dry" }] },
            { text: "I will come back.", next: "end" },
          ],
        },
        { id: "after", who: "anna", text: "It is working. Go, somebody else will need you." },
      ],
    },
    {
      id: "bo_talk", starts: [{ node: "after", if: [{ test: "flag", ref: "infirmary_dry" }] }, { node: "a" }],
      nodes: [
        {
          id: "a", who: "bo", text: "I have six people here who cannot walk. The water is in the hall.",
          choices: [
            { text: "Give Bo the pump.", next: "after", if: [{ test: "has_item", ref: "pump", op: "ge", n: 1 }], do: [{ do: "take_item", ref: "pump", n: 1 }, { do: "set_flag", ref: "infirmary_dry" }] },
            { text: "I will come back.", next: "end" },
          ],
        },
        { id: "after", who: "bo", text: "They will live. Thank you." },
      ],
    },
  ],
  rules: [],
  progression: { currency: "", xp: false, draft: [] },
  shape: {
    kind: "clock", mode: "once", span: 2, what: "Until the dam breaks",
    moments: [
      { id: "school", at: 5, name: "School Flood", text: "The school cellar filled up. The children got out onto the roof, but not all of them.", saved: "school_dry" },
      { id: "infirmary", at: 5, name: "Infirmary Flood", text: "The infirmary hall is under water. Bo carried out two of the six.", saved: "infirmary_dry" },
      { id: "bridge", at: 8, name: "Bridge Collapse", text: "Logs came down the river and took the bridge.", saved: "boom_shut" },
      { id: "dam", at: 10, name: "Dam Break", text: "The dam went at midnight. What was not saved by then was gone." },
    ],
  },
  endings: [
    { id: "children", title: "Thirty Children", text: "Every child at the school went home. Bo buried four people on the hill and did not speak to you.", if: [{ test: "flag", ref: "clock_saved_school" }], tone: "mixed" },
    { id: "patients", title: "Six Beds", text: "All six of Bo's patients lived. The school bell in Varnholt was not rung again.", if: [{ test: "flag", ref: "clock_saved_infirmary" }], tone: "mixed" },
    { id: "nobody", title: "The Pump Stayed in Its Crate", text: "The water took the school and the infirmary. Nobody asked where you had been.", if: [], tone: "dark" },
  ],
  win: { kind: "quest", ref: "", text: "The night is over." },
  lose: { death: "respawn", text: "The water knocks you down." },
  text: { goal: "Carry the pump to the school or the infirmary before they flood, and shut the river boom.", intro: ["There is one pump in Varnholt."], hints: [] },
};
