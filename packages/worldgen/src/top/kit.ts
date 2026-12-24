/**
 * Shared top-view building blocks. Positions are cell centres (x + 0.5,
 * y + 0.5). Everything starts as wall; generators carve floors, paths,
 * water and pits, then place objects and enemies.
 */
import { Tile, slot, type Enemy, type GameSpec, type Spawn } from "@gen/spec";
import { AreaBuilder, type GateSpec, type SpawnProps } from "../canvas";
import { Content, isFlying } from "../content";
import type { RegionPlan } from "../plan";
import type { Rng } from "../rng";
import type { PenWish } from "./pen";

export interface Rect { x: number; y: number; w: number; h: number }

export interface TopZone extends Rect {
  beat: string;
  mood: "calm" | "tense" | "set";
}

export const walkable = (t: number) => t === Tile.Empty || t === Tile.Hazard || t === Tile.Breakable;

export class TopKit {
  readonly content: Content;
  readonly safe: { x: number; y: number; r: number }[] = [];
  readonly zones: TopZone[] = [];
  readonly floorMat: number;
  readonly pathMat: number;
  /** Cells kept clear of furniture and obstacles (doors, paths, arrival). */
  readonly keep = new Set<number>();
  readonly pens: PenWish[] = [];

  constructor(readonly b: AreaBuilder, readonly spec: GameSpec, readonly plan: RegionPlan, readonly rng: Rng) {
    this.content = new Content(spec, plan.region, rng.fork("content"));
    this.floorMat = b.material(slot.terrain(b.biome, "floor"));
    this.pathMat = b.material(slot.terrain(b.biome, "path"));
  }

  get w() { return this.b.w; }
  get h() { return this.b.h; }

  carve(x: number, y: number, path = false): void {
    if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return;
    this.b.set(x, y, Tile.Empty, 0);
    this.b.setFloor(x, y, path ? this.pathMat : this.floorMat);
  }

  carveRect(r: Rect, path = false): void {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.carve(x, y, path);
  }

  /** A blob with a wobbly edge: organic clearings. */
  carveBlob(cx: number, cy: number, rx: number, ry: number, path = false): void {
    const wob = this.rng.fork("blob", cx, cy);
    const k = [wob.range(0, 6.28), wob.range(0, 6.28), wob.range(0.08, 0.2)];
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const a = Math.atan2(y - cy, x - cx);
        const f = 1 + k[2]! * Math.sin(3 * a + k[0]!) + k[2]! * 0.6 * Math.sin(5 * a + k[1]!);
        const d = ((x - cx) / (rx * f)) ** 2 + ((y - cy) / (ry * f)) ** 2;
        if (d <= 1) this.carve(x, y, path);
      }
  }

  /** A winding path of a given width between two points. */
  carvePath(ax: number, ay: number, bx: number, by: number, width = 3, wander = 0.35): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = [];
    let x = ax, y = ay;
    const r = this.rng.fork("path", ax, ay, bx, by);
    let drift = 0;
    for (let guard = 0; guard < 2000; guard++) {
      const dx = bx - x, dy = by - y;
      const d = Math.hypot(dx, dy);
      if (d < 1) break;
      drift = Math.max(-1, Math.min(1, drift + r.range(-wander, wander)));
      const nx = dx / d, ny = dy / d;
      x += nx * 0.7 - ny * drift * 0.5;
      y += ny * 0.7 + nx * drift * 0.5;
      pts.push({ x, y });
      const hw = width / 2;
      for (let oy = -Math.floor(hw); oy <= Math.floor(hw - 0.01); oy++)
        for (let ox = -Math.floor(hw); ox <= Math.floor(hw - 0.01); ox++) this.carve(Math.round(x + ox), Math.round(y + oy), true);
    }
    return pts;
  }

  /** Straight corridor between two cell centres (L-shaped), keeping it clear. */
  corridor(ax: number, ay: number, bx: number, by: number, width = 2): void {
    const h0 = Math.min(ax, bx), h1 = Math.max(ax, bx);
    for (let x = h0; x <= h1; x++) for (let k = 0; k < width; k++) { this.carve(x, ay + k); this.keep.add((ay + k) * this.w + x); }
    const v0 = Math.min(ay, by), v1 = Math.max(ay, by);
    for (let y = v0; y <= v1; y++) for (let k = 0; k < width; k++) { this.carve(bx + k, y); this.keep.add(y * this.w + bx + k); }
  }

  get(x: number, y: number): number {
    return this.b.get(x, y);
  }

  isFloor(x: number, y: number): boolean {
    return walkable(this.b.get(x, y)) && this.b.get(x, y) !== Tile.Hazard;
  }

  /** Free floor with every neighbour also walkable: room to stand and fight. */
  open(x: number, y: number, r = 1): boolean {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!this.isFloor(x + dx, y + dy)) return false;
    return true;
  }

  nearWall(x: number, y: number): boolean {
    if (!this.isFloor(x, y)) return false;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !walkable(this.b.get(x + dx!, y + dy!)));
  }

  /* ------------------------------------------------------------- objects */

  object(type: string, x: number, y: number, props?: SpawnProps, extra: Partial<Spawn> = {}): Spawn {
    return this.b.object(type, x + 0.5, y + 0.5, props, extra);
  }

  chest(x: number, y: number, item: string | undefined, extra: Partial<Spawn> = {}): Spawn {
    this.b.deco("light", x + 1.4, y + 0.3, "mid", { light: { r: 3, color: "#ffe08a" }, scale: 0.7 });
    return this.object("chest", x, y, item ? { item } : undefined, extra);
  }

  checkpoint(x: number, y: number): Spawn {
    this.safe.push({ x: x + 0.5, y: y + 0.5, r: 6 });
    this.b.deco("light", x - 1 + 0.5, y + 0.5, "mid", { light: { r: 5, color: "#ffc874" } });
    this.b.deco("light", x + 2 + 0.5, y + 0.5, "mid", { light: { r: 5, color: "#ffc874" }, flip: true });
    return this.object("checkpoint", x, y);
  }

  /** A door filling a corridor: w by h cells starting at (x, y). */
  door(x: number, y: number, w: number, h: number, gate?: GateSpec, extra: Partial<Spawn> = {}, ref?: string): Spawn {
    const props: SpawnProps = { w, h };
    if (gate) props.gate = { ...gate };
    const cx = x + w / 2, cy = y + h / 2;
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.keep.add(yy * this.w + xx);
    this.b.deco("light", cx + (w > h ? w / 2 + 0.6 : 0), cy + (w > h ? 0 : h / 2 + 0.6), "mid", { light: { r: 3.5, color: "#ffb35c" }, scale: 0.7 });
    if (ref) return this.b.spawn("object", ref, cx, cy, { props, ...extra });
    return this.b.object("door", cx, cy, props, extra);
  }

  /* ------------------------------------------------------------- enemies */

  isSafe(x: number, y: number): boolean {
    return !this.safe.some((s) => Math.hypot(s.x - x, s.y - y) < s.r);
  }

  enemies(n: number, r: Rect, opts: { dormant?: boolean; room?: string; pick?: (e: Enemy) => boolean } = {}): Spawn[] {
    const out: Spawn[] = [];
    for (let i = 0; i < n; i++) {
      const e = this.content.pickEnemy(opts.pick);
      if (!e) break;
      const s = this.placeEnemy(e, r, out, opts);
      if (s) out.push(s);
    }
    return out;
  }

  placeEnemy(e: Enemy, r: Rect, used: Spawn[], opts: { dormant?: boolean; room?: string } = {}): Spawn | undefined {
    const cells: { x: number; y: number }[] = [];
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++)
        if (this.isFloor(x, y) && !this.keep.has(y * this.w + x) && this.isSafe(x + 0.5, y + 0.5) && !used.some((u) => Math.hypot(u.x - x - 0.5, u.y - y - 0.5) < 2.2)) cells.push({ x, y });
    if (!cells.length) return undefined;
    const a = e.archetype;
    let pool = cells;
    if (isFlying(e)) pool = cells;
    else if (a === "turret" || a === "spawner" || a === "sniper") pool = cells.filter((c) => this.nearWall(c.x, c.y));
    else if (a === "ambusher") pool = cells.filter((c) => this.nearWall(c.x, c.y) || this.b.decor.some((d) => Math.abs(d.x - c.x - 0.5) < 1.5 && Math.abs(d.y - c.y - 0.5) < 1.5));
    else if (a === "brute" || a === "charger" || a === "guard") pool = cells.filter((c) => this.open(c.x, c.y, 1));
    if (!pool.length) pool = cells;
    const c = this.rng.pick(pool);
    if (a === "ambusher") this.b.deco("bush", c.x + 0.5 + this.rng.pick([-0.8, 0.8]), c.y + 0.5, "mid", { sway: true });
    const extra: Partial<Spawn> = {};
    if (opts.dormant) extra.dormant = true;
    if (opts.room) extra.room = opts.room;
    return this.b.spawn("enemy", e.id, c.x + 0.5, c.y + 0.5, extra);
  }

  /** A free floor cell near (x, y), spiralling outward. */
  freeNear(x: number, y: number, avoid: { x: number; y: number }[] = [], r0 = 0): { x: number; y: number } {
    // Strict pass first (clear of kept cells and other spawns), then any floor at all.
    for (const strict of [true, false])
      for (let r = r0; r < (strict ? 15 : Math.max(this.w, this.h)); r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy;
            if (!this.isFloor(cx, cy)) continue;
            if (strict && this.keep.has(cy * this.w + cx)) continue;
            if (strict && avoid.some((a) => Math.floor(a.x) === cx && Math.floor(a.y) === cy)) continue;
            if (strict && this.b.spawns.some((s) => Math.floor(s.x) === cx && Math.floor(s.y) === cy)) continue;
            return { x: cx, y: cy };
          }
    return { x: Math.floor(x), y: Math.floor(y) };
  }

  zone(z: TopZone): void {
    this.zones.push(z);
  }
}
