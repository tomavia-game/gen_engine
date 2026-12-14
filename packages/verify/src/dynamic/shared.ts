/**
 * State shared by the dynamic stages of one verify run (built worlds, the main
 * playthrough's bot and its recorded situations), plan hints from the static
 * solver, and helpers that turn bot findings into spec paths and issues.
 */
import type { Area, BuiltWorld, GameSpec, Issue } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { CODES, type IssueCode } from "../codes";
import type { StageContext } from "../pipeline";
import type { ProgressNotes } from "../progress";
import { trace } from "../solver/search";
import type { PlanHints } from "./brain";
import type { Bot, PlaytestRun } from "./bot";

export interface DynState {
  hints: PlanHints;
  worlds: Map<number, BuiltWorld>;
  /** The first (main) playthrough: its bot holds the situations injection and balance start from. */
  main?: { bot: Bot; run: PlaytestRun; seed: number };
  runs: PlaytestRun[];
  injectChecks?: { kind: string; what: string; pass: boolean; note: string }[];
  balance?: import("./balance").BalanceOutcome;
  /** The human stage's whole playthrough by the difficulty's profile (its wallet and waves; human/stage.ts). */
  person?: { bot: Bot; run: PlaytestRun };
  /** Wall-clock milliseconds per dynamic stage (reports and the CLI). */
  stageMs: Record<string, number>;
  /** Wall-clock start of the dynamic stages (ms), for the budget. */
  t0: number;
}

const STATES = new WeakMap<StageContext, DynState>();

export function dyn(ctx: StageContext): DynState {
  let s = STATES.get(ctx);
  if (!s) {
    s = { hints: planHints(ctx), worlds: new Map(), runs: [], t0: performance.now(), stageMs: {} };
    STATES.set(ctx, s);
    lastDyn = s;
  }
  return s;
}

export function worldFor(ctx: StageContext, seed: number): BuiltWorld {
  const s = dyn(ctx);
  let w = s.worlds.get(seed);
  if (!w) {
    w = buildWorld(ctx.spec, seed);
    s.worlds.set(seed, w);
  }
  return w;
}

/** Flags along the static solver's winning path guide dialogue choices. */
export function planHints(ctx: { static?: { notes: Map<string, unknown> } }): PlanHints {
  const notes = ctx.static?.notes.get("progress") as ProgressNotes | undefined;
  const flags = new Set<string>();
  if (!notes) return { flags, steps: [] };
  const { nodes, winning } = notes.result;
  const w = winning.find((i) => nodes[i]!.s.won === 1) ?? winning[0];
  if (w === undefined) return { flags, steps: [] };
  for (let n = w; n >= 0; n = nodes[n]!.parent) for (const f of nodes[n]!.s.flags) flags.add(f);
  return { flags, steps: trace(nodes, w) };
}

/** Seconds of simulated play a playtest may use: generous against the game's intended length. */
export function playCap(spec: GameSpec, maxSeconds?: number): number {
  return maxSeconds ?? Math.min(1800, Math.max(300, spec.meta.minutes * 60 * 1.5));
}

export function issue(code: IssueCode, path: string, message: string, hint?: string, severity?: Issue["severity"]): Issue {
  const i: Issue = { code, severity: severity ?? CODES[code].severity, path, message };
  if (hint) i.hint = hint;
  return i;
}

/** The spec path of the region an area was built from, and the beat whose room holds a point. */
export function placePath(spec: GameSpec, world: BuiltWorld, areaId: string, x: number, y: number): { path: string; where: string } {
  const area: Area | undefined = world.areas[areaId];
  const region = area?.regionId ?? areaId;
  const ri = spec.regions.findIndex((r) => r.id === region);
  if (ri < 0) return { path: "", where: `${areaId} at ${x.toFixed(1)},${y.toFixed(1)}` };
  const room = area?.rooms.find((r) => x >= r.rect.x && x <= r.rect.x + r.rect.w && y - 0.5 >= r.rect.y - 1 && y - 0.5 <= r.rect.y + r.rect.h);
  const bi = room ? spec.regions[ri]!.beats.findIndex((b) => b.beat === room.beat) : -1;
  const where = `region ${region}${room ? ` (${room.beat} beat)` : ""} at x ${x.toFixed(1)}, y ${y.toFixed(1)}`;
  return { path: bi >= 0 ? `regions[${ri}].beats[${bi}]` : `regions[${ri}]`, where };
}

/** The dynamic state of the last verify run (CLI and debugging). */
export let lastDyn: DynState | undefined;
export const dynForDebug = () => lastDyn;

/** Run a stage body and record its wall-clock time. */
export function timed(ctx: StageContext, name: string, fn: () => void): void {
  const t = performance.now();
  try {
    fn();
  } finally {
    dyn(ctx).stageMs[name] = Math.round(performance.now() - t);
  }
}

/**
 * Wall-clock budget for all dynamic stages of one verify run (ms). The
 * pipeline affords 15-20 s for verification on two cores; the main playthrough
 * is never cut, and injection and balance share what is left.
 */
export const DYNAMIC_BUDGET_MS = 16_000;

/** Milliseconds a stage may still spend: `share` of what is left of the budget, within [min, max]. */
export function stageBudget(ctx: StageContext, share: number, min: number, max: number): number {
  const left = DYNAMIC_BUDGET_MS - (performance.now() - dyn(ctx).t0);
  return Math.max(min, Math.min(max, left * share));
}
