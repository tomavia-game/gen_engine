import type { z } from "zod";
import type { GameSpec } from "../spec";

export const openHighfold: z.input<typeof GameSpec> = {
  version: 1,
  meta: {
    title: "The Highfold Pass", tagline: "Everybody is coming up the road, and so is what is behind them.",
    synopsis: "The valley burned in one night. The people who got out are walking up to Highfold Pass, and the riders who lit the fires are walking behind them. Somebody has to keep the pass fire burning until they are through.",
    seed: 5150, view: "top", render: "3d", tone: "cold, plain and tired", minutes: 14, difficulty: "standard", sim: 4, gen: 3,
  },
  brief: { loop: "Fetch who and what you can, then stand at the pass.", fantasy: "The last one at the gate.", twist: "What you brought up the hill is what you defend it with.", checklist: [] },
  look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "serene", explore: "serene", combat: "tense", boss: "epic" } },
  player: { name: "Ansa Reiter", look: { tags: "shepherd in a heavy wool coat with a staff" }, hp: 4, speed: 3, aim: "facing", abilities: ["dash", "sprint"], primary: "herding_staff" },
  weapons: [{ id: "herding_staff", name: "Herding Staff", kind: "melee_swing", look: { tags: "long wooden staff with an iron tip" }, damage: 3, speed: 3, range: 3, count: 3 }],
  enemies: [
    { id: "torch_runner", name: "Torch Runner", archetype: "chaser", look: { tags: "raider in a hood with a torch" }, toughness: 1, speed: 3, power: 1, faction: "riders" },
    { id: "ridge_wolf", name: "Ridge Wolf", archetype: "charger", look: { tags: "lean grey wolf" }, toughness: 1, speed: 3, power: 1, faction: "riders" },
    { id: "axe_rider", name: "Axe Rider", archetype: "brute", look: { tags: "huge raider with an axe and a fur collar" }, toughness: 3, speed: 1, power: 2, faction: "riders" },
  ],
  bosses: [],
  npcs: [
    {
      id: "ebbe", name: "Ebbe Lund", role: "keeper of the inn at the ford", look: { tags: "stout innkeeper with a red scarf" }, region: "ford_meadow", at: "ford_inn",
      bible: { personality: "Counts heads all day.", voice: "Quick and practical.", wants: "Everybody over the pass." },
      memory: { minds: ["broken_word", "help"], tells: ["sorrel"], leaves: false, gift: "", lines: [{ regard: "warm", text: "You came back for my carts. I will remember that." }, { regard: "cold", text: "Three carts I lost, waiting for you." }] },
      barks: [{ if: [], text: "Forty of us, and one road." }],
    },
    {
      id: "sorrel", name: "Sorrel", role: "woodcutter who will not leave her trees", look: { tags: "tall woodcutter with a saw on her back" }, region: "blackpine", at: "saw_camp",
      bible: { personality: "Stubborn, slow to like anybody.", voice: "Few words.", wants: "Her trees standing." },
      memory: { minds: ["broken_word", "help"], tells: ["ebbe"], leaves: false, gift: "", lines: [{ regard: "warm", text: "Ebbe says you pull your weight." }] },
      barks: [{ if: [], text: "Smoke from the south again." }],
    },
  ],
  items: [
    { id: "beam", name: "Beam", kind: "quest", look: { tags: "squared timber beam" } },
    { id: "pass_horn", name: "Pass Horn", kind: "quest", look: { tags: "long brass horn" } },
    { id: "bandage", name: "Bandage", kind: "consumable", look: { tags: "roll of white bandage" }, n: 50 },
  ],
  objects: [
    { id: "pass_fire", type: "pylon", name: "Pass Fire", region: "highfold_gate", at: "fire_ring" },
    { id: "ansa_bed", type: "safehouse", name: "Shepherd's Hut", region: "ford_meadow", at: "shepherds_hut" },
  ],
  vehicles: [{ id: "hill_pony", name: "Hill Pony", kind: "mount", look: { tags: "shaggy brown pony with a blanket saddle" }, speed: 3, handling: 4, toughness: 3, seats: 1 }],
  factions: [{ id: "riders", name: "Valley Riders", kind: "raiders", color: "#b0562f", members: ["torch_runner", "ridge_wolf", "axe_rider"], attitude: "hostile" }],
  regions: [
    {
      id: "ford_meadow", name: "Ford Meadow", biome: "meadow", layout: "top_open", size: "S", difficulty: 1, palette: "misty_morning", lighting: "day",
      beats: [{ beat: "intro" }, { beat: "npc", ref: "ebbe" }],
      landmarks: [
        { id: "shepherds_hut", name: "Shepherd's Hut", tags: "low stone hut with a turf roof", poi: "home" },
        { id: "ford_inn", name: "The Ford Inn", tags: "timber inn by a shallow river", poi: "hangout" },
        { id: "sheepfold", name: "Sheepfold", tags: "ring of dry stone walls", poi: "landmark" },
      ],
      connections: [{ to: "blackpine" }, { to: "highfold" }], district: { style: "wilds", density: 2, water: "lake" },
    },
    {
      id: "blackpine", name: "Blackpine", biome: "forest", layout: "top_open", size: "S", difficulty: 2, palette: "misty_morning", lighting: "day",
      beats: [{ beat: "npc", ref: "sorrel" }], enemies: [{ enemy: "ridge_wolf", weight: 1 }],
      landmarks: [
        { id: "saw_camp", name: "Saw Camp", tags: "camp of stacked logs and a saw frame", poi: "camp" },
        { id: "watch_oak", name: "Watch Oak", tags: "one huge oak with a ladder", poi: "tower" },
      ],
      connections: [{ to: "ford_meadow" }], district: { style: "wilds", density: 4, water: "none" },
    },
    {
      id: "highfold", name: "Highfold", biome: "mountain", layout: "top_open", size: "S", difficulty: 3, palette: "misty_morning", lighting: "day",
      beats: [{ beat: "landmark", ref: "old_toll" }], enemies: [{ enemy: "torch_runner", weight: 1 }],
      landmarks: [
        { id: "old_toll", name: "Old Toll House", tags: "roofless toll house beside a mountain road", poi: "ruin" },
        { id: "horn_rock", name: "Horn Rock", tags: "flat rock over the valley", poi: "landmark" },
      ],
      connections: [{ to: "ford_meadow" }, { to: "highfold_gate" }], district: { style: "highlands", density: 3 },
    },
    {
      id: "highfold_gate", name: "The Pass Gate", biome: "mountain", layout: "top_arena", size: "S", difficulty: 3, palette: "misty_morning", lighting: "dusk",
      beats: [{ beat: "intro" }, { beat: "landmark", ref: "fire_ring" }],
      enemies: [{ enemy: "torch_runner", weight: 3 }, { enemy: "ridge_wolf", weight: 2 }, { enemy: "axe_rider", weight: 1 }],
      landmarks: [{ id: "fire_ring", name: "Fire Ring", tags: "ring of stones with a tall signal fire" }],
      connections: [{ to: "highfold" }],
    },
  ],
  start: "ford_meadow",
  quests: [
    {
      id: "h1_ebbe", title: "Forty and One Road", desc: "Ebbe will not leave the inn until she knows the road is open.", main: true,
      stages: [
        { text: "Look down the valley from the Watch Oak", objective: { type: "reach", ref: "watch_oak" } },
        { text: "Tell Ebbe what you saw", objective: { type: "talk", ref: "ebbe" } },
      ],
      mission: { kind: "story", giver: "ebbe", act: 1 },
    },
    {
      id: "h2_horn", title: "The Toll Keeper's Horn", desc: "Nobody can hear a shout over that wind.", main: true,
      stages: [
        { text: "Take the pass horn", objective: { type: "collect", ref: "pass_horn" }, begin: [{ do: "spawn_item", ref: "pass_horn", at: "old_toll" }] },
        { text: "Bring Sorrel the horn", objective: { type: "deliver", ref: "pass_horn", to: "sorrel" } },
      ],
      rewards: [{ do: "scar", ref: "blackpine_burns" }],
      mission: { kind: "story", giver: "ebbe", requires: [{ kind: "quest", ref: "h1_ebbe" }], act: 1 },
    },
    {
      id: "h3_gate", title: "Until They Are Through", desc: "The last carts are an hour from the top. The riders are closer.", main: true,
      stages: [{ text: "Keep the Pass Fire standing through 3 attacks", objective: { type: "choice", ref: "hold_done" } }],
      mission: { kind: "finale", giver: "sorrel", requires: [{ kind: "quest", ref: "h2_horn" }], act: 1 },
    },
    {
      id: "side_flock", title: "Ebbe's Flock", desc: "Somebody left the fold open in the rush.",
      stages: [{ text: "Go to the Sheepfold", objective: { type: "reach", ref: "sheepfold" } }],
      rewards: [{ do: "regard", ref: "ebbe", n: 1 }],
      mission: { kind: "side", at: "horn_rock", requires: [{ kind: "quest", ref: "h1_ebbe" }] },
    },
  ],
  dialogues: [], rules: [],
  scars: [{ id: "blackpine_burns", region: "blackpine", kind: "burned", text: "The riders have reached the trees. Blackpine is burning." }],
  shape: {
    kind: "hold", heart: "pass_fire", region: "highfold_gate", rounds: 3, calm: 2, material: "beam",
    builds: [
      { id: "cart_wall", name: "Cart Wall", desc: "Holds walkers until they break it up.", kind: "wall", cost: 1 },
      { id: "stone_thrower", name: "Stone Thrower", desc: "Throws at the nearest thing it can see.", kind: "turret", cost: 3 },
      { id: "stakes", name: "Stakes", desc: "Cut and slow what walks over them.", kind: "trap", cost: 2 },
    ],
  },
  endings: [
    { id: "wall", title: "The Road Was Shut", text: "Forty people walked down the far side in the morning. The riders are still looking at your wall.", if: [{ test: "tally", ref: "built", op: "ge", n: 3 }], tone: "bright" },
    { id: "alone", title: "One Shepherd", text: "Forty people walked down the far side in the morning. Ebbe sent somebody back up with bread.", if: [], tone: "mixed" },
  ],
  progression: { currency: "", xp: false, draft: [] },
  open: {
    family: "core", size: "S", home: "shepherds_hut", clock: { dayLength: 3, startHour: 9, nights: 0, sleep: true }, startVehicle: "hill_pony", deathCost: 0, map: "full",
    story: { acts: [{ title: "The Road Up", intro: "The valley is burning behind you. Ebbe keeps the inn at the ford." }], endings: [], rival: "" },
  },
  win: { kind: "quest", ref: "h3_gate", text: "They are through the pass." },
  lose: { death: "respawn", text: "You wake up in the hut." },
  text: { goal: "Get the people of the valley to Highfold Pass and keep the pass fire burning until they are through.", intro: ["The valley burned in one night. The road up to Highfold Pass is the only one left."], hints: [] },
};
