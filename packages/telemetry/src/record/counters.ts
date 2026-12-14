/**
 * Per-batch counters that need no events: presses per action (rising edges of the input
 * buttons) and seconds spent per frame-rate bucket.
 */
import { Button, FPS_BUCKETS, TELEMETRY_LIMITS } from "@gen/spec";
import { count } from "./ids";

/** Action names by bit: the `Button` keys in lower case ("jump", "attack", "interact", ...). */
const NAMES: string[] = [];
for (const [k, bit] of Object.entries(Button)) NAMES[31 - Math.clz32(bit)] = k.toLowerCase();
export const ACTION_NAMES: readonly string[] = NAMES;

export class ActionCounts {
  private prev = 0;
  private readonly n = new Int32Array(32);
  private any = false;

  /** One input frame: counts the buttons pressed this step that were not held the step before, and returns them as a mask. */
  input(buttons: number): number {
    const edges = buttons & ~this.prev;
    let rise = edges;
    this.prev = buttons;
    while (rise) {
      const bit = 31 - Math.clz32(rise);
      rise &= ~(1 << bit);
      this.n[bit]!++;
      this.any = true;
    }
    return edges;
  }

  /** After a restart the new sim starts with nothing held. */
  release(): void {
    this.prev = 0;
  }

  drain(): Record<string, number> | undefined {
    if (!this.any) return undefined;
    const out: Record<string, number> = {};
    let k = 0;
    for (let b = 0; b < 32 && k < TELEMETRY_LIMITS.actions; b++) {
      const v = this.n[b]!;
      if (!v) continue;
      out[NAMES[b] ?? `b${b}`] = count(v);
      k++;
    }
    this.n.fill(0);
    this.any = false;
    return out;
  }
}

/** Index into the fps array for a frame of `ms` milliseconds: under 20, 20-29, 30-44, 45-57, 58+. */
export function fpsBucket(ms: number): number {
  const fps = 1000 / ms + 1e-9;
  for (let i = 0; i < FPS_BUCKETS.length; i++) if (fps < FPS_BUCKETS[i]!) return i;
  return FPS_BUCKETS.length;
}

export class FpsBuckets {
  /** Milliseconds per bucket; whole seconds go out with a batch and the remainder carries over. */
  private readonly ms = new Float64Array(FPS_BUCKETS.length + 1);

  add(frameMs: number): void {
    if (frameMs > 0) this.ms[fpsBucket(frameMs)]! += frameMs;
  }

  drain(): number[] | undefined {
    let any = false;
    const out: number[] = [];
    for (let i = 0; i < this.ms.length; i++) {
      const s = Math.floor(this.ms[i]! / 1000);
      this.ms[i]! -= s * 1000;
      if (s > 0) any = true;
      out.push(count(s));
    }
    return any ? out : undefined;
  }
}
