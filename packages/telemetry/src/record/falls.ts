/**
 * What knocked the player down, as an id. The same idea as the sim's death line
 * (packages/sim/src/guide/death.ts), from what the recorder can see: the sim's
 * `player_hurt` event carries no source, so the recorder keeps the last few entities that
 * attacked, aimed or telegraphed (the `attack`, `shoot`, `tell` and `crash` events) and,
 * at the fall, looks them up once in the entity list.
 *
 * Order: arrested ("law"); a recent attacker that is an enemy, boss, animal, vehicle, trap
 * or passer-by (its spec id); the boss of a fight in progress; a hostile right beside the
 * fall; a fast vehicle right beside it; the ground under the fall (a pit or the bottom of
 * a side-view area: "fall"; spikes or lava: "hazard"); burning or poison on the player
 * ("hazard"); a need that ran empty ("need"); the clock run out ("time"); else "unknown".
 *
 * The one entity scan here is outside the once-a-second budget, on purpose: a fall happens
 * at most once per knock-down (the player is down for longer than a second after it).
 */
import { Flag, Tile, type BuiltWorld, type EntityView, type SimState } from "@gen/spec";
import { RECORD } from "./constants";
import { safeId } from "./ids";

const RING = 8;

export class FallCause {
  private readonly ids = new Int32Array(RING);
  private readonly at = new Float64Array(RING).fill(-1e12);
  private head = 0;
  private needAt = -1e12;

  constructor(private readonly world: BuiltWorld) {}

  /** An entity that attacked, aimed or telegraphed at session tick `now`. */
  attacker(id: number, now: number): void {
    // The same attacker again only refreshes its time.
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

  /** The cause of a fall at (x, y) in the current area at session tick `now`. */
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
        if (e.kind === "enemy" || e.kind === "boss" || e.kind === "creature" || e.kind === "vehicle" || e.kind === "object" || e.kind === "ped") {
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
    // Side view: the death point is the body's centre; what hurt is at the feet or just under them.
    const rows = side ? [Math.floor(y), Math.floor(y + 0.5), Math.floor(y + 1)] : [Math.floor(y)];
    for (const ty of rows) {
      const t = at(ty);
      if (t === Tile.Pit) return "fall";
      if (t === Tile.Hazard) return "hazard";
    }
    return null;
  }
}
