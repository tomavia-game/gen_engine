import type { SimState, TelemetryEvent } from "@gen/spec";
import { clampInt, count, safeId, secs } from "./ids";
import type { Emit } from "./quests";

interface Attempt {
  ref: string;
  start: number;
  phase: number;
  hp: number;
  n: number;
}

export class BossTracker {
  open: Attempt | null = null;
  private readonly attempts = new Map<string, number>();
  private blocked: string | null = null;
  private liftOnPlay = false;
  private sawDown = false;

  frame(state: SimState, now: number, t: number, emit: Emit): boolean {
    const b = state.boss;
    if (this.blocked !== null) {
      if (!b || b.ref !== this.blocked) this.blocked = null;
      else if (this.liftOnPlay) {
        if (state.mode !== "playing") this.sawDown = true;
        else if (this.sawDown) this.blocked = null;
      }
      if (this.blocked !== null) return false;
    }
    const o = this.open;
    if (o && (!b || b.ref !== o.ref)) this.close("left", now, t, emit);
    if (!b) return false;
    const hp = clampInt((100 * b.hp) / Math.max(1, b.maxHp), 0, 100);
    if (!this.open) {
      const n = (this.attempts.get(b.ref) ?? 0) + 1;
      this.attempts.set(b.ref, n);
      this.open = { ref: b.ref, start: now, phase: b.phase, hp, n };
      if (n >= 2) emit({ e: "again", t, what: "boss", id: safeId(b.ref), n: count(n) });
      return false;
    }
    const cur = this.open;
    const dropped = hp < cur.hp;
    cur.hp = hp;
    if (b.phase > cur.phase) cur.phase = b.phase;
    return dropped;
  }

  respawned(): void {
    if (this.liftOnPlay) this.blocked = null;
  }

  defeated(ref: string, now: number, t: number, emit: Emit): void {
    if (!this.open || this.open.ref !== ref) return;
    this.open.hp = 0;
    this.close("won", now, t, emit);
    this.blocked = ref;
    this.liftOnPlay = false;
  }

  fell(now: number, t: number, emit: Emit, down: boolean): void {
    const o = this.open;
    if (!o) return;
    this.close("lost", now, t, emit);
    this.blocked = o.ref;
    this.liftOnPlay = true;
    this.sawDown = !down;
  }

  leave(now: number, t: number, emit: Emit): void {
    if (this.open) this.close("left", now, t, emit);
    this.blocked = null;
  }

  private close(r: "won" | "lost" | "left", now: number, t: number, emit: Emit): void {
    const o = this.open!;
    this.open = null;
    const ev: TelemetryEvent = { e: "boss", t, ref: safeId(o.ref), n: count(o.n), r, dt: secs(now - o.start), hp: o.hp, phase: clampInt(o.phase, 0, 15) };
    emit(ev);
  }
}
