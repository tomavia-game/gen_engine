/**
 * The difficulty ramp of a regional game (#19).
 *
 * `smoothDifficulty` (a code-first fix pass): walking the regions from the
 * start in connection order, a region whose difficulty climbs more than
 * `RAMP.maxStep` above the hardest region the player must cross to reach it is
 * lowered to that limit. A cliff of 2 then 7 becomes 2 then 5. It is also how
 * the pipeline re-tiers the regions that survive a cut.
 *
 * `sparseAreas`: a region with an enemy mix whose built area holds fewer
 * enemies than the floor for its size (RAMP, worldgen `enemyFloor`). The
 * generator tops up the open-field stages itself (top_overworld,
 * side_linear), so the world stage reports this as a warning for the rest.
 */
import { RAMP, type BuiltWorld, type GameSpec } from "@gen/spec";
import { enemyFloor } from "@gen/worldgen";
import type { Ctx } from "./context";

export interface DifficultyChange {
  region: number;
  id: string;
  from: number;
  to: number;
  /** The hardest region crossed on the way in, and its difficulty. */
  after: string;
  limit: number;
}

/** Lower regions that climb too steeply, in place. Open worlds (districts and acts) are left alone. */
export function smoothDifficulty(spec: GameSpec): DifficultyChange[] {
  const out: DifficultyChange[] = [];
  if (spec.open || !spec.regions.length) return out;
  const index = new Map(spec.regions.map((r, i) => [r.id, i]));
  const start = index.has(spec.start) ? spec.start : spec.regions[0]!.id;
  // The hardest region crossed before each region (breadth first, as the world planner orders them).
  const before = new Map<string, { d: number; id: string }>([[start, { d: 0, id: "" }]]);
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const id = queue[q]!;
    const ri = index.get(id)!;
    const r = spec.regions[ri]!;
    const top = before.get(id)!;
    if (top.id && r.difficulty > top.d + RAMP.maxStep) {
      out.push({ region: ri, id, from: r.difficulty, to: top.d + RAMP.maxStep, after: top.id, limit: top.d });
      r.difficulty = top.d + RAMP.maxStep;
    }
    const carry = r.difficulty >= top.d ? { d: r.difficulty, id } : top;
    for (const c of r.connections) {
      if (!index.has(c.to) || before.has(c.to)) continue;
      before.set(c.to, carry);
      queue.push(c.to);
    }
  }
  return out;
}

export function fixDifficultySteps(ctx: Ctx): void {
  for (const c of smoothDifficulty(ctx.spec)) {
    ctx.fixed("progress.difficulty_step", `regions[${c.region}].difficulty`,
      `${c.id} (difficulty ${c.from}) came straight after ${c.after} (difficulty ${c.limit}), a step of ${c.from - c.limit}; lowered to ${c.to} so no region is more than ${RAMP.maxStep} harder than the hardest one before it.`,
      `If ${c.id} must stay hard, raise the regions before it or put a region of difficulty ${c.from - RAMP.maxStep} or more on the way.`);
  }
}

export interface SparseArea {
  region: number;
  id: string;
  enemies: number;
  need: number;
  /** Walkable tiles (top view) or stage length in tiles (side view). */
  size: number;
  view: "top" | "side";
}

export function sparseAreas(spec: GameSpec, world: BuiltWorld): SparseArea[] {
  const out: SparseArea[] = [];
  for (const a of Object.values(world.areas)) {
    const { need, size } = enemyFloor(spec, a.regionId, a.view, a.w, a.h, a.tiles);
    if (!need) continue;
    const enemies = a.spawns.filter((s) => s.kind === "enemy").length;
    if (enemies >= need) continue;
    out.push({ region: spec.regions.findIndex((r) => r.id === a.regionId), id: a.regionId, enemies, need, size, view: a.view });
  }
  return out;
}
