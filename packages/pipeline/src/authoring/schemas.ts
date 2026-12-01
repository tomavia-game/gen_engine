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
import { GENRES, ONBOARDING_AXES, PALETTE_IDS, PATTERN_TAGS, type AxisId } from "@gen/design";
import { S, type Infer, type Sch } from "../schema/builder";

export const CHECK_KINDS = ChecklistItem.shape.check.options;
export const OPS = ["is", "not", "eq", "ne", "lt", "le", "gt", "ge", "inactive", "active", "done"] as const;
const BEHAVIOR_DOS = BehaviorStep.shape.do.options;
const BEHAVIOR_WHENS = BehaviorTransition.shape.when.options;

/* ------------------------------------------------------------------ intake */

/** Per design axis: its option ids, plus "" (intake: the prompt does not settle it). */
const axisEnums = (withUnknown: boolean) =>
  S.obj(Object.fromEntries(ONBOARDING_AXES.map((a) => [a.id, S.en(withUnknown ? [...a.options.map((o) => o.id), ""] : a.options.map((o) => o.id))])) as Record<AxisId, Sch<string>>);

export const intakeSchema = () =>
  S.obj({
    safety: S.en(["ok", "refuse"], "refuse only for sexual content, hateful or harassing content, real-person targeting, graphic gore as the point, or self-harm promotion. Fantasy violence, horror and dark themes are ok."),
    refusal: S.str("If refusing: one kind, player-facing sentence suggesting a different idea. Otherwise \"\"."),
    summary: S.str("One line restating the game idea in your own words. No names of existing games or characters."),
    references: S.arr(S.obj({
      name: S.str("An existing game, film or franchise the request names or clearly evokes."),
      feel: S.str("What to borrow from it in generic mechanical terms only (feel, structure, rhythm). Never characters, names or levels."),
    })),
    known: axisEnums(true),
    guess: axisEnums(false),
    secondaryGenre: S.en([...GENRES, "none"]),
    toneWords: S.str("The feel in a few words of your own, e.g. \"wistful and cozy with an eerie edge\"."),
    tags: S.arr(S.en(PATTERN_TAGS as string[]), "3-8 design pattern tags that fit this idea."),
    questions: S.arr(S.obj({
      axis: S.en(ONBOARDING_AXES.map((a) => a.id)),
      text: S.str("The question, short and friendly, in this idea's own terms."),
      options: S.arr(S.obj({
        option: S.str("One of that axis's option ids."),
        label: S.str("2-5 words, in this idea's own terms"),
        hint: S.str("One short line on what this choice changes in the game."),
      })),
    }), "One tailored question for each axis that is unknown and would change this game most (at most four)."),
  });
export type IntakeOut = Infer<ReturnType<typeof intakeSchema>>;

/* ------------------------------------------------------------------- brief */

export const briefSchema = (view: View) =>
  S.obj({
    title: S.str("Evocative, original, 1-4 words. No subtitle colon."),
    tagline: S.str("One line, under 90 characters, that says what the player does (not only the mood)."),
    tone: S.str(),
    minutes: S.int("Intended length of one playthrough in minutes (5-40)."),
    difficulty: S.en(["relaxed", "standard", "tough"]),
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
      intro: S.str("One plain line about what is here (an enemy, a person, an item, the boss), under 60 chars, without the region name, or \"\"."),
    })),
    start: S.str("region id"),
    quests: S.arr(S.obj({
      id: S.str(), title: S.str("Imperative naming the overall task, under 40 chars: \"Relight the Great Beacon\"."), desc: S.str("One plain sentence on why."), main: S.bool(), auto: S.bool(),
      stages: S.arr(S.obj({
        text: S.str("Tracker line: a verb, the target's exact name and its place, under 60 chars: \"Find the Brass Key in the Old Well\"."),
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

/**
 * The skeleton is written by parallel calls, each schema small enough for
 * Claude's strict decoding (measured: about 60 schema nodes compile, 70 do
 * not; see scripts/schema-probe.ts). Rules are written after the skeleton,
 * alongside the narrative, when every id they may reference exists.
 */
export const SKELETON_PARTS = {
  fighters: ["player", "weapons", "enemies", "bosses"],
  people: ["npcs", "items", "upgrades", "progression"],
  regions: ["regions", "start"],
  logic: ["objects", "quests", "win", "lose"],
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
        text: S.str("Under 200 chars. Information first (what to do, where, what it needs, what you get), then at most one short clause of the character's voice."),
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
        bark: S.str("under 100 chars; at least one line per boss says how to avoid an attack"),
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
    goal: S.str("The player's goal in one plain sentence naming what winning requires, under 150 chars: \"Defeat Gorvald on Frost Peak and relight the Great Beacon.\""),
    tagline: S.str("Under 100 chars; says what the player does."),
    synopsis: S.str("Two or three sentences for the title screen, under 380 chars: who you are, what you must do, how."),
    intro: S.arr(S.str(), "2-4 opening lines, each under 150 chars: the goal, then the first step with target and place, then at most one line of setting."),
    items: S.arr(S.obj({ id: S.str(), desc: S.str("What it does in play and where it matters, then optional flavour; under 110 chars") })),
    winText: S.str("What the player achieved, by name, under 200 chars."),
    loseText: S.str("What happened and one useful tip for the next try, under 200 chars."),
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
