import type { z } from "zod";
import type { GameSpec } from "@gen/spec";

type Written = z.input<typeof GameSpec>;

export const LOW_WATER: Written = {
  version: 1,
  meta: {
    title: "Low Water", tagline: "Start the pumps before the harbour floods.",
    synopsis: "The night crew left the harbour pumps switched off. Nell Varga has a fire hose and until morning to get to the pump hall.",
    seed: 4120, view: "side", render: "2d", tone: "tense and dry", minutes: 10, difficulty: "standard",
  },
  brief: { loop: "Cross the harbour, throw water where it helps, reach the pump hall and start the pumps.", fantasy: "One person against a flood.", twist: "Water carries the current that opens every lock.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "tense", explore: "tense", combat: "tense", boss: "epic" } },
  player: { name: "Nell Varga", look: { tags: "woman in a yellow raincoat with a fire hose" }, hp: 3, speed: 3, jump: 3, aim: "facing", abilities: [], primary: "wrench", secondary: "" },
  weapons: [{ id: "wrench", name: "Pipe Wrench", kind: "melee_swing", look: { tags: "long steel pipe wrench" }, damage: 3, speed: 3, range: 3, count: 2 }],
  enemies: [
    { id: "looter", name: "Looter", archetype: "chaser", look: { tags: "man in a dark hooded jacket with a crowbar" }, toughness: 2, speed: 2, power: 2 },
    { id: "guard_dog", name: "Guard Dog", archetype: "walker", look: { tags: "black guard dog" }, toughness: 1, speed: 3, power: 1 },
  ],
  bosses: [{
    id: "foreman", name: "Harlan Pike", title: "Night Foreman", look: { tags: "huge man in oilskins with a boat hook", scale: 1.2 }, toughness: 2, movement: "stalk",
    phases: [
      { untilHpPct: 50, attacks: [{ pattern: "sweep_melee", power: 2, speed: 2 }, { pattern: "charge", power: 2, speed: 2 }], bark: "Those pumps stay off." },
      { untilHpPct: 0, attacks: [{ pattern: "slam", power: 3, speed: 2 }, { pattern: "charge", power: 2, speed: 3 }], bark: "You will drown with the rest of them." },
    ],
    intro: "I was paid to leave them off.", defeat: "Start them, then. See who thanks you.",
  }],
  npcs: [], items: [{ id: "bandage", name: "Bandage", kind: "heal", look: { tags: "white bandage roll" }, n: 25 }],
  objects: [{ id: "main_pump", type: "altar", name: "Main Pump", look: { tags: "large iron water pump with a red wheel" }, region: "pump_hall", at: "pump_bed", gate: { kind: "boss", ref: "foreman" } }],
  regions: [
    { id: "quay", name: "The Quay", biome: "harbor", layout: "side_linear", size: "S", difficulty: 2, palette: "storm", lighting: "night", weather: "rain", beats: [{ beat: "intro" }, { beat: "platforming" }, { beat: "gauntlet" }, { beat: "rest" }, { beat: "exit" }], enemies: [{ enemy: "guard_dog", weight: 1 }], connections: [{ to: "switch_yard" }], intro: "The Quay" },
    { id: "switch_yard", name: "The Switch Yard", biome: "factory", layout: "side_linear", size: "S", difficulty: 3, palette: "storm", lighting: "night", weather: "rain", beats: [{ beat: "intro" }, { beat: "gauntlet" }, { beat: "rest" }, { beat: "platforming" }, { beat: "exit" }], enemies: [{ enemy: "looter", weight: 2 }, { enemy: "guard_dog", weight: 1 }], connections: [{ to: "pump_hall" }], intro: "The Switch Yard" },
    { id: "pump_hall", name: "The Pump Hall", biome: "factory", layout: "side_arena", size: "S", difficulty: 4, palette: "storm", lighting: "dark", weather: "none", beats: [{ beat: "rest" }, { beat: "boss" }, { beat: "landmark", ref: "pump_bed" }], boss: "foreman", landmarks: [{ id: "pump_bed", name: "Pump Bed", tags: "concrete floor with a large iron pump" }], intro: "The Pump Hall" },
  ],
  start: "quay",
  quests: [{
    id: "start_pumps", title: "Start the Pumps", desc: "The harbour floods at dawn unless the pumps run.", main: true, auto: true,
    stages: [
      { text: "Cross the quay to the Switch Yard", objective: { type: "reach", ref: "switch_yard" } },
      { text: "Beat Harlan Pike", objective: { type: "defeat", ref: "foreman" } },
      { text: "Start the Main Pump", objective: { type: "activate", ref: "main_pump" } },
    ],
  }],
  win: { kind: "quest", ref: "start_pumps", text: "The pumps ran all morning. The water stopped one step below the doors." },
  lose: { death: "respawn", text: "The water is still coming up." },
  text: { goal: "Get to the Pump Hall, beat Harlan Pike and start the Main Pump.", intro: ["The harbour pumps are off and the tide is coming in."], hints: [] },
  signature: {
    name: "The Hose", rule: "", lesson: "", power: "pour", substance: "water", use: "tap", limit: "charges", strength: 3, price: "none",
    second: { power: "pour", substance: "charge", region: "switch_yard" }, twists: [], finale: "mastery",
  },
};

export const FIRE_SEASON: Written = {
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
