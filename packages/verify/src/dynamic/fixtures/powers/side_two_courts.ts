export const sideTwoCourts = {
  version: 1,
  meta: {
    title: "Court of Salt", tagline: "The fire took one court and spared the other.",
    synopsis: "Oren Vask steps between the court as it stood and the court as it burned to take back a ledger.",
    seed: 4202, view: "side", render: "2d", tone: "cold and bitter", minutes: 10, difficulty: "standard",
  },
  brief: { loop: "Step between two versions of one palace, take the ledger and put it on the scale.", fantasy: "A clerk who can walk through the night of the fire.", twist: "Every wall stands in only one version.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "melancholy", explore: "mysterious", combat: "tense", boss: "tense" } },
  player: { name: "Oren Vask", look: { tags: "clerk in a long grey coat with a cane sword, side view" }, hp: 3, speed: 3, jump: 3, aim: "facing", abilities: [], primary: "cane_sword" },
  weapons: [{ id: "cane_sword", name: "Cane Sword", kind: "melee_swing", look: { tags: "thin sword" }, damage: 3, speed: 4, range: 3, count: 3 }],
  enemies: [
    { id: "court_guard", name: "Court Guard", archetype: "guard", look: { tags: "guard with a halberd" }, toughness: 3, speed: 2, power: 2, drops: [{ item: "bandage", chance: 0.3 }] },
    { id: "ash_hound", name: "Ash Hound", archetype: "charger", look: { tags: "dog made of ash" }, toughness: 2, speed: 3, power: 2 },
  ],
  bosses: [], npcs: [],
  items: [
    { id: "ledger", name: "Salt Ledger", kind: "key", look: { tags: "burned account book" }, desc: "Who was paid to lock the doors." },
    { id: "bandage", name: "Bandage", kind: "heal", look: { tags: "rolled bandage" }, n: 25 },
  ],
  objects: [{ id: "scale", type: "altar", name: "Judge's Scale", look: { tags: "tall brass scale" }, region: "judge_room", at: "bench", gate: { kind: "key", ref: "ledger" } }],
  regions: [
    {
      id: "gallery", name: "The Long Gallery", biome: "ruins", layout: "side_linear", size: "S", difficulty: 2, palette: "ember_dusk", lighting: "dusk",
      beats: [{ beat: "intro" }, { beat: "platforming" }, { beat: "rest" }, { beat: "exit" }],
      enemies: [{ enemy: "ash_hound", weight: 1 }], connections: [{ to: "archive" }],
    },
    {
      id: "archive", name: "The Archive", biome: "ruins", layout: "side_hub", size: "S", difficulty: 4, palette: "frost_moon", lighting: "dark",
      beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "treasure", ref: "ledger" }, { beat: "exit" }],
      enemies: [{ enemy: "court_guard", weight: 1 }], connections: [{ to: "judge_room" }],
    },
    {
      id: "judge_room", name: "The Judge's Room", biome: "ruins", layout: "side_linear", size: "S", difficulty: 5, palette: "frost_moon", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "landmark", ref: "bench" }],
      enemies: [{ enemy: "court_guard", weight: 1 }, { enemy: "ash_hound", weight: 1 }], landmarks: [{ id: "bench", name: "The Bench", tags: "judge's bench of black wood" }],
    },
  ],
  start: "gallery",
  quests: [{
    id: "weigh_it", title: "Weigh the Ledger", desc: "The ledger names who locked the doors.", main: true, auto: true,
    stages: [
      { text: "Find the Salt Ledger", objective: { type: "collect", ref: "ledger" } },
      { text: "Put the ledger on the Judge's Scale", objective: { type: "activate", ref: "scale" } },
    ],
  }],
  signature: {
    name: "Other Night", rule: "The court stands in two versions.", lesson: "", power: "world_swap", use: "tap", limit: "free", strength: 3, price: "none",
    second: { power: "size_shift", region: "judge_room" }, twists: [], finale: "duel",
  },
  win: { kind: "quest", ref: "weigh_it", text: "The judge's name is on the first page." },
  lose: { death: "respawn", text: "Oren is hurt." },
  text: { goal: "Take the Salt Ledger from the Archive and put it on the Judge's Scale.", intro: ["The court burned eleven years ago tonight."], hints: [] },
};
