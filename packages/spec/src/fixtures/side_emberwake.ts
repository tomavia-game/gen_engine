import type { z } from "zod";
import type { GameSpec } from "../spec";

/**
 * Reference game 1: a side-view action platformer.
 * Exercises: linear stage, vertical climb, boss arena, ability pickup that
 * gates progress, a key door, NPC dialogue with a consequence, a two-phase
 * boss, quest chain, rules and hints.
 */
export const sideEmberwake: z.input<typeof GameSpec> = {
  version: 1,
  meta: {
    title: "Emberwake",
    tagline: "Relight the beacon before the frost takes the valley.",
    synopsis:
      "The valley's beacon has gone dark and a creeping frost follows the silence. Sir Pim, the smallest knight of the watch, climbs from the pinewood to the summit to wake the flame and face what put it out.",
    seed: 1207,
    view: "side",
    render: "2d",
    tone: "hopeful adventure with a cold edge",
    minutes: 12,
    difficulty: "standard",
  },
  brief: {
    loop: "Run and jump through each stage, fight with a three-hit sword combo, find the ability that opens the next climb, and reach the beacon.",
    fantasy: "A small knight proving that courage is not about size.",
    twist: "Lit braziers along the way stay lit: each one is a checkpoint and weakens the final boss's frost.",
    checklist: [
      { id: "c_dash", text: "The player earns an air dash partway through", check: "has_ability", ref: "dash" },
      { id: "c_regions", text: "At least three distinct places", check: "min_regions", n: 3 },
      { id: "c_boss", text: "A final boss with two phases", check: "boss_min_phases", ref: "rime_warden", n: 2 },
      { id: "c_npc", text: "A character to talk to who offers a choice", check: "has_choice" },
    ],
  },
  look: {
    treatment: "painted",
    uiTheme: "parchment",
    sfxKit: "soft",
    health: "hearts",
    music: { title: "melancholy", explore: "adventurous", combat: "tense", boss: "epic" },
  },
  player: {
    name: "Sir Pim",
    look: { tags: "small armored knight with a red plume, chibi, side view" },
    hp: 3,
    speed: 3,
    jump: 3,
    aim: "facing",
    abilities: ["wall_jump"],
    primary: "watch_blade",
    secondary: "ember_shot",
  },
  weapons: [
    { id: "watch_blade", name: "Watch Blade", kind: "melee_swing", look: { tags: "short steel sword" }, damage: 3, speed: 4, range: 3, count: 3 },
    { id: "ember_shot", name: "Ember", kind: "ranged_shot", look: { tags: "small fireball" }, damage: 2, speed: 2, range: 3, element: "fire" },
  ],
  enemies: [
    { id: "frost_mite", name: "Frost Mite", archetype: "walker", look: { tags: "small blue ice beetle" }, toughness: 1, speed: 2, power: 1, drops: [{ item: "ember_shard", chance: 0.2 }] },
    { id: "snow_bat", name: "Snow Bat", archetype: "flyer", look: { tags: "white bat with icy wings" }, toughness: 1, speed: 3, power: 2, flying: true, drops: [{ item: "heart_berry", chance: 0.25 }] },
    { id: "icicle_imp", name: "Icicle Imp", archetype: "shooter", look: { tags: "blue imp throwing icicles" }, toughness: 2, speed: 2, power: 2, element: "ice", drops: [{ item: "ember_shard", chance: 0.35 }] },
    { id: "rime_boar", name: "Rime Boar", archetype: "charger", look: { tags: "frost-covered boar with tusks" }, toughness: 3, speed: 4, power: 3, drops: [{ item: "heart_berry", chance: 0.6 }] },
    { id: "frost_wisp", name: "Frost Wisp", archetype: "swarm", look: { tags: "tiny glowing snowflake spirit" }, toughness: 1, speed: 3, power: 1, flying: true },
  ],
  bosses: [
    {
      id: "rime_warden",
      name: "The Rime Warden",
      title: "Keeper of the Long Night",
      look: { tags: "towering ice golem knight with a frozen crown", scale: 1.2 },
      toughness: 3,
      movement: "stalk",
      phases: [
        {
          untilHpPct: 50,
          attacks: [
            { pattern: "sweep_melee", power: 3, speed: 2 },
            { pattern: "fan", power: 2, speed: 2, element: "ice" },
            { pattern: "charge", power: 3, speed: 3 },
          ],
          bark: "The flame is spent, little knight.",
        },
        {
          untilHpPct: 0,
          attacks: [
            { pattern: "slam", power: 3, speed: 3 },
            { pattern: "rain", power: 2, speed: 3, element: "ice" },
            { pattern: "summon", minion: "frost_wisp" },
            { pattern: "dash_combo", power: 3, speed: 4 },
          ],
          bark: "Then freeze with it!",
        },
      ],
      intro: "No one climbs this high to bring warmth.",
      defeat: "So... small... and still so bright.",
    },
  ],
  npcs: [
    {
      id: "old_tamsin",
      name: "Old Tamsin",
      role: "retired beacon keeper",
      look: { tags: "elderly woman in a wool cloak holding a lantern" },
      bible: {
        personality: "Dry, kind, tired of being right about the weather.",
        voice: "Short sentences. Gentle teasing. Calls the player 'small one'.",
        wants: "To see the beacon lit once more, and for someone else to do the climbing.",
      },
      dialogue: "tamsin_talk",
      region: "pinewood",
      at: "keepers_hut",
    },
  ],
  items: [
    { id: "ember_boots", name: "Ember Boots", kind: "ability", look: { tags: "leather boots with glowing orange soles" }, desc: "Dash through the air on a trail of sparks.", ref: "dash" },
    { id: "beacon_key", name: "Beacon Key", kind: "key", look: { tags: "ornate brass key with a flame emblem" }, desc: "Opens the summit gate." },
    { id: "heart_berry", name: "Heart Berry", kind: "heal", look: { tags: "red heart-shaped berry" }, n: 25 },
    { id: "ember_shard", name: "Ember Shard", kind: "collectible", look: { tags: "small glowing orange crystal shard" }, desc: "A fragment of the old flame." },
    { id: "warm_tea", name: "Tamsin's Tea", kind: "consumable", look: { tags: "steaming clay cup of tea" }, desc: "Restores half your health.", n: 50 },
  ],
  objects: [
    { id: "summit_gate", type: "door", name: "Summit Gate", region: "frozen_stair", at: "gate", gate: { kind: "key", ref: "beacon_key" } },
    { id: "beacon", type: "altar", name: "The Beacon", look: { tags: "great stone brazier" }, region: "summit", at: "beacon_dais", gate: { kind: "boss", ref: "rime_warden" } },
  ],
  regions: [
    {
      id: "pinewood",
      name: "The Pinewood",
      biome: "forest",
      layout: "side_linear",
      size: "M",
      difficulty: 2,
      palette: "misty_morning",
      lighting: "day",
      weather: "leaves",
      beats: [
        { beat: "intro" },
        { beat: "npc", ref: "old_tamsin" },
        { beat: "platforming" },
        { beat: "gauntlet" },
        { beat: "secret" },
        { beat: "rest" },
        { beat: "treasure", ref: "ember_boots" },
        { beat: "teach", ref: "dash" },
        { beat: "exit" },
      ],
      enemies: [{ enemy: "frost_mite", weight: 3 }, { enemy: "snow_bat", weight: 1 }],
      landmarks: [{ id: "keepers_hut", name: "Keeper's Hut", tags: "small wooden hut with a smoking chimney" }],
      connections: [{ to: "frozen_stair", gate: { kind: "ability", ref: "dash" } }],
      intro: "The Pinewood",
    },
    {
      id: "frozen_stair",
      name: "The Frozen Stair",
      biome: "mountain",
      layout: "side_vertical",
      size: "M",
      difficulty: 5,
      palette: "frost_moon",
      lighting: "dusk",
      weather: "snow",
      beats: [
        { beat: "intro" },
        { beat: "vertical" },
        { beat: "hazards" },
        { beat: "rest" },
        { beat: "moving_platforms" },
        { beat: "miniboss" },
        { beat: "treasure", ref: "beacon_key" },
        { beat: "key_door", ref: "summit_gate" },
        { beat: "exit" },
      ],
      enemies: [{ enemy: "snow_bat", weight: 2 }, { enemy: "icicle_imp", weight: 2 }, { enemy: "rime_boar", weight: 1 }],
      landmarks: [{ id: "gate", name: "Summit Gate", tags: "tall iron gate set in a stone arch" }],
      connections: [{ to: "summit", gate: { kind: "key", ref: "beacon_key" } }],
      intro: "The Frozen Stair",
    },
    {
      id: "summit",
      name: "Beacon Summit",
      biome: "snow",
      layout: "side_arena",
      size: "S",
      difficulty: 7,
      palette: "ember_dusk",
      lighting: "night",
      weather: "embers",
      beats: [{ beat: "rest" }, { beat: "boss" }, { beat: "landmark", ref: "beacon_dais" }],
      boss: "rime_warden",
      landmarks: [{ id: "beacon_dais", name: "Beacon Dais", tags: "circular stone platform with a giant unlit brazier" }],
      intro: "Beacon Summit",
    },
  ],
  start: "pinewood",
  quests: [
    {
      id: "wake_the_flame",
      title: "Wake the Flame",
      desc: "Climb to the summit and relight the beacon.",
      main: true,
      auto: true,
      stages: [
        { text: "Find a way up the Frozen Stair", objective: { type: "reach", ref: "frozen_stair" } },
        { text: "Find the Beacon Key", objective: { type: "collect", ref: "beacon_key" } },
        { text: "Defeat the Rime Warden", objective: { type: "defeat", ref: "rime_warden" } },
        { text: "Relight the beacon", objective: { type: "activate", ref: "beacon" } },
      ],
    },
    {
      id: "old_flames",
      title: "Old Flames",
      desc: "Tamsin would like the scattered ember shards back.",
      stages: [
        { text: "Gather ember shards", objective: { type: "collect", ref: "ember_shard", n: 5 } },
      ],
      rewards: [{ do: "grant_upgrade", ref: "kindled_heart" }, { do: "toast", text: "The shards warm your armour. Max health up." }],
    },
  ],
  upgrades: [
    { id: "kindled_heart", name: "Kindled Heart", desc: "More maximum health.", stat: "max_hp", amount: 20, maxStacks: 1 },
  ],
  dialogues: [
    {
      id: "tamsin_talk",
      starts: [
        { node: "after_boss", if: [{ test: "flag", ref: "boss_down" }] },
        { node: "again", if: [{ test: "flag", ref: "met_tamsin" }] },
        { node: "hello" },
      ],
      nodes: [
        { id: "hello", who: "old_tamsin", text: "Well. The watch sent the small one. I suppose the tall ones were busy.", emote: "smug", next: "ask" },
        {
          id: "ask",
          who: "old_tamsin",
          text: "The beacon's cold, and something up there likes it that way. You mean to climb?",
          choices: [
            { text: "I'll relight it.", next: "brave", do: [{ do: "set_flag", ref: "met_tamsin" }] },
            { text: "Any advice first?", next: "advice", do: [{ do: "set_flag", ref: "met_tamsin" }] },
          ],
        },
        { id: "brave", who: "old_tamsin", text: "Good. Take the tea. Drink it before your fingers stop listening to you.", emote: "happy", do: [{ do: "give_item", ref: "warm_tea", n: 1 }], next: "shards" },
        { id: "advice", who: "old_tamsin", text: "The boars charge in straight lines. Be somewhere else. And the stair wants a trick you don't have yet. Look for my old boots.", emote: "thinking", next: "shards" },
        { id: "shards", who: "old_tamsin", text: "If you find ember shards on the way, bring them. I'm sentimental.", do: [{ do: "start_quest", ref: "old_flames" }], next: "end" },
        { id: "again", who: "old_tamsin", text: "Still here, small one? The mountain isn't getting any warmer.", next: "end" },
        { id: "after_boss", who: "old_tamsin", text: "I can see it from here. You did it. Of course you did.", emote: "happy", next: "end" },
      ],
    },
  ],
  rules: [
    { id: "boss_flag", on: "boss_defeated", ref: "rime_warden", do: [{ do: "set_flag", ref: "boss_down" }, { do: "slow_time", n: 1.5 }, { do: "set_weather", ref: "embers" }] },
    { id: "summit_warn", on: "enter_region", ref: "summit", do: [{ do: "banner", text: "Something waits in the cold." }] },
    { id: "low_hp_tea", on: "player_hp_below", n: 30, if: [{ test: "has_item", ref: "warm_tea", op: "ge", n: 1 }], do: [{ do: "hint", text: "Drink Tamsin's tea to recover." }] },
    { id: "relight", on: "interact", ref: "beacon", do: [{ do: "set_lighting", ref: "dusk" }, { do: "shake", n: 3 }, { do: "banner", text: "The beacon roars awake." }] },
  ],
  win: { kind: "quest", ref: "wake_the_flame", text: "The beacon burns again, and the valley remembers warmth." },
  lose: { death: "respawn", text: "The cold closes in." },
  text: {
    goal: "Climb from the Pinewood to Beacon Summit, defeat the Rime Warden and relight the beacon.",
    intro: [
      "The beacon has stood dark for nine nights.",
      "Each night the frost climbs a little further down the valley.",
      "The watch sends its smallest knight. It is all they have left.",
    ],
    hints: [
      { about: "attack", text: "Strike three times in a row for a finishing blow." },
      { about: "wall_jump", text: "Slide down a wall, then jump to kick away from it." },
      { about: "dash", text: "The Ember Boots let you dash through the air." },
    ],
  },
};
