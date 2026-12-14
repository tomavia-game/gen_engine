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

type Beat = GameSpec["regions"][number]["beats"][number];

/**
 * Beat kinds that are the genre's challenge, simplest first: when a rung keeps one core beat
 * in a region, it keeps the first of these the region has. Puzzles and mazes are not listed:
 * they come and go with gates (openFix), which is a separate promise.
 */
export const CHALLENGE = ["platforming", "hazards", "gauntlet", "combat_room", "waves", "moving_platforms", "vertical"] as const;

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
}

export const NO_CORE: Core = { genre: "", beats: [], regions: {}, names: {}, minRegions: 1 };

export function coreOf(authored: GameSpec, axes?: { genre?: string; structure?: string } | null): Core {
  if (authored.open || !axes?.genre) return NO_CORE;
  const recipe = recipeFor(axes.genre);
  if (!recipe) return NO_CORE;
  const asked = new Set(recipe.regions.plan.flatMap((p) => p.beats as string[]));
  const genreBeats = CHALLENGE.filter((b) => asked.has(b)) as string[];
  const regions: Record<string, string[]> = {};
  for (const r of authored.regions) {
    const have = genreBeats.filter((b) => r.beats.some((x) => x.beat === b));
    if (have.length) regions[r.id] = have;
  }
  const beats = genreBeats.filter((b) => Object.values(regions).some((xs) => xs.includes(b)));
  const singleArena = recipe.regions.count[0] <= 1 || axes.structure === "arena";
  const minRegions = authored.regions.length >= 2 && !singleArena ? 2 : 1;
  // Locks are the core when the request names them (a checklist line about keys or locks) and the game has them.
  // (Stream D's promises table, stages/promises.ts, is not on this branch; when it lands this reads from it.)
  const named = authored.brief.checklist.some((c) => (c.check === "has_item_kind" && c.ref === "key") || /\b(keys?|locks?|locked)\b/i.test(c.text));
  const locks = named && keyGates(authored) > 0;
  return { genre: recipe.id, beats, regions, names: Object.fromEntries(authored.regions.map((r) => [r.id, r.name])), minRegions, ...(locks ? { locks } : {}) };
}

export const hasCore = (core: Core): boolean => core.beats.length > 0 || core.minRegions > 1 || !!core.locks;

/** Key gates on connections and objects. */
export const keyGates = (spec: GameSpec): number =>
  spec.regions.reduce((n, r) => n + r.connections.filter((c) => c.gate?.kind === "key").length, 0) + spec.objects.filter((o) => o.gate?.kind === "key").length;

/**
 * A region's beats after a rung filtered them: when the region was written with core beats and
 * the filter left none, the simplest one it still had before the filter goes back, in its place.
 * With NO_CORE (or a region without core beats) the filtered beats are returned unchanged.
 */
export function keepCoreBeat(core: Core, regionId: string, before: Beat[], after: Beat[]): Beat[] {
  const own = core.regions[regionId];
  if (!own?.length || after.some((b) => core.beats.includes(b.beat))) return after;
  const pick = CHALLENGE.map((k) => before.find((b) => b.beat === k && own.includes(k))).find(Boolean);
  if (!pick) return after;
  const at = before.indexOf(pick);
  const next = after.findIndex((b) => before.indexOf(b) > at);
  const out = [...after];
  out.splice(next < 0 ? out.length : next, 0, pick);
  return out;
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

/** What of the core a spec has lost, one plain line each (empty: the core is kept). */
export function coreLost(core: Core, spec: GameSpec): string[] {
  const out: string[] = [];
  if (core.locks && keyGates(spec) === 0) out.push("no locked door is left for its keys");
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
export function coreFailureReason(core: Core, authored: GameSpec, boss = ""): string {
  const held = authored.regions.filter((r) => core.regions[r.id]?.length).map((r) => r.name);
  const what = core.beats.length ? `the ${beatNouns(core.beats)}${core.locks ? " and the locked doors" : ""}` : core.locks ? "the locked doors" : "the places";
  const where = held.length ? ` in ${list(held)}` : "";
  const instead = core.minRegions > 1 ? `a single ${authored.regions[authored.regions.length - 1]?.name ?? "room"}` : `a game without ${what}`;
  if (boss) return `The test player could not beat ${boss}, and cutting the game down further would lose ${core.minRegions > 1 ? `${list(held.length ? held : ["its places"])}` : what}, so we stopped instead of giving you ${instead}. Try again, or ask for an easier final fight.`;
  return `We could not make ${what}${where} playable, so we stopped instead of giving you ${instead}. Try again, or ask for a shorter or easier game.`;
}
