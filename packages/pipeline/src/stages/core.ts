import type { GameSpec } from "@gen/spec";
import { recipeFor } from "@gen/design";
import { lockPromised, puzzlePromised } from "./promises";
import { promisesPeace } from "@gen/verify";

type Beat = GameSpec["regions"][number]["beats"][number];

export const CHALLENGE = ["platforming", "hazards", "gauntlet", "combat_room", "waves", "moving_platforms", "vertical"] as const;

const FIGHT_KINDS = new Set(["combat_room", "waves", "gauntlet"]);
const STORY_GENRES = new Set(["story_adventure", "cozy_exploration"]);
const PUZZLE_GENRES = new Set(["stealth_puzzle"]);
export const SIGN_ONLY_LAYOUTS = new Set(["top_overworld", "top_arena", "top_town"]);
const SOLVED_BY = new Set(["switch", "pressure_plate", "torch"]);

export interface Core {
  genre: string;
  beats: string[];
  regions: Record<string, string[]>;
  names: Record<string, string>;
  minRegions: number;
  locks?: boolean;
  abilities?: boolean;
  puzzles?: string[];
  story?: StoryCore;
}

export interface StoryCore {
  choice: boolean;
  people: number;
  minPeople: number;
  stages: number;
  minStages: number;
}

export const STORY_CORE = { castFrom: 4, keepShare: 0.5 } as const;

export function winQuest(spec: GameSpec): GameSpec["quests"][number] | undefined {
  return (spec.win.kind === "quest" ? spec.quests.find((q) => q.id === spec.win.ref) : undefined) ?? spec.quests.find((q) => q.main);
}

const talking = (spec: GameSpec) => spec.npcs.filter((n) => n.dialogue && spec.dialogues.some((d) => d.id === n.dialogue)).length;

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
  const story = storyCoreOf(authored);
  const peace = promisesPeace(authored);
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
  const locks = lockPromised(authored) && keyGates(authored) > 0;
  const abilitiesGame = axes.progression === "abilities" || recipe.id === "metroidvania_lite";
  const abilities = abilitiesGame && abilityGates(authored) > 0;
  const solved = (PUZZLE_GENRES.has(recipe.id) && !storyGame) || puzzlePromised(authored) ? puzzleRegions(authored) : [];
  return { genre: recipe.id, beats, regions, names: Object.fromEntries(authored.regions.map((r) => [r.id, r.name])), minRegions, ...(locks ? { locks } : {}), ...(abilities ? { abilities } : {}), ...(solved.length ? { puzzles: solved } : {}), ...(story ? { story } : {}) };
}

export const hasCore = (core: Core): boolean => core.beats.length > 0 || core.minRegions > 1 || !!core.locks || !!core.abilities || !!core.puzzles || !!core.story;

export const abilityGates = (spec: GameSpec): number =>
  spec.regions.reduce((n, r) => n + r.connections.filter((c) => c.gate?.kind === "ability").length, 0) + spec.objects.filter((o) => o.gate?.kind === "ability").length;

export const ABILITIES_GONE = "no way needs an ability any more";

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

export function keepCoreBeat(core: Core, regionId: string, before: Beat[], after: Beat[]): Beat[] {
  const own = core.regions[regionId];
  if (!own?.length || after.some((b) => core.beats.includes(b.beat))) return after;
  const pick = CHALLENGE.map((k) => before.find((b) => b.beat === k && own.includes(k))).find(Boolean);
  return putBack(before, after, pick);
}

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

export const LOCKS_GONE = "no locked door is left for its keys";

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

export const STORY_LOSS = /^(the final choice is gone|only \d+ of the \d+ people|the main quest went from)/;

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const word = (n: number) => WORDS[n] ?? String(n);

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
