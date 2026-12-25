export const sideUndercroft = {
  version: 1,
  meta: {
    title: "The Weir House", tagline: "Shut the sluice before the river takes the house.",
    synopsis: "Inge Marrow goes down under the weir house to shut the main sluice. The pump that cracked it also broke the pull of the ground.",
    seed: 4101, view: "side", render: "2d", tone: "tense and wet", minutes: 10, difficulty: "standard",
  },
  brief: { loop: "Walk, climb and turn over through the cellars, take the wheel key and shut the sluice.", fantasy: "A mechanic in a house that no longer agrees which way is down.", twist: "Down can be changed.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "melancholy", explore: "mysterious", combat: "tense", boss: "tense" } },
  player: { name: "Inge Marrow", look: { tags: "woman in a waxed coat and boots, side view" }, hp: 3, speed: 3, jump: 3, aim: "facing", abilities: [], primary: "spanner" },
  weapons: [{ id: "spanner", name: "Pipe Spanner", kind: "melee_swing", look: { tags: "long steel spanner" }, damage: 3, speed: 3, range: 3, count: 2 }],
  enemies: [
    { id: "drain_rat", name: "Drain Rat", archetype: "walker", look: { tags: "large wet rat" }, toughness: 1, speed: 2, power: 1 },
    { id: "loose_valve", name: "Loose Valve", archetype: "walker", look: { tags: "brass valve crawling on pipe legs" }, toughness: 2, speed: 2, power: 2, drops: [{ item: "bandage", chance: 0.3 }] },
  ],
  bosses: [], npcs: [],
  items: [
    { id: "wheel_key", name: "Wheel Key", kind: "key", look: { tags: "heavy iron key" }, desc: "Fits the sluice wheel." },
    { id: "bandage", name: "Bandage", kind: "heal", look: { tags: "rolled bandage" }, n: 25 },
  ],
  objects: [{ id: "sluice", type: "altar", name: "Main Sluice", look: { tags: "iron wheel on a pipe" }, region: "pump_hall", at: "wheel", gate: { kind: "key", ref: "wheel_key" } }],
  regions: [
    {
      id: "cellar", name: "The Cellars", biome: "dungeon", layout: "side_linear", size: "M", difficulty: 2, palette: "frost_moon", lighting: "dark",
      beats: [{ beat: "intro" }, { beat: "platforming" }, { beat: "rest" }, { beat: "exit" }],
      enemies: [{ enemy: "drain_rat", weight: 1 }], connections: [{ to: "pipe_shaft" }],
    },
    {
      id: "pipe_shaft", name: "The Pipe Shaft", biome: "dungeon", layout: "side_vertical", size: "M", difficulty: 4, palette: "frost_moon", lighting: "dark",
      beats: [{ beat: "intro" }, { beat: "vertical" }, { beat: "treasure", ref: "wheel_key" }, { beat: "exit" }],
      enemies: [{ enemy: "drain_rat", weight: 2 }, { enemy: "loose_valve", weight: 1 }], connections: [{ to: "pump_hall" }],
    },
    {
      id: "pump_hall", name: "The Pump Hall", biome: "dungeon", layout: "side_hub", size: "M", difficulty: 5, palette: "frost_moon", lighting: "dark",
      beats: [{ beat: "intro" }, { beat: "gauntlet" }, { beat: "landmark", ref: "wheel" }],
      enemies: [{ enemy: "loose_valve", weight: 1 }], landmarks: [{ id: "wheel", name: "Sluice Wheel", tags: "iron wheel on a pipe" }],
    },
  ],
  start: "cellar",
  quests: [{
    id: "shut_it", title: "Close the Sluice", desc: "The river is coming through the pump hall.", main: true, auto: true,
    stages: [
      { text: "Find the Wheel Key", objective: { type: "collect", ref: "wheel_key" } },
      { text: "Use the wheel on the Main Sluice", objective: { type: "activate", ref: "sluice" } },
    ],
  }],
  signature: {
    name: "The Turn", rule: "Down can be changed.", lesson: "", power: "gravity_flip", use: "tap", limit: "free", strength: 3, price: "none",
    twists: [{ region: "pipe_shaft", twist: "borrowed" }], finale: "escape",
  },
  win: { kind: "quest", ref: "shut_it", text: "The sluice is shut and Inge is out." },
  lose: { death: "respawn", text: "Inge is hurt." },
  text: { goal: "Take the Wheel Key from the Pipe Shaft and shut the Main Sluice in the Pump Hall.", intro: ["The pump has cracked and the river is coming in."], hints: [] },
};
