import { RAMP, type BuiltWorld, type GameSpec } from "@gen/spec";
import { enemyFloor } from "@gen/worldgen";
import type { Ctx } from "./context";

export interface DifficultyChange {
  region: number;
  id: string;
  from: number;
  to: number;
  after: string;
  limit: number;
}

export function smoothDifficulty(spec: GameSpec): DifficultyChange[] {
  const out: DifficultyChange[] = [];
  if (spec.open || !spec.regions.length) return out;
  const index = new Map(spec.regions.map((r, i) => [r.id, i]));
  const start = index.has(spec.start) ? spec.start : spec.regions[0]!.id;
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
