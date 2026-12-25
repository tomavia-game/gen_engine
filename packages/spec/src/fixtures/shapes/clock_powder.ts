import { LOOK, person, spot, type SpecInput } from "./base";

export const clockPowder: SpecInput = {
  version: 1,
  meta: {
    title: "The Same Morning", tagline: "The powder store blows up at noon. Then it is morning again.",
    synopsis: "Every day at noon the powder store blows up and takes the street with it. Hanne wakes up that same morning and remembers.",
    seed: 904, view: "top", render: "2d", tone: "plain and uneasy", minutes: 10, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Live the day, learn something, live it again better.", fantasy: "The only one who remembers.", twist: "The person who knows tells you too late.", checklist: [] },
  look: LOOK,
  player: { name: "Hanne", look: { tags: "clerk in a green coat" }, aim: "facing", abilities: ["dash"], primary: "umbrella" },
  weapons: [{ id: "umbrella", name: "Umbrella", kind: "melee_swing", damage: 3, speed: 3, range: 2, count: 2 }],
  enemies: [{ id: "stray", name: "Stray Dog", archetype: "chaser", look: { tags: "thin stray dog" }, toughness: 1, speed: 3, power: 1 }],
  bosses: [],
  npcs: [
    person("fen", "Fen Aldis", "watchman with a dead pipe", "market_street", "watch_post", "fen_talk"),
    person("lotte", "Lotte Kruys", "carter beside a heavy horse", "river_road", "cart_stand", "lotte_talk"),
  ],
  items: [],
  objects: [{ id: "water_valve", type: "switch", name: "Water Valve", region: "powder_store", at: "fuse_room", flag: "fuse_wet" }],
  regions: [
    {
      id: "market_street", name: "Market Street", biome: "village", layout: "top_town", size: "S", difficulty: 1, palette: "golden_hour", lighting: "day",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "fen" }, { beat: "exit" }],
      landmarks: [spot("watch_post", "Watch Post")],
      connections: [{ to: "powder_store", gate: { kind: "flag", ref: "knows_word" } }, { to: "river_road" }],
    },
    {
      id: "river_road", name: "River Road", biome: "village", layout: "top_overworld", size: "S", difficulty: 1, palette: "golden_hour", lighting: "day",
      beats: [{ beat: "intro" }, { beat: "ambush" }, { beat: "npc", ref: "lotte" }],
      enemies: [{ enemy: "stray" }],
      landmarks: [spot("cart_stand", "Cart Stand")],
      connections: [{ to: "market_street" }],
    },
    {
      id: "powder_store", name: "Powder Store", biome: "village", layout: "top_dungeon", size: "S", difficulty: 1, palette: "golden_hour", lighting: "interior",
      beats: [{ beat: "intro" }, { beat: "landmark", ref: "fuse_room" }],
      landmarks: [spot("fuse_room", "Fuse Room")],
      connections: [{ to: "market_street" }],
    },
  ],
  start: "market_street",
  quests: [],
  dialogues: [
    {
      id: "fen_talk", starts: [{ node: "late", if: [{ test: "flag", ref: "clock_lost_powder" }] }, { node: "a" }],
      nodes: [
        { id: "a", who: "fen", text: "Nobody goes into the powder store without the word. I am not giving it to a clerk." },
        { id: "late", who: "fen", text: "The word was Kestrel. I should have let you in this morning.", do: [{ do: "set_flag", ref: "knows_word" }] },
      ],
    },
    {
      id: "lotte_talk", starts: [{ node: "after", if: [{ test: "flag", ref: "cart_held" }] }, { node: "a" }],
      nodes: [
        { id: "a", who: "lotte", text: "I take the river bend at two. The horse knows it.", choices: [{ text: "The brake will snap at the bend.", next: "after", do: [{ do: "set_flag", ref: "cart_held" }] }, { text: "Good luck.", next: "end" }] },
        { id: "after", who: "lotte", text: "How did you know about the brake? Never mind. I will walk him down." },
      ],
    },
  ],
  rules: [],
  progression: { currency: "", xp: false, draft: [] },
  shape: {
    kind: "clock", mode: "loop", span: 1, what: "Until the day starts again",
    moments: [
      { id: "powder", at: 4, name: "Powder Store Fire", text: "The powder store blows up. Fen Aldis sits in the road with his hands over his ears.", saved: "fuse_wet" },
      { id: "cart", at: 8, name: "Cart Crash", text: "Lotte's cart went off the river bend with Lotte on it.", saved: "cart_held" },
    ],
    keep: ["knows_word"],
  },
  endings: [
    { id: "quick", title: "The Second Morning", text: "At noon nothing blew up. Fen Aldis asked how a clerk knew the word.", if: [{ test: "var", ref: "clock_day", op: "le", n: 2 }], tone: "bright" },
    { id: "slow", title: "A Day at Last", text: "At noon nothing blew up. You slept for two days, and they were two different days.", if: [], tone: "mixed" },
  ],
  win: { kind: "quest", ref: "", text: "Tomorrow comes." },
  lose: { death: "respawn", text: "You wake up on the cobbles." },
  text: { goal: "Stop the powder store fire and the cart crash on the same day.", intro: ["At noon the powder store blew up. Then it was morning again."], hints: [] },
};
