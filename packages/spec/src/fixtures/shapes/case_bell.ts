import { LOOK, person, spot, type SpecInput } from "./base";

export const caseBell: SpecInput = {
  version: 1,
  meta: {
    title: "The Bell at Harrow Quay", tagline: "The bell never rang, and the ferry hit the rocks.",
    synopsis: "The harbour bell was cut down on a foggy night and the ferry was lost. Inspector Vale has until morning to find out who cut it.",
    seed: 901, view: "top", render: "2d", tone: "plain harbour mystery", minutes: 10, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Ask people, look at things, and name who did it.", fantasy: "An inspector who must be sure.", twist: "You can name the wrong person.", checklist: [] },
  look: LOOK,
  player: { name: "Vale", look: { tags: "inspector in a grey coat" }, aim: "facing", abilities: ["dash"], primary: "cane" },
  weapons: [{ id: "cane", name: "Cane", kind: "melee_swing", damage: 3, speed: 3, range: 3, count: 2 }],
  enemies: [{ id: "yard_dog", name: "Yard Dog", archetype: "chaser", look: { tags: "thin brown dog" }, toughness: 1, speed: 3, power: 1 }],
  bosses: [],
  npcs: [
    person("brandt", "Constable Brandt", "constable in a dark blue coat", "quay", "watch_house", "brandt_talk"),
    person("tove", "Tove Lind", "lamp keeper with a long match", "quay", "lamp_store", "tove_talk"),
    person("piet", "Piet Maas", "chandler with rope on his shoulder", "bell_house", "rope_loft"),
    person("runa", "Runa Falk", "ferry owner in a fur collar", "quay", "ferry_office", "runa_talk"),
  ],
  items: [],
  objects: [
    { id: "rope_end", type: "sign", name: "Cut Rope", region: "bell_house", at: "bell_frame", text: "The rope end is cut clean. A worn rope would be ragged." },
    { id: "ferry_papers", type: "sign", name: "Ferry Papers", region: "boatyard", at: "tar_shed", text: "Runa Falk signed this a week ago. It pays her double if the ferry is lost." },
  ],
  regions: [
    {
      id: "quay", name: "Harrow Quay", biome: "village", layout: "top_town", size: "S", difficulty: 1, palette: "golden_hour", lighting: "dusk", weather: "fog",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "brandt" }, { beat: "npc", ref: "tove" }, { beat: "npc", ref: "runa" }, { beat: "exit" }],
      landmarks: [spot("watch_house", "Watch House"), spot("lamp_store", "Lamp Store"), spot("ferry_office", "Ferry Office")],
      connections: [{ to: "bell_house" }, { to: "boatyard" }],
    },
    {
      id: "bell_house", name: "Bell House", biome: "village", layout: "top_dungeon", size: "S", difficulty: 1, palette: "golden_hour", lighting: "dusk",
      beats: [{ beat: "intro" }, { beat: "landmark", ref: "bell_frame" }, { beat: "npc", ref: "piet" }],
      landmarks: [spot("bell_frame", "Bell Frame"), spot("rope_loft", "Rope Loft")],
      connections: [{ to: "quay" }],
    },
    {
      id: "boatyard", name: "The Boatyard", biome: "village", layout: "top_overworld", size: "S", difficulty: 2, palette: "golden_hour", lighting: "dusk",
      beats: [{ beat: "intro" }, { beat: "landmark", ref: "slipway" }, { beat: "combat_room" }, { beat: "landmark", ref: "tar_shed" }],
      enemies: [{ enemy: "yard_dog" }],
      landmarks: [spot("slipway", "Old Slipway"), spot("tar_shed", "Tar Shed")],
      connections: [{ to: "quay" }],
    },
  ],
  start: "quay",
  quests: [],
  dialogues: [
    { id: "brandt_talk", starts: [{ node: "a" }], nodes: [{ id: "a", who: "brandt", text: "Nineteen people were on that ferry. Find out who cut the bell, then come back and tell me the name." }] },
    { id: "tove_talk", starts: [{ node: "a" }], nodes: [{ id: "a", who: "tove", text: "I lit every lamp that night. I will say it to anybody who asks." }] },
    { id: "runa_talk", starts: [{ node: "a" }], nodes: [{ id: "a", who: "runa", text: "That ferry was my father's. Ask Tove why the lamps were late." }] },
  ],
  rules: [],
  progression: { currency: "", xp: false, draft: [] },
  shape: {
    kind: "case", question: "Who cut the harbour bell down?", suspects: ["tove", "piet", "runa"], culprit: "runa", hearer: "brandt", need: 3,
    clues: [
      { id: "clean_cut", name: "Clean cut", text: "The rope end is cut clean. A worn rope would be ragged.", from: "thing", ref: "rope_end", region: "bell_house" },
      { id: "card_table", name: "Card table", text: "Piet sat at cards with me until midnight. He never left the table.", clears: ["piet"], from: "person", ref: "tove", region: "quay" },
      { id: "late_lamps", name: "Late lamps", text: "Tove lit the lamps an hour late that night. She never does that.", points: "tove", from: "person", ref: "piet", region: "bell_house" },
      { id: "stamped_knife", name: "Stamped knife", text: "A rigging knife lies in the mud here. The ferry company's stamp is on the handle.", points: "runa", from: "place", ref: "slipway", region: "boatyard", after: "clean_cut" },
      { id: "double_pay", name: "Double pay", text: "Runa Falk signed this a week ago. It pays her double if the ferry is lost.", points: "runa", clears: ["tove"], from: "thing", ref: "ferry_papers", region: "boatyard", after: "stamped_knife" },
    ],
  },
  endings: [
    { id: "every_clue", title: "Nothing Left to Ask", text: "Runa Falk was taken from her office with the papers in her hand. She did not deny it.", if: [{ test: "tally", ref: "right", op: "ge", n: 1 }, { test: "tally", ref: "clues", op: "ge", n: 5 }], tone: "bright" },
    { id: "right_name", title: "The Right Name", text: "Runa Falk was arrested before the morning tide. Her lawyer says the case is thin.", if: [{ test: "tally", ref: "right", op: "ge", n: 1 }], tone: "mixed" },
    { id: "wrong_name", title: "The Wrong Name", text: "Brandt locked up the wrong person. Runa Falk bought a new ferry in the spring.", if: [], tone: "dark" },
  ],
  win: { kind: "quest", ref: "", text: "The case is closed." },
  lose: { death: "respawn", text: "The fog comes in again." },
  text: { goal: "Find who cut the harbour bell down and tell Constable Brandt.", intro: ["The bell did not ring, and the ferry hit the rocks."], hints: [] },
};
