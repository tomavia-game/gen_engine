export const sideLowWater = {
  version: 1,
  meta: {
    title: "Low Water", tagline: "Start the pumps before the harbour floods.",
    synopsis: "The night crew left the harbour pumps switched off. Nell Varga has a fire hose and until morning to get to the pump hall.",
    seed: 4120, view: "side", render: "2d", tone: "tense and dry", minutes: 10, difficulty: "standard",
  },
  brief: { loop: "Cross the harbour, throw water where it helps, reach the pump hall and start the pumps.", fantasy: "One person against a flood.", twist: "Water carries the current that opens every lock.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "tense", explore: "tense", combat: "tense", boss: "epic" } },
  player: { name: "Nell Varga", look: { tags: "woman in a yellow raincoat with a fire hose" }, hp: 3, speed: 3, jump: 3, aim: "facing", abilities: ["dash"], primary: "wrench", secondary: "" },
  weapons: [{ id: "wrench", name: "Pipe Wrench", kind: "melee_swing", look: { tags: "long steel pipe wrench" }, damage: 3, speed: 3, range: 3, count: 2 }],
  enemies: [
    { id: "looter", name: "Looter", archetype: "chaser", look: { tags: "man in a dark hooded jacket with a crowbar" }, toughness: 2, speed: 2, power: 2 },
    { id: "guard_dog", name: "Guard Dog", archetype: "walker", look: { tags: "black guard dog" }, toughness: 1, speed: 3, power: 1 },
  ],
  bosses: [{
    id: "foreman", name: "Harlan Pike", title: "Night Foreman", look: { tags: "huge man in oilskins with a boat hook", scale: 1.2 }, toughness: 2, movement: "patrol",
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
    { id: "pump_hall", name: "The Pump Hall", biome: "factory", layout: "side_linear", size: "S", difficulty: 4, palette: "storm", lighting: "dark", weather: "none", beats: [{ beat: "intro" }, { beat: "rest" }, { beat: "boss" }, { beat: "landmark", ref: "pump_bed" }], boss: "foreman", landmarks: [{ id: "pump_bed", name: "Pump Bed", tags: "concrete floor with a large iron pump" }], intro: "The Pump Hall" },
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
