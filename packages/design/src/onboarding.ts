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
import type {
  AimMode, MusicMood, SfxKit, TreatmentId, UiThemeId, WeaponKind,
} from "@gen/spec";
import { GENRES, type GenreId } from "./genre_ids";
import { recipeFor } from "./genres";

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
  roguelite_chambers: ["One more run", "Fight room to room, pick a power-up after each; dying starts a fresh run."],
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
