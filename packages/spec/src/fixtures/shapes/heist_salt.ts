import { LOOK, person, spot, type SpecInput } from "./base";

export const heistSalt: SpecInput = {
  version: 1,
  meta: {
    title: "The Salt Ledger", tagline: "The salt lords wrote it all down. Take the book.",
    synopsis: "The salt lords keep a ledger of every family they ruined. Ilse means to walk out of their counting house with it tonight.",
    seed: 902, view: "top", render: "2d", tone: "tense night job", minutes: 10, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Look the house over, choose a way in, take the ledger, get out.", fantasy: "A thief who planned it.", twist: "The way in is shut when you leave.", checklist: [] },
  look: LOOK,
  player: { name: "Ilse", look: { tags: "thief in a dark shawl" }, aim: "facing", abilities: ["dash"], primary: "cosh" },
  weapons: [{ id: "cosh", name: "Cosh", kind: "melee_swing", damage: 3, speed: 3, range: 2, count: 2 }],
  enemies: [
    { id: "house_guard", name: "House Guard", archetype: "chaser", look: { tags: "guard in a white coat with a baton" }, toughness: 2, speed: 2, power: 1 },
    { id: "yard_hound", name: "Yard Hound", archetype: "chaser", look: { tags: "lean grey hound" }, toughness: 1, speed: 3, power: 1 },
  ],
  bosses: [],
  npcs: [
    person("marta", "Marta Roos", "cook in a floury apron", "salt_street", "kitchen_window", "marta_talk"),
    person("joost", "Joost Pell", "boatman with a pole", "canal", "boat_landing", "joost_talk"),
  ],
  items: [
    { id: "ledger", name: "Salt Ledger", kind: "quest", desc: "", look: { tags: "thick account book" } },
    { id: "guard_coat", name: "White Coat", kind: "quest", desc: "", look: { tags: "folded white coat" } },
  ],
  objects: [
    { id: "strongbox", type: "chest", name: "Strongbox", region: "counting_house", at: "ledger_room", item: "ledger" },
    { id: "laundry_basket", type: "chest", name: "Laundry Basket", region: "canal", at: "drying_yard", item: "guard_coat" },
    { id: "coal_bill", type: "sign", name: "Coal Bill", region: "salt_street", at: "coal_chute", text: "Coal for the counting house. Tip it down the hatch." },
  ],
  regions: [
    {
      id: "salt_street", name: "Salt Street", biome: "village", layout: "top_town", size: "M", difficulty: 1, palette: "moonlit", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "landmark", ref: "coal_chute" }, { beat: "npc", ref: "marta" }, { beat: "exit" }],
      landmarks: [spot("kitchen_window", "Kitchen Window"), spot("coal_chute", "Coal Chute")],
      connections: [{ to: "counting_house" }, { to: "canal" }],
    },
    {
      id: "canal", name: "The Canal Bank", biome: "village", layout: "top_overworld", size: "S", difficulty: 1, palette: "moonlit", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "joost" }, { beat: "landmark", ref: "drying_yard" }],
      landmarks: [spot("boat_landing", "Boat Landing"), spot("drying_yard", "Drying Yard")],
      connections: [{ to: "salt_street" }],
    },
    {
      id: "counting_house", name: "Counting House", biome: "village", layout: "top_overworld", size: "M", difficulty: 2, palette: "moonlit", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "ambush" }, { beat: "landmark", ref: "clerk_hall" }, { beat: "ambush" }, { beat: "landmark", ref: "ledger_room" }],
      enemies: [{ enemy: "house_guard", weight: 2 }, { enemy: "yard_hound" }],
      landmarks: [spot("clerk_hall", "Clerk Hall"), spot("ledger_room", "Ledger Room")],
      connections: [{ to: "salt_street" }],
    },
  ],
  start: "salt_street",
  quests: [],
  dialogues: [
    { id: "marta_talk", starts: [{ node: "a" }], nodes: [{ id: "a", who: "marta", text: "They took my brother's boat over a sack of salt. I cook for them now." }] },
    { id: "joost_talk", starts: [{ node: "a" }], nodes: [{ id: "a", who: "joost", text: "Bring that book here and I will row all night. Do not make me wait for the guards." }] },
  ],
  rules: [],
  progression: { currency: "", xp: false, draft: [] },
  shape: {
    kind: "heist", target: "ledger", place: "counting_house", out: "canal",
    approaches: [
      { id: "front_door", name: "Front Door", desc: "The door is open to anybody who walks in as if they own salt." },
      { id: "coal_hatch", name: "Coal Hatch", desc: "The hatch drops into the back of the house. It is dirty and nobody watches it.", via: "coal_chute" },
      { id: "guard_gate", name: "Guard Gate", desc: "Guards change here at midnight. A white coat will pass.", item: "guard_coat", do: [{ do: "heal", n: 100 }] },
    ],
    intel: [
      { id: "guard_rounds", name: "Guard Rounds", desc: "Two of them eat in my kitchen at ten. They will not be at their posts.", region: "salt_street", from: "marta" },
      { id: "coal_delivery", name: "Coal Delivery", desc: "The coal bill says the hatch is never locked on a delivery day. That is today.", region: "salt_street", from: "coal_bill" },
      { id: "boat_time", name: "Boat Time", desc: "The tide turns at one. After that no boat can follow us.", region: "canal", from: "joost" },
    ],
    trouble: { text: "A bell rings in the walls. The strongbox was wired.", do: [] },
  },
  endings: [
    { id: "ghost", title: "Nobody Saw You", text: "The ledger was read aloud in the square at noon. The salt lords still ask who took it.", if: [{ test: "tally", ref: "alarms", op: "le", n: 4 }, { test: "flag", ref: "heist_know_guard_rounds" }], tone: "bright" },
    { id: "loud", title: "They Know Your Face", text: "The ledger was read aloud in the square at noon. Your picture went up on every wall by evening.", if: [], tone: "mixed" },
  ],
  win: { kind: "quest", ref: "", text: "The ledger is out of the house." },
  lose: { death: "respawn", text: "The guards throw you back into the street." },
  text: { goal: "Take the salt lords' ledger out of the counting house and get it to the canal.", intro: ["The ledger is on the top shelf of a house full of guards."], hints: [] },
};
