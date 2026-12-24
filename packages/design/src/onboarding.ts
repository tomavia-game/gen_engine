/**
 * Onboarding axes: how intake understands a prompt, and which two or three
 * questions are worth asking the player before building.
 *
 * Intake reads the prompt and fills whatever axes it can. For the rest, it asks
 * the questions that change the game most, using the option labels below
 * (written for players, not designers) and offering a default. Every answer
 * maps to concrete spec hints in `implies`, so the design brief starts from
 * something specific.
 */
import {
  CAMERA_MODES, OPEN_FEATURES, PLAN_LIMITS, available,
  type AimMode, type CameraMode, type Difficulty, type MusicMood, type OpenFamily, type OpenFeature, type SfxKit, type TreatmentId, type UiThemeId, type WeaponKind,
} from "@gen/spec";
import { GENRES, type GenreId } from "./genre_ids";
import { recipeFor } from "./genres";
import { OPEN_GENRES, openFamilyFor } from "./open";

export type AxisId = "view" | "genre" | "combat" | "structure" | "progression" | "narrative" | "tone" | "length" | "difficulty";

/** Spec hints an answer implies. All optional; the brief may override. */
export interface Implies {
  view?: "side" | "top";
  genres?: GenreId[];
  weapons?: WeaponKind[];
  aim?: AimMode;
  minutes?: [number, number];
  difficulty?: "relaxed" | "standard" | "tough";
  death?: "respawn" | "permadeath";
  xp?: boolean;
  shop?: boolean;
  treatment?: TreatmentId[];
  uiTheme?: UiThemeId[];
  sfxKit?: SfxKit[];
  music?: MusicMood[];
  /** Palette ids from palettes.ts that suit the answer. */
  palettes?: string[];
  /** Pattern card tags to add to retrieval. */
  tags?: string[];
}

export interface AxisOption {
  id: string;
  /** Short, player-facing. */
  label: string;
  /** One player-facing sentence that makes the choice vivid. */
  desc: string;
  implies: Implies;
}

export interface OnboardingAxis {
  id: AxisId;
  /** The question as the player sees it. */
  question: string;
  /** For the intake model: what this axis decides and how to read it from a prompt. */
  why: string;
  /** How much this axis changes the finished game, 1 (polish) to 5 (a different game). */
  impact: number;
  /** Option id used when the player skips the question. */
  fallback: string;
  options: AxisOption[];
}

const GENRE_LABELS: Record<GenreId, [string, string]> = {
  action_platformer: ["Run, jump and fight", "Bright stages, satisfying jumps and a boss at the top."],
  precision_platformer: ["Tricky jumping challenge", "Tight, tough jumps with instant retries and a summit to reach."],
  metroidvania_lite: ["Explore a connected world", "Find new powers that open paths you saw earlier."],
  run_and_gun: ["Blast your way forward", "Non-stop shooting through stages that end in huge bosses."],
  top_down_adventure: ["Classic adventure", "A village, the wilds beyond and a dungeon with a monster at the bottom."],
  dungeon_crawler: ["Dungeon delve", "Locked doors, keys, traps and treasure, deeper and deeper."],
  roguelite_chambers: ["One more run", "Fight room to room, pick a power-up when you level up; dying starts a fresh run."],
  survivor_arena: ["Survive the horde", "Your weapons fire on their own; level up and outlast waves of enemies."],
  twin_stick_shooter: ["Aim and shoot", "Move one way, shoot another, and dodge through bullet patterns."],
  boss_rush: ["Boss after boss", "Nothing but big, handcrafted boss fights, one after another."],
  story_adventure: ["A story with choices", "Meet characters, help them, and make a choice the ending remembers."],
  cozy_exploration: ["Cosy wander", "No pressure: explore, help people and find little treasures."],
  stealth_puzzle: ["Sneak and solve", "Slip past guards and solve rooms of switches and blocks."],
  collectathon: ["Treasure hunt", "Stages packed with things to find and a collection to complete."],
  city_sandbox: ["City of crime", "Roam a whole city: take jobs, steal cars, lose the police and take on the gangs."],
  survival_sandbox: ["Gather, craft and build", "Chop, mine and build a home in the wilds; better tools open new lands and nights get dangerous."],
  open_adventure: ["Open adventure", "Roam a big land of your choosing, take missions from the people you meet and ride to the final battle."],
};

export const ONBOARDING_AXES: readonly OnboardingAxis[] = [
  {
    id: "view",
    question: "How should we look at the world?",
    why: "Side view means gravity, jumping and stages; top view means free movement, rooms and towns. Usually implied by the genre or words like 'jump', 'platformer', 'dungeon', 'top-down', 'zelda-like'. Ask only when the genre fits both.",
    impact: 5,
    fallback: "side",
    options: [
      { id: "side", label: "From the side", desc: "Run and jump across platforms, like a storybook seen edge-on.", implies: { view: "side", tags: ["platforming", "movement"] } },
      { id: "top", label: "From above", desc: "Roam in every direction through towns, fields and dungeons.", implies: { view: "top", tags: ["exploration", "dungeon"] } },
    ],
  },
  {
    id: "genre",
    question: "What kind of game should it be?",
    why: "Chooses the recipe: structure, player setup, region plan, enemies and boss shape all start here. Read it from verbs in the prompt ('explore', 'survive', 'shoot', 'sneak', 'deliver'). Offer the three genres that best fit the prompt rather than all of them.",
    impact: 5,
    fallback: "action_platformer",
    options: GENRES.map((g) => {
      const r = recipeFor(g)!;
      return {
        id: g,
        label: GENRE_LABELS[g][0],
        desc: GENRE_LABELS[g][1],
        implies: {
          view: r.view === "any" ? undefined : r.view,
          genres: [g],
          minutes: r.minutes,
          difficulty: r.difficulty,
          death: r.death,
          tags: r.tags,
        },
      };
    }),
  },
  {
    id: "combat",
    question: "How do you want to fight?",
    why: "Picks weapon kinds and aim mode. Read from props and verbs in the prompt (sword, bow, magic, guns, 'no fighting'). Matters most for adventures and platformers; survivor and stealth genres already decide it.",
    impact: 4,
    fallback: "close",
    options: [
      { id: "close", label: "Up close", desc: "Swords, claws or a trusty lantern: strike, dodge, strike again.", implies: { weapons: ["melee_swing", "melee_thrust"], aim: "facing", tags: ["combat", "game_feel"] } },
      { id: "ranged", label: "From a distance", desc: "Bows, spells or blasters: keep your distance and aim.", implies: { weapons: ["ranged_shot", "ranged_charge"], aim: "twin_stick", tags: ["weapons", "twin_stick"] } },
      { id: "mixed", label: "A bit of both", desc: "A close-range main attack plus something to throw or shoot.", implies: { weapons: ["melee_swing", "ranged_shot", "thrown_bomb", "boomerang"], aim: "facing", tags: ["combat", "weapons"] } },
      { id: "hands_free", label: "Automatic", desc: "Your attacks fire by themselves; you focus on moving and choosing upgrades.", implies: { weapons: ["auto_shot", "orbit", "aura"], aim: "auto", xp: true, tags: ["survivor", "draft"] } },
      { id: "none", label: "No fighting", desc: "Sneak, explore, solve and talk your way through.", implies: { weapons: ["none"], difficulty: "relaxed", tags: ["cozy", "stealth", "puzzle"] } },
    ],
  },
  {
    id: "structure",
    question: "How should the world be laid out?",
    why: "Chooses layouts and the shape of the region graph. Often implied by the genre; ask when the prompt is about a setting or character rather than a kind of game.",
    impact: 4,
    fallback: "stages",
    options: [
      { id: "stages", label: "A journey of stages", desc: "One place after another, each with its own look and challenge.", implies: { tags: ["pacing", "teach_test_twist"] } },
      { id: "connected", label: "One connected world", desc: "Places link together and new powers open old paths.", implies: { genres: ["metroidvania_lite", "top_down_adventure"], tags: ["gating", "backtracking"] } },
      { id: "town_and_dungeons", label: "A town and dungeons", desc: "A home base with people to meet, and dangerous places nearby.", implies: { view: "top", genres: ["top_down_adventure", "dungeon_crawler"], tags: ["town", "dungeon"] } },
      { id: "runs", label: "Short runs", desc: "A fresh run every time through chains of rooms.", implies: { view: "top", genres: ["roguelite_chambers"], death: "permadeath", xp: true, tags: ["roguelite", "draft"] } },
      { id: "arena", label: "One big arena", desc: "Hold out in one place as things get wilder.", implies: { genres: ["survivor_arena"], tags: ["survivor", "waves"] } },
      { id: "bosses", label: "Just the bosses", desc: "Skip the walking: fight one big boss after another.", implies: { genres: ["boss_rush"], tags: ["boss"] } },
      { id: "open_world", label: "A big open world", desc: "One seamless world to roam, with missions to take and a final goal.", implies: { view: "top", genres: ["city_sandbox", "survival_sandbox", "open_adventure"], minutes: [30, 45], tags: ["open_world", "missions"] } },
    ],
  },
  {
    id: "progression",
    question: "How should your hero grow stronger?",
    why: "Chooses ability items, upgrades, xp drafts, shops and collectibles. Ask for adventures and platformers; runs and arenas already use drafts.",
    impact: 3,
    fallback: "abilities",
    options: [
      { id: "abilities", label: "New moves", desc: "Find boots, wings or tools that let you go new places.", implies: { tags: ["abilities", "gating"] } },
      { id: "gear", label: "Gear and a shop", desc: "Earn coins, buy better gear and supplies.", implies: { shop: true, tags: ["economy", "shop"] } },
      { id: "level_ups", label: "Level-up choices", desc: "Pick one of three power-ups whenever you level up.", implies: { xp: true, tags: ["draft", "upgrades"] } },
      { id: "collection", label: "Collect them all", desc: "Find hidden treasures that open the way forward.", implies: { tags: ["collectibles", "secrets"] } },
      { id: "story", label: "Through the story", desc: "You grow by helping people and making choices.", implies: { tags: ["quests", "story"] } },
    ],
  },
  {
    id: "narrative",
    question: "How much story do you want?",
    why: "Decides dialogue volume, quest count and whether there is a choice. Long, character-heavy prompts imply 'rich'; one-line action prompts imply 'light'.",
    impact: 3,
    fallback: "some",
    options: [
      { id: "light", label: "Just the action", desc: "A line or two to set the scene, then straight to playing.", implies: { tags: ["pacing", "onboarding"] } },
      { id: "some", label: "A little story", desc: "A few characters, a goal worth caring about and a satisfying ending.", implies: { tags: ["dialogue", "endings"] } },
      { id: "rich", label: "Story first", desc: "Memorable characters, side quests and a choice that changes the ending.", implies: { genres: ["story_adventure"], tags: ["dialogue", "choices", "quests", "story"] } },
    ],
  },
  {
    id: "tone",
    question: "What should it feel like?",
    why: "Sets look and sound (treatment, palettes, UI theme, sound kit and music) and the mood of the wording. It never makes game text vaguer: a mysterious game still says plainly what to do. Usually readable from the prompt's nouns and adjectives; ask only when the prompt is neutral.",
    impact: 3,
    fallback: "heroic",
    options: [
      { id: "heroic", label: "Bright and heroic", desc: "Sunny skies, brave music and a big adventure.", implies: { treatment: ["painted"], uiTheme: ["parchment"], sfxKit: ["soft"], music: ["adventurous", "epic", "triumphant"], palettes: ["verdant_dawn", "sunny_meadow", "golden_hour", "sky_blue"], tags: ["atmosphere"] } },
      { id: "cozy", label: "Warm and cosy", desc: "Soft colours, gentle music and friendly faces.", implies: { treatment: ["painted", "dream"], uiTheme: ["cozy"], sfxKit: ["soft"], music: ["cozy", "serene", "playful"], palettes: ["golden_hour", "verdant_dawn", "blossom_spring", "moonlit_town"], difficulty: "relaxed", tags: ["cozy"] } },
      { id: "playful", label: "Silly and playful", desc: "Bouncy music, bold colours and things that make you smile.", implies: { treatment: ["painted", "pixel"], uiTheme: ["cozy", "pixel"], sfxKit: ["chiptune", "soft"], music: ["playful", "adventurous"], palettes: ["candy_pop", "sunny_meadow", "sunlit_shore"], tags: ["game_feel"] } },
      { id: "mysterious", label: "Mysterious", desc: "Fog, ruins and quiet places that hide secrets.", implies: { treatment: ["painted", "silhouette"], uiTheme: ["minimal", "parchment"], sfxKit: ["soft", "eerie"], music: ["mysterious", "serene", "melancholy"], palettes: ["misty_morning", "crystal_glow", "deep_cave", "ashen_ruin"], tags: ["secrets", "atmosphere"] } },
      { id: "spooky", label: "Spooky", desc: "Lanterns in the dark, creaking crypts and things that go bump.", implies: { treatment: ["painted", "noir", "silhouette"], uiTheme: ["spooky"], sfxKit: ["eerie"], music: ["eerie", "mysterious", "tense"], palettes: ["haunted_violet", "deep_cave", "moonlit_town", "toxic_swamp"], tags: ["lighting", "tension"] } },
      { id: "intense", label: "Tense and intense", desc: "Danger everywhere, pounding music and fights that test you.", implies: { treatment: ["painted", "noir"], uiTheme: ["minimal", "neon"], sfxKit: ["crunchy"], music: ["tense", "frantic", "epic"], palettes: ["ember_dusk", "lava_core", "storm_teal", "rust_works"], difficulty: "tough", tags: ["combat", "difficulty"] } },
      { id: "bittersweet", label: "Bittersweet", desc: "A quiet, wistful journey with a hopeful ending.", implies: { treatment: ["painted", "dream"], uiTheme: ["minimal", "parchment"], sfxKit: ["soft"], music: ["melancholy", "serene", "triumphant"], palettes: ["autumn_rust", "frost_moon", "misty_morning", "golden_hour"], tags: ["story", "endings"] } },
      { id: "retro_scifi", label: "Neon sci-fi", desc: "Glowing cities, space stations and synth music.", implies: { treatment: ["pixel", "painted"], uiTheme: ["neon", "pixel"], sfxKit: ["chiptune", "crunchy"], music: ["mechanical", "tense", "frantic"], palettes: ["neon_night", "starfield", "clean_lab", "alien_bloom"], tags: ["atmosphere"] } },
    ],
  },
  {
    id: "length",
    question: "How long should one playthrough be?",
    why: "Sets meta minutes and so the region count and beat counts. Rarely in a prompt; a safe default is standard. Ask only if two questions are already settled and the prompt hints at an epic.",
    impact: 2,
    fallback: "standard",
    options: [
      { id: "quick", label: "A quick game", desc: "About five to eight minutes: a coffee-break adventure.", implies: { minutes: [5, 8] } },
      { id: "standard", label: "An evening snack", desc: "About ten to fifteen minutes with a proper ending.", implies: { minutes: [10, 15] } },
      { id: "long", label: "Something to sink into", desc: "Twenty to thirty minutes with more places and secrets.", implies: { minutes: [20, 30] } },
    ],
  },
  {
    id: "difficulty",
    question: "How challenging should it be?",
    why: "Sets meta difficulty, death rule and boss tempo. Read from words like 'hard', 'brutal', 'relaxing', 'for my kid'. Default standard.",
    impact: 2,
    fallback: "standard",
    options: [
      { id: "relaxed", label: "Relaxed", desc: "Gentle enemies and lots of second chances.", implies: { difficulty: "relaxed", tags: ["cozy"] } },
      { id: "standard", label: "Balanced", desc: "A fair challenge that most players can finish.", implies: { difficulty: "standard" } },
      { id: "tough", label: "Bring it on", desc: "Hard fights and tricky jumps for practised hands.", implies: { difficulty: "tough", tags: ["difficulty"] } },
    ],
  },
];

const AXIS_BY_ID = new Map(ONBOARDING_AXES.map((a) => [a.id, a]));
export const axisById = (id: AxisId): OnboardingAxis => AXIS_BY_ID.get(id)!;

/* ------------------------------------------------------------- guidance */

export interface QuestionRule {
  /** The kind of prompt, in words the intake model can match. */
  when: string;
  /** Genres that trigger the rule automatically once known. */
  genres?: GenreId[];
  /** Axes most worth asking, in order. */
  ask: AxisId[];
  /** Axes the genre or prompt already settles. */
  skip: AxisId[];
  note: string;
}

/**
 * Which questions change the game most for each kind of prompt. Intake asks two
 * or three, never one whose answer is already implied.
 */
export const QUESTION_GUIDANCE: readonly QuestionRule[] = [
  {
    when: "Only a setting, character or theme ('a game about a lighthouse keeper', 'something with frogs').",
    ask: ["genre", "combat", "tone"],
    skip: [],
    note: "The genre answer changes everything; offer three genres that fit the theme. Combat style is the next biggest swing.",
  },
  {
    when: "A clear genre but no setting ('a roguelite', 'a platformer').",
    ask: ["tone", "combat", "narrative"],
    skip: ["genre", "structure"],
    note: "The structure is known; the open questions are look and feel and how the player fights.",
  },
  {
    when: "Names an existing game ('like X but with cats').",
    ask: ["tone", "narrative", "difficulty"],
    skip: ["genre", "view", "structure"],
    note: "Map the reference to a genre and pattern cards for its mechanics only; never echo its name, characters or setting. Ask about what should be different.",
  },
  {
    when: "Action words: shoot, fight, battle, blast, slay.",
    genres: ["run_and_gun", "twin_stick_shooter", "boss_rush"],
    ask: ["view", "difficulty", "tone"],
    skip: ["combat", "narrative"],
    note: "Combat is implied. View decides between run-and-gun and twin-stick.",
  },
  {
    when: "Exploration or adventure words: explore, quest, dungeon, village, discover.",
    genres: ["top_down_adventure", "dungeon_crawler", "metroidvania_lite"],
    ask: ["combat", "narrative", "progression"],
    skip: ["structure"],
    note: "How you fight and how much story are the biggest differences between adventures.",
  },
  {
    when: "Horde or wave survival words: survive the horde, waves of enemies, last as long as you can.",
    genres: ["survivor_arena"],
    ask: ["tone", "length", "difficulty"],
    skip: ["combat", "structure", "progression", "narrative"],
    note: "The recipe fixes weapons, structure and drafts. Only flavour, length and challenge are open.",
  },
  {
    when: "Run, roguelike or 'one more go' words.",
    genres: ["roguelite_chambers"],
    ask: ["combat", "tone", "difficulty"],
    skip: ["structure", "progression", "view"],
    note: "Close or ranged combat changes the build families most.",
  },
  {
    when: "Gentle words: cosy, relaxing, peaceful, for a child, no violence.",
    genres: ["cozy_exploration", "story_adventure"],
    ask: ["view", "progression", "narrative"],
    skip: ["combat", "difficulty"],
    note: "Combat is none and difficulty relaxed. Ask how the world opens up and how much story to tell.",
  },
  {
    when: "Story words: characters, choices, mystery, letters, a plot summary.",
    genres: ["story_adventure"],
    ask: ["view", "combat", "length"],
    skip: ["narrative"],
    note: "Narrative is rich. Whether there is fighting at all is the biggest open question.",
  },
  {
    when: "Sneaking or puzzle words: sneak, heist, guards, puzzle, switches.",
    genres: ["stealth_puzzle"],
    ask: ["tone", "narrative", "difficulty"],
    skip: ["combat", "view", "structure"],
    note: "Fighting is a last resort and the view is top-down.",
  },
  {
    when: "City open-world words: an open world city, sandbox, cars, carjacking, gangs, police chases, a crime empire.",
    genres: ["city_sandbox"],
    ask: ["tone", "narrative", "difficulty"],
    skip: ["view", "structure", "progression"],
    note: "The family is a city sandbox: vehicles, a wanted level, gangs and money. Ask about feel and how much story.",
  },
  {
    when: "Crafting and survival-building words: gather, chop, mine, craft, build a base or a shelter, tools, survive the nights.",
    genres: ["survival_sandbox"],
    ask: ["tone", "difficulty", "length"],
    skip: ["view", "structure", "progression"],
    note: "The family is a survival sandbox: tool tiers, stations, a home and dangerous nights. Not the horde-survival genre unless the prompt is about outlasting waves.",
  },
  {
    when: "Open world without a clear family: 'an open world', 'a huge land to roam', 'ride across a kingdom', 'sail between islands'.",
    genres: ["open_adventure"],
    ask: ["genre", "tone", "combat"],
    skip: ["view", "structure"],
    note: "Ask \"What fills the world?\" with three options in the prompt's terms: city streets and crime (city_sandbox), wilds to gather and build in (survival_sandbox), or an adventure in a land of the player's choosing (open_adventure).",
  },
  {
    when: "Jumping words: jump, platformer, climb, precise, speedrun.",
    genres: ["action_platformer", "precision_platformer", "collectathon"],
    ask: ["combat", "tone", "difficulty"],
    skip: ["view"],
    note: "Side view is implied. Whether there is combat separates an action platformer from a precision or collection game.",
  },
];

/**
 * The most useful questions to ask, given what intake already knows. Skips
 * axes that are known or that the known genre settles, then ranks the rest by
 * the matching guidance rule's order and the axis's impact.
 */
export function pickOnboardingQuestions(known: Partial<Record<AxisId, string>>, n = 3): OnboardingAxis[] {
  const knownAxes = new Set(Object.keys(known).filter((k) => known[k as AxisId]) as AxisId[]);
  const genre = known.genre as GenreId | undefined;
  const recipe = genre ? recipeFor(genre) : undefined;
  if (recipe && recipe.view !== "any") knownAxes.add("view");
  const rule = genre ? QUESTION_GUIDANCE.find((r) => r.genres?.includes(genre)) : undefined;
  const skip = new Set<AxisId>(rule?.skip ?? []);
  if (genre) skip.add("structure");
  const order = rule?.ask ?? (knownAxes.has("genre") ? [] : QUESTION_GUIDANCE[0]!.ask);
  const rank = (a: OnboardingAxis) => {
    const i = order.indexOf(a.id);
    return (i >= 0 ? 100 - i * 10 : 0) + a.impact;
  };
  return ONBOARDING_AXES.filter((a) => !knownAxes.has(a.id) && !skip.has(a.id))
    .sort((a, b) => rank(b) - rank(a))
    .slice(0, n);
}

/** Merge the implications of several answers. Later answers win on scalar fields; lists are unioned. */
export function impliedBy(answers: Partial<Record<AxisId, string>>): Implies {
  const out: Implies = {};
  for (const axis of ONBOARDING_AXES) {
    const id = answers[axis.id];
    const opt = id ? axis.options.find((o) => o.id === id) : undefined;
    if (!opt) continue;
    for (const [k, v] of Object.entries(opt.implies) as [keyof Implies, unknown][]) {
      if (v === undefined) continue;
      const prev = out[k];
      if (Array.isArray(v) && Array.isArray(prev) && k !== "minutes") {
        (out as Record<string, unknown>)[k] = [...new Set([...prev, ...v])];
      } else {
        (out as Record<string, unknown>)[k] = v;
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------ design sheet */

/**
 * The design sheet (docs/FLESHOUT.md, O1): every axis that applies to a game becomes a
 * question, grouped into sections, with a one-line `help` saying what it changes. The
 * questions intake is least sure about (and the camera of an open world) are shown up
 * front; the rest sit under "More options" (`advanced`). Difficulty is always asked, up
 * front, for every game (DIFFICULTY_SHEET). Accepting every default ("Surprise me") gives
 * exactly the game intake read from the prompt.
 *
 * Four questions exist only on the sheet, never in the intake model's schema: the
 * camera and world size of an open world, its optional systems (`features`, several
 * may be ticked) and a free-text note. Options for cameras and features come from what
 * @gen/spec enables (`available`), so a mode or system appears once it is built.
 */

export type SheetGroup = "World" | "Play" | "Story" | "Systems";
export const SHEET_GROUPS: readonly SheetGroup[] = ["World", "Play", "Story", "Systems"];

export type SheetId = AxisId | "camera" | "size" | "features" | "notes";
export const SHEET_ONLY: readonly SheetId[] = ["camera", "size", "features", "notes"];

/** Where each question sits on the sheet and the one line saying what it changes. */
export const SHEET_PLACE: Readonly<Record<SheetId, { group: SheetGroup; help: string }>> = {
  genre: { group: "World", help: "Decides the kind of game: how it is laid out, the enemies and the bosses." },
  view: { group: "World", help: "Side view means jumping across stages; top view means roaming in every direction." },
  structure: { group: "World", help: "Decides how the places connect and how many there are." },
  size: { group: "World", help: "How big the world is and how far apart its districts are." },
  camera: { group: "World", help: "The camera the game starts in." },
  combat: { group: "Play", help: "Decides the weapons you get and how you aim them." },
  progression: { group: "Play", help: "Decides what you earn as you go: new moves, gear, level-up choices or collectibles." },
  difficulty: { group: "Play", help: "Sets how forgiving fights and timers are. The game is playtested with this setting before you get it." },
  length: { group: "Play", help: "Sets the play time, and with it the number of places and quests." },
  narrative: { group: "Story", help: "Decides how many characters, conversations and side quests there are." },
  tone: { group: "Story", help: "Sets the look, the music and the mood of the writing." },
  notes: { group: "Story", help: "A character, a place, a rule, a twist: we follow it where it fits the game." },
  features: { group: "Systems", help: "Optional systems for the open world. Anything left unticked is left out." },
};

export const SHEET_TEXT: Readonly<Record<"camera" | "size" | "features" | "notes", string>> = {
  camera: "How should the camera follow you?",
  size: "How big should the world be?",
  features: "Which extra systems should the world have?",
  notes: "Anything else we should know?",
};

/**
 * The difficulty question as the creator sees it on the sheet (stream G): always asked, up front in
 * the Play group, for every kind of game, because verification proves the game with a player of the
 * level chosen here (`PROFILE_FOR` in @gen/spec). Each option says who it is for, then what changes.
 * The prompts keep the axis's own wording (ONBOARDING_AXES, read by the intake model and quoted in
 * the brief's preference lines), so a default game's prompts do not change with this text.
 */
export const DIFFICULTY_SHEET: readonly { id: Difficulty; label: string; hint: string }[] = [
  { id: "relaxed", label: "Relaxed", hint: "For someone new to games. Gentle enemies, plenty of second chances." },
  { id: "standard", label: "Balanced", hint: "For someone who plays now and then. A fair challenge most players finish." },
  { id: "tough", label: "Tough", hint: "For practised players. Hard fights and tricky jumps." },
];

/** The difficulty a sheet starts on: intake's reading of the prompt when it is a difficulty, else standard. */
export function sheetDifficulty(read: string | undefined): Difficulty {
  return DIFFICULTY_SHEET.find((d) => d.id === read)?.id ?? "standard";
}

/** Player-facing cards for each camera mode (CAMERA_MODES). */
export const CAMERA_OPTIONS: Readonly<Record<CameraMode, { label: string; desc: string }>> = {
  overhead: { label: "From above", desc: "A raised view of you and the streets around: the widest view, easiest for driving and building." },
  chase: { label: "Behind your shoulder", desc: "Third person, just behind you; turn the view with the mouse or right stick." },
  first: { label: "Through your eyes", desc: "First person: look around with the mouse or right stick and aim where you look." },
};

/** The camera each family starts with when it is available; otherwise the first available mode. */
export const CAMERA_DEFAULTS: Readonly<Record<OpenFamily, CameraMode[]>> = {
  city: ["chase", "overhead"],
  survival: ["first", "overhead"],
  both: ["chase", "overhead"],
  core: ["chase", "overhead"],
};

export const SIZE_OPTIONS: readonly { id: "S" | "M" | "L"; label: string; desc: string }[] = [
  { id: "S", label: "Compact", desc: "A few close districts, quick to cross on foot." },
  { id: "M", label: "Roomy", desc: "Districts worth a ride between them." },
  { id: "L", label: "Sprawling", desc: "A big map with long rides and more to find off the road." },
];

/** Player-facing label of each optional system and the families it suits ("both" takes city and survival ones). */
export const FEATURE_OPTIONS: Readonly<Record<OpenFeature, { label: string; families: OpenFamily[] }>> = {
  interiors: { label: "Buildings to search", families: ["city", "core"] },
  rooftops: { label: "Rooftops to climb", families: ["city", "core"] },
  secrets: { label: "Hidden stashes", families: ["city", "core", "survival"] },
  bystanders: { label: "People who talk back", families: ["city", "core"] },
  street_events: { label: "Things that happen without a mission", families: ["city", "core", "survival"] },
  companions: { label: "Allies who follow you", families: ["city", "core", "survival"] },
  stealth: { label: "Sneaking", families: ["city", "core"] },
  side_jobs: { label: "Side jobs for cash", families: ["city", "core"] },
  property: { label: "Property to buy", families: ["city"] },
  hunger: { label: "Hunger and cooking", families: ["survival", "core"] },
  farming: { label: "Farming", families: ["survival"] },
  animals: { label: "Animals to hunt and tame", families: ["city", "survival", "core"] },
  fishing: { label: "Fishing", families: ["survival", "core"] },
};

/** Systems ticked by default per family (before filtering by what is available). */
export const FEATURE_DEFAULTS: Readonly<Record<OpenFamily, OpenFeature[]>> = {
  city: ["interiors", "rooftops", "secrets", "bystanders", "street_events", "companions", "side_jobs", "property", "stealth"],
  survival: ["hunger", "farming", "animals", "fishing", "secrets"],
  core: ["interiors", "secrets", "bystanders", "companions", "animals"],
  both: ["interiors", "bystanders", "street_events", "side_jobs", "hunger", "farming", "animals"],
};

const suits = (f: OpenFeature, family: OpenFamily) =>
  FEATURE_OPTIONS[f].families.includes(family) || (family === "both" && FEATURE_OPTIONS[f].families.some((x) => x === "city" || x === "survival"));

/** Systems a family may tick, in table order, from `list` (default: what @gen/spec enables). */
export function featuresFor(family: OpenFamily, list: readonly string[] = available(OPEN_FEATURES)): OpenFeature[] {
  const on = new Set(list);
  return (Object.keys(OPEN_FEATURES) as OpenFeature[]).filter((f) => on.has(f) && suits(f, family));
}

/** The default systems of a family among those it may tick. */
export function defaultFeatures(family: OpenFamily, list?: readonly string[]): OpenFeature[] {
  const ok = new Set<string>(featuresFor(family, list));
  return FEATURE_DEFAULTS[family].filter((f) => ok.has(f));
}

/** Camera modes the sheet offers, from `list` (default: what @gen/spec enables). */
export function camerasFor(list: readonly string[] = available(CAMERA_MODES)): CameraMode[] {
  const on = new Set(list);
  return (Object.keys(CAMERA_MODES) as CameraMode[]).filter((c) => on.has(c));
}

/** The camera a family starts in by default, among the modes offered. */
export function defaultCamera(family: OpenFamily, list?: readonly string[]): CameraMode | undefined {
  const modes = camerasFor(list);
  return CAMERA_DEFAULTS[family].find((c) => modes.includes(c)) ?? modes[0];
}

/** The open-world family a choice of axes makes, or "" for a regional game. */
export function sheetFamily(choice: Partial<Record<AxisId, string>>, secondary = ""): OpenFamily | "" {
  return openFamilyFor(choice.genre ?? "", secondary) || (choice.structure === "open_world" ? "core" : "");
}

const OPEN_GENRE_OF: Readonly<Record<OpenFamily, GenreId>> = { city: "city_sandbox", survival: "survival_sandbox", core: "open_adventure", both: "city_sandbox" };

/** Play time of an open world per length answer; a regional game uses the length option's own range (#117). */
export const OPEN_LENGTH_MINUTES: Readonly<Record<string, [number, number]>> = { quick: [20, 30], standard: [30, 45], long: [45, 60] };

const MINUTE_WORDS: Readonly<Record<number, string>> = { 20: "twenty", 30: "thirty", 45: "forty-five", 60: "sixty" };

/** The length option's hint for an open world: the open-world range in words. */
export function openLengthHint(id: string): string | undefined {
  const r = OPEN_LENGTH_MINUTES[id];
  if (!r) return undefined;
  return `About ${MINUTE_WORDS[r[0]] ?? r[0]} to ${MINUTE_WORDS[r[1]] ?? r[1]} minutes in one open world.`;
}

/** One question of the sheet before intake's wording is applied (the pipeline turns it into an OnboardingQuestion). */
export interface SheetQuestion {
  id: SheetId;
  kind: "one" | "many" | "text";
  group: SheetGroup;
  text: string;
  help: string;
  options: { id: string; label: string; hint?: string }[];
  /** An option id; for "many" the ids joined with commas; for "text" "". */
  default: string;
  max?: number;
  advanced: boolean;
}

export interface SheetInput {
  /** Axes the prompt settles. */
  known: Partial<Record<AxisId, string>>;
  /** The default of every axis (intake's reading of the prompt). */
  choice: Record<AxisId, string>;
  secondaryGenre?: string;
  /** Axes shown up front; default: the three pickOnboardingQuestions picks. */
  upFront?: readonly AxisId[];
  /** Injected for tests; default: what @gen/spec enables. */
  cameras?: readonly string[];
  features?: readonly string[];
  animals?: boolean;
  /**
   * The choices are a reading of the prompt's plain words, not the intake model's (it gave no answer): a regional
   * guess then also offers the open-world kinds on the genre question, so a wrong guess never leaves the creator
   * without the kind of game they asked for. Set only when open worlds can be made.
   */
  offerOpen?: boolean;
}

const MAX_GENRE_OPTIONS = 6;
/** Same-view genres kept beside the open-world kinds when `offerOpen` adds those. */
const REGIONAL_BESIDE_OPEN = 4;

/**
 * Genres offered: the three open-world ones for an open world; otherwise the default and genres of the same view,
 * and with `offerOpen` the open-world kinds after them.
 */
function genreOptions(choice: Record<AxisId, string>, family: OpenFamily | "", offerOpen = false): string[] {
  if (family && offerOpen) {
    // A guessed open world: the top-view regional kinds stay on offer, so a wrong guess can be undone.
    const regional = GENRES.filter((g) => !Object.hasOwn(OPEN_GENRES, g) && recipeFor(g)?.view !== "side").slice(0, 3);
    return [...new Set([choice.genre, ...Object.keys(OPEN_GENRES), ...regional])];
  }
  if (family) return Object.keys(OPEN_GENRES);
  if (offerOpen) return [...new Set([...genreOptions(choice, "").slice(0, REGIONAL_BESIDE_OPEN), ...Object.keys(OPEN_GENRES)])];
  const view = recipeFor(choice.genre)?.view;
  const fits = GENRES.filter((g) => {
    const v = recipeFor(g)?.view;
    return !view || view === "any" || v === "any" || v === view;
  });
  return [...new Set([choice.genre, ...fits])].filter((g) => (GENRES as readonly string[]).includes(g)).slice(0, MAX_GENRE_OPTIONS);
}

/**
 * The whole sheet for a game, in group order. Axes the game's genre settles (the
 * guidance rule's `skip`, a recipe's fixed view, the view and layout of an open world)
 * are left out, because an answer there would change nothing or contradict the genre.
 */
export function designSheet(input: SheetInput): SheetQuestion[] {
  const { known, choice } = input;
  const family = sheetFamily(choice, input.secondaryGenre);
  const genre = choice.genre as GenreId;
  const recipe = recipeFor(genre);
  const rule = QUESTION_GUIDANCE.find((r) => r.genres?.includes(genre));
  const skip = new Set<SheetId>(rule?.skip ?? []);
  // The genre question itself stays: it is how a creator changes their mind.
  skip.delete("genre");
  if (recipe && recipe.view !== "any") skip.add("view");
  if (family) for (const a of ["view", "structure"] as const) skip.add(a);
  // Difficulty is never settled away: the playtests are run for the level the creator picks here.
  skip.delete("difficulty");
  const upFront = new Set<SheetId>(input.upFront ?? pickOnboardingQuestions(known, 3).map((a) => a.id));

  const out: SheetQuestion[] = [];
  for (const axis of ONBOARDING_AXES) {
    if (skip.has(axis.id)) continue;
    if (axis.id === "difficulty") {
      // Always up front and always in the sheet's own words, whatever the other questions are.
      out.push({
        id: "difficulty", kind: "one", ...SHEET_PLACE.difficulty, text: axis.question,
        options: DIFFICULTY_SHEET.map((d) => ({ id: d.id, label: d.label, hint: d.hint })),
        // The prompt's reading when it is one (known, or a reading other than the fallback); else what the other answers
        // imply (#100: "No fighting" or a cosy tone start on relaxed, a tense one on tough); else standard.
        default: sheetDifficulty(known.difficulty ?? (choice.difficulty && choice.difficulty !== "standard" ? choice.difficulty : impliedBy({ ...choice, difficulty: undefined }).difficulty ?? choice.difficulty)), advanced: false,
      });
      continue;
    }
    let ids = axis.id === "genre" ? genreOptions(choice, family, input.offerOpen) : axis.options.map((o) => o.id);
    // An open world is a top-view world: a side-view genre is never offered the open-world layout,
    // and so never the open-world questions below (#119).
    if (axis.id === "structure" && !family && recipe?.view === "side") ids = ids.filter((id) => id !== "open_world");
    const options = ids
      .map((id) => axis.options.find((o) => o.id === id))
      .filter((o): o is AxisOption => !!o)
      .map((o) => ({ id: o.id, label: o.label, hint: (axis.id === "length" && family && openLengthHint(o.id)) || o.desc }));
    if (options.length < 2) continue;
    const kind = axis.id === "genre" && family ? OPEN_GENRE_OF[family] : "";
    const def = [choice[axis.id], kind].find((id) => options.some((o) => o.id === id)) || options[0]!.id;
    out.push({ id: axis.id, kind: "one", ...SHEET_PLACE[axis.id], text: axis.question, options, default: def, advanced: !upFront.has(axis.id) });
  }
  // A regional guess whose sheet can still turn into an open world (an open genre or the open-world
  // layout is offered) asks the open-world questions too, marked as such; the choice applies only if
  // the creator picks an open world, and an untouched default then follows the family picked.
  const genreAsked = out.find((q) => q.id === "genre")?.options.some((o) => Object.hasOwn(OPEN_GENRES, o.id)) ?? false;
  const layoutAsked = out.find((q) => q.id === "structure")?.options.some((o) => o.id === "open_world") ?? false;
  const asFamily: OpenFamily | "" = family || (genreAsked || layoutAsked ? "both" : "");
  if (asFamily) {
    const onlyOpen = (help: string) => (family ? help : `${help} Only used if you pick an open world.`);
    const cams = camerasFor(input.cameras);
    if (cams.length >= 2) {
      out.push({
        id: "camera", kind: "one", ...SHEET_PLACE.camera, help: onlyOpen(SHEET_PLACE.camera.help), text: SHEET_TEXT.camera,
        options: cams.map((c) => ({ id: c, label: CAMERA_OPTIONS[c].label, hint: CAMERA_OPTIONS[c].desc })),
        default: defaultCamera(family || "core", input.cameras)!, advanced: !family,
      });
    }
    out.push({
      id: "size", kind: "one", ...SHEET_PLACE.size, help: onlyOpen(SHEET_PLACE.size.help), text: SHEET_TEXT.size,
      options: SIZE_OPTIONS.map((s) => ({ id: s.id, label: s.label, hint: s.desc })), default: "M", advanced: true,
    });
    const feats = featuresFor(asFamily, input.features);
    if (feats.length) {
      const on = defaultFeatures(family || "core", input.features);
      if (input.animals && feats.includes("animals") && !on.includes("animals")) on.push("animals");
      out.push({
        id: "features", kind: "many", ...SHEET_PLACE.features, help: onlyOpen(SHEET_PLACE.features.help), text: SHEET_TEXT.features,
        options: feats.map((f) => ({ id: f, label: FEATURE_OPTIONS[f].label, hint: OPEN_FEATURES[f].desc })),
        default: on.join(","), max: feats.length, advanced: true,
      });
    }
  }
  out.push({ id: "notes", kind: "text", ...SHEET_PLACE.notes, text: SHEET_TEXT.notes, options: [], default: "", max: PLAN_LIMITS.notesChars, advanced: false });
  const rank = (q: SheetQuestion) => SHEET_GROUPS.indexOf(q.group);
  return out
    .map((q, i) => [q, i] as const)
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
    .map(([q]) => q);
}
