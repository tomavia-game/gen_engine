/**
 * Authoring schemas: the flat sections models fill. compile() turns them into
 * the canonical GameSpec. Vocabulary enums are filtered per view so a model
 * cannot pick a side-only beat in a top-down game. Sentinels: "" for "none",
 * 0 for "default", [] for "no entries".
 */
import {
  ABILITIES, ACTIONS, AIM_MODES, BEATS, BIOMES, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS, ELEMENTS, EMOTES,
  ENEMY_ARCHETYPES, GATE_KINDS, ITEM_KINDS, LAYOUTS, LIGHTING, MUSIC_MOODS, OBJECTIVES, OBJECT_TYPES, SFX_KITS,
  TREATMENTS, TRIGGERS, UI_THEMES, UPGRADE_STATS, WEATHER, WEAPON_KINDS as WEAPON_KINDS_LIST, ChecklistItem, BehaviorStep, BehaviorTransition, available, type View,
} from "@gen/spec";
import { PALETTE_IDS } from "@gen/design";
import { S, type Infer } from "../schema/builder";

export const GENRES = [
  "action_platformer", "precision_platformer", "metroidvania", "adventure", "action_rpg", "dungeon_crawler",
  "roguelite", "survivor", "twin_stick_shooter", "boss_rush", "puzzle_adventure", "story", "stealth", "arena_brawler",
  "exploration", "cozy",
] as const;
export type Genre = (typeof GENRES)[number];

export const AXIS_VALUES = {
  combat: ["none", "light", "melee", "ranged", "mixed", "bullet_heavy"],
  structure: ["linear", "hub", "open", "arena", "rooms", "run_based"],
  progression: ["none", "abilities", "gear", "upgrades_xp", "story"],
  narrative: ["minimal", "light", "rich"],
  length: ["short", "medium", "long"],
  difficulty: ["relaxed", "standard", "tough"],
  view: ["side", "top"],
} as const;
export const AXES = ["view", "genre", "combat", "structure", "progression", "narrative", "tone", "length", "difficulty"] as const;
export type Axis = (typeof AXES)[number];

export const CHECK_KINDS = ChecklistItem.shape.check.options;
export const OPS = ["is", "not", "eq", "ne", "lt", "le", "gt", "ge", "inactive", "active", "done"] as const;
const BEHAVIOR_DOS = BehaviorStep.shape.do.options;
const BEHAVIOR_WHENS = BehaviorTransition.shape.when.options;

/* ------------------------------------------------------------------ intake */

export const intakeSchema = () =>
  S.obj({
    safety: S.en(["ok", "refuse"], "refuse only for sexual content, hateful or harassing content, real-person targeting, graphic gore as the point, or self-harm promotion. Fantasy violence, horror and dark themes are ok."),
    refusal: S.str("If refusing: one kind, player-facing sentence suggesting a different idea. Otherwise \"\"."),
    summary: S.str("One line restating the game idea in your own words. No names of existing games or characters."),
    references: S.arr(S.obj({
      name: S.str("An existing game, film or franchise the request names or clearly evokes."),
      feel: S.str("What to borrow from it in generic mechanical terms only (feel, structure, rhythm). Never characters, names or levels."),
    })),
    view: S.en(AXIS_VALUES.view, "side = side-scrolling platformer camera; top = top-down camera."),
    genre: S.en(GENRES),
    secondaryGenre: S.en([...GENRES, "none"]),
    combat: S.en(AXIS_VALUES.combat),
    structure: S.en(AXIS_VALUES.structure),
    progression: S.en(AXIS_VALUES.progression),
    narrative: S.en(AXIS_VALUES.narrative),
    tone: S.str("A few words, e.g. \"wistful and cozy with an eerie edge\"."),
    length: S.en(AXIS_VALUES.length),
    difficulty: S.en(AXIS_VALUES.difficulty),
    tags: S.arr(S.str(), "4-8 lower-case design tags for retrieving design patterns: e.g. dash, stealth, wave_survival, backtracking, dialogue_choice, light_and_dark, rhythm, delivery, crafting."),
    questions: S.arr(S.obj({
      id: S.str("lower_snake_case"),
      text: S.str("The question, short and friendly, specific to this idea."),
      options: S.arr(S.obj({
        id: S.str("lower_snake_case"),
        label: S.str("2-5 words"),
        hint: S.str("One short line on what this choice changes in the game."),
        axis: S.en([...AXES, "none"], "Axis this option sets, or none when it only steers the design."),
        value: S.str("The axis value (must be one of that axis's allowed values; free text for tone), or \"\"."),
      })),
      default: S.str("Option id preselected: the one that best fits the prompt."),
    })),
  });
export type IntakeOut = Infer<ReturnType<typeof intakeSchema>>;

/* ------------------------------------------------------------------- brief */

export const briefSchema = (view: View) =>
  S.obj({
    title: S.str("Evocative, original, 1-4 words. No subtitle colon."),
    tagline: S.str("One line, under 90 characters."),
    tone: S.str(),
    minutes: S.int("Intended length of one playthrough in minutes (5-40)."),
    difficulty: S.en(AXIS_VALUES.difficulty),
    fantasy: S.str("The player fantasy in one sentence: who you get to be."),
    loop: S.str("The core loop in one or two sentences: what the player does minute to minute and why it is satisfying."),
    twist: S.str("The signature twist that makes this game itself, in one sentence."),
    twistMechanics: S.str("How the twist is built only from the engine vocabulary (abilities, weapon kinds, objects, rules, quests, gates). Be concrete."),
    player: S.obj({
      name: S.str(),
      concept: S.str("Who they are, in one sentence."),
      lookTags: S.str("Visual description for art search: species/build, outfit, colours, held item. Under 140 chars."),
      startAbilities: S.arr(S.en(available(ABILITIES, view))),
      laterAbilities: S.arr(S.en(available(ABILITIES, view)), "Abilities earned during play, in the order they are earned. They gate progress."),
    }),
    weapons: S.arr(S.obj({
      name: S.str(),
      kind: S.en(available(WEAPON_KINDS_LIST, view)),
      role: S.str("primary, secondary, special, or found later"),
    }), "The player's attacks. Empty only for a game without combat."),
    items: S.arr(S.obj({
      name: S.str(),
      kind: S.en(available(ITEM_KINDS)),
      purpose: S.str("What it opens, grants or means, in a few words."),
    }), "Items that matter to progression or the story: keys, ability items, quest items, the currency, healing. 3-10."),
    cast: S.arr(S.obj({
      name: S.str(),
      role: S.str("Their function: mentor, shopkeeper, rival, quest giver, comic relief, mystery..."),
      concept: S.str("Personality and secret in one sentence."),
      region: S.str("Name of the region (from regions below) where they live."),
    })),
    regions: S.arr(S.obj({
      name: S.str(),
      biome: S.en(available(BIOMES, view)),
      layout: S.en(available(LAYOUTS, view)),
      difficulty: S.int("1 (tutorial) to 10 (finale). Rise steadily, with a breather before the finale."),
      purpose: S.str("What it teaches or tests and its signature moment, at most 20 words."),
      gateIn: S.str("What the player needs to enter (an ability, a key, a boss beaten), or \"\" for open."),
      landmarks: S.arr(S.str(), "1-3 named set pieces in this region (where NPCs stand, quests point, the boss waits)."),
    }), "In play order, 2-6 regions."),
    enemies: S.arr(S.obj({
      name: S.str(),
      archetype: S.en(available(ENEMY_ARCHETYPES, view)),
      concept: S.str("Look and how it pressures the player, one line."),
      region: S.str("Region name where it first appears."),
    }), "4-8 enemies with distinct roles; introduce one new threat per region."),
    bosses: S.arr(S.obj({
      name: S.str(),
      title: S.str("Epithet, e.g. Keeper of the Long Night"),
      concept: S.str("What it is, why it is here, and how the fight tests what the player learned."),
      phases: S.arr(S.str(), "One short line per phase (1-4) naming attack pattern ids."),
      region: S.str("Region name of its arena."),
    }), "Usually one final boss; a boss rush has several; add a mid-game boss only if it serves the arc."),
    progression: S.str("The progression arc: how the player grows (abilities, gear, upgrades, story), and what gates what."),
    beats: S.arr(S.str(), "4-6 narrative beats in order, at most 15 words each."),
    choice: S.str("A meaningful dialogue choice and its consequence in play, or \"\" if the game has no choices."),
    checklist: S.arr(S.obj({
      text: S.str("A requirement in plain words."),
      check: S.en(CHECK_KINDS),
      ref: S.str("The id-like value the check needs (ability, archetype, layout, weapon kind, item kind, objective type), the boss name for boss_min_phases, or \"\"."),
      n: S.int("Count the check needs, or 0."),
    }), "5-7 requirements that make this game what the prompt asked for."),
    designNotes: S.arr(S.str(), "3 short teaser notes for the loading screen (under 70 chars each), e.g. \"The lighthouse beam is your only weapon\"."),
    titleCard: S.str("A painterly title-card scene: the hero in a striking moment against the most iconic place, composition and light. No text or letters."),
  });
export type BriefOut = Infer<ReturnType<typeof briefSchema>>;

/** Written by a second top-model call alongside the skeleton, so the critical path carries a shorter brief. */
export const BRIEF_EXTRA_KEYS = ["checklist", "designNotes", "titleCard"] as const;

/* ---------------------------------------------------------------- shared */

const action = () =>
  S.obj({
    do: S.en(available(ACTIONS)),
    ref: S.str("id the action targets, or \"\""),
    n: S.num("amount, or 0"),
    at: S.str("landmark or object id, or \"\""),
    text: S.str("player-facing text, or \"\""),
  });
const cond = () =>
  S.obj({
    test: S.en(available(CONDITIONS)),
    ref: S.str(),
    op: S.en(OPS),
    n: S.num(),
  });
const gate = () =>
  S.obj({
    kind: S.en([...available(GATE_KINDS), "none"]),
    ref: S.str("item, ability, flag, quest or boss id the gate needs, or \"\""),
    n: S.int("count for items gates, else 0"),
  });

/* ---------------------------------------------------------------- skeleton */

export const skeletonSchema = (view: View) =>
  S.obj({
    player: S.obj({
      name: S.str(),
      lookTags: S.str(),
      hp: S.int("tier 1-5"),
      speed: S.int("tier 1-5"),
      jump: S.int("tier 1-5 (side view), else 3"),
      aim: S.en(available(AIM_MODES, view)),
      abilities: S.arr(S.en(available(ABILITIES, view)), "Abilities at the start only."),
      primary: S.str("weapon id"),
      secondary: S.str("weapon id or \"\""),
      special: S.str("weapon id or \"\""),
      startItems: S.arr(S.obj({ item: S.str(), n: S.int() })),
    }),
    weapons: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(available(WEAPON_KINDS_LIST)), lookTags: S.str(),
      damage: S.int("tier"), speed: S.int("tier"), range: S.int("tier"), knockback: S.int("tier"),
      element: S.en(available(ELEMENTS)),
      count: S.int("melee combo hits 1-3, projectiles per shot 1-7, orbit orbs"),
      spread: S.int("degrees, 0 for none"), pierce: S.int("0-5"), bounce: S.int("0-3"), homing: S.bool(), arc: S.bool(),
    })),
    enemies: S.arr(S.obj({
      id: S.str(), name: S.str(), archetype: S.en(available(ENEMY_ARCHETYPES, view)), lookTags: S.str(),
      toughness: S.int("tier"), speed: S.int("tier"), power: S.int("tier"), aggression: S.int("tier"),
      element: S.en(available(ELEMENTS)), flying: S.bool(),
      minion: S.str("enemy id spawned by spawner/splitter, else \"\""),
      drops: S.arr(S.obj({ item: S.str(), chance: S.num("0-1") })),
    })),
    bosses: S.arr(S.obj({
      id: S.str(), name: S.str(), title: S.str(), lookTags: S.str(), toughness: S.int("tier"),
      movement: S.en(available(BOSS_MOVEMENT)), flying: S.bool(), scale: S.num("1-2, size relative to a normal boss"),
    })),
    npcs: S.arr(S.obj({
      id: S.str(), name: S.str(), role: S.str(), lookTags: S.str(),
      personality: S.str(), voice: S.str("How they talk: rhythm, verbal tics, what they call the player."), wants: S.str(),
      region: S.str("region id"), at: S.str("landmark id in that region, or \"\""),
      shop: S.arr(S.obj({ item: S.str(), price: S.int() })),
    })),
    items: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(available(ITEM_KINDS)), lookTags: S.str(),
      ref: S.str("ability id for ability items, weapon id for weapon items, upgrade id for upgrade items, else \"\""),
      n: S.num("heal percent for heal/consumable, value for currency, else 0"),
    })),
    upgrades: S.arr(S.obj({
      id: S.str(), name: S.str(), desc: S.str(), stat: S.en(available(UPGRADE_STATS)),
      amount: S.num("percent for multiplicative stats, flat for counts"), maxStacks: S.int(),
    })),
    objects: S.arr(S.obj({
      id: S.str(), type: S.en(available(OBJECT_TYPES, view)), name: S.str(), lookTags: S.str("or \"\""),
      region: S.str("region id"), at: S.str("landmark id or \"\""), gate: gate(),
      item: S.str("item given, or \"\""), flag: S.str("flag toggled, or \"\""),
      text: S.str("sign text or portal destination region id, or \"\""), hidden: S.bool(),
    })),
    regions: S.arr(S.obj({
      id: S.str(), name: S.str(), biome: S.en(available(BIOMES, view)), layout: S.en(available(LAYOUTS, view)),
      size: S.en(["S", "M", "L"]), difficulty: S.int("1-10"),
      lighting: S.en(available(LIGHTING)), weather: S.en(available(WEATHER)),
      beats: S.arr(S.obj({ beat: S.en(available(BEATS, view)), ref: S.str() }), "6-12 ordered pacing beats."),
      boss: S.str("boss id fought here, or \"\""),
      landmarks: S.arr(S.obj({ id: S.str(), name: S.str(), tags: S.str("what it looks like") })),
      connections: S.arr(S.obj({ to: S.str("region id"), gate: gate() })),
      intro: S.str("Banner on first entry, under 60 chars."),
    })),
    start: S.str("region id"),
    quests: S.arr(S.obj({
      id: S.str(), title: S.str(), desc: S.str(), main: S.bool(), auto: S.bool(),
      stages: S.arr(S.obj({
        text: S.str("tracker text, under 70 chars"),
        objective: S.obj({ type: S.en(available(OBJECTIVES)), ref: S.str(), to: S.str(), n: S.int() }),
        then: S.arr(action()),
      })),
      rewards: S.arr(action()),
      next: S.str("quest id started when this completes, or \"\""),
    })),
    rules: S.arr(S.obj({
      id: S.str(), on: S.en(available(TRIGGERS)), ref: S.str(), n: S.num(),
      if: S.arr(cond()), do: S.arr(action()), once: S.bool(),
    })),
    progression: S.obj({
      currency: S.str("currency item id or \"\""),
      xp: S.bool("experience and level-up drafts"),
      draft: S.arr(S.str(), "upgrade ids offered on level up"),
    }),
    win: S.obj({ kind: S.en(["quest", "boss", "flag", "survive"]), ref: S.str(), n: S.num() }),
    lose: S.obj({ death: S.en(["respawn", "permadeath"]), timeLimit: S.int("seconds, 0 = none") }),
  });
export type SkeletonOut = Infer<ReturnType<typeof skeletonSchema>>;

/** The skeleton is written by two parallel calls that follow the brief's id plan. */
export const SKELETON_PARTS = {
  cast: ["player", "weapons", "enemies", "bosses", "npcs", "items", "upgrades", "progression"],
  regions: ["regions", "start"],
  logic: ["objects", "quests", "rules", "win", "lose"],
} as const;
export type ActionOut = Infer<ReturnType<typeof action>>;
export type CondOut = Infer<ReturnType<typeof cond>>;
export type GateOut = Infer<ReturnType<typeof gate>>;

/* --------------------------------------------------------------- narrative */

export const narrativeSchema = () =>
  S.obj({
    dialogues: S.arr(S.obj({
      id: S.str(),
      npc: S.str("npc id who owns this conversation"),
      starts: S.arr(S.obj({ node: S.str(), if: S.arr(cond()) }), "Entry points checked in order; the last has no conditions."),
      nodes: S.arr(S.obj({
        id: S.str(),
        who: S.str("npc id, \"player\" or \"narrator\""),
        text: S.str("Under 200 chars. In the character's voice."),
        emote: S.en(EMOTES),
        next: S.str("node id or \"end\" (ignored when choices exist)"),
        choices: S.arr(S.obj({ text: S.str(), next: S.str(), if: S.arr(cond()), do: S.arr(action()) })),
        do: S.arr(action()),
      })),
    })),
  });
export type NarrativeOut = Infer<ReturnType<typeof narrativeSchema>>;

/* -------------------------------------------------------------- encounters */

export const encountersSchema = () =>
  S.obj({
    bosses: S.arr(S.obj({
      boss: S.str("boss id"),
      intro: S.str("Line before the fight, under 140 chars."),
      defeat: S.str("Line on defeat, under 140 chars."),
      drops: S.arr(S.obj({ item: S.str(), chance: S.num() })),
      phases: S.arr(S.obj({
        untilHpPct: S.int("phase lasts until health falls to this percent; strictly decreasing; last phase 0"),
        bark: S.str("under 100 chars"),
        attacks: S.arr(S.obj({
          pattern: S.en(available(BOSS_PATTERNS)), power: S.int("tier"), speed: S.int("tier"),
          element: S.en(available(ELEMENTS)), minion: S.str("enemy id for summon/shield_phase, else \"\""),
        })),
      })),
    })),
    regions: S.arr(S.obj({
      region: S.str("region id"),
      enemies: S.arr(S.obj({ enemy: S.str(), weight: S.num("relative frequency 0.5-5") })),
      waveCount: S.int("waves when the region has a waves beat, else 0"),
      waveSeconds: S.int("seconds per wave, else 0"),
    })),
    behaviors: S.arr(S.obj({
      id: S.str(),
      enemy: S.str("enemy id this behaviour is layered on"),
      states: S.arr(S.obj({
        id: S.str(),
        enter: S.arr(S.obj({ do: S.en(BEHAVIOR_DOS), n: S.num(), ref: S.str(), text: S.str() })),
        tick: S.arr(S.obj({ do: S.en(BEHAVIOR_DOS), n: S.num(), ref: S.str(), text: S.str() })),
        every: S.num("seconds between ticks"),
        transitions: S.arr(S.obj({ to: S.str(), when: S.en(BEHAVIOR_WHENS), n: S.num(), ref: S.str() })),
      })),
    }), "Usually empty. Only for one signature enemy whose twist no archetype covers."),
  });
export type EncountersOut = Infer<ReturnType<typeof encountersSchema>>;

/* ------------------------------------------------------------------ tables */

export const tablesSchema = () =>
  S.obj({
    tagline: S.str("Under 100 chars."),
    synopsis: S.str("Two or three sentences for the title screen, under 380 chars."),
    intro: S.arr(S.str(), "2-4 opening lines shown before play, each under 160 chars."),
    hints: S.arr(S.obj({ about: S.str("move, jump, attack, dash, interact, or an ability id"), text: S.str("flavoured, under 100 chars") })),
    items: S.arr(S.obj({ id: S.str(), desc: S.str("under 110 chars") })),
    winText: S.str("Closing line on victory, under 200 chars."),
    loseText: S.str("Line on defeat, under 200 chars."),
    look: S.obj({
      treatment: S.en(available(TREATMENTS)),
      uiTheme: S.en(available(UI_THEMES)),
      sfxKit: S.en(available(SFX_KITS)),
      health: S.en(["hearts", "bar"]),
      music: S.obj({
        title: S.en(available(MUSIC_MOODS)), explore: S.en(available(MUSIC_MOODS)),
        combat: S.en(available(MUSIC_MOODS)), boss: S.en(available(MUSIC_MOODS)),
      }),
    }),
    regions: S.arr(S.obj({ region: S.str("region id"), palette: S.en(PALETTE_IDS as string[]) })),
  });
export type TablesOut = Infer<ReturnType<typeof tablesSchema>>;

/* ------------------------------------------------------------- asset match */

export const assetMatchSchema = () =>
  S.obj({
    picks: S.arr(S.obj({
      slot: S.str(),
      asset: S.str("chosen candidate id, or \"\" if none fits"),
      hue: S.int("degrees to rotate the asset's dominant hue to suit the game's palette (-180..180), 0 for none"),
      fit: S.en(["good", "ok", "poor"]),
    })),
  });
export type AssetMatchOut = Infer<ReturnType<typeof assetMatchSchema>>;

/* ------------------------------------------------------------ visual check */

export const visualSchema = () =>
  S.obj({
    playerReadable: S.bool(),
    uiLegible: S.bool(),
    cohesive: S.bool(),
    nothingMissing: S.bool(),
    notes: S.str("one or two sentences"),
    fixes: S.arr(S.obj({
      kind: S.en(["palette", "lighting", "rematch"]),
      target: S.str("region id for palette/lighting, slot key for rematch"),
      value: S.str("palette id or lighting id, or \"\" for rematch"),
    })),
  });
export type VisualOut = Infer<ReturnType<typeof visualSchema>>;
