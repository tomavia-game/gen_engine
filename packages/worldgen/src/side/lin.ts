/**
 * A left-to-right cursor over a side-view canvas. Chunks call these
 * primitives so that every required jump is checked against the jump model
 * for the abilities held at that point.
 */
import { Tile, sideEnvelope } from "@gen/spec";
import { canJump, maxGapAt, maxRise, type Jumper } from "../physics";
import type { Rng } from "../rng";
import type { SideKit } from "./kit";

export class Lin {
  x: number;
  gy: number;
  minGy: number;
  maxGy: number;
  j: Jumper;
  abilities: string[];
  /** Shrinks chunk lengths when a long beat list would overflow the stage width. */
  scale = 1;

  constructor(readonly kit: SideKit, x: number, gy: number, abilities: string[]) {
    this.x = x;
    this.gy = gy;
    this.minGy = 12;
    this.maxGy = kit.H - 6;
    this.abilities = abilities;
    this.j = kit.jumper(abilities);
  }

  get rng(): Rng {
    return this.kit.rng;
  }
  get b() {
    return this.kit.b;
  }
  get diff(): number {
    return this.kit.content.difficulty;
  }

  setAbilities(a: string[]): void {
    this.abilities = a;
    this.j = this.kit.jumper(a);
  }

  /** Rows to step by preference: back toward the stage's middle band, so long stages roll rather than climb forever. */
  lean(): number {
    const mid = (this.minGy + this.maxGy) / 2 + 3;
    if (this.gy < mid - 4) return 1;
    if (this.gy > mid + 4) return -1;
    return this.rng.chance(0.5) ? 1 : -1;
  }

  /** Whole-tile climb the player can always make from a standstill next to the step. */
  get rise(): number {
    return Math.max(1, Math.min(4, maxRise(this.j, 1)));
  }

  /** Widest required gap in empty columns at a given rise (landing higher is positive). */
  maxGap(rise = 0): number {
    return Math.max(1, maxGapAt(this.j, rise) - 1);
  }

  /** A gap width that grows with difficulty but never exceeds the safe envelope. */
  gapFor(rise = 0): number {
    const m = this.maxGap(rise);
    const lo = Math.min(2, m);
    const t = 0.3 + this.diff * 0.06;
    const hi = Math.max(lo, Math.round(lo + (m - lo) * t));
    return this.rng.int(lo, Math.min(m, hi));
  }

  ok(gapCols: number, rise: number): boolean {
    return canJump(this.j, gapCols + 1, rise);
  }

  /* --------------------------------------------------------------- terrain */

  run(n: number): void {
    for (let i = 0; i < n; i++) this.kit.column(this.x++, this.gy);
  }

  /** Change ground height by `dy` rows (negative goes up), as stairs the player can climb. */
  step(dy: number, tread = 2): void {
    let target = clamp(this.gy + dy, this.minGy, this.maxGy);
    while (this.gy !== target) {
      const d = target - this.gy;
      if (d < 0) this.gy -= Math.min(-d, this.rise);
      else this.gy += Math.min(d, 4);
      this.run(this.gy === target ? 1 : tread);
    }
  }

  /** `w` columns of spike pit, then ground `rise` rows higher. */
  gap(w: number, rise = 0): void {
    const r = clampRise(this, rise);
    for (let i = 0; i < w; i++) this.kit.pit(this.x++);
    this.gy -= r;
    this.b.waypoint(this.x + 0.5, this.gy);
  }

  /** A gap sized for the difficulty, landing at a random safe rise. */
  someGap(maxUp = this.rise, maxDown = 3): void {
    // Leaps up across a gap keep a tile of margin under the full climb: the lip of the far side has to clear the body.
    const up = this.rng.int(-maxDown, Math.min(maxUp, this.rise - 1));
    const r = clamp(this.gy - up, this.minGy, this.maxGy);
    const rise = this.gy - r;
    this.gap(this.gapFor(Math.max(0, rise)), rise);
  }

  wp(): void {
    this.b.waypoint(this.x + 0.5, this.gy);
  }

  /** A tall wall with a 3-high doorway at ground level, at the current column. Returns the doorway column. */
  gatehouse(width = 2): number {
    // A gate tower: tall enough that no jump in the game clears it, but it ends, so it reads as a building.
    const reach = Math.ceil(sideEnvelope(this.kit.spec.player, ["double_jump", "glide", "dash"]).maxClimb) + 6;
    const top = Math.max(0, this.gy - 3 - reach);
    const x0 = this.x;
    for (let i = 0; i < width; i++) {
      this.kit.column(this.x, this.gy);
      this.kit.block(this.x, top, 1, this.gy - 3 - top, Tile.Solid);
      this.x++;
    }
    return x0 + Math.floor(width / 2);
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function clampRise(l: Lin, rise: number): number {
  const ng = clamp(l.gy - rise, l.minGy, l.maxGy);
  return l.gy - ng;
}
