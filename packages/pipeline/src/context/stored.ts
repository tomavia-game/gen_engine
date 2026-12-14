/**
 * The one builder for everything stored data adds to prompts (design review 1, ruling 12).
 *
 * A stored source is anything a request carries because of data the pipeline loaded rather
 * than the creator's request: the names published games already took (reference/names.ts),
 * proven set-ups from close published games (reference/block.ts), and later stream H's
 * lessons from play data. Each source registers once with the stages it serves, a priority
 * and a builder; `storedContext(run, stage)` joins the non-empty blocks for a stage, highest
 * priority first, under one total cap. A block that does not fit is dropped whole, lowest
 * priority first, never cut in the middle. When every block is empty the result is "", so a
 * run with an empty library sends exactly the bytes it sent before (identity.test.ts).
 *
 * Callers put the result in a request's `context` part after what is already there
 * (`withReferenceBlock`), never in the system prompt (which stays cacheable) or the user message.
 *
 * Adding a source (for example H's lessons):
 *   registerStoredSource({ id: "lessons", stages: ["skeleton", "encounters"], priority: 10, build: (run, stage) => lessonsBlock(run, stage) });
 * at the bottom of this file, next to the built-in ones (so the registry is filled before any stage runs).
 * A source's block must hold only what the content rules allow in a prompt (ids, tiers, fixed sentences).
 */
import { referenceBlock } from "../reference/block";
import { takenNamesBlock } from "../reference/names";
import type { Run } from "../stages/context";

/** The writing stages a stored source can serve. "brief" covers the run's brief and the plan's brief and revision. */
export type StoredStage = "brief" | "story" | "skeleton" | "encounters" | "open";

export interface StoredSource {
  id: string;
  stages: readonly StoredStage[];
  /** Higher keeps its place under the cap; ties keep registration order. */
  priority: number;
  /** The block for this stage, or "" when there is nothing to add. Must not throw for a run without data. */
  build(run: Run, stage: StoredStage): string;
}

/**
 * Longest stored context of one request, in characters, all blocks and the blank lines between
 * them. Today's blocks are at most 900 (the names block, NAMES_BLOCK_MAX, cut to fit) and 1,200 (references,
 * REFERENCE_BLOCK_CAP); this leaves room for one more of that size.
 */
export const STORED_CONTEXT_CAP = 2400;

/** Priorities of the built-in sources: names to avoid outrank set-ups to reuse, which outrank anything else. */
export const STORED_PRIORITY = { names: 100, references: 50, other: 10 } as const;

const sources: StoredSource[] = [];

/** Adds a source, or replaces the one with the same id. */
export function registerStoredSource(source: StoredSource): void {
  const at = sources.findIndex((s) => s.id === source.id);
  if (at >= 0) sources[at] = source;
  else sources.push(source);
}

/** Removes a source (tests). */
export function unregisterStoredSource(id: string): void {
  const at = sources.findIndex((s) => s.id === id);
  if (at >= 0) sources.splice(at, 1);
}

/** The registered sources, highest priority first (ties in registration order). */
export function storedSources(): readonly StoredSource[] {
  return sources.map((s, i) => ({ s, i })).sort((a, b) => b.s.priority - a.s.priority || a.i - b.i).map((x) => x.s);
}

/** The blocks a stage gets, in order, after the cap: each with its source id. */
export function storedBlocks(run: Run, stage: StoredStage, cap = STORED_CONTEXT_CAP): { id: string; text: string }[] {
  const blocks: { id: string; text: string }[] = [];
  for (const s of storedSources()) {
    if (!s.stages.includes(stage)) continue;
    let text = "";
    try {
      text = s.build(run, stage) ?? "";
    } catch (err) {
      run.log(`[stored] ${s.id} failed for ${stage}: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    }
    if (text) blocks.push({ id: s.id, text });
  }
  // Blocks are in priority order: each is kept when it fits beside those kept before it, else left out whole.
  const kept: { id: string; text: string }[] = [];
  let used = 0;
  for (const b of blocks) {
    const add = b.text.length + (kept.length ? 2 : 0);
    if (used + add > cap) {
      run.log(`[stored] ${b.id} left out of ${stage}: the stored context would be over ${cap} characters`);
      continue;
    }
    kept.push(b);
    used += add;
  }
  return kept;
}

/** Everything stored data adds to this stage's request, or "" when nothing does. */
export function storedContext(run: Run, stage: StoredStage): string {
  return storedBlocks(run, stage).map((b) => b.text).join("\n\n");
}

/* ------------------------------------------------------ built-in sources */

// Names published games close to this one took (ruling 21): the stages that name the hero, cast, places, quests and title.
registerStoredSource({ id: "names", stages: ["brief", "story"], priority: STORED_PRIORITY.names, build: (run) => takenNamesBlock(run.takenNames) });

// "Proven in similar games": set-ups from the reference pack, for the stages that write them.
registerStoredSource({
  id: "references", stages: ["skeleton", "encounters", "open"], priority: STORED_PRIORITY.references,
  build: (run, stage) => (stage === "skeleton" || stage === "encounters" || stage === "open" ? referenceBlock(run.references, stage) : ""),
});
