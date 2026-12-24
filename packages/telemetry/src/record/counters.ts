import { Button, FPS_BUCKETS, TELEMETRY_LIMITS } from "@gen/spec";
import { RECORD } from "./constants";
import { count, safeId } from "./ids";

const NAMES: string[] = [];
for (const [k, bit] of Object.entries(Button)) NAMES[31 - Math.clz32(bit)] = k.toLowerCase();
export const ACTION_NAMES: readonly string[] = NAMES;

const actionName = (bit: number): string => NAMES[bit] ?? `b${bit}`;

export class ActionCounts {
  private prev = 0;
  private readonly n = new Int32Array(32);
  private readonly inSpell = new Int32Array(32);
  private any = false;
  private anyInSpell = false;

  input(buttons: number, playing = true): number {
    const edges = buttons & ~this.prev;
    let rise = edges;
    this.prev = buttons;
    while (rise) {
      const bit = 31 - Math.clz32(rise);
      rise &= ~(1 << bit);
      this.n[bit]!++;
      this.any = true;
      if (playing) {
        this.inSpell[bit]!++;
        this.anyInSpell = true;
      }
    }
    return edges;
  }

  newSpell(): void {
    if (!this.anyInSpell) return;
    this.inSpell.fill(0);
    this.anyInSpell = false;
  }

  mostPressed(): string[] {
    if (!this.anyInSpell) return [];
    return [...this.inSpell.keys()]
      .filter((b) => this.inSpell[b]! > 0)
      .sort((a, b) => this.inSpell[b]! - this.inSpell[a]! || a - b)
      .slice(0, RECORD.spellActions)
      .map(actionName);
  }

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
      out[actionName(b)] = count(v);
      k++;
    }
    this.n.fill(0);
    this.any = false;
    return out;
  }
}

export class UseTotals {
  private totals = new Map<string, number>();

  add(id: string, n: number): void {
    if (!id || !(n > 0)) return;
    const key = safeId(id);
    this.totals.set(key, (this.totals.get(key) ?? 0) + n);
  }

  drain(round: (n: number) => number): Record<string, number> | undefined {
    if (!this.totals.size) return undefined;
    const top = [...this.totals]
      .map(([id, n]): [string, number] => [id, round(n)])
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, TELEMETRY_LIMITS.useKeys);
    this.totals = new Map();
    return top.length ? Object.fromEntries(top) : undefined;
  }
}

export function fpsBucket(ms: number): number {
  const fps = 1000 / ms + 1e-9;
  for (let i = 0; i < FPS_BUCKETS.length; i++) if (fps < FPS_BUCKETS[i]!) return i;
  return FPS_BUCKETS.length;
}

export class FpsBuckets {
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
