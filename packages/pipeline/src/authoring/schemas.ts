import {
  ABILITIES, ACTIONS, AIM_MODES, BEATS, BIOMES, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS, ELEMENTS, EMOTES,
  ENEMY_ARCHETYPES, GATE_KINDS, ITEM_KINDS, LAYOUTS, LIGHTING, MUSIC_MOODS, OBJECTIVES, OBJECT_TYPES, SFX_KITS,
  TREATMENTS, TRIGGERS, UI_THEMES, UPGRADE_STATS, WEATHER, WEAPON_KINDS as WEAPON_KINDS_LIST, ChecklistItem, BehaviorStep, BehaviorTransition, available, type View, type VocabEntry,
} from "@gen/spec";
import { PALETTE_IDS, vocabFor } from "@gen/design";
import { S, type Infer } from "../schema/builder";

export const CHECK_KINDS = ChecklistItem.shape.check.options;
export const BRIEF_CHECK_KINDS: ChecklistItem["check"][] = CHECK_KINDS.filter((k) => k !== "fact_per_region" && k !== "makes_item" && k !== "text_per_item" && k !== "has_animals");
export const OPS = ["is", "not", "eq", "ne", "lt", "le", "gt", "ge", "inactive", "active", "done"] as const;
const BEHAVIOR_DOS = BehaviorStep.shape.do.options;
const BEHAVIOR_WHENS = BehaviorTransition.shape.when.options;

export const briefSchema = (view: View, open = false) =>
  S.obj({
    title: S.str("Two to six ordinary words after the one thing in this game a player would tell a friend about. Never The Last ..., never two nouns pushed together, no subtitle colon."),
    tagline: S.str("One plain sentence that tells a stranger who they play and what is going on. Not a slogan."),
    tone: S.str(),
    minutes: S.int("Intended length of one playthrough in minutes (5-40)."),
    difficulty: S.en(["relaxed", "standard", "tough"]),
    story: S.str("Who did what to whom, and what the player is going to do about it, in one breath. No papers, accounts or bookings unless the request is about them."),
    fantasy: S.str("The player fantasy in one sentence: who you get to be."),
    loop: S.str("The core loop in one or two sentences: what the player does minute to minute and why it is satisfying."),
    twist: S.str("The one big surprise of this game, in one sentence: the concept's, when there is one."),
    twistMechanics: S.str("How it shows up in play, built only from the engine vocabulary (the signature power, abilities, objects, rules, quests, gates). Be concrete."),
    player: S.obj({
      name: S.str(),
      concept: S.str("Who they are, in one sentence."),
      lookTags: S.str("Visual description for art search: species/build, outfit, colours, held item. Under 140 chars."),
      startAbilities: S.arr(S.en(vocabFor(ABILITIES, view, open))),
      laterAbilities: S.arr(S.en(vocabFor(ABILITIES, view, open)), "Abilities earned during play, in the order they are earned. They gate progress."),
    }),
    weapons: S.arr(S.obj({
      name: S.str(),
      kind: S.en(vocabFor(WEAPON_KINDS_LIST, view, open)),
      role: S.str("primary, secondary, special, or found later"),
    }), "The player's attacks. Empty only for a game without combat."),
    items: S.arr(S.obj({
      name: S.str(),
      kind: S.en(vocabFor(ITEM_KINDS, undefined, open)),
      purpose: S.str("What it opens, grants or means, in a few words."),
    }), "Items that matter to progression or the story: keys, ability items, quest items, the currency, healing. 3-10."),
    cast: S.arr(S.obj({
      name: S.str(),
      role: S.str("What they do in the game: mentor, shopkeeper, rival, quest giver..."),
      concept: S.str("What was done to them or what they did, what they want now, and what they feel about the player, in one or two plain sentences."),
      region: S.str("Name of the region (from regions below) where they live."),
    })),
    regions: S.arr(S.obj({
      name: S.str(),
      biome: S.en(vocabFor(BIOMES, view, open)),
      layout: S.en(vocabFor(LAYOUTS, view, open)),
      difficulty: S.int("1 (tutorial) to 10 (finale). Rise steadily, with a breather before the finale."),
      purpose: S.str("What it teaches or tests and its signature moment, at most 20 words."),
      gateIn: S.str("What the player needs to enter (an ability, a key, a boss beaten), or \"\" for open."),
      landmarks: S.arr(S.str(), "1-3 named set pieces in this region (where NPCs stand, quests point, the boss waits)."),
    }), "In play order, 2-6 regions; an open world has as many as the shape of its world gives."),
    enemies: S.arr(S.obj({
      name: S.str(),
      archetype: S.en(vocabFor(ENEMY_ARCHETYPES, view, open)),
      concept: S.str("Look and how it pressures the player, one line."),
      region: S.str("Region name where it first appears."),
    }), "4-8 enemies with distinct roles; introduce one new threat per region."),
    bosses: S.arr(S.obj({
      name: S.str(),
      title: S.str("What people there call them or what their job is, in ordinary words, or \"\""),
      concept: S.str("What they did in the story, why the player will be glad to beat them, and how the fight tests what the player learned."),
      phases: S.arr(S.str(), "One short line per phase (1-4) naming attack pattern ids."),
      region: S.str("Region name of its arena."),
    }), "Empty unless the concept or the request is about an opponent to fight; a boss rush has several."),
    progression: S.str("The progression arc: how the player grows (abilities, gear, upgrades, story), and what gates what."),
    beats: S.arr(S.str(), "4-6 narrative beats in order, at most 15 words each."),
    choice: S.str("A meaningful dialogue choice and its consequence in play, or \"\" if the game has no choices."),
    checklist: S.arr(S.obj({
      text: S.str("A requirement in plain words."),
      check: S.en(BRIEF_CHECK_KINDS),
      ref: S.str("The id-like value the check needs (ability, archetype, layout, weapon kind, item kind, objective type), the boss name for boss_min_phases, or \"\"."),
      n: S.int("Count the check needs, or 0."),
    }), "5-7 requirements that make this game what the prompt asked for."),
    designNotes: S.arr(S.str(), "3 plain facts for the creator to read while the game is built (under 70 chars each): something the player will do, somewhere they will go, something that is unusual about how it plays. Whole sentences, no trivia about the cast."),
    titleCard: S.str("A painterly title-card scene: the hero in a striking moment against the most iconic place, composition and light. No text or letters."),
  });
export type BriefOut = Infer<ReturnType<typeof briefSchema>>;

export const BRIEF_EXTRA_KEYS = ["checklist", "designNotes", "titleCard"] as const;

const offered = (table: Record<string, VocabEntry>, open: boolean, living: readonly string[]) =>
  [...vocabFor(table, undefined, open).filter((k) => table[k]!.prompt !== false || living.includes(k)), ...living.filter((k) => Object.hasOwn(table, k) && !!table[k]!.reserve && table[k]!.enabled !== false)];

const action = (open = false, living: readonly string[] = []) =>
  S.obj({
    do: S.en(offered(ACTIONS, open, living)),
    ref: S.str("id the action targets, or \"\""),
    n: S.num("amount, or 0"),
    at: S.str("landmark or object id, or \"\""),
    text: S.str("player-facing text, or \"\""),
  });
const cond = (open = false, living: readonly string[] = []) =>
  S.obj({
    test: S.en(offered(CONDITIONS, open, living)),
    ref: S.str(),
    op: S.en(OPS),
    n: S.num(),
  });
const gate = (open = false) =>
  S.obj({
    kind: S.en([...vocabFor(GATE_KINDS, undefined, open), "none"]),
    ref: S.str(open ? "item, ability, flag, quest or boss id, tool kind (tool gates), faction id (rep gates) or vehicle kind (vehicle gates) the gate needs, or \"\"" : "item, ability, flag, quest or boss id the gate needs, or \"\""),
    n: S.int(open ? "count for items gates, tool tier for tool gates, else 0" : "count for items gates, else 0"),
  });

export const skeletonSchema = (view: View, open = false, living: readonly string[] = []) =>
  S.obj({
    player: S.obj({
      name: S.str(),
      lookTags: S.str(),
      hp: S.int("tier 1-5"),
      speed: S.int("tier 1-5"),
      jump: S.int("tier 1-5 (side view), else 3"),
      aim: S.en(vocabFor(AIM_MODES, view, open)),
      abilities: S.arr(S.en(vocabFor(ABILITIES, view, open)), "Abilities at the start only."),
      primary: S.str("weapon id"),
      secondary: S.str("weapon id or \"\""),
      special: S.str("weapon id or \"\""),
      startItems: S.arr(S.obj({ item: S.str(), n: S.int() })),
    }),
    weapons: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(vocabFor(WEAPON_KINDS_LIST, undefined, open)), lookTags: S.str(),
      damage: S.int("tier"), speed: S.int("tier"), range: S.int("tier"), knockback: S.int("tier"),
      element: S.en(vocabFor(ELEMENTS, undefined, open)),
      count: S.int("melee combo hits 1-3, projectiles per shot 1-7, orbit orbs"),
      spread: S.int("degrees, 0 for none"), pierce: S.int("0-5"), bounce: S.int("0-3"), homing: S.bool(), arc: S.bool(),
    })),
    enemies: S.arr(S.obj({
      id: S.str(), name: S.str(), archetype: S.en(vocabFor(ENEMY_ARCHETYPES, view, open)), lookTags: S.str(),
      toughness: S.int("tier"), speed: S.int("tier"), power: S.int("tier"), aggression: S.int("tier"),
      element: S.en(vocabFor(ELEMENTS, undefined, open)), flying: S.bool(),
      minion: S.str("enemy id spawned by spawner/splitter, else \"\""),
      drops: S.arr(S.obj({ item: S.str(), chance: S.num("0-1") })),
    })),
    bosses: S.arr(S.obj({
      id: S.str(), name: S.str(), title: S.str(), lookTags: S.str(), toughness: S.int("tier"),
      movement: S.en(vocabFor(BOSS_MOVEMENT, undefined, open)), flying: S.bool(), scale: S.num("1-2, size relative to a normal boss"),
    })),
    npcs: S.arr(S.obj({
      id: S.str(), name: S.str(), role: S.str(), lookTags: S.str(),
      personality: S.str("What they feel about the player, and why, in one sentence."), voice: S.str("How much they talk, and one way of speaking nobody else in this game has. Whole sentences."), wants: S.str("What they want or fear in the story, in one sentence."),
      region: S.str("region id"), at: S.str("landmark id in that region, or \"\""),
      shop: S.arr(S.obj({ item: S.str(), price: S.int(open ? "price tier 1-5" : undefined) })),
    })),
    items: S.arr(S.obj({
      id: S.str(), name: S.str(), kind: S.en(vocabFor(ITEM_KINDS, undefined, open)), lookTags: S.str(),
      ref: S.str("ability id for ability items, weapon id for weapon items, upgrade id for upgrade items, else \"\""),
      n: S.num("heal percent for heal/consumable, value for currency, else 0"),
    })),
    upgrades: S.arr(S.obj({
      id: S.str(), name: S.str(), desc: S.str(), stat: S.en(vocabFor(UPGRADE_STATS, undefined, open)),
      amount: S.num("percent for multiplicative stats, flat for counts"), maxStacks: S.int(),
    })),
    objects: S.arr(S.obj({
      id: S.str(), type: S.en(vocabFor(OBJECT_TYPES, view, open)), name: S.str(), lookTags: S.str("or \"\""),
      region: S.str("region id"), at: S.str("landmark id or \"\""), gate: gate(open),
      item: S.str("item given, or \"\""), flag: S.str("flag toggled, or \"\""),
      text: S.str("sign text or portal destination region id, or \"\""), hidden: S.bool(),
    })),
    regions: S.arr(S.obj({
      id: S.str(), name: S.str(), biome: S.en(vocabFor(BIOMES, view, open)), layout: S.en(vocabFor(LAYOUTS, view, open)),
      size: S.en(["S", "M", "L"]), difficulty: S.int("1-10"),
      lighting: S.en(vocabFor(LIGHTING, undefined, open)), weather: S.en(vocabFor(WEATHER, undefined, open)),
      beats: S.arr(S.obj({ beat: S.en(vocabFor(BEATS, view, open)), ref: S.str() }), "6-12 ordered pacing beats."),
      boss: S.str("boss id fought here, or \"\""),
      landmarks: S.arr(S.obj({ id: S.str(), name: S.str(), tags: S.str("what it looks like") })),
      connections: S.arr(S.obj({ to: S.str("region id"), gate: gate(open) })),
      intro: S.str("Leave \"\": the banner shows the region's name alone."),
    })),
    start: S.str("region id"),
    quests: S.arr(S.obj({
      id: S.str(), title: S.str("What people in the game would call this job, after what is at stake in it. No stock title shapes."), desc: S.str("Usually \"\"; one short sentence on who is in trouble when the title does not say it."), main: S.bool(), auto: S.bool(),
      stages: S.arr(S.obj({
        text: S.str("Tracker line: a verb and the target's exact name, no place: \"Find the Brass Key\"."),
        objective: S.obj({ type: S.en(vocabFor(OBJECTIVES, undefined, open)), ref: S.str(), to: S.str(), n: S.int() }),
        then: S.arr(action(open)),
      })),
      rewards: S.arr(action(open)),
      next: S.str("quest id started when this completes, or \"\""),
    })),
    rules: S.arr(S.obj({
      id: S.str(), on: S.en(offered(TRIGGERS, open, living)), ref: S.str(), n: S.num(),
      if: S.arr(cond(open, living)), do: S.arr(action(open, living)), once: S.bool(),
    })),
    progression: S.obj({
      currency: S.str("currency item id or \"\""),
      xp: S.bool("experience and level-up drafts"),
      draft: S.arr(S.str(), "upgrade ids offered on level up"),
    }),
    win: S.obj({ kind: S.en(["quest", "boss", "flag", "survive"]), ref: S.str(), n: S.num() }),
    lose: S.obj({ death: S.en(["respawn", "permadeath"]), timeLimit: S.int("seconds, 0 = none") }),
  });
export type SkeletonOut = Infer<ReturnType<typeof skeletonSchema>> & { facts?: FactsOut["facts"]; readings?: ReadingsOut["readings"] };

export const factsSchema = () =>
  S.obj({
    facts: S.arr(S.obj({ region: S.str("region id"), fact: S.str("One true, well-known statement under 90 characters, or \"\"") }), "One entry per region listed under Facts to teach."),
  });
export type FactsOut = Infer<ReturnType<typeof factsSchema>>;

export const readingsSchema = () =>
  S.obj({
    readings: S.arr(S.obj({ item: S.str("item id"), texts: S.arr(S.str("What this copy says, one to three short sentences under 220 characters"), "One text per copy, in the order the player finds them") }), "One entry per item listed under Things to read."),
  });
export type ReadingsOut = Infer<ReturnType<typeof readingsSchema>>;

export const SKELETON_PARTS = {
  fighters: ["player", "weapons", "enemies", "bosses"],
  people: ["npcs", "items", "upgrades", "progression"],
  regions: ["regions", "start"],
  logic: ["objects", "quests", "win", "lose"],
} as const;

export const OPEN_SKELETON_PARTS = {
  ...SKELETON_PARTS,
  logic: ["objects", "win", "lose"],
} as const;
export type ActionOut = Infer<ReturnType<typeof action>>;
export type CondOut = Infer<ReturnType<typeof cond>>;
export type GateOut = Infer<ReturnType<typeof gate>>;

export const BARK_WHEN = ["always", "flag", "not_flag", "quest_done", "quest_active", "quest_waiting", "act", "night", "day"] as const;

const barksSchema = () =>
  S.arr(S.obj({
    npc: S.str("npc id who says it"),
    text: S.str("A whole sentence from their own day, or a reaction to what the player did. Never an instruction or the next step."),
    when: S.en(BARK_WHEN, "always: the everyday greeting; flag/not_flag: once a choice flag is set or while it is not; quest_done/quest_active/quest_waiting: after, during or before a mission; act: from that story act on; night/day"),
    ref: S.str("the flag or mission id for when, the act number for act, or \"\""),
  }), "Open worlds: 2-4 lines per named character, one with when always.");

export const narrativeSchema = (open = false, living: readonly string[] = []) =>
  S.obj({
    ...(open ? { barks: barksSchema() } : {}),
    dialogues: S.arr(S.obj({
      id: S.str(),
      npc: S.str("npc id who owns this conversation"),
      starts: S.arr(S.obj({ node: S.str(), if: S.arr(cond(false, living)) }), "Entry points checked in order; the last has no conditions."),
      nodes: S.arr(S.obj({
        id: S.str(),
        who: S.str("npc id, \"player\" or \"narrator\""),
        text: S.str("One to three whole, ordinary sentences of what the screen cannot show. Never the step itself."),
        emote: S.en(EMOTES),
        next: S.str("node id or \"end\" (ignored when choices exist)"),
        choices: S.arr(S.obj({ text: S.str(), next: S.str(), if: S.arr(cond(false, living)), do: S.arr(action(false, living)) })),
        do: S.arr(action(false, living)),
      })),
    })),
  });
export type BarkOut = Infer<ReturnType<typeof barksSchema>>[number];
export type NarrativeOut = Omit<Infer<ReturnType<typeof narrativeSchema>>, "barks"> & { barks?: BarkOut[] };

export const encountersSchema = (open = false) =>
  S.obj({
    bosses: S.arr(S.obj({
      boss: S.str("boss id"),
      intro: S.str("What they want, fear or resent, as a threat to the player: one whole sentence of about ten words, or \"\" for an animal or a machine."),
      defeat: S.str("One short human thing this person says now that they have lost, or \"\"."),
      drops: S.arr(S.obj({ item: S.str(), chance: S.num() })),
      phases: S.arr(S.obj({
        untilHpPct: S.int("phase lasts until health falls to this percent; strictly decreasing; last phase 0"),
        bark: S.str("usually \"\"; at most one phase in the game has one angry sentence, never about how they fight"),
        attacks: S.arr(S.obj({
          pattern: S.en(available(BOSS_PATTERNS)), power: S.int("tier"), speed: S.int("tier"),
          element: S.en(available(ELEMENTS)), minion: S.str("enemy id for summon/shield_phase, else \"\""),
        })),
      })),
    })),
    regions: S.arr(S.obj({
      region: S.str("region id"),
      enemies: S.arr(open
        ? S.obj({ enemy: S.str(), weight: S.num("relative frequency 0.5-5"), when: S.en(["any", "day", "night"]) })
        : S.obj({ enemy: S.str(), weight: S.num("relative frequency 0.5-5") })),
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

export const tablesSchema = () =>
  S.obj({
    goal: S.str("Who or what the player is up against and what for, in one sentence that makes sense alone, with the name winning requires."),
    tagline: S.str("One plain sentence that tells a stranger who they play and what was done to them or theirs. Not a slogan, not a list."),
    synopsis: S.str("Two or three plain sentences for the title screen: who you are, what happened, what you want."),
    intro: S.arr(S.str(), "At most one line: the last thing that happened before play starts, which the goal does not already say; [] is fine."),
    items: S.arr(S.obj({ id: S.str(), desc: S.str("One true sentence about what it does.") }), "Only items that do something their name does not tell. Leave the rest out."),
    winText: S.str("Who is safe, free or gone now, in one or two short whole sentences."),
    loseText: S.str("What happened, in one whole sentence."),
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
