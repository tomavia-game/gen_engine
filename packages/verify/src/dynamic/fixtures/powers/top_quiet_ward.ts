export const topQuietWard = {
  version: 1,
  meta: {
    title: "Quiet Ward", tagline: "Get the serum out before the shift changes.",
    synopsis: "Dr. Sela Orr broke into a closed hospital with a clock that stops the world for a few seconds at a time.",
    seed: 4303, view: "top", render: "2d", tone: "quiet and tense", minutes: 10, difficulty: "standard",
  },
  brief: { loop: "Slip through a guarded hospital, stop time to pass what cannot be passed and take the serum to the lift.", fantasy: "A thief with a few seconds nobody else has.", twist: "Time stops when you say.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "melancholy", explore: "mysterious", combat: "tense", boss: "tense" } },
  player: { name: "Sela Orr", look: { tags: "doctor in a dark coat, top view" }, hp: 3, speed: 3, jump: 1, aim: "facing", abilities: [], primary: "baton" },
  weapons: [{ id: "baton", name: "Steel Baton", kind: "melee_swing", look: { tags: "short steel baton" }, damage: 3, speed: 4, range: 3, count: 2 }],
  enemies: [
    { id: "night_guard", name: "Night Guard", archetype: "chaser", look: { tags: "hospital guard with a torch" }, toughness: 2, speed: 2, power: 2, drops: [{ item: "bandage", chance: 0.3 }] },
    { id: "ward_dog", name: "Ward Dog", archetype: "charger", look: { tags: "guard dog" }, toughness: 2, speed: 3, power: 2 },
  ],
  bosses: [], npcs: [],
  items: [
    { id: "serum", name: "Serum Case", kind: "key", look: { tags: "small steel case" }, desc: "Four doses, still cold." },
    { id: "bandage", name: "Bandage", kind: "heal", look: { tags: "rolled bandage" }, n: 25 },
  ],
  objects: [{ id: "lift", type: "altar", name: "Service Lift", look: { tags: "lift doors with a call panel" }, region: "loading_bay", at: "lift_shaft", gate: { kind: "key", ref: "serum" } }],
  regions: [
    {
      id: "east_ward", name: "East Ward", biome: "lab", layout: "top_chambers", size: "S", difficulty: 2, palette: "frost_moon", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "rest" }, { beat: "exit" }],
      enemies: [{ enemy: "night_guard", weight: 1 }], connections: [{ to: "cold_store" }],
    },
    {
      id: "cold_store", name: "Cold Store", biome: "lab", layout: "top_dungeon", size: "S", difficulty: 4, palette: "frost_moon", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "treasure", ref: "serum" }, { beat: "exit" }],
      enemies: [{ enemy: "night_guard", weight: 1 }, { enemy: "ward_dog", weight: 1 }], connections: [{ to: "loading_bay" }],
    },
    {
      id: "loading_bay", name: "Loading Bay", biome: "lab", layout: "top_chambers", size: "S", difficulty: 5, palette: "frost_moon", lighting: "night",
      beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "landmark", ref: "lift_shaft" }],
      enemies: [{ enemy: "ward_dog", weight: 1 }], landmarks: [{ id: "lift_shaft", name: "Lift Shaft", tags: "open lift shaft with a panel" }],
    },
  ],
  start: "east_ward",
  quests: [{
    id: "take_it", title: "Take the Serum", desc: "The sick on Harbour Row will not last the week.", main: true, auto: true,
    stages: [
      { text: "Find the Serum Case", objective: { type: "collect", ref: "serum" } },
      { text: "Call the Service Lift", objective: { type: "activate", ref: "lift" } },
    ],
  }],
  signature: {
    name: "Held Breath", rule: "Time stops for a moment.", lesson: "", power: "time_stop", use: "tap", limit: "cooldown", strength: 4, price: "none",
    twists: [{ region: "loading_bay", twist: "faster" }], finale: "mastery",
  },
  win: { kind: "quest", ref: "take_it", text: "Sela is out with four doses." },
  lose: { death: "respawn", text: "Sela is caught." },
  text: { goal: "Take the Serum Case from the Cold Store and call the Service Lift in the Loading Bay.", intro: ["The guards change at four."], hints: [] },
};
