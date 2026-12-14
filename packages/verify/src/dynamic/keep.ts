/**
 * A revision keeps what it did not touch (VerifyOptions.keep; stream G, docs/feedback/streams/g-difficulty.md).
 *
 * The stages read the stored balance from here and write, per key they change, one plain sentence on why;
 * `finishKeep` compares the final balance with the stored one and fills VerifyReport.kept and .retuned. Without
 * the option nothing here is created and no stage behaves differently.
 *
 * Pure: no simulator, so pipeline.ts can call `finishKeep` without importing the dynamic stages.
 */
import type { GameSpec, VerifyReport } from "@gen/spec";
import type { StageContext } from "../pipeline";

export interface KeepState {
  /** The stored balance as given. */
  stored: Record<string, number>;
  /** Refs whose keys start from 1: the touched ids, plus the enemies and boss of a touched region. */
  touched: Set<string>;
  /** The balance the game is first played with: the stored one without the touched refs' keys. */
  start: Record<string, number>;
  /** Why each changed key changed (first reason recorded wins). */
  why: Map<string, string>;
}

const STATES = new WeakMap<StageContext, KeepState | null>();

/** The ref a balance key belongs to: `<ref>.<stat>`. */
export const refOf = (key: string) => {
  const i = key.lastIndexOf(".");
  return i < 0 ? key : key.slice(0, i);
};

/** The keep state of a verification, or undefined when VerifyOptions.keep was not given. */
export function keepOf(ctx: StageContext): KeepState | undefined {
  const had = STATES.get(ctx);
  if (had !== undefined) return had ?? undefined;
  const k = ctx.options.keep;
  if (!k) {
    STATES.set(ctx, null);
    return undefined;
  }
  const touched = new Set(k.touched ?? []);
  for (const r of ctx.spec.regions) {
    if (!touched.has(r.id)) continue;
    for (const e of r.enemies) touched.add(e.enemy);
    if (r.boss) touched.add(r.boss);
  }
  const start = Object.fromEntries(Object.entries(k.balance).filter(([key]) => !touched.has(refOf(key))));
  const s: KeepState = { stored: { ...k.balance }, touched, start, why: new Map() };
  STATES.set(ctx, s);
  return s;
}

/** Record why a key changed (the first reason stands: it is the one that started the change). */
export function because(s: KeepState | undefined, keys: Iterable<string>, why: string): void {
  if (!s) return;
  for (const k of keys) if (!s.why.has(k)) s.why.set(k, why);
}

/** The name the creator gave a boss, enemy or region, else its id. */
export function nameOf(spec: GameSpec, ref: string): string {
  return spec.bosses.find((b) => b.id === ref)?.name ?? spec.enemies.find((e) => e.id === ref)?.name ?? spec.regions.find((r) => r.id === ref)?.name ?? ref;
}

const sentence = (s: string) => (s ? `${s[0]!.toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? "" : "."}` : s);

/** Fill report.kept and report.retuned from the stored and the final balance (only with VerifyOptions.keep). */
export function finishKeep(ctx: StageContext, report: VerifyReport): void {
  const s = keepOf(ctx);
  if (!s) return;
  const now = report.balance ?? {};
  const keys = [...new Set([...Object.keys(s.stored), ...Object.keys(now)])].sort();
  const kept: string[] = [];
  const retuned: NonNullable<VerifyReport["retuned"]> = [];
  for (const key of keys) {
    const before = s.stored[key] ?? 1;
    const after = now[key] ?? 1;
    if (before === after) {
      kept.push(key);
      continue;
    }
    const ref = refOf(key);
    const why = s.why.get(key)
      ?? (s.touched.has(ref) ? `the edit changed ${nameOf(ctx.spec, ref)}, so it was tuned again from the start`
        : ctx.spec.open ? "open worlds are tuned again in full on every verification"
          : `${nameOf(ctx.spec, ref)} was tuned again on this verification`);
    retuned.push({ key, before, after, why: sentence(why) });
  }
  report.kept = kept;
  report.retuned = retuned;
}
