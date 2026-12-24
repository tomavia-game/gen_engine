import { Flag, Tile, type BuiltWorld, type EntityView, type SimState } from "@gen/spec";
import { RECORD } from "./constants";
import { safeId } from "./ids";

const RING = 8;
const CAUSE_KINDS: ReadonlySet<EntityView["kind"]> = new Set(["enemy", "boss", "creature", "vehicle", "object", "ped"]);

export class FallCause {
  private readonly ids = new Int32Array(RING);
  private readonly at = new Float64Array(RING).fill(-1e12);
  private head = 0;
  private needAt = -1e12;

  constructor(private readonly world: BuiltWorld) {}

  attacker(id: number, now: number): void {
    for (let i = 0; i < RING; i++) if (this.ids[i] === id) {
      this.at[i] = now;
      return;
    }
    this.ids[this.head] = id;
    this.at[this.head] = now;
    this.head = (this.head + 1) % RING;
  }

  needEmpty(now: number): void {
    this.needAt = now;
  }

  reset(): void {
    this.at.fill(-1e12);
    this.needAt = -1e12;
  }

  cause(state: SimState, x: number, y: number, now: number, busted: boolean): string {
    if (busted) return "law";
    const horizon = now - RECORD.attackerSeconds * 60;
    const own = state.open?.vehicle?.entity ?? -1;
    let best: EntityView | null = null;
    let bestAt = -1e12;
    let foe: EntityView | null = null;
    let foeD: number = RECORD.nearFoe;
    let car: EntityView | null = null;
    let carD: number = RECORD.nearVehicle;
    let me: EntityView | null = null;
    const ents = state.entities;
    for (let k = 0; k < ents.length; k++) {
      const e = ents[k]!;
      if (e.kind === "player") {
        if (e.id === state.player.entity) me = e;
        continue;
      }
      if (e.flags & Flag.Ally || e.id === own) continue;
      for (let i = 0; i < RING; i++) {
        if (this.ids[i] !== e.id || this.at[i]! < horizon || this.at[i]! <= bestAt) continue;
        if (CAUSE_KINDS.has(e.kind)) {
          best = e;
          bestAt = this.at[i]!;
        }
      }
      const d = Math.hypot(e.x - x, e.y - y);
      if ((e.kind === "enemy" || e.kind === "boss" || e.kind === "creature") && e.flags & Flag.Hostile && d < foeD) (foe = e), (foeD = d);
      if (e.kind === "vehicle" && Math.hypot(e.vx, e.vy) > RECORD.vehicleSpeed && d < carD) (car = e), (carD = d);
    }
    if (best) return safeId(best.ref);
    if (state.boss) return safeId(state.boss.ref);
    if (foe) return safeId(foe.ref);
    if (car) return safeId(car.ref);
    return this.word(state, me, x, y, now);
  }

  source(state: SimState, src: number | undefined, x: number, y: number, now: number): string {
    const own = state.open?.vehicle?.entity ?? -1;
    let me: EntityView | null = null;
    for (const e of state.entities) {
      if (e.id === state.player.entity) me = e;
      else if (src && e.id === src && e.id !== own && CAUSE_KINDS.has(e.kind)) return safeId(e.ref);
    }
    return this.word(state, me, x, y, now);
  }

  private word(state: SimState, me: EntityView | null, x: number, y: number, now: number): string {
    const ground = this.ground(state.areaId, x, y);
    if (ground) return ground;
    if (me && me.flags & (Flag.Burning | Flag.Poisoned)) return "hazard";
    if (now - this.needAt < RECORD.needSeconds * 60) return "need";
    if (state.timeLeft === 0) return "time";
    return "unknown";
  }

  private ground(areaId: string, x: number, y: number): string | null {
    const a = this.world.areas[areaId];
    if (!a) return null;
    const side = a.view === "side";
    if (side && y >= a.h - 1) return "fall";
    const fx = Math.floor(x);
    const at = (ty: number): number => (fx >= 0 && fx < a.w && ty >= 0 && ty < a.h ? a.tiles[ty * a.w + fx] ?? 0 : 0);
    const rows = side ? [Math.floor(y), Math.floor(y + 0.5), Math.floor(y + 1)] : [Math.floor(y)];
    for (const ty of rows) {
      const t = at(ty);
      if (t === Tile.Pit) return "fall";
      if (t === Tile.Hazard) return "hazard";
    }
    return null;
  }
}
