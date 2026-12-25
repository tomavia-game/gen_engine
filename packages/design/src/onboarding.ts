import {
  CAMERA_MODES, FEEL_MODELS, OPEN_FEATURES, PLAN_LIMITS, SIDE_FEEL_MODELS, TOP_FEEL_MODELS, available,
  type AimMode, type CameraMode, type Difficulty, type MusicMood, type OpenFamily, type OpenFeature, type SfxKit, type TreatmentId, type UiThemeId, type WeaponKind,
} from "@gen/spec";
import { GENRES, type GenreId } from "./genre_ids";
import { recipeFor } from "./genres";
import { LOOK_SHEET } from "./look";
import { OPEN_GENRES, openFamilyFor } from "./open";
import { VOICE_CARDS, WORDS_OPTIONS, pickTextStyle } from "./voices";

export type AxisId = "view" | "genre" | "combat" | "structure" | "progression" | "narrative" | "tone" | "length" | "difficulty";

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
  palettes?: string[];
  tags?: string[];
}

export interface AxisOption {
  id: string;
  label: string;
  desc: string;
  implies: Implies;
}

export interface OnboardingAxis {
  id: AxisId;
  question: string;
  why: string;
  impact: number;
  fallback: string;
  options: AxisOption[];
}

const GENRE_LABELS: Record<GenreId, [string, string]> = {
  action_platformer: ["Run, jump and fight", "Stages with platforms and enemies, and a boss at the end."],
  precision_platformer: ["Tricky jumping challenge", "Hard jumps with little or no fighting. You restart at once when you fall."],
  metroidvania_lite: ["Explore a connected world", "The areas are linked, and new abilities let you reach places you had to pass by earlier."],
  run_and_gun: ["Run and shoot", "Side-on stages with a lot of shooting and a large boss at the end of each."],
  top_down_adventure: ["Village and dungeon adventure", "You start in a village, travel through the country around it and fight a boss in a dungeon."],
  dungeon_crawler: ["Dungeon crawl", "Several floors of rooms with locked doors, keys, traps and treasure."],
  roguelite_chambers: ["Short runs that start over", "You fight from room to room and pick an upgrade at each level. If you die, you start again from the first room."],
  survivor_arena: ["Survive waves of enemies", "Your weapons fire on their own. You move, collect experience and choose upgrades until time runs out."],
  twin_stick_shooter: ["Aim and shoot", "You move and aim separately, so you can shoot in one direction while you run in another."],
  boss_rush: ["Only boss fights", "A series of boss fights with no levels in between."],
  story_adventure: ["A story with choices", "You talk to people and help them, and one of your choices decides the ending."],
  cozy_exploration: ["Relaxed exploring", "You explore, help people and collect things, with little or no danger."],
  stealth_puzzle: ["Sneak and solve", "You get past guards without being seen and solve rooms of switches and blocks."],
  collectathon: ["Treasure hunt", "Each stage has a set of hidden things to find."],
  city_sandbox: ["Open city with crime", "One whole city where you take jobs, steal cars, fight gangs and get chased by the police."],
  survival_sandbox: ["Gather, craft and build", "You cut wood, mine and build a home. Better tools let you reach new areas, and enemies come out at night."],
  open_adventure: ["Open adventure", "One large map in any setting you like. People you meet give you missions, and the last one is a big fight."],
};

export const ONBOARDING_AXES: readonly OnboardingAxis[] = [
  {
    id: "view",
    question: "Which way should the game be seen from?",
    why: "Side view means gravity, jumping and stages; top view means free movement, rooms and towns. Usually implied by the genre or words like 'jump', 'platformer', 'dungeon', 'top-down', 'zelda-like'. Ask only when the genre fits both.",
    impact: 5,
    fallback: "side",
    options: [
      { id: "side", label: "From the side", desc: "You run and jump across platforms, and gravity pulls you down.", implies: { view: "side", tags: ["platforming", "movement"] } },
      { id: "top", label: "From above", desc: "You look down on the map and walk in any direction.", implies: { view: "top", tags: ["exploration", "dungeon"] } },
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
      { id: "close", label: "Up close", desc: "A sword, a club or your hands. You have to get near enemies to hit them.", implies: { weapons: ["melee_swing", "melee_thrust"], aim: "facing", tags: ["combat", "game_feel"] } },
      { id: "ranged", label: "From a distance", desc: "A bow, spells or a gun. You aim and try to keep enemies away from you.", implies: { weapons: ["ranged_shot", "ranged_charge"], aim: "twin_stick", tags: ["weapons", "twin_stick"] } },
      { id: "mixed", label: "Both", desc: "Your main attack is close-range, and you also have something to throw or shoot.", implies: { weapons: ["melee_swing", "ranged_shot", "thrown_bomb", "boomerang"], aim: "facing", tags: ["combat", "weapons"] } },
      { id: "hands_free", label: "Automatic", desc: "Your weapons attack on their own while you move and choose upgrades.", implies: { weapons: ["auto_shot", "orbit", "aura"], aim: "auto", xp: true, tags: ["survivor", "draft"] } },
      { id: "none", label: "No fighting", desc: "You explore, solve puzzles, sneak past people or talk to them.", implies: { weapons: ["none"], difficulty: "relaxed", tags: ["cozy", "stealth", "puzzle"] } },
    ],
  },
  {
    id: "structure",
    question: "How should the world be laid out?",
    why: "Chooses layouts and the shape of the region graph. Often implied by the genre; ask when the prompt is about a setting or character rather than a kind of game.",
    impact: 4,
    fallback: "stages",
    options: [
      { id: "stages", label: "Separate stages", desc: "You finish one place and go on to the next.", implies: { tags: ["pacing", "teach_test_twist"] } },
      { id: "connected", label: "One connected world", desc: "The areas are linked, and new abilities let you into parts that were closed before.", implies: { genres: ["metroidvania_lite", "top_down_adventure"], tags: ["gating", "backtracking"] } },
      { id: "town_and_dungeons", label: "A town and dungeons", desc: "A safe town with people and shops, and dangerous places outside it.", implies: { view: "top", genres: ["top_down_adventure", "dungeon_crawler"], tags: ["town", "dungeon"] } },
      { id: "runs", label: "Short runs", desc: "A run is a chain of rooms. If you die, you start a new one with different rooms.", implies: { view: "top", genres: ["roguelite_chambers"], death: "permadeath", xp: true, tags: ["roguelite", "draft"] } },
      { id: "arena", label: "One big arena", desc: "You stay in one large space while more and stronger enemies arrive.", implies: { genres: ["survivor_arena"], tags: ["survivor", "waves"] } },
      { id: "bosses", label: "Only bosses", desc: "A series of boss fights with nothing in between.", implies: { genres: ["boss_rush"], tags: ["boss"] } },
      { id: "open_world", label: "A big open world", desc: "One large map that you can cross freely, with missions to take and a goal that ends the game.", implies: { view: "top", genres: ["city_sandbox", "survival_sandbox", "open_adventure"], minutes: [30, 45], tags: ["open_world", "missions"] } },
    ],
  },
  {
    id: "progression",
    question: "How should your character get stronger?",
    why: "Chooses ability items, upgrades, xp drafts, shops and collectibles. Ask for adventures and platformers; runs and arenas already use drafts.",
    impact: 3,
    fallback: "abilities",
    options: [
      { id: "abilities", label: "New moves", desc: "You find abilities, such as a double jump, that let you reach new places.", implies: { tags: ["abilities", "gating"] } },
      { id: "gear", label: "Gear and a shop", desc: "You earn money and buy better equipment and supplies.", implies: { shop: true, tags: ["economy", "shop"] } },
      { id: "level_ups", label: "Level-up choices", desc: "You choose one of three upgrades each time you level up.", implies: { xp: true, tags: ["draft", "upgrades"] } },
      { id: "collection", label: "Things to collect", desc: "You look for hidden items, and finding enough of them opens the next area.", implies: { tags: ["collectibles", "secrets"] } },
      { id: "story", label: "By following the story", desc: "You get stronger by finishing quests for people.", implies: { tags: ["quests", "story"] } },
    ],
  },
  {
    id: "narrative",
    question: "How much story do you want?",
    why: "Decides dialogue volume, quest count and whether there is a choice. Long, character-heavy prompts imply 'rich'; one-line action prompts imply 'light'.",
    impact: 3,
    fallback: "some",
    options: [
      { id: "light", label: "Very little", desc: "One or two lines at the start, and then you play.", implies: { tags: ["pacing", "onboarding"] } },
      { id: "some", label: "Some", desc: "A few characters, a goal they care about and an ending.", implies: { tags: ["dialogue", "endings"] } },
      { id: "rich", label: "A lot", desc: "More characters and conversations, side quests, and a choice that changes the ending.", implies: { genres: ["story_adventure"], tags: ["dialogue", "choices", "quests", "story"] } },
    ],
  },
  {
    id: "tone",
    question: "What mood should it have?",
    why: "Sets look and sound (treatment, palettes, UI theme, sound kit and music) and the mood of the wording. It never makes game text vaguer: a mysterious game still says plainly what to do. Usually readable from the prompt's nouns and adjectives; ask only when the prompt is neutral.",
    impact: 3,
    fallback: "heroic",
    options: [
      { id: "heroic", label: "Bright and heroic", desc: "Daylight colours and adventurous music.", implies: { treatment: ["painted"], uiTheme: ["parchment"], sfxKit: ["soft"], music: ["adventurous", "epic", "triumphant"], palettes: ["verdant_dawn", "sunny_meadow", "golden_hour", "sky_blue"], tags: ["atmosphere"] } },
      { id: "cozy", label: "Warm and cosy", desc: "Soft colours, slow music and friendly people.", implies: { treatment: ["painted", "dream"], uiTheme: ["cozy"], sfxKit: ["soft"], music: ["cozy", "serene", "playful"], palettes: ["golden_hour", "verdant_dawn", "blossom_spring", "moonlit_town"], difficulty: "relaxed", tags: ["cozy"] } },
      { id: "playful", label: "Silly and playful", desc: "Strong colours, bouncy music and jokes.", implies: { treatment: ["painted", "pixel"], uiTheme: ["cozy", "pixel"], sfxKit: ["chiptune", "soft"], music: ["playful", "adventurous"], palettes: ["candy_pop", "sunny_meadow", "sunlit_shore"], tags: ["game_feel"] } },
      { id: "mysterious", label: "Mysterious", desc: "Fog, ruins, quiet music and hidden places to find.", implies: { treatment: ["painted", "silhouette"], uiTheme: ["minimal", "parchment"], sfxKit: ["soft", "eerie"], music: ["mysterious", "serene", "melancholy"], palettes: ["misty_morning", "crystal_glow", "deep_cave", "ashen_ruin"], tags: ["secrets", "atmosphere"] } },
      { id: "spooky", label: "Spooky", desc: "Dark places, scary music and monsters.", implies: { treatment: ["painted", "noir", "silhouette"], uiTheme: ["spooky"], sfxKit: ["eerie"], music: ["eerie", "mysterious", "tense"], palettes: ["haunted_violet", "deep_cave", "moonlit_town", "toxic_swamp"], tags: ["lighting", "tension"] } },
      { id: "intense", label: "Tense", desc: "Dark or fiery colours, fast music and harder fights.", implies: { treatment: ["painted", "noir"], uiTheme: ["minimal", "neon"], sfxKit: ["crunchy"], music: ["tense", "frantic", "epic"], palettes: ["ember_dusk", "lava_core", "storm_teal", "rust_works"], difficulty: "tough", tags: ["combat", "difficulty"] } },
      { id: "bittersweet", label: "Bittersweet", desc: "A sad story with slow music and a hopeful ending.", implies: { treatment: ["painted", "dream"], uiTheme: ["minimal", "parchment"], sfxKit: ["soft"], music: ["melancholy", "serene", "triumphant"], palettes: ["autumn_rust", "frost_moon", "misty_morning", "golden_hour"], tags: ["story", "endings"] } },
      { id: "retro_scifi", label: "Neon sci-fi", desc: "Cities or space stations with glowing colours and electronic music.", implies: { treatment: ["pixel", "painted"], uiTheme: ["neon", "pixel"], sfxKit: ["chiptune", "crunchy"], music: ["mechanical", "tense", "frantic"], palettes: ["neon_night", "starfield", "clean_lab", "alien_bloom"], tags: ["atmosphere"] } },
    ],
  },
  {
    id: "length",
    question: "How long should one playthrough be?",
    why: "Sets meta minutes and so the region count and beat counts. Rarely in a prompt; a safe default is standard. Ask only if two questions are already settled and the prompt hints at an epic.",
    impact: 2,
    fallback: "standard",
    options: [
      { id: "quick", label: "Short", desc: "About five to eight minutes.", implies: { minutes: [5, 8] } },
      { id: "standard", label: "Medium", desc: "About ten to fifteen minutes.", implies: { minutes: [10, 15] } },
      { id: "long", label: "Long", desc: "About twenty to thirty minutes, with more places to visit.", implies: { minutes: [20, 30] } },
    ],
  },
  {
    id: "difficulty",
    question: "How hard should it be?",
    why: "Sets meta difficulty, death rule and boss tempo. Read from words like 'hard', 'brutal', 'relaxing', 'for my kid'. Default standard.",
    impact: 2,
    fallback: "standard",
    options: [
      { id: "relaxed", label: "Relaxed", desc: "Enemies do less damage, and dying costs you very little.", implies: { difficulty: "relaxed", tags: ["cozy"] } },
      { id: "standard", label: "Balanced", desc: "Most players can finish it.", implies: { difficulty: "standard" } },
      { id: "tough", label: "Tough", desc: "Hard fights and difficult jumps, for people who play a lot.", implies: { difficulty: "tough", tags: ["difficulty"] } },
    ],
  },
];

const AXIS_BY_ID = new Map(ONBOARDING_AXES.map((a) => [a.id, a]));
export const axisById = (id: AxisId): OnboardingAxis => AXIS_BY_ID.get(id)!;

export interface QuestionRule {
  when: string;
  genres?: GenreId[];
  ask: AxisId[];
  skip: AxisId[];
  note: string;
}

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

export type SheetGroup = "World" | "Play" | "Story" | "Systems";
export const SHEET_GROUPS: readonly SheetGroup[] = ["World", "Play", "Story", "Systems"];

export type SheetId = AxisId | "camera" | "size" | "features" | "notes" | "handling" | "voice" | "words" | "look" | "hud";
export const SHEET_ONLY: readonly SheetId[] = ["camera", "size", "features", "notes", "handling", "voice", "words", "look", "hud"];

export const SHEET_PLACE: Readonly<Record<SheetId, { group: SheetGroup; help: string }>> = {
  genre: { group: "World", help: "This decides how the game is laid out and which enemies and bosses it has." },
  view: { group: "World", help: "From the side you jump across platforms. From above you can walk in any direction." },
  structure: { group: "World", help: "This decides how many places there are and how they connect." },
  size: { group: "World", help: "How big the world is and how far apart its districts are." },
  camera: { group: "World", help: "The camera the game starts in." },
  handling: { group: "Play", help: "How moving, looking around and shooting work." },
  look: { group: "World", help: "This changes how the people, places and screens are drawn. The game plays the same." },
  hud: { group: "World", help: "This changes where things are on the screen and how the menus look. The game plays the same." },
  combat: { group: "Play", help: "This decides which weapons you get and how you aim them." },
  progression: { group: "Play", help: "This decides what you are given for playing on, such as new moves, equipment or upgrades." },
  difficulty: { group: "Play", help: "This sets how hard the fights are and how much time you get. We playtest the game at the level you pick." },
  length: { group: "Play", help: "A longer game has more places and quests." },
  narrative: { group: "Story", help: "This decides how many characters, conversations and side quests there are." },
  tone: { group: "Story", help: "This sets the colours, the music and how people talk." },
  voice: { group: "Story", help: "How the people in the game talk. The one already selected suits the kind of game you chose." },
  words: { group: "Story", help: "How much text the game shows. The next step and its marker are always on screen." },
  notes: { group: "Story", help: "For example a character's name, a place that has to be in the game, or a rule." },
  features: { group: "Systems", help: "Only the ones you tick are added to the open world." },
};

export const HANDLING_AUTO = "auto";

export const SHEET_TEXT: Readonly<Record<"camera" | "size" | "features" | "notes" | "handling" | "voice" | "words" | "look" | "hud", string>> = {
  voice: "How should people talk?",
  words: "How much should the game say?",
  camera: "How should the camera follow you?",
  handling: "How should the controls feel?",
  look: "How should it be drawn?",
  hud: "How should the screen look?",
  size: "How big should the world be?",
  features: "Which extra systems should the world have?",
  notes: "Is there anything else you want in the game?",
};

export const DIFFICULTY_SHEET: readonly { id: Difficulty; label: string; hint: string }[] = [
  { id: "relaxed", label: "Relaxed", hint: "For someone new to games. Enemies do less damage, and dying costs you very little." },
  { id: "standard", label: "Balanced", hint: "For someone who plays now and then. Most players can finish it." },
  { id: "tough", label: "Tough", hint: "For practised players. The fights and jumps are hard." },
];

export function sheetDifficulty(read: string | undefined): Difficulty {
  return DIFFICULTY_SHEET.find((d) => d.id === read)?.id ?? "standard";
}

export const CAMERA_OPTIONS: Readonly<Record<CameraMode, { label: string; desc: string }>> = {
  overhead: { label: "From above", desc: "You see the most of the area around you, which makes driving and building easier." },
  chase: { label: "Behind your shoulder", desc: "Third person. You turn the camera with the mouse or the right stick." },
  first: { label: "First person", desc: "You see what your character sees, and look around with the mouse or the right stick." },
};

export const CAMERA_DEFAULTS: Readonly<Record<OpenFamily, CameraMode[]>> = {
  city: ["chase", "overhead"],
  survival: ["first", "overhead"],
  both: ["chase", "overhead"],
  core: ["chase", "overhead"],
};

export const SIZE_OPTIONS: readonly { id: "S" | "M" | "L"; label: string; desc: string }[] = [
  { id: "S", label: "Small", desc: "A few districts close together. You can cross it on foot." },
  { id: "M", label: "Medium", desc: "The districts are far enough apart that you will want a vehicle or a mount." },
  { id: "L", label: "Large", desc: "It takes a long time to cross, and there is more to find away from the roads." },
];

export const FEATURE_OPTIONS: Readonly<Record<OpenFeature, { label: string; families: OpenFamily[] }>> = {
  interiors: { label: "Buildings to search", families: ["city", "core"] },
  rooftops: { label: "Rooftops to climb", families: ["city", "core"] },
  secrets: { label: "Hidden stashes", families: ["city", "core", "survival"] },
  bystanders: { label: "People in the street you can talk to", families: ["city", "core"] },
  street_events: { label: "Random events in the street", families: ["city", "core", "survival"] },
  companions: { label: "Allies who follow you", families: ["city", "core", "survival"] },
  stealth: { label: "Sneaking", families: ["city", "core"] },
  side_jobs: { label: "Side jobs for cash", families: ["city", "core"] },
  property: { label: "Property to buy", families: ["city"] },
  hunger: { label: "Hunger and cooking", families: ["survival", "core"] },
  farming: { label: "Farming", families: ["survival"] },
  animals: { label: "Animals to hunt and tame", families: ["city", "survival", "core"] },
  fishing: { label: "Fishing", families: ["survival", "core"] },
};

export const FEATURE_DEFAULTS: Readonly<Record<OpenFamily, OpenFeature[]>> = {
  city: ["interiors", "rooftops", "secrets", "bystanders", "street_events", "companions", "side_jobs", "property", "stealth"],
  survival: ["hunger", "farming", "animals", "fishing", "secrets"],
  core: ["interiors", "secrets", "bystanders", "companions", "animals"],
  both: ["interiors", "bystanders", "street_events", "side_jobs", "hunger", "farming", "animals"],
};

const suits = (f: OpenFeature, family: OpenFamily) =>
  FEATURE_OPTIONS[f].families.includes(family) || (family === "both" && FEATURE_OPTIONS[f].families.some((x) => x === "city" || x === "survival"));

export function featuresFor(family: OpenFamily, list: readonly string[] = available(OPEN_FEATURES)): OpenFeature[] {
  const on = new Set(list);
  return (Object.keys(OPEN_FEATURES) as OpenFeature[]).filter((f) => on.has(f) && suits(f, family));
}

export function defaultFeatures(family: OpenFamily, list?: readonly string[]): OpenFeature[] {
  const ok = new Set<string>(featuresFor(family, list));
  return FEATURE_DEFAULTS[family].filter((f) => ok.has(f));
}

export function camerasFor(list: readonly string[] = available(CAMERA_MODES)): CameraMode[] {
  const on = new Set(list);
  return (Object.keys(CAMERA_MODES) as CameraMode[]).filter((c) => on.has(c));
}

export function defaultCamera(family: OpenFamily, list?: readonly string[]): CameraMode | undefined {
  const modes = camerasFor(list);
  return CAMERA_DEFAULTS[family].find((c) => modes.includes(c)) ?? modes[0];
}

export function sheetFamily(choice: Partial<Record<AxisId, string>>, secondary = ""): OpenFamily | "" {
  return openFamilyFor(choice.genre ?? "", secondary) || (choice.structure === "open_world" ? "core" : "");
}

const OPEN_GENRE_OF: Readonly<Record<OpenFamily, GenreId>> = { city: "city_sandbox", survival: "survival_sandbox", core: "open_adventure", both: "city_sandbox" };

export const OPEN_LENGTH_MINUTES: Readonly<Record<string, [number, number]>> = { quick: [20, 30], standard: [30, 45], long: [45, 60] };

const MINUTE_WORDS: Readonly<Record<number, string>> = { 20: "twenty", 30: "thirty", 45: "forty-five", 60: "sixty" };

export function openLengthHint(id: string): string | undefined {
  const r = OPEN_LENGTH_MINUTES[id];
  if (!r) return undefined;
  return `About ${MINUTE_WORDS[r[0]] ?? r[0]} to ${MINUTE_WORDS[r[1]] ?? r[1]} minutes in one open world.`;
}

export interface SheetQuestion {
  id: SheetId;
  kind: "one" | "many" | "text";
  group: SheetGroup;
  text: string;
  help: string;
  options: { id: string; label: string; hint?: string }[];
  default: string;
  max?: number;
  advanced: boolean;
}

export interface SheetInput {
  known: Partial<Record<AxisId, string>>;
  choice: Record<AxisId, string>;
  secondaryGenre?: string;
  upFront?: readonly AxisId[];
  cameras?: readonly string[];
  features?: readonly string[];
  animals?: boolean;
  offerOpen?: boolean;
}

const MAX_GENRE_OPTIONS = 6;
const REGIONAL_BESIDE_OPEN = 4;

function genreOptions(choice: Record<AxisId, string>, family: OpenFamily | "", offerOpen = false): string[] {
  if (family && offerOpen) {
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

const FLAT_HANDLING_HELP = "This sets how your character moves and dodges, and how the camera follows. We can also choose for you.";

function handlingQuestion(models: Readonly<Record<string, { name: string; desc: string }>>, help: string): SheetQuestion {
  return {
    id: "handling", kind: "one", ...SHEET_PLACE.handling, help, text: SHEET_TEXT.handling,
    options: [
      { id: HANDLING_AUTO, label: "Choose for me", hint: "We choose one that suits the game." },
      ...Object.entries(models).map(([id, m]) => ({ id, label: m.name, hint: m.desc })),
    ],
    default: HANDLING_AUTO, advanced: true,
  };
}

export function designSheet(input: SheetInput): SheetQuestion[] {
  const { known, choice } = input;
  const family = sheetFamily(choice, input.secondaryGenre);
  const genre = choice.genre as GenreId;
  const recipe = recipeFor(genre);
  const rule = QUESTION_GUIDANCE.find((r) => r.genres?.includes(genre));
  const skip = new Set<SheetId>(rule?.skip ?? []);
  skip.delete("genre");
  if (recipe && recipe.view !== "any") skip.add("view");
  if (family) for (const a of ["view", "structure"] as const) skip.add(a);
  skip.delete("difficulty");
  const upFront = new Set<SheetId>(input.upFront ?? pickOnboardingQuestions(known, 3).map((a) => a.id));

  const out: SheetQuestion[] = [];
  for (const axis of ONBOARDING_AXES) {
    if (skip.has(axis.id)) continue;
    if (axis.id === "difficulty") {
      out.push({
        id: "difficulty", kind: "one", ...SHEET_PLACE.difficulty, text: axis.question,
        options: DIFFICULTY_SHEET.map((d) => ({ id: d.id, label: d.label, hint: d.hint })),
        default: sheetDifficulty(known.difficulty ?? (choice.difficulty && choice.difficulty !== "standard" ? choice.difficulty : impliedBy({ ...choice, difficulty: undefined }).difficulty ?? choice.difficulty)), advanced: false,
      });
      continue;
    }
    let ids = axis.id === "genre" ? genreOptions(choice, family, input.offerOpen) : axis.options.map((o) => o.id);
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
    out.push(handlingQuestion(FEEL_MODELS, onlyOpen(SHEET_PLACE.handling.help)));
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
  } else if (recipe && recipe.view !== "any") {
    out.push(handlingQuestion(recipe.view === "side" ? SIDE_FEEL_MODELS : TOP_FEEL_MODELS, FLAT_HANDLING_HELP));
  }
  const style = pickTextStyle({ genre: choice.genre, mood: choice.tone, narrative: choice.narrative });
  out.push({
    id: "voice", kind: "one", ...SHEET_PLACE.voice, text: SHEET_TEXT.voice,
    options: Object.values(VOICE_CARDS).map((c) => ({ id: c.voice, label: c.label, hint: c.hint })), default: style.voice, advanced: true,
  });
  out.push({
    id: "words", kind: "one", ...SHEET_PLACE.words, text: SHEET_TEXT.words,
    options: WORDS_OPTIONS.map((w) => ({ id: w.id, label: w.label, hint: w.hint })), default: style.density, advanced: true,
  });
  out.push({ id: "look", kind: "one", ...SHEET_PLACE.look, text: SHEET_TEXT.look, options: LOOK_SHEET.map((k) => ({ id: k.id, label: k.label, hint: k.hint })), default: "auto", advanced: true });
  out.push({ id: "notes", kind: "text", ...SHEET_PLACE.notes, text: SHEET_TEXT.notes, options: [], default: "", max: PLAN_LIMITS.notesChars, advanced: false });
  const rank = (q: SheetQuestion) => SHEET_GROUPS.indexOf(q.group);
  return out
    .map((q, i) => [q, i] as const)
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1])
    .map(([q]) => q);
}
