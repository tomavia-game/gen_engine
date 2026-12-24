import { GEN_OWN_SPOT, Tile, type Enemy, type GameSpec, type Spawn } from "@gen/spec";
import { AreaBuilder, type GateSpec, type SpawnProps } from "../canvas";
import { Content, isFlying } from "../content";
import { jumper, type Jumper } from "../physics";
import type { RegionPlan } from "../plan";
import type { Rng } from "../rng";

export interface Zone {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  beat: string;
  mood: "calm" | "tense" | "set";
}

export class SideKit {
  readonly content: Content;
  readonly zones: Zone[] = [];
  readonly safe: { x: number; y: number; r: number }[] = [];
  ceiling = false;
  readonly optional = new Set<string>();

  trailItem(): string | undefined {
    const it = this.spec.items.find((i) => i.kind === "currency") ?? this.spec.items.find((i) => i.kind === "collectible");
    return it?.id;
  }

  trail(points: { x: number; y: number }[]): void {
    const item = this.trailItem();
    if (!item) return;
    for (const p of points) {
      if (this.b.get(Math.floor(p.x), Math.floor(p.y - 0.5)) !== 0) continue;
      this.optional.add(this.b.spawn("pickup", item, p.x, p.y).uid);
    }
  }
  readonly reserved: { x0: number; x1: number; y0: number; y1: number }[] = [];
  private jumpers = new Map<string, Jumper>();

  constructor(
    readonly b: AreaBuilder,
    readonly spec: GameSpec,
    readonly plan: RegionPlan,
    readonly rng: Rng,
  ) {
    this.content = new Content(spec, plan.region, rng.fork("content"));
  }

  get H(): number {
    return this.b.h;
  }

  jumper(abilities: readonly string[]): Jumper {
    const k = abilities.join(",");
    let j = this.jumpers.get(k);
    if (!j) this.jumpers.set(k, (j = jumper(this.spec.player, abilities)));
    return j;
  }

  column(x: number, top: number): void {
    for (let y = Math.max(0, top); y < this.H; y++) this.b.set(x, y, Tile.Solid);
  }

  pit(x: number): void {
    for (let y = 0; y < this.H; y++) this.b.set(x, y, Tile.Empty);
    this.b.set(x, this.H - 1, Tile.Solid);
    this.b.set(x, this.H - 2, Tile.Solid);
    this.b.set(x, this.H - 3, Tile.Hazard);
  }

  platform(x: number, y: number, w: number, t: number = Tile.OneWay): void {
    for (let i = 0; i < w; i++) this.b.set(x + i, y, t);
  }

  block(x: number, y: number, w: number, h: number, t: number = Tile.Solid): void {
    this.b.fill(x, y, w, h, t);
  }

  clear(x: number, y: number, w: number, h: number): void {
    this.b.fill(x, y, w, h, Tile.Empty, 0);
  }

  surfaceBelow(x: number, from = 0): number {
    for (let y = Math.max(0, from); y < this.H; y++) {
      const t = this.b.get(x, y);
      if (t === Tile.Solid || t === Tile.OneWay || t === Tile.Breakable) return y;
      if (t === Tile.Hazard) return -1;
    }
    return -1;
  }

  standable(x: number, gy: number): boolean {
    const sup = this.b.get(x, gy);
    if (sup !== Tile.Solid && sup !== Tile.OneWay && sup !== Tile.Breakable) return false;
    return free(this.b.get(x, gy - 1)) && free(this.b.get(x, gy - 2));
  }

  get ownSpots(): boolean {
    return (this.spec.meta.gen ?? 1) >= GEN_OWN_SPOT;
  }

  nearestOwn<T extends { x: number; y: number }>(x: number, spots: T[]): T | undefined {
    const things = this.b.spawns.filter((s) => s.kind === "npc" || s.kind === "object");
    const isDoor = (s: Spawn) => (s.objectType ?? this.spec.objects.find((o) => o.id === s.ref)?.type) === "door";
    const near = (p: T, s: Spawn, gap: number) => Math.abs(s.y - p.y) < 3 && Math.abs(s.x - p.x) < (isDoor(s) ? 1.5 : gap);
    const free = spots
      .filter((p) => !this.reserved.some((r) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y <= r.y1))
      .sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x) || p.x - q.x);
    for (const gap of [3, 2]) {
      const hit = free.find((p) => !things.some((s) => near(p, s, gap)));
      if (hit) return hit;
    }
    return undefined;
  }

  object(type: string, x: number, gy: number, props?: SpawnProps, extra: Partial<Spawn> = {}): Spawn {
    return this.b.object(type, x, gy, props, extra);
  }

  chest(x: number, gy: number, item: string | undefined, extra: Partial<Spawn> = {}): Spawn {
    return this.object("chest", x, gy, item ? { item } : undefined, extra);
  }

  checkpoint(x: number, gy: number): Spawn {
    this.safe.push({ x, y: gy, r: 7 });
    const s = this.object("checkpoint", x, gy);
    this.b.deco("light", x - 1.6, gy, "back", { light: { r: 5, color: "#ffc874" } });
    this.b.deco("light", x + 1.6, gy, "back", { light: { r: 5, color: "#ffc874" }, flip: true });
    return s;
  }

  door(x: number, gy: number, gate?: GateSpec, extra: Partial<Spawn> = {}, ref?: string): Spawn {
    const props: SpawnProps = { w: 1, h: 3 };
    if (gate) props.gate = { ...gate };
    let s: Spawn;
    if (ref) {
      s = this.b.spawn("object", ref, x, gy, { props, ...extra });
    } else s = this.object("door", x, gy, props, extra);
    this.b.deco("light", x - 1.3, gy - 2.2, "back", { light: { r: 3.5, color: "#ffb35c" }, scale: 0.7 });
    return s;
  }

  sign(x: number, gy: number, text: string): Spawn {
    return this.object("sign", x, gy, { text: text.slice(0, 240) });
  }

  isSafe(x: number, y: number): boolean {
    return !this.safe.some((s) => Math.hypot(s.x - x, s.y - y) < s.r);
  }

  enemies(n: number, x0: number, x1: number, opts: { dormant?: boolean; room?: string; pick?: (e: Enemy) => boolean; y0?: number; y1?: number } = {}): Spawn[] {
    const out: Spawn[] = [];
    const used: number[] = [];
    for (let i = 0; i < n; i++) {
      const e = this.content.pickEnemy(opts.pick);
      if (!e) break;
      const s = this.placeEnemy(e, x0, x1, used, opts);
      if (s) { out.push(s); used.push(s.x); }
    }
    return out;
  }

  placeEnemy(e: Enemy, x0: number, x1: number, used: number[], opts: { dormant?: boolean; room?: string; y0?: number; y1?: number } = {}): Spawn | undefined {
    const spots = this.surfaces(x0, x1, opts.y0, opts.y1).filter((s) => this.isSafe(s.x + 0.5, s.gy) && !used.some((u) => Math.abs(u - (s.x + 0.5)) < 2.5));
    if (!spots.length) return undefined;
    const extra: Partial<Spawn> = {};
    if (opts.dormant) extra.dormant = true;
    if (opts.room) extra.room = opts.room;
    const a = e.archetype;
    if (isFlying(e)) {
      const gaps: { x: number; gy: number }[] = [];
      for (let x = Math.max(1, x0); x < Math.min(this.b.w - 1, x1); x++) {
        if (this.surfaces(x, x + 1, opts.y0, opts.y1).length) continue;
        const near = spots.find((p) => Math.abs(p.x - x) <= 3);
        if (near && !used.some((u) => Math.abs(u - (x + 0.5)) < 2.5)) gaps.push({ x, gy: near.gy });
      }
      if (gaps.length && this.rng.chance(0.75)) {
        const g = this.rng.pick(gaps);
        const y = g.gy - 3;
        if (y > 2 && free(this.b.get(g.x, y - 1)) && free(this.b.get(g.x, y - 2))) return this.b.spawn("enemy", e.id, g.x + 0.5, y, extra);
      }
      const s = this.rng.pick(spots);
      for (let up = 5; up >= 3; up--) {
        const y = s.gy - up;
        if (y > 1 && free(this.b.get(s.x, y - 1)) && free(this.b.get(s.x, y)) && free(this.b.get(s.x, y - 2)))
          return this.b.spawn("enemy", e.id, s.x + 0.5, y, extra);
      }
      return this.b.spawn("enemy", e.id, s.x + 0.5, s.gy - 2, extra);
    }
    if (a === "turret" || a === "sniper" || a === "lobber" || a === "shooter") {
      const top = Math.min(...spots.map((s) => s.gy));
      const high = spots.filter((s) => s.gy <= top + 1);
      const s = this.rng.pick(high);
      return this.b.spawn("enemy", e.id, s.x + 0.5, s.gy, extra);
    }
    const flat = (s: { x: number; gy: number }, n: number) => { for (let d = -n; d <= n; d++) if (!this.standable(s.x + d, s.gy)) return false; return true; };
    const long = a === "charger" || a === "brute" || a === "walker" ? spots.filter((s) => flat(s, 4)) : [];
    const roomy = long.length ? long : spots.filter((s) => this.standable(s.x - 1, s.gy) && this.standable(s.x + 1, s.gy) && this.standable(s.x + 2, s.gy));
    const s = this.rng.pick(roomy.length ? roomy : spots);
    if (a === "ambusher") this.b.deco("bush", s.x + 0.5 + this.rng.pick([-0.9, 0.9]), s.gy, "front", { sway: true });
    return this.b.spawn("enemy", e.id, s.x + 0.5, s.gy, extra);
  }

  surfaces(x0: number, x1: number, y0 = 3, y1 = this.H - 1): { x: number; gy: number }[] {
    const out: { x: number; gy: number }[] = [];
    for (let x = Math.max(1, x0); x < Math.min(this.b.w - 1, x1); x++)
      for (let gy = Math.max(3, y0); gy < Math.min(this.H - 1, y1); gy++) if (this.standable(x, gy)) out.push({ x, gy });
    return out;
  }

  zone(z: Zone): void {
    this.zones.push(z);
  }
}

export const free = (t: number) => t === Tile.Empty || t === Tile.Ladder || t === Tile.Water;
