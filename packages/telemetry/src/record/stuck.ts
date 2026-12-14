/**
 * "Where they get stuck": time without objective progress, and what the player was doing
 * meanwhile, read from the once-a-second position samples.
 *
 * The clock only runs while the recorder counts play time (mode "playing", page visible),
 * so dialogue, menus, shops, the offer card, sleep, pause and a hidden tab never add to it.
 * A spell gives its first event after RECORD.stuckFirst seconds; each further event of the
 * same spell waits for a window twice as long as the one before, up to RECORD.stuckCap,
 * so an hour lost in one place is a handful of events. Each event's `dt` is the length of
 * the window it classifies: a spell's whole length is the sum of its events' `dt`.
 */
import type { StuckKind } from "@gen/spec";
import { RECORD } from "./constants";

const CAP = Math.ceil(RECORD.stuckCap / RECORD.sampleSeconds) + 8;

export interface StuckFinding {
  how: StuckKind;
  /** Median position over the window. */
  x: number;
  y: number;
  /** Window length in ticks. */
  ticks: number;
  /** 0 for the first event of a spell, then 1, 2, ... */
  repeat: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Classify a window of samples. `target` is where the guide pointed in the same area, or null. */
export function classify(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, spanSeconds: number, target: Point | null): StuckKind {
  if (n < 2) return "idle";
  let len = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    cx += xs[i]!;
    cy += ys[i]!;
    if (i) len += Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!);
  }
  cx /= n;
  cy /= n;
  let r = 0;
  for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(xs[i]! - cx, ys[i]! - cy));
  if (len / Math.max(1, spanSeconds) < RECORD.idleSpeed || r < RECORD.idleRadius) return "idle";
  if (r <= RECORD.circleRadius) return "circling";
  if (target) {
    const d0 = Math.hypot(xs[0]! - target.x, ys[0]! - target.y);
    const d1 = Math.hypot(xs[n - 1]! - target.x, ys[n - 1]! - target.y);
    const closing = d0 - d1 >= Math.max(RECORD.closeMin, RECORD.closeShare * d0);
    if (!closing) {
      const ds: number[] = [];
      for (let i = 0; i < n; i++) ds.push(Math.hypot(xs[i]! - target.x, ys[i]! - target.y));
      if (median(ds) >= RECORD.farTiles) return "far";
    }
  }
  return "wander";
}

export function median(v: number[] | Float64Array): number {
  if (!v.length) return 0;
  const s = v instanceof Float64Array ? v.slice().sort() : [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export class StuckWatch {
  private readonly xs = new Float64Array(CAP);
  private readonly ys = new Float64Array(CAP);
  private readonly ts = new Float64Array(CAP);
  private head = 0;
  private len = 0;
  private windowStart = 0;
  private windowTicks: number = RECORD.stuckFirst * 60;
  private spell = 0;

  /** Objective progress (or no objective to be stuck on): a new spell starts now. */
  progress(now: number): void {
    this.windowStart = now;
    this.windowTicks = RECORD.stuckFirst * 60;
    this.spell = 0;
  }

  sample(now: number, x: number, y: number): void {
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.ts[this.head] = now;
    this.head = (this.head + 1) % CAP;
    if (this.len < CAP) this.len++;
  }

  /** Run once per sample: a finding when the current window is over, else null. */
  check(now: number, target: Point | null): StuckFinding | null {
    if (now - this.windowStart < this.windowTicks) return null;
    // The samples of this window, oldest first.
    const xs: number[] = [];
    const ys: number[] = [];
    for (let k = this.len; k >= 1; k--) {
      const i = (this.head - k + CAP) % CAP;
      if (this.ts[i]! < this.windowStart) continue;
      xs.push(this.xs[i]!);
      ys.push(this.ys[i]!);
    }
    const ticks = now - this.windowStart;
    const repeat = this.spell++;
    this.windowStart = now;
    this.windowTicks = Math.min(this.windowTicks * 2, RECORD.stuckCap * 60);
    if (!xs.length) return null;
    const how = classify(xs, ys, xs.length, ticks / 60, target);
    return { how, x: median(xs), y: median(ys), ticks, repeat };
  }
}
