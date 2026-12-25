export const topFireSeason = {
  version: 1,
  meta: {
    title: "Fire Season", tagline: "Burn a way through to the wells.",
    synopsis: "The company has walled off the wells with dry brush and wire. Tomas Oru has a can of lamp oil and a brother on the other side.",
    seed: 7731, view: "top", render: "2d", tone: "dry and angry", minutes: 10, difficulty: "standard",
  },
  brief: { loop: "Pour oil, light it from far away, walk through what is left.", fantasy: "Getting even with a company.", twist: "The fire takes whatever the oil touches, the bridges too.", checklist: [] },
  look: { treatment: "painted", uiTheme: "parchment", sfxKit: "soft", health: "bar", music: { title: "tense", explore: "tense", combat: "tense", boss: "epic" } },
  player: { name: "Tomas Oru", look: { tags: "young man in a dust coat with an oil can" }, hp: 3, speed: 3, aim: "twin_stick", abilities: [], primary: "machete", secondary: "" },
  weapons: [{ id: "machete", name: "Machete", kind: "melee_swing", look: { tags: "worn steel machete" }, damage: 3, speed: 3, range: 3, count: 2 }],
  enemies: [
    { id: "company_man", name: "Company Man", archetype: "shooter", look: { tags: "man in a grey company uniform with a rifle" }, toughness: 2, speed: 2, power: 2 },
    { id: "yard_dog", name: "Yard Dog", archetype: "chaser", look: { tags: "thin brown dog" }, toughness: 1, speed: 3, power: 1 },
  ],
  bosses: [{
    id: "overseer", name: "Cole Harrow", title: "Company Overseer", look: { tags: "tall man in a white suit with a whip", scale: 1.2 }, toughness: 2, movement: "stalk",
    phases: [
      { untilHpPct: 50, attacks: [{ pattern: "sweep_melee", power: 2, speed: 2 }, { pattern: "fan", power: 2, speed: 2 }], bark: "This water is paid for." },
      { untilHpPct: 0, attacks: [{ pattern: "charge", power: 2, speed: 3 }, { pattern: "fan", power: 2, speed: 2 }], bark: "Your brother signed his name." },
    ],
    intro: "You burned company property.", defeat: "Take him. Take the well too.",
  }],
  npcs: [], items: [{ id: "water_skin", name: "Water Skin", kind: "heal", look: { tags: "leather water skin" }, n: 25 }],
  objects: [],
  regions: [
    { id: "dry_fields", name: "The Dry Fields", biome: "farm", layout: "top_overworld", size: "S", difficulty: 2, palette: "golden_hour", lighting: "day", weather: "dust", beats: [{ beat: "intro" }, { beat: "ambush" }, { beat: "rest" }, { beat: "exit" }], enemies: [{ enemy: "yard_dog", weight: 1 }], connections: [{ to: "store_houses" }], intro: "The Dry Fields" },
    { id: "store_houses", name: "The Store Houses", biome: "desert", layout: "top_dungeon", size: "S", difficulty: 3, palette: "golden_hour", lighting: "dusk", weather: "dust", beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "rest" }, { beat: "exit" }], enemies: [{ enemy: "company_man", weight: 1 }, { enemy: "yard_dog", weight: 1 }], connections: [{ to: "well_yard" }], intro: "The Store Houses" },
    { id: "well_yard", name: "The Well Yard", biome: "ruins", layout: "top_arena", size: "S", difficulty: 4, palette: "golden_hour", lighting: "dusk", weather: "dust", beats: [{ beat: "rest" }, { beat: "boss" }], boss: "overseer", intro: "The Well Yard" },
  ],
  start: "dry_fields",
  quests: [{
    id: "open_wells", title: "The Company Wells", desc: "Their brother is locked in the well yard over a debt.", main: true, auto: true,
    stages: [
      { text: "Get through the fields to the Store Houses", objective: { type: "reach", ref: "store_houses" } },
      { text: "Beat Cole Harrow", objective: { type: "defeat", ref: "overseer" } },
    ],
  }],
  win: { kind: "quest", ref: "open_wells", text: "They walked home with the gate still burning behind them." },
  lose: { death: "respawn", text: "The company still has the wells." },
  text: { goal: "Get to the Well Yard and beat Cole Harrow.", intro: ["The company has the wells and Tomas has a can of oil."], hints: [] },
  signature: {
    name: "The Oil Can", rule: "", lesson: "", power: "pour", substance: "oil", use: "tap", limit: "free", strength: 3, price: "none",
    second: { power: "pour", substance: "fire", region: "store_houses" }, twists: [], finale: "escape",
  },
};
