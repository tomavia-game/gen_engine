import { referenceBlock } from "../reference/block";
import { takenNamesBlock } from "../reference/names";
import type { Run } from "../stages/context";

export type StoredStage = "brief" | "story" | "skeleton" | "encounters" | "open";

export interface StoredSource {
  id: string;
  stages: readonly StoredStage[];
  priority: number;
  build(run: Run, stage: StoredStage): string;
}

export const STORED_CONTEXT_CAP = 2400;

export const STORED_PRIORITY = { names: 100, references: 50, other: 10 } as const;

const sources: StoredSource[] = [];

export function registerStoredSource(source: StoredSource): void {
  const at = sources.findIndex((s) => s.id === source.id);
  if (at >= 0) sources[at] = source;
  else sources.push(source);
}

export function unregisterStoredSource(id: string): void {
  const at = sources.findIndex((s) => s.id === id);
  if (at >= 0) sources.splice(at, 1);
}

export function storedSources(): readonly StoredSource[] {
  return sources.map((s, i) => ({ s, i })).sort((a, b) => b.s.priority - a.s.priority || a.i - b.i).map((x) => x.s);
}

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

export function storedContext(run: Run, stage: StoredStage): string {
  return storedBlocks(run, stage).map((b) => b.text).join("\n\n");
}

registerStoredSource({ id: "names", stages: ["brief", "story"], priority: STORED_PRIORITY.names, build: (run) => takenNamesBlock(run.takenNames) });

registerStoredSource({
  id: "references", stages: ["skeleton", "encounters", "open"], priority: STORED_PRIORITY.references,
  build: (run, stage) => (stage === "skeleton" || stage === "encounters" || stage === "open" ? referenceBlock(run.references, stage) : ""),
});
