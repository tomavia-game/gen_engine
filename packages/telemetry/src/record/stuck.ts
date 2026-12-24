import type { StuckKind } from "@gen/spec";
import { RECORD } from "./constants";

const CAP = Math.ceil(RECORD.stuckCap / RECORD.sampleSeconds) + 8;

export interface StuckFinding {
  how: StuckKind;
  x: number;
  y: number;
  ticks: number;
  repeat: number;
  moving: number;
}

export interface Point {
  x: number;
  y: number;
}

export function classify(xs: ArrayLike<number>, ys: ArrayLike<number>, n: number, spanSeconds: number, target: Point | null, movingShare = 0): StuckKind {
  const still = movingShare >= RECORD.pushShare ? "pushing" : "idle";
  if (n < 2) return still;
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
  const speed = len / Math.max(1, spanSeconds);
  if (speed < RECORD.idleSpeed || r < RECORD.idleRadius) return still;
  if (r <= RECORD.circleRadius) return movingShare >= RECORD.pushShare && speed < RECORD.pushSpeed ? "pushing" : "circling";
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
  private readonly held = new Uint8Array(CAP);
  private head = 0;
  private len = 0;
  private windowStart = 0;
  private windowTicks: number = RECORD.stuckFirst * 60;
  private spell = 0;

  progress(now: number): void {
    this.windowStart = now;
    this.windowTicks = RECORD.stuckFirst * 60;
    this.spell = 0;
  }

  sample(now: number, x: number, y: number, moving = false): void {
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.ts[this.head] = now;
    this.held[this.head] = moving ? 1 : 0;
    this.head = (this.head + 1) % CAP;
    if (this.len < CAP) this.len++;
  }

  check(now: number, target: Point | null): StuckFinding | null {
    if (now - this.windowStart < this.windowTicks) return null;
    const found = this.close(now, target);
    this.windowTicks = Math.min(this.windowTicks * 2, RECORD.stuckCap * 60);
    return found;
  }

  tail(now: number, target: Point | null): StuckFinding | null {
    if (this.spell === 0 || now - this.windowStart < RECORD.stuckTail * 60) return null;
    return this.close(now, target);
  }

  private close(now: number, target: Point | null): StuckFinding | null {
    const xs: number[] = [];
    const ys: number[] = [];
    let held = 0;
    for (let k = this.len; k >= 1; k--) {
      const i = (this.head - k + CAP) % CAP;
      if (this.ts[i]! < this.windowStart) continue;
      xs.push(this.xs[i]!);
      ys.push(this.ys[i]!);
      held += this.held[i]!;
    }
    const ticks = now - this.windowStart;
    const repeat = this.spell++;
    this.windowStart = now;
    if (!xs.length) return null;
    const share = held / xs.length;
    const how = classify(xs, ys, xs.length, ticks / 60, target, share);
    return { how, x: median(xs), y: median(ys), ticks, repeat, moving: Math.round(share * 100) };
  }
}
