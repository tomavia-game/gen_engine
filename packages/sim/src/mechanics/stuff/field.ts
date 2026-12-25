import { BURN, STUFF, STUFF_LIVE, Stuff, Tile, type Area, type StuffLink, type StuffView } from "@gen/spec";

export const Role = { Channel: 1, Brittle: 2, Flame: 4, Spark: 8, Spring: 16, Over: 32 } as const;

export interface FieldSave {
  acc: number;
  shape: number;
  steps: number;
  cells: number[];
  wires: number[];
  hung: number[];
  solved: string[];
  idle: number;
  poured: number;
  mine: boolean;
}

export const SETTLED = 100;
const STRIDE = 9;
const inside = (r: { x: number; y: number; w: number; h: number }, i: number, w: number): boolean => {
  const x = i % w;
  const y = Math.floor(i / w);
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
};

export class ActiveCells {
  list: number[] = [];
  private mark: Uint8Array;
  private sorted = true;
  constructor(n: number) {
    this.mark = new Uint8Array(n);
  }
  add(i: number): void {
    if (this.mark[i]) return;
    this.mark[i] = 1;
    if (this.list.length && this.list[this.list.length - 1]! > i) this.sorted = false;
    this.list.push(i);
  }
  has(i: number): boolean {
    return this.mark[i] === 1;
  }
  sort(): number[] {
    if (!this.sorted) this.list.sort((a, b) => a - b);
    this.sorted = true;
    return this.list;
  }
  keep(test: (i: number) => boolean): void {
    let j = 0;
    for (let k = 0; k < this.list.length; k++) {
      const i = this.list[k]!;
      if (test(i)) this.list[j++] = i;
      else this.mark[i] = 0;
    }
    this.list.length = j;
  }
  clear(): void {
    for (const i of this.list) this.mark[i] = 0;
    this.list.length = 0;
    this.sorted = true;
  }
}

export const holdsFluid = (k: number) => k === Stuff.Water || k === Stuff.Oil;
export const burns = (k: number) => BURN[k] !== undefined;

export class StuffField implements StuffView {
  readonly w: number;
  readonly h: number;
  readonly n: number;
  readonly side: boolean;
  readonly base: Uint8Array;
  readonly home: Uint8Array;
  readonly role: Uint8Array;
  readonly overTile: Map<number, number>;
  readonly links: readonly StuffLink[];
  readonly kind: Uint8Array;
  readonly under: Uint8Array;
  readonly amount: Uint8Array;
  readonly level: Uint8Array;
  readonly fireT: Uint8Array;
  readonly chargeT: Uint8Array;
  readonly smoke: Uint8Array;
  readonly fire: Uint8Array;
  readonly charge: Uint8Array;
  readonly lit: ActiveCells;
  readonly sparks: ActiveCells;
  readonly smoky: ActiveCells;
  readonly pools: ActiveCells;
  readonly timed: ActiveCells;
  tiles: Uint8Array;
  rev = 0;
  shape = 0;
  acc = 0;
  steps = 0;
  wires: number[];
  hung: number[];
  solved: string[] = [];
  idle = 0;
  poured = 0;
  mine = false;
  events = 0;

  constructor(readonly area: Area, tiles: Uint8Array, solved: readonly string[] = []) {
    this.solved = solved.slice();
    const n = (this.n = area.w * area.h);
    this.w = area.w;
    this.h = area.h;
    this.side = area.view === "side";
    this.tiles = tiles;
    this.base = new Uint8Array(n);
    this.home = new Uint8Array(n);
    this.role = new Uint8Array(n);
    this.overTile = new Map();
    this.links = area.links ?? [];
    this.dress();
    this.kind = this.base.slice();
    this.under = new Uint8Array(n);
    this.amount = new Uint8Array(n);
    this.level = new Uint8Array(n);
    this.fireT = new Uint8Array(n);
    this.chargeT = new Uint8Array(n);
    this.smoke = new Uint8Array(n);
    this.fire = new Uint8Array(n);
    this.charge = new Uint8Array(n);
    this.lit = new ActiveCells(n);
    this.sparks = new ActiveCells(n);
    this.smoky = new ActiveCells(n);
    this.pools = new ActiveCells(n);
    this.timed = new ActiveCells(n);
    this.wires = this.links.map(() => 0);
    this.hung = this.links.map(() => -1);
    for (let i = 0; i < n; i++) this.baseCell(i);
  }

  dress(): void {
    const { area, base, home, role } = this;
    if (area.stuff?.length === this.n) base.set(area.stuff);
    home.set(area.tiles);
    role.fill(0);
    this.overTile.clear();
    for (const l of this.links) this.markLink(l);
    for (const s of area.sites ?? []) {
      const done = this.solved.includes(s.id);
      for (const [i, t, phase] of s.cells ?? []) {
        if (phase) continue;
        if (!done) home[i] = t;
        else base[i] = base[i] === Stuff.Water ? Stuff.Ice : home[i] === Tile.Solid && t !== Tile.Solid ? Stuff.Metal : Stuff.None;
      }
      if (!done || s.power !== "pour") continue;
      for (const l of this.links) if (l.kind === "flame") for (const i of l.cells) if (home[i] === Tile.Empty && inside(s.rect, i, this.w)) {
        base[i] = Stuff.None;
        role[i] = 0;
      }
    }
  }

  private markLink(l: StuffLink): void {
    const flag = l.kind === "channel" ? Role.Channel : l.kind === "brittle" ? Role.Brittle : l.kind === "flame" ? Role.Flame
      : l.kind === "spark" ? Role.Spark : l.kind === "spring" ? Role.Spring : l.kind === "over" ? Role.Over : 0;
    if (flag) for (const c of l.cells) this.role[c]! |= flag;
    if (l.kind === "over") for (const c of l.cells) this.overTile.set(c, l.tile);
  }

  baseAmount(i: number): number {
    return this.base[i] === Stuff.Water ? STUFF.full : this.base[i] === Stuff.Oil ? 2 : 0;
  }

  private baseCell(i: number): void {
    this.kind[i] = this.base[i]!;
    this.under[i] = 0;
    this.amount[i] = this.baseAmount(i);
    this.level[i] = 0;
    this.fireT[i] = 0;
    this.chargeT[i] = 0;
    this.smoke[i] = 0;
    this.charge[i] = 0;
    this.fire[i] = this.role[i]! & Role.Flame ? 255 : 0;
    if (this.fire[i]) this.lit.add(i);
  }

  differs(i: number): boolean {
    return this.kind[i] !== this.base[i] || this.under[i] !== 0 || this.amount[i] !== this.baseAmount(i) || this.level[i] !== 0
      || this.fireT[i] !== 0 || this.chargeT[i] !== 0 || this.smoke[i] !== 0;
  }

  isPool(i: number): boolean {
    return holdsFluid(this.kind[i]!) && (this.kind[i] !== this.base[i] || this.amount[i] !== this.baseAmount(i) || this.under[i] !== 0);
  }

  isTimed(i: number): boolean {
    return this.level[i]! > 0 && !holdsFluid(this.kind[i]!);
  }

  flameOut(i: number): boolean {
    return (this.role[i]! & Role.Flame) !== 0 && (this.kind[i] === Stuff.Water || (!holdsFluid(this.kind[i]!) && this.level[i]! > 0));
  }

  private ground(i: number): number {
    return this.home[i]! * 16 + this.base[i]!;
  }

  damp(i: number): boolean {
    return this.level[i]! > 0 && !holdsFluid(this.kind[i]!);
  }

  drawFire(i: number): void {
    if (this.role[i]! & Role.Flame) {
      const wait = this.kind[i] === Stuff.Water ? STUFF.relight : this.flameOut(i) ? this.level[i]! : 0;
      this.fire[i] = wait === 0 ? 255 : wait <= STUFF.chargeWarn ? 50 - wait * 8 : 0;
      return;
    }
    const t = this.fireT[i]!;
    const b = BURN[this.kind[i]!];
    if (!t || !b) {
      this.fire[i] = 0;
      return;
    }
    if (t <= b.warn) this.fire[i] = Math.max(1, Math.floor((t * (STUFF_LIVE - 1)) / b.warn));
    else this.fire[i] = STUFF_LIVE + Math.floor(((b.warn + b.fuel - t + 1) * (255 - STUFF_LIVE)) / b.fuel);
  }

  drawCharge(i: number): void {
    const t = this.chargeT[i]!;
    if (!t || t > STUFF.chargeWarn + STUFF.chargeLive) this.charge[i] = 0;
    else if (t > STUFF.chargeLive) this.charge[i] = Math.max(1, Math.floor(((STUFF.chargeWarn + STUFF.chargeLive - t + 1) * (STUFF_LIVE - 1)) / STUFF.chargeWarn));
    else this.charge[i] = STUFF_LIVE + Math.floor((t * (255 - STUFF_LIVE)) / STUFF.chargeLive);
  }

  burning(i: number): boolean {
    return this.fire[i]! >= STUFF_LIVE;
  }
  live(i: number): boolean {
    return this.charge[i]! >= STUFF_LIVE;
  }

  blocksFlow(i: number): boolean {
    const t = this.tiles[i];
    return t === Tile.Solid || t === Tile.Breakable || (!this.side && t === Tile.Low);
  }

  track(i: number): void {
    if (this.fireT[i]! > 0 || this.role[i]! & Role.Flame) this.lit.add(i);
    if (this.chargeT[i]! > 0) this.sparks.add(i);
    if (this.smoke[i]! > 0) this.smoky.add(i);
    if (this.isPool(i)) this.pools.add(i);
    if (this.isTimed(i)) this.timed.add(i);
  }

  restore(i: number): void {
    this.baseCell(i);
    this.rev++;
  }

  prune(): void {
    this.lit.keep((i) => this.fireT[i]! > 0 || (this.role[i]! & Role.Flame) !== 0);
    this.sparks.keep((i) => this.chargeT[i]! > 0);
    this.smoky.keep((i) => this.smoke[i]! > 0);
    this.pools.keep((i) => this.isPool(i));
    this.timed.keep((i) => this.isTimed(i));
  }

  encode(): FieldSave {
    const cells: number[] = [];
    for (let i = 0; i < this.n; i++) {
      if (!this.differs(i)) continue;
      cells.push(i, this.ground(i), this.kind[i]!, this.under[i]!, this.amount[i]!, this.level[i]!, this.fireT[i]!, this.chargeT[i]!, this.smoke[i]!);
    }
    return {
      acc: this.acc, shape: this.shape, steps: this.steps, cells, wires: this.wires.slice(), hung: this.hung.slice(), solved: this.solved.slice(),
      idle: this.idle, poured: this.poured, mine: this.mine,
    };
  }

  decode(s: FieldSave): void {
    const c = s.cells;
    for (let k = 0; k + STRIDE <= c.length; k += STRIDE) {
      const i = c[k]!;
      if (c[k + 1] !== this.ground(i)) continue;
      this.kind[i] = c[k + 2]!;
      this.under[i] = c[k + 3]!;
      this.amount[i] = c[k + 4]!;
      this.level[i] = c[k + 5]!;
      this.fireT[i] = c[k + 6]!;
      this.chargeT[i] = c[k + 7]!;
      this.smoke[i] = c[k + 8]!;
      this.drawFire(i);
      this.drawCharge(i);
      this.track(i);
    }
    this.acc = s.acc;
    this.shape = s.shape;
    this.steps = s.steps;
    this.links.forEach((_, k) => {
      this.wires[k] = s.wires[k] ?? 0;
      this.hung[k] = s.hung[k] ?? -1;
    });
    this.idle = s.idle;
    this.poured = s.poured;
    this.mine = s.mine;
    this.rev++;
  }

  toJSON(): FieldSave {
    return this.encode();
  }
}
