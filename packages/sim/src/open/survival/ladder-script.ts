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
import { findRecipe, nearestStation, placeCheck } from "./api";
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

  /**
   * Stand next to a block cell and hit it until it is gone. Returns false when the block
   * cannot be reached (walled in by cliffs or water), so the caller picks another one.
   * When the way is shut by a seal the tools can break, it breaks through first.
   */
  mine(cell: number, breakSeals = true): boolean {
    const g = this.g;
    const w = g.area.w;
    const bx = (cell % w) + 0.5;
    const by = Math.floor(cell / w) + 0.5;
    const idx = blockIdxAt(g, cell);
    this.doing = `mining ${blockTable(g).ids[idx]} at ${bx},${by}`;
    const p = g.player;
    const side = (): number => {
      let goal = -1;
      let gd = Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = Math.floor(bx) + dx;
        const y = Math.floor(by) + dy;
        if (g.grid.blocked(x, y, MASK.player)) continue;
        const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2;
        if (d < gd) (gd = d), (goal = y * w + x);
      }
      return goal;
    };
    const reach = (): boolean => {
      const goal = side();
      return goal >= 0 && this.walkTo((goal % w) + 0.5, Math.floor(goal / w) + 0.5, 0.3);
    };
    if (!reach() && !(breakSeals && this.breakThrough() && reach())) return false;
    for (let t = 0; blockIdxAt(g, cell) === idx; t++) {
      if (t > 600) return false;
      const dx = bx - p.x;
      const dy = by - p.y;
      const d = Math.hypot(dx, dy) || 1;
      this.step({ moveX: (dx / d) * 0.4, moveY: (dy / d) * 0.4, buttons: t % 12 === 0 ? Button.Attack : 0 });
    }
    return true;
  }

  /** The way is shut: mine through the nearest seal the tools can break. False when there is none to break. */
  private breakThrough(): boolean {
    const g = this.g;
    const t = blockTable(g);
    const seals = t.defs.flatMap((b, i) => (b?.kind === "seal" && mineCheck(g, b).hits !== Infinity ? [i] : []));
    const skip = new Set<number>();
    let broke = 0;
    // A crossing is three blocks deep: mine the nearest reachable seal blocks until a few are gone.
    for (let k = 0; k < 12 && broke < 4; k++) {
      const c = nearestCell(g, seals, g.player.x, g.player.y, 1e6, (x) => !skip.has(x));
      if (c < 0) break;
      if (this.mine(c, false)) broke++;
      else skip.add(c);
    }
    return broke > 0;
  }

  /** Mine sources until n of the item are held, skipping blocks that cannot be reached. */
  gather(item: string, n: number): void {
    const g = this.g;
    const t = blockTable(g);
    const skip = new Set<number>();
    while (this.inv(item) < n) {
      const idxs = (t.dropsOf.get(item) ?? []).filter((i) => mineCheck(g, t.defs[i]!).hits !== Infinity);
      const cell = nearestCell(g, idxs, g.player.x, g.player.y, 1e6, (c) => !skip.has(c));
      if (cell < 0) throw new Error(`no reachable source of ${item} (${skip.size} unreachable)`);
      if (!this.mine(cell)) skip.add(cell);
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
  place(item: string, retry = 4): void {
    const g = this.g;
    this.doing = `placing ${item}`;
    this.step({ ui: { type: "build", item } });
    const p = g.player;
    const px = Math.floor(p.x);
    const py = Math.floor(p.y);
    // Cells around the player, two tiles out first so its own way stays clear; the first the ghost allows.
    const ring: [number, number][] = [];
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x || y) ring.push([x, y]);
    ring.sort((a, b) => Math.abs(b[0]) + Math.abs(b[1]) - (Math.abs(a[0]) + Math.abs(a[1])));
    const why = new Set<string>();
    for (const [dx, dy] of ring) {
      const chk = placeCheck(g, item, px + dx, py + dy);
      if (!chk.ok) {
        why.add(chk.why);
        continue;
      }
      const before = this.inv(item);
      this.step({ buttons: Button.Attack, cursor: { x: px + dx + 0.5, y: py + dy + 0.5 } });
      this.step({ ui: { type: "build", item: "" } });
      if (this.inv(item) < before) return;
    }
    // Nothing free here (roads, water, trees): step aside and try again.
    if (retry > 0) {
      this.walkTo(p.x + 3, p.y + 3, 1);
      return this.place(item, retry - 1);
    }
    throw new Error(`nowhere to place ${item}: ${[...why].join(" ")}`);
  }

  /** Walk back to the base: a spot off the road beside the home landmark. */
  home(): void {
    const g = this.g;
    const h = g.area.anchors.start!;
    this.doing = "going home";
    this.walkTo(h.x + 7, h.y + 7, 1.5);
  }
}
