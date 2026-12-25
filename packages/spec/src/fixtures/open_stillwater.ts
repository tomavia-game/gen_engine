import type { z } from "zod";
import type { GameSpec } from "../spec";

export const openStillwater: z.input<typeof GameSpec> = {
  version: 1,
  meta: {
    title: "The Savings of Stillwater", tagline: "The bank closed its doors with everybody's money inside.",
    synopsis: "Castell Bank shut on Friday with the savings of four streets behind its doors. Nell Arkwright fixes roofs. She knows three ways into any building in town.",
    seed: 4411, view: "top", render: "3d", guidance: "goal", tone: "plain, dry and warm", minutes: 15, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Learn how the bank works, pick a way in, get the money out.", fantasy: "The roofer who robs a bank back.", twist: "What people tell you empties the halls you walk through.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "tense", explore: "mechanical", combat: "frantic", boss: "epic" } },
  player: { name: "Nell Arkwright", look: { tags: "roofer in a canvas jacket with a coil of rope" }, hp: 4, speed: 3, aim: "twin_stick", abilities: ["sprint", "hotwire", "sneak"], primary: "pry_bar", items: [{ item: "marks", n: 40 }] },
  weapons: [
    { id: "pry_bar", name: "Pry Bar", kind: "melee_swing", look: { tags: "long iron pry bar" }, damage: 3, speed: 4, range: 2, count: 3 },
    { id: "nail_gun", name: "Nail Gun", kind: "ranged_shot", look: { tags: "yellow nail gun" }, damage: 2, speed: 3, range: 3, ammo: "nails", mag: 3 },
  ],
  enemies: [
    { id: "constable", name: "Constable", archetype: "chaser", look: { tags: "constable in a long grey coat" }, toughness: 1, speed: 3, power: 1, faction: "constables" },
    { id: "bank_guard", name: "Bank Guard", archetype: "chaser", look: { tags: "bank guard in a green uniform" }, toughness: 1, speed: 2, power: 1, faction: "castell_men" },
    { id: "bank_shooter", name: "Bank Rifleman", archetype: "shooter", look: { tags: "bank guard in a green uniform with a rifle" }, toughness: 1, speed: 2, power: 1, faction: "castell_men" },
  ],
  bosses: [],
  npcs: [
    {
      id: "osk", name: "Osk Brandt", role: "locksmith, lost his shop money in the bank", look: { tags: "old locksmith in a leather apron" }, region: "lowgate", at: "brandt_locks",
      bible: { personality: "Careful with keys and with people.", voice: "Counts before he answers.", wants: "His shop money back." },
      memory: { minds: ["broken_word", "help"], tells: ["tilde"], leaves: false, gift: "", lines: [{ regard: "cold", text: "You walked out on me once. I have not forgotten." }, { regard: "loyal", text: "You did what you said you would. Not many do." }] },
      barks: [{ if: [], text: "Forty years of keys, and I cannot open my own bank." }],
    },
    {
      id: "tilde", name: "Tilde Moor", role: "pump keeper on the quay", look: { tags: "pump keeper in rubber boots and a yellow coat" }, region: "quayside", at: "pump_house",
      bible: { personality: "Has kept one job for twenty years and is done with it.", voice: "Dry, a little loud over the pumps.", wants: "Somebody to notice when the pumps stop." },
      memory: { minds: ["broken_word", "help", "harm"], tells: ["osk"], leaves: false, gift: "", lines: [{ regard: "warm", text: "Osk says you keep your word." }, { regard: "cold", text: "Osk told me about you. Mind the step." }] },
      barks: [{ if: [], text: "If these pumps stop, Bankside is a pond by midnight." }],
    },
    {
      id: "ruben", name: "Ruben Castell", role: "the banker's son, sells what he can carry", look: { tags: "young man in a fine coat with a torn sleeve" }, region: "bankside", at: "castell_steps",
      bible: { personality: "Ashamed and hungry.", voice: "Polite until he is not.", wants: "To be gone before Monday." },
      shop: [{ item: "nail_gun_item", price: 40 }, { item: "nails", price: 10 }, { item: "bandage", price: 10 }],
      memory: { minds: ["harm", "theft"], tells: [], leaves: false, gift: "", lines: [{ regard: "hates", text: "Buy it somewhere else." }] },
      barks: [{ if: [], text: "My father still says it was the weather." }],
    },
  ],
  items: [
    { id: "marks", name: "Marks", kind: "currency", look: { tags: "paper banknotes" }, n: 1 },
    { id: "bandage", name: "Bandage", kind: "consumable", look: { tags: "roll of white bandage" }, n: 50 },
    { id: "nail_gun_item", name: "Nail Gun", kind: "weapon", look: { tags: "yellow nail gun" }, ref: "nail_gun" },
    { id: "nails", name: "Nails", kind: "ammo", look: { tags: "box of nails" }, ref: "nail_gun", n: 3 },
    { id: "floor_plan", name: "Floor Plan", kind: "quest", look: { tags: "rolled blue floor plan" } },
    { id: "savings_box", name: "Savings Box", kind: "quest", look: { tags: "steel cash box with a green label" } },
  ],
  objects: [
    { id: "savings_safe", type: "chest", name: "Open Safe", region: "castell_bank", at: "vault_room", item: "savings_box" },
    { id: "loft_bed", type: "safehouse", name: "Nell's Loft", region: "lowgate", at: "roofers_loft" },
  ],
  vehicles: [
    { id: "ladder_van", name: "Ladder Van", kind: "heavy", look: { tags: "white van with ladders on the roof" }, speed: 3, handling: 3, toughness: 4, traffic: 2 },
    { id: "town_car", name: "Town Car", kind: "car", look: { tags: "small blue car" }, speed: 3, handling: 4, toughness: 3, traffic: 4 },
    { id: "patrol_car", name: "Patrol Car", kind: "car", look: { tags: "grey police car with a light bar" }, speed: 3, handling: 3, toughness: 3, siren: true },
  ],
  factions: [
    { id: "constables", name: "Constables", kind: "law", color: "#5a7fb0", members: ["constable"], vehicles: ["patrol_car"], ranks: [{ stars: 1, enemy: "constable" }, { stars: 2, enemy: "constable", vehicle: "patrol_car" }, { stars: 3, enemy: "constable", vehicle: "patrol_car" }] },
    { id: "castell_men", name: "Castell's Guards", kind: "gang", color: "#4e9a5b", members: ["bank_guard", "bank_shooter"], attitude: "neutral" },
  ],
  peds: [
    { id: "saver", look: { tags: "woman in a brown coat holding a bank book" }, lines: ["Eleven years in that book.", "They say Monday. They said Monday last week."], nerve: "call" },
    { id: "porter", look: { tags: "porter in a flat cap" }, lines: ["The bank has two lorries round the back.", "Nobody is paid until it opens."], nerve: "flee" },
  ],
  regions: [
    {
      id: "lowgate", name: "Lowgate", biome: "city", layout: "top_open", size: "S", difficulty: 1, palette: "golden_hour", lighting: "dusk",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "osk" }],
      landmarks: [
        { id: "roofers_loft", name: "Nell's Loft", tags: "brick loft with ladders against the wall", poi: "safehouse" },
        { id: "brandt_locks", name: "Brandt Locks", tags: "locksmith's shop with a big key over the door", poi: "hangout" },
        { id: "slate_yard", name: "Slate Yard", tags: "yard stacked with roof slates", poi: "landmark" },
      ],
      connections: [{ to: "quayside" }, { to: "bankside" }], district: { style: "oldtown", density: 4, traffic: 2, peds: 3, water: "none" },
    },
    {
      id: "quayside", name: "Quayside", biome: "harbor", layout: "top_open", size: "S", difficulty: 2, palette: "storm_teal", lighting: "dusk",
      beats: [{ beat: "npc", ref: "tilde" }],
      landmarks: [
        { id: "pump_house", name: "Pump House", tags: "brick pump house with two pipes", poi: "landmark" },
        { id: "ferry_steps", name: "Ferry Steps", tags: "stone steps down to a ferry landing", poi: "dock" },
      ],
      connections: [{ to: "lowgate" }], district: { style: "harbor", density: 3, traffic: 2, peds: 2, water: "coast" },
    },
    {
      id: "bankside", name: "Bankside", biome: "downtown", layout: "top_open", size: "S", difficulty: 3, palette: "neon_night", lighting: "dusk",
      beats: [{ beat: "npc", ref: "ruben" }],
      landmarks: [
        { id: "castell_steps", name: "Castell Steps", tags: "wide marble steps with a queue of people", poi: "landmark" },
        { id: "records_office", name: "Records Office", tags: "stone office with tall windows", poi: "landmark" },
      ],
      connections: [{ to: "lowgate" }, { to: "castell_bank" }], district: { style: "downtown", density: 4, traffic: 3, peds: 3, water: "none" },
    },
    {
      id: "castell_bank", name: "Castell Bank", biome: "castle", layout: "top_dungeon", size: "S", difficulty: 3, palette: "moonlit", lighting: "interior",
      beats: [{ beat: "intro" }, { beat: "combat_room" }, { beat: "landmark", ref: "vault_room" }],
      enemies: [{ enemy: "bank_guard", weight: 3 }, { enemy: "bank_shooter", weight: 1 }],
      landmarks: [{ id: "vault_room", name: "Vault Room", tags: "steel room with a round door standing open" }],
      connections: [{ to: "bankside" }],
    },
  ],
  start: "lowgate",
  quests: [
    {
      id: "s1_van", title: "The Ladder Van", desc: "Osk needs a van that nobody looks at twice.", main: true,
      stages: [{ text: "Take the ladder van", objective: { type: "steal", ref: "ladder_van", to: "brandt_locks" }, begin: [{ do: "spawn_vehicle", ref: "ladder_van", n: 1, at: "slate_yard" }], fail: [{ kind: "vehicle_wrecked", ref: "ladder_van" }] }],
      mission: { kind: "story", giver: "osk", reward: 2, act: 1 },
    },
    {
      id: "s2_plan", title: "What the Clerk Copied", desc: "The records office has the drawings of the bank.", main: true,
      stages: [
        { text: "Pick up the floor plan", objective: { type: "collect", ref: "floor_plan" }, begin: [{ do: "spawn_item", ref: "floor_plan", at: "records_office" }] },
        { text: "Lose the constables", objective: { type: "escape", n: 1 }, begin: [{ do: "add_wanted", n: 1 }] },
        { text: "Bring Osk the floor plan", objective: { type: "deliver", ref: "floor_plan", to: "osk" } },
      ],
      mission: { kind: "story", giver: "osk", requires: [{ kind: "quest", ref: "s1_van" }], reward: 2, act: 1 },
    },
    {
      id: "s3_pumps", title: "Let It Rain", desc: "Tilde has kept Bankside dry for twenty years without a rise.", main: true,
      stages: [
        { text: "Talk to Tilde", objective: { type: "talk", ref: "tilde" } },
        { text: "Go to the Ferry Steps before the tide turns", objective: { type: "reach", ref: "ferry_steps" }, timer: 3, fail: [{ kind: "time_out" }] },
      ],
      rewards: [{ do: "scar", ref: "bankside_flood" }],
      mission: { kind: "story", giver: "tilde", requires: [{ kind: "quest", ref: "s2_plan" }], reward: 2, act: 2 },
    },
    {
      id: "s4_bank", title: "Everybody's Money", desc: "The savings of four streets are in one steel box.", main: true,
      stages: [{ text: "Choose a way into Castell Bank", objective: { type: "choice", ref: "heist_way" } }],
      mission: { kind: "finale", giver: "osk", requires: [{ kind: "quest", ref: "s3_pumps" }], reward: 4, act: 2 },
    },
    {
      id: "side_slates", title: "Slates for the Queue", desc: "The people on the steps have stood in the rain since Friday.",
      stages: [{ text: "Drive to the Castell Steps", objective: { type: "drive", to: "castell_steps" }, timer: 3, fail: [{ kind: "time_out" }] }],
      rewards: [{ do: "regard", ref: "ruben", n: 1 }],
      mission: { kind: "side", at: "slate_yard", requires: [{ kind: "quest", ref: "s1_van" }], reward: 2 },
    },
  ],
  dialogues: [], rules: [],
  scars: [{ id: "bankside_flood", region: "bankside", kind: "flooded", text: "The pumps are off. Bankside is under water." }],
  shape: {
    kind: "heist", target: "savings_box", place: "castell_bank", out: "ferry_steps",
    approaches: [
      { id: "front", name: "Front Hall", desc: "The door the savers queue at. It opens into the counting hall." },
      { id: "coal_door", name: "Coal Door", desc: "It opens at the back of the house, away from the counting hall." },
    ],
    intel: [
      { id: "guard_hours", name: "Guard Hours", desc: "Half of them go home at six. My father stopped paying the late shift.", region: "bankside", from: "ruben" },
      { id: "flood_door", name: "Flood Door", desc: "When the street is wet they carry the boxes up from the cellar. The guards do the carrying.", region: "quayside", from: "tilde" },
    ],
    trouble: { text: "The safe was wired. A bell rings over the street.", do: [] },
  },
  endings: [
    { id: "quiet", title: "Paid on Monday", text: "Four streets were paid out of Osk's shop on Monday morning. Castell's guards still argue about which door it was.", if: [{ test: "tally", ref: "alarms", op: "le", n: 3 }], tone: "bright" },
    { id: "kept_word", title: "Friends in Four Streets", text: "Everybody was paid. When the constables asked, nobody in four streets had ever met a roofer.", if: [{ test: "regard", ref: "osk", op: "ge", n: 2 }], tone: "bright" },
    { id: "loud", title: "They Drew Your Face", text: "Everybody was paid. Nell left on the ferry before the posters were dry.", if: [], tone: "mixed" },
  ],
  progression: { currency: "marks", xp: false, draft: [] },
  open: {
    family: "city", size: "S", home: "roofers_loft", clock: { dayLength: 3, startHour: 16, nights: 0, sleep: true },
    wanted: { faction: "constables", max: 3, heat: 2 }, arsenal: true, startVehicle: "town_car", deathCost: 1, map: "full",
    life: { talk: true, rob: true, events: 0, eventKinds: [], companions: [] },
    story: { acts: [{ title: "Friday", intro: "The bank is shut. Osk has an idea and no van." }, { title: "Wet Feet", intro: "The drawings show three doors. Tilde can empty the street in front of them." }], endings: [], rival: "" },
  },
  win: { kind: "quest", ref: "s4_bank", text: "The savings are out of the bank." },
  lose: { death: "respawn", text: "You wake up in the loft." },
  text: { goal: "Get the savings of four streets out of Castell Bank and onto the ferry.", intro: ["Castell Bank shut on Friday with the savings of four streets inside."], hints: [] },
};
