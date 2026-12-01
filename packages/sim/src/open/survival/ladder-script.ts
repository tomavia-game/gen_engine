/**
 * A scripted player for the survival ladder, driven only through InputFrames (moves,
 * Attack taps, the craft and build UI commands, a pointer cell) and read-only queries
 * (state, survival/api.ts). The acceptance test uses it to go from nothing to an iron
 * pick on the survival fixture; V2's bots can borrow the approach. Test code: it reads
 * the collision grid for paths, as a bot's navigation would.
 */
import { Button, NO_INPUT, type InputFrame } from "@gen/spec";
import type { Game } from "../../game";
import { MASK } from "../../world/grid";
import { findRecipe, nearestSource, nearestStation, placeCheck } from "./api";
import { blockTable } from "./data";
import { blockIdxAt, nearestCell } from "./layer";
import { mineCheck } from "./tools";

export class LadderScript {
  ticks = 0;
  /** What the script is doing, for failure messages. */
  doing = "";
  private path: number[] = [];

  constructor(
    readonly g: Game,
    readonly maxTicks = 60 * 60 * 30,
  ) {}

  private step(f: Partial<InputFrame> = {}): void {
    if (++this.ticks > this.maxTicks) throw new Error(`ladder script ran out of time while ${this.doing}`);
    this.g.step({ ...NO_INPUT, ...f });
    this.g.drainEvents();
  }

  private inv(item: string): number {
    return this.g.state.player.inventory[item] ?? 0;
  }

  /** Walk until within `near` tiles of (tx, ty), following grid paths; false when no progress is possible. */
  walkTo(tx: number, ty: number, near = 0.6): boolean {
    const g = this.g;
    const p = g.player;
    let stuck = 0;
    let best = Infinity;
    for (let leg = 0; leg < 400; leg++) {
      const sx = Math.floor(p.x);
      const sy = Math.floor(p.y);
      const reached = g.grid.path(sx, sy, Math.floor(tx), Math.floor(ty), MASK.player, this.path, 400000);
      if (!this.path.length) return reached && Math.hypot(tx - p.x, ty - p.y) <= near + 0.8;
      const w = g.area.w;
      // Follow up to 24 cells, then plan again.
      for (let i = 0; i < Math.min(24, this.path.length); i++) {
        const c = this.path[i]!;
        const cx = (c % w) + 0.5;
        const cy = Math.floor(c / w) + 0.5;
        for (let t = 0; t < 90; t++) {
          const dx = cx - p.x;
          const dy = cy - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 0.25 || Math.hypot(tx - p.x, ty - p.y) <= near) break;
          this.step({ moveX: dx / Math.max(d, 1), moveY: dy / Math.max(d, 1) });
        }
        if (Math.hypot(tx - p.x, ty - p.y) <= near) return true;
      }
      const d = Math.hypot(tx - p.x, ty - p.y);
      if (d < best - 0.5) {
        best = d;
        stuck = 0;
      } else if (++stuck > 3) return false;
    }
    return false;
  }

  /** Stand next to a block cell and hit it until it is gone. */
  mine(cell: number): void {
    const g = this.g;
    const w = g.area.w;
    const bx = (cell % w) + 0.5;
    const by = Math.floor(cell / w) + 0.5;
    const idx = blockIdxAt(g, cell);
    this.doing = `mining ${blockTable(g).ids[idx]} at ${bx},${by}`;
    // Walk to the free neighbour nearest the player.
    const p = g.player;
    let goal = -1;
    let gd = Infinity;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = Math.floor(bx) + dx;
      const y = Math.floor(by) + dy;
      if (g.grid.blocked(x, y, MASK.player)) continue;
      const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
      if (d < gd) (gd = d), (goal = y * w + x);
    }
    if (goal < 0) throw new Error(`no free side at ${this.doing}`);
    if (!this.walkTo((goal % w) + 0.5, Math.floor(goal / w) + 0.5, 0.3)) this.breakThrough(bx, by);
    for (let t = 0; blockIdxAt(g, cell) === idx; t++) {
      if (t > 600) throw new Error(`could not finish ${this.doing}`);
      const dx = bx - p.x;
      const dy = by - p.y;
      const d = Math.hypot(dx, dy) || 1;
      this.step({ moveX: (dx / d) * 0.4, moveY: (dy / d) * 0.4, buttons: t % 12 === 0 ? Button.Attack : 0 });
    }
  }

  /** When the way is shut, mine the nearest seal block the tools can break, and walk again. */
  private breakThrough(tx: number, ty: number): void {
    const g = this.g;
    const t = blockTable(g);
    const seals = t.defs.flatMap((b, i) => (b?.kind === "seal" && mineCheck(g, b).hits !== Infinity ? [i] : []));
    for (let k = 0; k < 9; k++) {
      const c = nearestCell(g, seals, g.player.x, g.player.y, 1e6);
      if (c < 0) throw new Error(`no way through while ${this.doing}`);
      this.mine(c);
      if (this.walkTo(tx, ty, 1.2)) return;
    }
  }

  /** Mine sources until n of the item are held. */
  gather(item: string, n: number): void {
    while (this.inv(item) < n) {
      const src = nearestSource(this.g, item, 1e6, true);
      if (!src) throw new Error(`no minable source of ${item}`);
      this.mine(src.cell);
    }
  }

  /** Craft a recipe `times` times, walking to its station first. */
  craft(recipe: string, times = 1): void {
    const g = this.g;
    const r = findRecipe(g, recipe)!;
    this.doing = `crafting ${recipe}`;
    if (r.station) {
      const st = nearestStation(g, r.station);
      if (!st) throw new Error(`no ${r.station} placed for ${recipe}`);
      this.walkTo(st.x, st.y, 1.6);
    }
    const before = this.inv(r.item);
    this.step({ ui: { type: "craft", recipe, n: times } });
    this.step();
    if (this.inv(r.item) < before + r.n * times) throw new Error(`crafting ${recipe} x${times} failed`);
  }

  /** Place a block item on a free cell next to the player, through build mode and the pointer. */
  place(item: string): void {
    const g = this.g;
    this.doing = `placing ${item}`;
    this.step({ ui: { type: "build", item } });
    const p = g.player;
    const px = Math.floor(p.x);
    const py = Math.floor(p.y);
    for (const [dx, dy] of [[0, -2], [2, 0], [-2, 0], [0, 2], [1, -1], [-1, -1], [1, 1], [-1, 1], [1, 0], [0, 1]] as const) {
      if (!placeCheck(g, item, px + dx, py + dy).ok) continue;
      const before = this.inv(item);
      this.step({ buttons: Button.Attack, cursor: { x: px + dx + 0.5, y: py + dy + 0.5 } });
      this.step({ ui: { type: "build", item: "" } });
      if (this.inv(item) < before) return;
    }
    throw new Error(`nowhere to place ${item}`);
  }

  /** Walk back to the base: a spot off the road beside the home landmark. */
  home(): void {
    const g = this.g;
    const h = g.area.anchors.start!;
    this.doing = "going home";
    this.walkTo(h.x + 7, h.y + 7, 1.5);
  }
}
