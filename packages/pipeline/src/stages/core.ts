/**
 * The core of the request (#38): what of the authored game must survive every rung of the
 * regional repair ladder, so that the ladder never answers "the bot could not finish it" by
 * shipping a different game (a climbing platformer as one flat boss arena).
 *
 * Derived from data only: the genre recipe of the run's axes (`@gen/design` genres) says which
 * kinds of challenge beat make the genre, the authored skeleton says which of them the game
 * had and where. Two rules:
 *   - beats: every genre beat kind the recipe asks for and the game was written with is a core
 *     beat. At least one core beat stays somewhere, and each kept region that was written with
 *     one keeps at least one (the simplest; see CHALLENGE).
 *   - structure: a game written with two or more places keeps at least two (the start and the
 *     final), unless its genre is a single-arena genre (recipe region count starting at 1) or
 *     the creator chose "One big arena".
 * A game without a recipe, an open world, or a caller that passes nothing gets NO_CORE, which
 * reproduces the ladder as it was.
 *
 * Pure and deterministic: built from the authored spec and the axes only.
 */
import type { GameSpec } from "@gen/spec";
import { recipeFor } from "@gen/design";
import { lockPromised, puzzlePromised } from "./promises";
import { promisesPeace } from "@gen/verify";

type Beat = GameSpec["regions"][number]["beats"][number];

/**
 * Beat kinds that are the genre's challenge, simplest first: when a rung keeps one core beat
 * in a region, it keeps the first of these the region has. Puzzles and mazes are not listed:
 * they come and go with gates (openFix), which is a separate promise.
 */
export const CHALLENGE = ["platforming", "hazards", "gauntlet", "combat_room", "waves", "moving_platforms", "vertical"] as const;

/** Challenge beats that are fights: never core in a game that promised no fighting. */
const FIGHT_KINDS = new Set(["combat_room", "waves", "gauntlet"]);
/** Genres whose challenge is the story (people, clues, choices), not the beats a recipe sprinkles in. */
const STORY_GENRES = new Set(["story_adventure", "cozy_exploration"]);
const PUZZLE_GENRES = new Set(["stealth_puzzle"]);
export const SIGN_ONLY_LAYOUTS = new Set(["top_overworld", "top_arena", "top_town"]);
const SOLVED_BY = new Set(["switch", "pressure_plate", "torch"]);

export interface Core {
  /** The genre recipe the core was read from ("" when none). */
  genre: string;
  /** Core beat kinds: the recipe's challenge beats the authored game had. */
  beats: string[];
  /** Per authored region: its core beat kinds (regions written with none are absent). */
  regions: Record<string, string[]>;
  /** Authored region names, for plain sentences. */
  names: Record<string, string>;
  /** Fewest regions the game may ship with (1: no structural promise). */
  minRegions: number;
  /** The request names keys or locks and the game was written with key gates: at least one stays (#67). Absent: false. */
  locks?: boolean;
  /** An abilities game written with ability gates: at least one way still needs an ability (#243). Absent: false. */
  abilities?: boolean;
  puzzles?: string[];
  /** Story games (gen-detective-1): the shape the writing promised. Absent: no story core. */
  story?: StoryCore;
}

/**
 * The story a game was written with, kept like its places (gen-detective-1: four places, seven
 * people and an accusation shipped as "talk -> reach" through two rooms with one person).
 */
export interface StoryCore {
  /** The winning quest ends in a `choice` stage (an accusation, a verdict): a choice stays in it. */
  choice: boolean;
  /** People with conversations the game was written with, and the fewest that must stay (0: no rule). */
  people: number;
  minPeople: number;
  /** Stages of the winning quest as written, and the fewest it may keep. */
  stages: number;
  minStages: number;
}

/** Code constants, not prompt numbers: a cast of this many talking people is a promise; a share kept below this is lost. */
export const STORY_CORE = { castFrom: 4, keepShare: 0.5 } as const;

/** The quest that wins the game (the win quest, else the main one). */
export function winQuest(spec: GameSpec): GameSpec["quests"][number] | undefined {
  return (spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref) : undefined) ?? spec.quests.find((q) => q.main);
}

const talking = (spec: GameSpec) => spec.npcs.filter((n) => n.dialogue && spec.dialogues.some((d) => d.id === n.dialogue)).length;

/**
 * The story core: present when the winning quest ends in a choice or the game has a cast (four or
 * more talking people, or a checklist `min_npcs` line). The quest's shape (half its stages) is part
 * of it only when the quest ends in a choice: the spine always rebuilds the main quest to two
 * stages, so for a cast without a final choice the shape rule would refuse every spine, and a spine
 * that keeps the people is the accepted last resort there.
 */
export function storyCoreOf(authored: GameSpec): StoryCore | undefined {
  const q = winQuest(authored);
  const choice = !!q && q.stages[q.stages.length - 1]?.objective.type === "choice";
  const people = talking(authored);
  const cast = people >= STORY_CORE.castFrom || authored.brief.checklist.some((c) => c.check === "min_npcs" && !c.id.startsWith("c_engaging_"));
  if (!choice && !cast) return undefined;
  const stages = q?.stages.length ?? 0;
  return { choice, people, minPeople: cast ? Math.ceil(people * STORY_CORE.keepShare) : 0, stages, minStages: choice ? Math.ceil(stages * STORY_CORE.keepShare) : 0 };
}

export const NO_CORE: Core = { genre: "", beats: [], regions: {}, names: {}, minRegions: 1 };

export function coreOf(authored: GameSpec, axes?: { genre?: string; structure?: string; progression?: string } | null): Core {
  if (authored.open || !axes?.genre) return NO_CORE;
  const recipe = recipeFor(axes.genre);
  if (!recipe) return NO_CORE;
  const asked = new Set(recipe.regions.plan.flatMap((p) => p.beats as string[]));
  // A story game's core is its people, its deciding choice and its shape, not the hazards or fights a
  // recipe may add (round B's detective hotel failed on "no hazards are left", a beat the request never
  // named); a game that promised no fighting has no fights in its core either (its jumps and hazards stay).
  const story = storyCoreOf(authored);
  const peace = promisesPeace(authored);
  // A story game: one that ends in a deciding choice, or whose genre is a story genre.
  const storyGame = !!story?.choice || STORY_GENRES.has(recipe.id);
  const genreBeats = storyGame ? [] : (CHALLENGE.filter((b) => asked.has(b) && !(peace && FIGHT_KINDS.has(b))) as string[]);
  const regions: Record<string, string[]> = {};
  for (const r of authored.regions) {
    const have = genreBeats.filter((b) => r.beats.some((x) => x.beat === b));
    if (have.length) regions[r.id] = have;
  }
  const beats = genreBeats.filter((b) => Object.values(regions).some((xs) => xs.includes(b)));
  const singleArena = recipe.regions.count[0] <= 1 || axes.structure === "arena";
  const minRegions = authored.regions.length >= 2 && !singleArena ? 2 : 1;
  // Locks are the core when the request promised them (stages/promises.ts, `lockPromised`) and the game has them.
  const locks = lockPromised(authored) && keyGates(authored) > 0;
  // Ability gates are the core of an abilities game (a metroidvania, or the sheet's "new moves"), as locks are of
  // a game that promised keys (#243, tide-knight). A checklist line about an ability is not enough: platformers
  // list their starting moves that way, and their last rungs must stay as they were.
  const abilitiesGame = axes.progression === "abilities" || recipe.id === "metroidvania_lite";
  const abilities = abilitiesGame && abilityGates(authored) > 0;
  const solved = (PUZZLE_GENRES.has(recipe.id) && !storyGame) || puzzlePromised(authored) ? puzzleRegions(authored) : [];
  return { genre: recipe.id, beats, regions, names: Object.fromEntries(authored.regions.map((r) => [r.id, r.name])), minRegions, ...(locks ? { locks } : {}), ...(abilities ? { abilities } : {}), ...(solved.length ? { puzzles: solved } : {}), ...(story ? { story } : {}) };
}

export const hasCore = (core: Core): boolean => core.beats.length > 0 || core.minRegions > 1 || !!core.locks || !!core.abilities || !!core.puzzles || !!core.story;

/** Ability gates on connections and objects. */
export const abilityGates = (spec: GameSpec): number =>
  spec.regions.reduce((n, r) => n + r.connections.filter((c) => c.gate?.kind === "ability").length, 0) + spec.objects.filter((o) => o.gate?.kind === "ability").length;

/** The core line for an abilities game whose ability gates are all gone (#243). */
export const ABILITIES_GONE = "no way needs an ability any more";

/** Key gates on connections and objects. */
export const keyGates = (spec: GameSpec): number =>
  spec.regions.reduce((n, r) => n + r.connections.filter((c) => c.gate?.kind === "key").length, 0) + spec.objects.filter((o) => o.gate?.kind === "key").length;

export const PUZZLES_GONE = "no puzzle is left to solve";

export function puzzleFlags(spec: GameSpec): Map<string, string> {
  const asked = new Set<string>();
  for (const x of [...spec.regions.flatMap((r) => r.connections), ...spec.objects]) if (x.gate?.kind === "flag") asked.add(x.gate.ref);
  for (const r of spec.rules) if (r.on === "flag_set" && r.do.some((a) => a.do === "open" && spec.objects.some((o) => o.id === a.ref && !!o.gate))) asked.add(r.ref);
  return new Map(spec.objects.filter((o) => SOLVED_BY.has(o.type) && !!o.flag && asked.has(o.flag)).map((o) => [o.flag, o.region]));
}

export function puzzleRegions(spec: GameSpec): string[] {
  const byObject = new Set(puzzleFlags(spec).values());
  return spec.regions.filter((r) => byObject.has(r.id) || (!SIGN_ONLY_LAYOUTS.has(r.layout) && r.beats.some((b) => b.beat === "puzzle"))).map((r) => r.id);
}

function putBack(before: Beat[], after: Beat[], pick: Beat | undefined): Beat[] {
  if (!pick) return after;
  const at = before.indexOf(pick);
  const next = after.findIndex((b) => before.indexOf(b) > at);
  const out = [...after];
  out.splice(next < 0 ? out.length : next, 0, pick);
  return out;
}

export function keepPuzzleBeat(core: Core, regionId: string, before: Beat[], after: Beat[]): Beat[] {
  if (!core.puzzles?.includes(regionId) || after.some((b) => b.beat === "puzzle")) return after;
  return putBack(before, after, before.find((b) => b.beat === "puzzle"));
}

/**
 * A region's beats after a rung filtered them: when the region was written with core beats and
 * the filter left none, the simplest one it still had before the filter goes back, in its place.
 * With NO_CORE (or a region without core beats) the filtered beats are returned unchanged.
 */
export function keepCoreBeat(core: Core, regionId: string, before: Beat[], after: Beat[]): Beat[] {
  const own = core.regions[regionId];
  if (!own?.length || after.some((b) => core.beats.includes(b.beat))) return after;
  const pick = CHALLENGE.map((k) => before.find((b) => b.beat === k && own.includes(k))).find(Boolean);
  return putBack(before, after, pick);
}

/** Whether "single" (only the final region) may be offered: never for a game whose core needs more. */
export function singleAllowed(core: Core, finalRegionId: string): boolean {
  if (core.minRegions > 1) return false;
  return !core.beats.length || !!core.regions[finalRegionId]?.length;
}

const NOUN: Record<string, string> = {
  platforming: "jumps", hazards: "hazards", gauntlet: "gauntlets", combat_room: "fights", waves: "waves of enemies",
  moving_platforms: "moving platforms", vertical: "climbs",
};
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export const beatNouns = (kinds: string[]): string => list(kinds.map((k) => NOUN[k] ?? k.replace(/_/g, " ")));

/** The core line for a game whose locks are all gone (locks.ts lets a leaking door's opening pass it). */
export const LOCKS_GONE = "no locked door is left for its keys";

/** What of the core a spec has lost, one plain line each (empty: the core is kept). */
export function coreLost(core: Core, spec: GameSpec): string[] {
  const out: string[] = [];
  if (core.locks && keyGates(spec) === 0) out.push(LOCKS_GONE);
  if (core.abilities && abilityGates(spec) === 0) out.push(ABILITIES_GONE);
  if (core.puzzles?.length && !puzzleRegions(spec).length) out.push(PUZZLES_GONE);
  if (core.story) {
    const st = core.story;
    const q = winQuest(spec);
    if (st.choice && !q?.stages.some((x) => x.objective.type === "choice")) out.push("the final choice is gone");
    const now = talking(spec);
    if (st.minPeople && now < st.minPeople) out.push(`only ${now} of the ${st.people} people are left to talk to`);
    if ((q?.stages.length ?? 0) < st.minStages) out.push(`the main quest went from ${st.stages} steps to ${q?.stages.length ?? 0}`);
  }
  if (spec.regions.length < core.minRegions) out.push(`the game went from several places to ${spec.regions.length === 1 ? "one" : spec.regions.length}`);
  if (core.beats.length && !spec.regions.some((r) => r.beats.some((b) => core.beats.includes(b.beat)))) out.push(`no ${beatNouns(core.beats)} are left`);
  else for (const r of spec.regions) {
    if (core.regions[r.id]?.length && !r.beats.some((b) => core.beats.includes(b.beat))) out.push(`${r.name} lost its ${beatNouns(core.regions[r.id]!)}`);
  }
  return out;
}

/**
 * The plain reason a creator reads when no rung that keeps the core passed (#38). Names the
 * places that held the genre and says what we would not ship instead. When what still failed
 * was the final fight (`boss`: its name), that is what the creator reads first: the places
 * were cut for a fight they did not cause.
 */
/** Which `coreLost` lines are the story's (for the failure reason). */
export const STORY_LOSS = /^(the final choice is gone|only \d+ of the \d+ people|the main quest went from)/;

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const word = (n: number) => WORDS[n] ?? String(n);

/**
 * The reason when the story could not be kept: what the people and the ending were, and what the
 * refused rung would have shipped (`places`: its place count). Null when the story was not what failed.
 */
export function storyFailureReason(core: Core, places: number): string | null {
  const st = core.story;
  if (!st) return null;
  const parts = [
    ...(st.minPeople ? [`the conversations with all ${word(st.people)} people`] : []),
    ...(st.choice ? ["the final choice"] : []),
  ];
  if (!parts.length) parts.push(`the ${word(st.stages)} steps of the story`);
  return `We could not make ${list(parts)} work, so we stopped instead of giving you a walk through ${word(places)} ${places === 1 ? "place" : "places"}. Try again, or ask for ${st.minPeople ? "fewer people" : "a simpler story"}.`;
}

export interface FailedAt {
  place: string;
  what: string;
}

export function coreFailureReason(core: Core, authored: GameSpec, boss = "", failed: FailedAt | null = null): string {
  const held = authored.regions.filter((r) => core.regions[r.id]?.length || core.puzzles?.includes(r.id)).map((r) => r.name);
  const kept = [...(core.beats.length ? [`the ${beatNouns(core.beats)}`] : []), ...(core.puzzles ? ["the puzzles"] : []), ...(core.locks ? ["the locked doors"] : [])];
  const what = kept.length ? list(kept) : "the places";
  const where = held.length ? ` in ${list(held)}` : "";
  const instead = core.puzzles ? "a game without puzzles" : core.minRegions > 1 ? `a single ${authored.regions[authored.regions.length - 1]?.name ?? "room"}` : `a game without ${what}`;
  if (boss) return `The test player could not beat ${boss}, and cutting the game down further would lose ${core.minRegions > 1 ? `${list(held.length ? held : ["its places"])}` : what}, so we stopped instead of giving you ${instead}. Try again, or ask for an easier final fight.`;
  if (failed) return `We could not make ${failed.place} playable: ${failed.what}, so we stopped instead of giving you ${instead === `a single ${failed.place}` ? "that one place alone" : instead}. Try again, or ask for a shorter or easier game.`;
  return `We could not make ${what}${where} playable, so we stopped instead of giving you ${instead}. Try again, or ask for a shorter or easier game.`;
}
