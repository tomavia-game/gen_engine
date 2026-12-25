import { Button, Flag, NO_INPUT, SIDE, Tile, sideHandlingOf, type EntityView, type InputFrame } from "@gen/spec";
import type { Bot } from "./bot";
import { EnvelopeMemo } from "./envelope";
import { AStar, LiveGrid } from "./grid";
import type { GateRef } from "./knowledge";
import { hotAhead, stuffOf } from "./stuff";
import type { Drive } from "./types";

interface Seg {
  id: number;
  y: number;
  x0: number;
  x1: number;
  transient: boolean;
  oneway: boolean;
}

interface Plat {
  id: number;
  ref: string;
  path: { x: number; y: number }[];
  w: number;
}

export const HUMAN_MISSES = 5;

interface Macro {
  takeoff: number;
  jump: boolean;
  hold: number;
  steer: "toward" | "hold";
  dir: number;
  delay: number;
  dashAt: number;
  doubleAt: number;
  wall: boolean;
  drop: boolean;
  wait: number;
  ladder: number;
  plat: string;
  swim: number;
  pound: number;
}

const BASE: Macro = { takeoff: NaN, jump: true, hold: 40, steer: "toward", dir: 0, delay: 0, dashAt: -1, doubleAt: -1, wall: false, drop: false, wait: 0, ladder: -1, plat: "", swim: -1, pound: -1 };
const HW = SIDE.bodyW / 2;
const AIR_BRAKE = 1.5;
const PAD_LIFT = 2.5;
const HOT_WAIT = 10 * 60;

export class SideNav {
  grid!: LiveGrid;
  private segs: Seg[] = [];
  private plats: Plat[] = [];
  private segAt!: Int32Array;
  private byRow = new Map<number, Seg[]>();
  private edgeCache = new Map<number, { to: number; cost: number }[]>();
  private failedEdges = new Map<string, number>();
  private expireT = 0;
  clearFirst = 0;
  private deferT = 0;
  private wallCol = new Map<string, number>();
  private swimCol = new Map<string, number>();
  private ladderCol = new Map<string, number>();
  private ladders: { c: number; top: number; bottom: number }[] = [];
  private shaft = new Uint8Array(0);
  private astar!: AStar;
  private sig = "";
  private abil = "";
  private route: number[] = [];
  private routeGoal = "";
  private routeT = -999;
  private hopFail = new Map<string, number>();
  private fail: { goal: string; from: number; t: number } | null = null;
  private airT = 0;
  private walkDir = 0;
  lastNote = "";

  private readonly tempo: number;
  private readonly loose: boolean;

  constructor(readonly bot: Bot) {
    const feel = sideHandlingOf(bot.spec);
    this.tempo = feel?.move.tempo ?? 1;
    this.loose = !!feel && feel.move.drift < 1;
    this.refresh(true);
  }

  private timed(m: Macro): Macro {
    const k = this.tempo;
    if (k === 1) return m;
    const at = (n: number) => (n > 0 ? Math.max(1, Math.round(n * k)) : n);
    return { ...m, hold: at(m.hold), delay: at(m.delay), dashAt: at(m.dashAt), doubleAt: at(m.doubleAt) };
  }

  private readonly envMemo = new EnvelopeMemo();
  private extra: string[] = [];
  private has(a: string): boolean {
    return this.bot.hasAbility(a) || this.extra.includes(a);
  }
  private get env() {
    return this.envMemo.get(this.bot.spec.player, [...this.bot.state.player.abilities, ...this.extra]);
  }

  refresh(force = false): void {
    const sig = `${this.bot.doorSignature()}/${this.bot.gateSignature()}`;
    const abil = this.bot.state.player.abilities.join(",");
    if (!force && sig === this.sig && abil === this.abil) return;
    if (abil !== this.abil) this.failedEdges.clear();
    this.sig = sig;
    this.abil = abil;
    this.build();
    this.routeT = -999;
  }

  private build(gatesOpen = false): void {
    const bot = this.bot;
    const a = bot.area;
    this.grid = new LiveGrid(a, bot.sim);
    const g = this.grid;
    for (const [cell, d] of bot.doorCells()) {
      if (g.t[cell] !== Tile.Solid) continue;
      const open = a.tiles[cell] === Tile.Ladder ? Tile.Ladder : Tile.Empty;
      if (d.gate && (gatesOpen || bot.canPassGate(d.gate)) && d.gate.kind !== "clear") g.t[cell] = open;
      if (!d.gate && !d.room) g.t[cell] = open;
    }
    const w = a.w;
    const h = a.h;
    const swim = this.has("swim");
    const pound = this.has("ground_pound");
    const support = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const t = g.t[i]!;
      if (t === Tile.Solid || (t === Tile.Breakable && !(pound && this.floorBreak(i % w, Math.floor(i / w))))) support[i] = 1;
      else if (t === Tile.OneWay) support[i] = 2;
      else if (t === Tile.Ladder && (i < w || g.t[i - w] !== Tile.Ladder)) support[i] = 2;
    }
    const transient = new Uint8Array(w * h);
    this.plats = [];
    for (const s of a.spawns) {
      if (s.kind !== "object") continue;
      const type = bot.know.typeOf(s);
      const pw = s.props?.w ?? 3;
      if (type === "falling_platform") {
        const y = Math.round(s.y);
        for (let x = Math.floor(s.x - pw / 2 + 0.01); x <= Math.floor(s.x + pw / 2 - 0.01); x++) if (x >= 0 && x < w && y >= 0 && y < h && !support[y * w + x]) {
          support[y * w + x] = 2;
          transient[y * w + x] = 1;
        }
      } else if (type === "moving_platform") {
        const path = s.props?.path?.length ? s.props.path : [{ x: s.x, y: s.y }, { x: s.x + 4, y: s.y }];
        this.plats.push({ id: -1, ref: s.ref, path: path.map((p) => ({ x: p.x, y: p.y })), w: pw });
      }
    }
    const smash = bot.canFight();
    const free = (x: number, y: number) => {
      if (y < 0) return true;
      const t = g.at(x, y);
      if (t === Tile.Breakable) return this.floorBreak(x, y) ? pound : smash;
      return t !== Tile.Solid && t !== Tile.Hazard && (t !== Tile.Water || swim);
    };
    this.segs = [];
    this.byRow.clear();
    this.segAt = new Int32Array(w * h).fill(-1);
    for (let y = 2; y < h; y++) {
      let x = 0;
      while (x < w) {
        const ok = (xx: number) => support[y * w + xx]! > 0 && free(xx, y - 1) && free(xx, y - 2);
        if (!ok(x)) {
          x++;
          continue;
        }
        const s: Seg = { id: this.segs.length, y, x0: x, x1: x, transient: false, oneway: true };
        while (x < w && ok(x)) {
          this.segAt[y * w + x] = s.id;
          s.x1 = x;
          if (transient[y * w + x]) s.transient = true;
          if (support[y * w + x] === 1) s.oneway = false;
          x++;
        }
        this.segs.push(s);
        const row = this.byRow.get(y) ?? [];
        row.push(s);
        this.byRow.set(y, row);
      }
    }
    this.plats.forEach((p, i) => (p.id = this.segs.length + i));
    this.shaft = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        if (!free(x, y)) {
          x++;
          continue;
        }
        let e = x;
        while (e < w && free(e, y)) e++;
        if (e - x <= 5 && x > 0 && e < w) for (let k = x; k < e; k++) this.shaft[y * w + k] = 1;
        x = e;
      }
    }
    this.wallCol.clear();
    this.swimCol.clear();
    this.ladderCol.clear();
    this.ladders = [];
    for (let x = 0; x < w; x++) {
      let y = 0;
      while (y < h) {
        if (g.t[y * w + x] !== Tile.Ladder) {
          y++;
          continue;
        }
        const top = y;
        while (y < h && g.t[y * w + x] === Tile.Ladder) y++;
        this.ladders.push({ c: x, top, bottom: y - 1 });
      }
    }
    this.astar = new AStar(this.segs.length + this.plats.length + 1);
    this.edgeCache.clear();
  }

  private node(id: number): Seg | Plat {
    return id < this.segs.length ? this.segs[id]! : this.plats[id - this.segs.length]!;
  }
  private isPlat(id: number): boolean {
    return id >= this.segs.length;
  }

  private canHop(rise: number, gap: number): boolean {
    const env = this.env;
    const maxRise = env.maxClimb + 0.4;
    if (rise > maxRise) return false;
    const reach = rise <= 0 ? env.maxGap + 1.2 + Math.sqrt(-rise) * 1.5 : env.maxGap * Math.max(0.35, 1 - 0.45 * (rise / Math.max(1, env.maxClimb))) + 1.2;
    return gap <= reach;
  }

  private hopCost(A: Seg, B: Seg, rise: number, gap: number): number {
    const env = this.env;
    const easyRise = env.jumpHeight * 0.8;
    const easyGap = env.jumpDistance * 0.75;
    let c = gap + Math.abs(rise) * 1.5 + (rise > 0 ? 3 : 1.5) + Math.abs((B.x0 + B.x1) / 2 - (A.x0 + A.x1) / 2) * 0.2;
    if (rise > easyRise) c += (rise - easyRise) * 12;
    if (gap > easyGap) c += (gap - easyGap) * 8;
    return c;
  }

  private wallColumn(A: Seg, B: Seg): number {
    const c = this.wallColumnAt(A, B, 0.7);
    return c >= 0 ? c : this.wallColumnAt(A, B, 0.9);
  }

  private wallColumnAt(A: Seg, B: Seg, reach: number): number {
    const env = this.env;
    const plain = A.y - 1 - Math.floor(env.jumpHeight * reach);
    const x0 = Math.max(0, Math.max(A.x0, B.x0 - 3) - 2);
    const x1 = Math.min(this.grid.w - 1, Math.min(A.x1, B.x1 + 3) + 2);
    for (let c = x0; c <= x1; c++) {
      let ok = true;
      for (let y = B.y - 2; y <= A.y - 1 && ok; y++) {
        if (this.solidCell(c, y)) ok = false;
        else if (y <= plain && y >= B.y && !this.shaft[y * this.grid.w + c] && !this.solidCell(c - 1, y) && !this.solidCell(c + 1, y)) ok = false;
      }
      if (ok) return c;
    }
    return -1;
  }

  private swimColumn(A: Seg, B: Seg): number {
    if (!this.has("swim")) return -1;
    const x0 = Math.max(0, A.x0, B.x0 - 3);
    const x1 = Math.min(this.grid.w - 1, A.x1, B.x1 + 3);
    let best = -1;
    for (let c = x0; c <= x1; c++) {
      let ok = true;
      let wTop = Infinity;
      for (let y = B.y - 2; y <= A.y - 1 && ok; y++) {
        const t = this.grid.at(c, y);
        if (t === Tile.Solid || t === Tile.Breakable || t === Tile.Hazard) ok = false;
        else if (t === Tile.Water) wTop = Math.min(wTop, y);
      }
      if (!ok || wTop > B.y + 1) continue;
      const mid = (B.x0 + B.x1 + 1) / 2;
      if (best < 0 || Math.abs(c + 0.5 - mid) < Math.abs(best + 0.5 - mid)) best = c;
    }
    return best;
  }

  private floorBreak(x: number, y: number): boolean {
    if (this.grid.at(x, y) !== Tile.Breakable) return false;
    const below = this.grid.at(x, y + 1);
    return below !== Tile.Solid && below !== Tile.Breakable && below !== Tile.OneWay;
  }

  private poundCol(A: Seg, B: Seg): number {
    if (!this.has("ground_pound") || B.y <= A.y) return -1;
    const x0 = Math.max(0, Math.max(A.x0, B.x0) - 4);
    const x1 = Math.min(this.grid.w - 1, Math.min(A.x1, B.x1) + 4);
    for (let c = x0; c <= x1; c++) for (let y = A.y - 1; y < B.y; y++) if (this.floorBreak(c, y)) return c;
    return -1;
  }

  private solidCell(x: number, y: number): boolean {
    const t = this.grid.at(x, y);
    return t === Tile.Solid || (t === Tile.Breakable && !(this.has("ground_pound") && this.floorBreak(x, y)));
  }

  private corridorBlocked(A: Seg, B: Seg): boolean {
    const env = this.env;
    const top = Math.min(A.y, B.y) - Math.ceil(env.maxClimb) - 3;
    const bottom = Math.max(A.y, B.y) - 1;
    const bandFree = (x: number, y0: number, y1: number) => {
      let run = 0;
      for (let y = y0; y <= y1; y++) {
        if (this.solidCell(x, y)) run = 0;
        else if (++run >= 2) return true;
      }
      return false;
    };
    const lo = Math.min(A.x1, B.x1) + 1;
    const hi = Math.max(A.x0, B.x0) - 1;
    if (lo <= hi) {
      for (let x = lo; x <= hi; x++) if (!bandFree(x, top, bottom)) return true;
      const hiY = Math.min(A.y, B.y);
      const loY = Math.max(A.y, B.y);
      if (loY - hiY >= 1) {
        const lower = A.y > B.y ? A : B;
        const cols = [];
        for (let x = lo; x <= hi; x++) cols.push(x);
        cols.push(lower.x0, lower.x1);
        const open = (x: number) => {
          for (let y = hiY - 2; y < loY - 1; y++) if (this.solidCell(x, y)) return false;
          return true;
        };
        if (!cols.some(open)) return true;
      }
      return false;
    }
    const x0 = Math.max(A.x0, B.x0) - 1;
    const x1 = Math.min(A.x1, B.x1) + 1;
    const ya = Math.min(A.y, B.y);
    const yb = Math.max(A.y, B.y);
    const upper = A.y < B.y ? A : B;
    for (let x = x0; x <= x1; x++) {
      let open = true;
      for (let y = ya - 2; y < yb; y++) {
        if (y === upper.y && x >= upper.x0 && x <= upper.x1 && !this.solidCell(x, y)) continue;
        if (this.solidCell(x, y)) {
          open = false;
          break;
        }
      }
      if (open) return false;
    }
    return true;
  }

  private edges(id: number): { to: number; cost: number }[] {
    const cached = this.edgeCache.get(id);
    if (cached) return cached;
    const out: { to: number; cost: number }[] = [];
    const add = (to: number, cost: number) => {
      if (to !== id && !this.failedEdges.has(`${id}>${to}`)) out.push({ to, cost });
    };
    const env = this.env;
    if (!this.isPlat(id)) {
      const A = this.segs[id]!;
      const wall = this.has("wall_jump");
      for (let y = A.y - (wall ? 40 : 14); y <= A.y + 16; y++) {
        for (const B of this.byRow.get(y) ?? []) {
          if (B.id === A.id) continue;
          const gap = Math.max(0, B.x0 - (A.x1 + 1), A.x0 - (B.x1 + 1));
          const rise = A.y - B.y;
          if (gap > 16) continue;
          if (!this.canHop(rise, gap)) {
            if (rise > 0 && gap <= 4) {
              const sc = this.swimColumn(A, B);
              if (sc >= 0) {
                this.swimCol.set(`${A.id}>${B.id}`, sc);
                add(B.id, 5 + rise * 1.5 + gap);
                continue;
              }
            }
            if (!wall || rise <= 0 || gap > 4) continue;
            const c = this.wallColumn(A, B);
            if (c < 0) continue;
            this.wallCol.set(`${A.id}>${B.id}`, c);
            add(B.id, 6 + rise * 3 + gap);
            continue;
          }
          if (this.corridorBlocked(A, B)) continue;
          add(B.id, this.hopCost(A, B, rise, gap));
        }
      }
      for (const L of this.ladders) {
        if (L.c < A.x0 - 1 || L.c > A.x1 + 1 || A.y < L.top || A.y > L.bottom + 1) continue;
        for (let y = L.top; y <= L.bottom + 1; y++) {
          if (y === A.y) continue;
          const id2 = this.segAt[y * this.grid.w + L.c];
          if (id2 === undefined || id2 < 0) continue;
          this.ladderCol.set(`${A.id}>${id2}`, L.c);
          add(id2, 2 + Math.abs(y - A.y) * 1.2);
        }
      }
      for (const P of this.plats) {
        const near = P.path.some((p) => {
          const gap = Math.max(0, p.x - P.w / 2 - (A.x1 + 1), A.x0 - (p.x + P.w / 2));
          return this.canHop(A.y - p.y, gap) && Math.abs(A.y - p.y) < env.maxClimb + 1;
        });
        if (near) add(P.id, 6);
      }
    } else {
      const P = this.node(id) as Plat;
      for (const p of P.path) {
        for (let y = Math.round(p.y) - 8; y <= Math.round(p.y) + 10; y++) {
          for (const B of this.byRow.get(y) ?? []) {
            const gap = Math.max(0, B.x0 - (p.x + P.w / 2), p.x - P.w / 2 - (B.x1 + 1));
            if (this.canHop(p.y - B.y, gap) && !out.some((e) => e.to === B.id)) add(B.id, 4 + gap);
          }
        }
      }
    }
    this.edgeCache.set(id, out);
    return out;
  }

  current(): number {
    const me = this.bot.me();
    if (!(me.flags & Flag.Grounded)) return -1;
    const under = this.segAt[Math.round(me.y) * this.grid.w + Math.floor(me.x)];
    if (under !== undefined && under >= 0 && Math.abs(me.y - Math.round(me.y)) <= 0.06) return under;
    for (const P of this.plats) {
      const e = this.platEntity(P);
      if (e && Math.abs(me.y - (e.y - e.h)) < 0.06 && Math.abs(me.x - e.x) < e.w / 2 + HW) return P.id;
    }
    const y = Math.round(me.y);
    if (Math.abs(me.y - y) > 0.06) return -1;
    const w = this.grid.w;
    for (const dx of [0, -HW + 0.02, HW - 0.02]) {
      const x = Math.floor(me.x + dx);
      const s = this.segAt[y * w + x];
      if (s !== undefined && s >= 0) return s;
    }
    return -1;
  }

  perchUnder(x: number, y: number, room: { x: number; y: number; w: number; h: number }): { x: number; y: number } | null {
    this.refresh();
    const cur = this.current();
    if (cur < 0) return null;
    const spots = this.segs
      .filter((s) => s.y > y && s.y > room.y && s.y <= room.y + room.h && s.x0 >= room.x && s.x1 < room.x + room.w)
      .map((s) => ({ s, x: Math.max(s.x0 + HW + 0.05, Math.min(s.x1 + 1 - HW - 0.05, x)) }))
      .sort((a, b) => Math.hypot(a.x - x, a.s.y - y) - Math.hypot(b.x - x, b.s.y - y));
    for (const p of spots.slice(0, 6)) if (this.plan(cur, p.x, p.s.y, 0.6, false)) return { x: p.x, y: p.s.y };
    return null;
  }

  private platEntity(P: Plat): EntityView | undefined {
    return this.bot.state.entities.find((e) => e.kind === "object" && e.ref === P.ref);
  }

  private exitAt(tx: number, ty: number) {
    return this.bot.area.exits.find((e) => tx >= e.rect.x && tx <= e.rect.x + e.rect.w && ty >= e.rect.y && ty <= e.rect.y + e.rect.h);
  }

  private isGoal(id: number, tx: number, ty: number, r: number, exit: boolean): boolean {
    if (this.isPlat(id)) return false;
    const s = this.segs[id]!;
    if (exit) {
      const ex = this.exitAt(tx, ty);
      if (ex) {
        const cy = s.y - SIDE.bodyH / 2;
        if (cy >= ex.rect.y - 0.01 && cy <= ex.rect.y + ex.rect.h + 0.01 && s.x1 + 1 > ex.rect.x && s.x0 < ex.rect.x + ex.rect.w) return true;
        return this.exitLadder(s, ex.rect) >= 0;
      }
    }
    const nx = Math.max(s.x0 + HW, Math.min(s.x1 + 1 - HW, tx));
    const dy = Math.abs(s.y - SIDE.bodyH / 2 - (ty - 0.5));
    return Math.abs(nx - tx) <= Math.max(r, 0.6) && dy <= Math.max(r, 0.6) + 1.1;
  }

  private plan(from: number, tx: number, ty: number, r: number, exit: boolean): number[] | null {
    const n = this.segs.length + this.plats.length;
    void n;
    return this.astar.search(from, (i) => this.isGoal(i, tx, ty, r, exit), (i, push) => {
      for (const e of this.edges(i)) push(e.to, e.cost);
    }, (i) => {
      const s = this.node(i);
      const cx = "path" in s ? s.path[0]!.x : (s.x0 + s.x1 + 1) / 2;
      const cy = "path" in s ? s.path[0]!.y : s.y;
      return Math.max(0, Math.abs(cx - tx) - 3) * 0.5 + Math.max(0, Math.abs(cy - ty) - 3) * 0.5;
    }, 20_000);
  }

  private blockers(from: number, tx: number, ty: number, r: number, exit: boolean): GateRef[] {
    const doors = this.doorBlockers(from, tx, ty, r, exit);
    return doors.length ? doors : this.abilityBlockers(from, tx, ty, r, exit);
  }

  private abilityBlockers(from: number, tx: number, ty: number, r: number, exit: boolean): GateRef[] {
    const bot = this.bot;
    const boss = bot.sim.state.boss;
    if (boss && boss.hp <= 0) return [];
    const old = this.node(from);
    if ("path" in old) return [];
    const grantable = [...new Set([
      ...bot.spec.items.filter((i) => i.kind === "ability" && i.ref).map((i) => i.ref),
      ...bot.brain.model.abilitySources.keys(),
    ])].filter((a) => !bot.hasAbility(a)).sort();
    if (!grantable.length) return [];
    const saved = { grid: this.grid, segs: this.segs, plats: this.plats, segAt: this.segAt, byRow: new Map(this.byRow), astar: this.astar };
    const opens = (extra: string[]) => {
      this.extra = extra;
      this.edgeCache.clear();
      this.build();
      const start = this.segAt[old.y * this.grid.w + old.x0] ?? -1;
      return start >= 0 && !!this.plan(start, tx, ty, r, exit);
    };
    const stale = opens([]);
    const found = stale ? "" : grantable.find((a) => opens([a])) ?? "";
    this.extra = [];
    if (stale) this.sig = "";
    Object.assign(this, saved);
    this.edgeCache.clear();
    return found ? [{ kind: "ability", ref: found, n: 1 }] : [];
  }

  private doorBlockers(from: number, tx: number, ty: number, r: number, exit: boolean): GateRef[] {
    const bot = this.bot;
    const doors = [...bot.doorCells().entries()].filter(([c, d]) => d.gate && !bot.canPassGate(d.gate) && this.grid.t[c] === Tile.Solid);
    if (!doors.length) return [];
    const saved = { grid: this.grid, segs: this.segs, plats: this.plats, segAt: this.segAt, byRow: new Map(this.byRow), astar: this.astar, ladders: this.ladders };
    const old = this.node(from);
    this.build(true);
    const start = "path" in old ? -1 : this.segAt[old.y * this.grid.w + old.x0] ?? -1;
    const path = start >= 0 ? this.plan(start, tx, ty, r, exit) : null;
    const out: GateRef[] = [];
    if (path) {
      const goal = this.node(path.at(-1)!);
      const ex = exit && !("path" in goal) ? this.exitAt(tx, ty) : undefined;
      const lc = ex ? this.exitLadder(goal as Seg, ex.rect) : -1;
      for (const [c, d] of lc >= 0 ? doors : []) {
        const y = Math.floor(c / this.grid.w);
        if (c % this.grid.w === lc && y >= ex!.rect.y && y < (goal as Seg).y && !out.some((g) => g.kind === d.gate!.kind && g.ref === d.gate!.ref)) out.push(d.gate!);
      }
      for (let i = 0; i + 1 < path.length; i++) {
        const A = this.node(path[i]!);
        const B = this.node(path[i + 1]!);
        if ("path" in A || "path" in B) continue;
        const xa = Math.min(A.x0, B.x0) - 1;
        const xb = Math.max(A.x1, B.x1) + 1;
        const ya = Math.min(A.y, B.y) - 4;
        const yb = Math.max(A.y, B.y);
        for (const [c, d] of doors) {
          const x = c % this.grid.w;
          const y = Math.floor(c / this.grid.w);
          if (x >= xa && x <= xb && y >= ya && y <= yb && !out.some((g) => g.kind === d.gate!.kind && g.ref === d.gate!.ref)) out.push(d.gate!);
        }
      }
      for (const id of path) {
        const s = this.node(id);
        if ("path" in s) continue;
        for (const [c, d] of doors) {
          const x = c % this.grid.w;
          const y = Math.floor(c / this.grid.w);
          if (y < s.y && y >= s.y - 3 && x >= s.x0 && x <= s.x1 && !out.some((g) => g.kind === d.gate!.kind && g.ref === d.gate!.ref)) out.push(d.gate!);
        }
      }
    }
    Object.assign(this, saved);
    this.edgeCache.clear();
    return out;
  }

  safeStep(dir: number): boolean {
    const me = this.bot.me();
    if (!(me.flags & Flag.Grounded)) return true;
    const x = Math.floor(me.x + dir * (HW + 0.3));
    const y = Math.round(me.y);
    for (let dy = 0; dy <= 3; dy++) {
      const t = this.grid.at(x, y + dy);
      if (t === Tile.Hazard) return false;
      if (t === Tile.Solid || t === Tile.Breakable || t === Tile.OneWay) return dy <= 3;
    }
    return false;
  }

  private hotT = -1;

  drive(tx: number, ty: number, r: number, exit = false): Drive {
    const d = this.steer(tx, ty, r, exit);
    const bot = this.bot;
    if (d.kind !== "move" || !stuffOf(bot.sim) || !d.input.moveX || !(bot.me().flags & Flag.Grounded)) return d;
    if (!hotAhead(bot, Math.sign(d.input.moveX))) {
      this.hotT = -1;
      return d;
    }
    if (this.hotT < 0) this.hotT = bot.tick;
    return bot.tick - this.hotT > HOT_WAIT ? d : { kind: "move", input: NO_INPUT };
  }

  private steer(tx: number, ty: number, r: number, exit: boolean): Drive {
    this.refresh();
    const bot = this.bot;
    const me = bot.me();
    if (!exit && Math.hypot(me.x - tx, me.y - ty) <= r && me.flags & Flag.Grounded) return { kind: "arrived" };
    const cur = this.current();
    if (cur < 0 && me.anim === "climb") {
      return { kind: "move", input: { ...NO_INPUT, moveY: ty < me.y - 0.5 ? -1 : 1 } };
    }
    if (cur < 0) {
      const pad = this.padBelow(me);
      if (pad) return this.leavePad(pad, Math.sign(tx - me.x));
      this.airT++;
      if (this.airT > 240) {
        this.airT = 0;
        return { kind: "move", input: { ...NO_INPUT, moveX: Math.sign(tx - me.x), buttons: Button.Jump } };
      }
      return { kind: "move", input: { ...NO_INPUT, moveX: me.flags & Flag.Grounded ? Math.sign(tx - me.x) : 0 } };
    }
    this.airT = 0;
    if (Math.abs(me.vx) > 1) this.walkDir = Math.sign(me.vx);
    if (bot.tick - this.expireT > 120) {
      this.expireT = bot.tick;
      let any = false;
      for (const [k, t] of this.failedEdges) if (bot.tick - t > 15 * 60) {
        this.failedEdges.delete(k);
        any = true;
      }
      if (any) this.edgeCache.clear();
    }
    const goalKey = `${Math.round(tx * 2)},${Math.round(ty * 2)},${r},${exit}`;
    if (this.fail && this.fail.goal === goalKey && this.fail.from === cur && bot.tick - this.fail.t < 45) return { kind: "unreachable", note: this.lastNote };
    if (goalKey !== this.routeGoal || bot.tick - this.routeT > 120 || this.route[0] !== cur) {
      this.routeGoal = goalKey;
      this.routeT = bot.tick;
      const path = this.plan(cur, tx, ty, r, exit);
      if (!path) {
        const gates = this.blockers(cur, tx, ty, r, exit);
        bot.reportBlockers(gates);
        const s = this.node(cur);
        const where = "path" in s ? `a moving platform` : `the ledge at x ${s.x0}-${s.x1 + 1}, y ${s.y}`;
        this.lastNote = gates.length
          ? `blocked by ${gates.map((g) => `${g.kind} ${g.ref}`).join(", ")}`
          : `no jump route from ${where} to ${tx.toFixed(1)},${ty.toFixed(1)} within the jump envelope (max climb ${this.env.maxClimb.toFixed(1)}, max gap ${this.env.maxGap.toFixed(1)})${this.failedEdges.size ? `; ${this.failedEdges.size} tested hops failed` : ""}`;
        this.route = [];
        this.fail = { goal: goalKey, from: cur, t: bot.tick };
        return { kind: "unreachable", note: this.lastNote };
      }
      this.route = path;
      bot.reportBlockers([]);
    }
    if (this.route.length <= 1) return this.openDoors(this.walkOn(cur, tx, exit));
    const next = this.route[1]!;
    return this.openDoors(this.hop(cur, next, tx, ty));
  }

  private padBelow(me: EntityView): EntityView | undefined {
    if (me.flags & Flag.Grounded) return undefined;
    return this.bot.state.entities.find((e) => e.kind === "object" && e.variant === "bounce_pad" && Math.abs(e.x - me.x) < e.w / 2 + HW && me.y <= e.y + 0.1 && e.y - me.y < this.env.jumpHeight * PAD_LIFT);
  }

  private leavePad(pad: EntityView, toward: number): Drive {
    const bot = this.bot;
    const me = bot.me();
    const dir = (Math.abs(me.vx) > 1 ? Math.sign(me.vx) : 0) || this.walkDir || toward || 1;
    const edge = pad.w / 2 + HW + 0.5;
    for (const d of [dir, -dir]) {
      for (const full of [true, false]) {
        if (bot.trialsLeft <= 0) break;
        if (bot.trial(() => this.landsOff(d, full ? Infinity : edge, pad.x))) return { kind: "acted" };
      }
    }
    return { kind: "move", input: { ...NO_INPUT, moveX: dir } };
  }

  private landsOff(dir: number, reach: number, padX: number): boolean {
    const bot = this.bot;
    const deaths = bot.state.stats.deaths;
    let last = bot.me();
    let { x, y } = last;
    for (let t = 0; t < 240; t++) {
      bot.step({ ...NO_INPUT, moveX: (last.x - padX) * dir < reach ? dir : 0 });
      last = bot.me();
      if (bot.state.mode !== "playing" || bot.state.stats.deaths !== deaths) return false;
      if (Math.abs(last.x - x) > 1.6 || Math.abs(last.y - y) > 1.6) return false;
      ({ x, y } = last);
      if (last.flags & Flag.Grounded) return this.current() >= 0;
    }
    return false;
  }

  private openDoors(d: Drive): Drive {
    if (d.kind !== "move" || !d.input.moveX) return d;
    const bot = this.bot;
    const me = bot.me();
    const x = Math.floor(me.x + Math.sign(d.input.moveX) * (HW + 0.4));
    const y = Math.floor(me.y - 0.5);
    const door = bot.doorCells().get(y * this.grid.w + x);
    if (door && !door.gate && !door.room && bot.sim.solidAt(x + 0.5, y + 0.5) && (bot.tick & 15) === 0) {
      return { kind: "move", input: { ...d.input, buttons: d.input.buttons | Button.Interact } };
    }
    for (const yy of [y, y - 1]) {
      if (bot.area.tiles[yy * this.grid.w + x] === Tile.Breakable && bot.sim.solidAt(x + 0.5, yy + 0.5)) {
        return { kind: "move", input: { ...d.input, buttons: (bot.tick & 7) === 0 ? d.input.buttons | Button.Attack : d.input.buttons } };
      }
    }
    return d;
  }

  private exitLadder(s: Seg, r: { x: number; y: number; w: number; h: number }): number {
    for (const L of this.ladders) {
      if (L.c < r.x || L.c >= r.x + r.w || L.c < s.x0 - 1 || L.c > s.x1 + 1) continue;
      if (L.top <= r.y + r.h && L.bottom + 1 >= s.y - 1 && L.top < s.y) return L.c;
    }
    return -1;
  }

  private walkOn(cur: number, tx: number, exit: boolean): Drive {
    const me = this.bot.me();
    if (this.isPlat(cur)) return { kind: "move", input: NO_INPUT };
    const s = this.segs[cur]!;
    if (exit) {
      const ex = this.bot.area.exits.find((e) => tx >= e.rect.x && tx <= e.rect.x + e.rect.w);
      const lc = ex ? this.exitLadder(s, ex.rect) : -1;
      if (lc >= 0) {
        const dx = lc + 0.5 - me.x;
        if (Math.abs(dx) > 0.15 && me.anim !== "climb") return { kind: "move", input: { ...NO_INPUT, moveX: Math.sign(dx) * (Math.abs(dx) < 0.6 ? 0.5 : 1) } };
        return { kind: "move", input: { ...NO_INPUT, moveY: -1 } };
      }
    }
    const x = exit ? tx : Math.max(s.x0 + HW + 0.05, Math.min(s.x1 + 1 - HW - 0.05, tx));
    const dx = x - me.x;
    if (!exit && Math.abs(dx) < 0.2) return { kind: "arrived" };
    return { kind: "move", input: { ...NO_INPUT, moveX: Math.abs(dx) < 0.6 ? Math.sign(dx) * 0.5 : Math.sign(dx) } };
  }

  private burns = 0;
  private readonly misses = new Map<string, number>();

  private hop(from: number, to: number, tx: number, ty: number): Drive {
    const bot = this.bot;
    const me = bot.me();
    const key = `${from}>${to}`;
    if (this.isPlat(from) && !this.isPlat(to)) return this.ride(from, to, key);
    const A = this.segs[from]!;
    const goalX = this.isPlat(to) ? this.platPoint(this.node(to) as Plat, A).x : this.landX(this.segs[to]!, me.x, tx);
    const goalY = this.isPlat(to) ? this.platPoint(this.node(to) as Plat, A).y : this.segs[to]!.y;
    const take = this.takeoffs(A, to, goalX, goalY);
    const t0 = take[0]!;
    if (Math.abs(me.x - t0) > 3 && !A.transient) {
      const dir = Math.sign(t0 - me.x);
      return { kind: "move", input: { ...NO_INPUT, moveX: dir } };
    }
    const foe = bot.state.entities.some((e) => (e.kind === "enemy" || e.kind === "boss") && e.hp > 0 && (e.flags & Flag.Hostile) && !(e.flags & Flag.Hidden) && Math.abs(e.x - me.x) < 6 && Math.abs(e.y - me.y) < 4);
    if (foe && this.deferT < 300) {
      this.deferT++;
      this.clearFirst = bot.tick + 2;
      return { kind: "move", input: NO_INPUT };
    }
    if (!foe) this.deferT = 0;
    if (bot.trialsLeft <= 0) {
      this.lastNote = "out of tested-jump budget";
      return { kind: "unreachable", note: this.lastNote };
    }
    const cands = this.candidates(A, to, goalX, goalY, take);
    const later = new Set(this.route.slice(1));
    const stuffy = !!stuffOf(bot.sim);
    let burned = false;
    for (const m of cands) {
      if (bot.trialsLeft <= 0) break;
      const human = bot.human;
      if (human && m.jump && !m.plat && m.ladder < 0 && m.swim < 0 && (this.misses.get(key) ?? 0) < HUMAN_MISSES) {
        const saved = bot.sim.save();
        let lands = false;
        bot.trial(() => {
          lands = this.runMacro(m, from, to, goalX, later);
          return false;
        }, true, saved);
        if (!lands) continue;
        const off = human.jumpError() * this.env.runSpeed * (m.dir || 1);
        let landed = false;
        let ticks = 0;
        bot.trial(() => {
          const t0 = bot.tick;
          landed = this.runMacro({ ...m, takeoff: m.takeoff + off }, from, to, goalX, later);
          ticks = bot.tick - t0;
          return false;
        }, false, saved);
        if (!landed) {
          human.tally.missedJumps++;
          human.pause(Math.min(6, ticks / 60 + 1), "look");
          const n = (this.misses.get(key) ?? 0) + 1;
          this.misses.set(key, n);
          if (n >= HUMAN_MISSES) bot.tightJumps.push({ area: bot.area.id, x: Math.round(m.takeoff), y: A.y });
          return { kind: "move", input: NO_INPUT };
        }
      }
      const ok = bot.trial(() => {
        const hurt = bot.state.stats.damageTaken;
        if (!this.runMacro(m, from, to, goalX, later)) return false;
        if (!stuffy || bot.state.stats.damageTaken === hurt) return true;
        burned = true;
        return false;
      });
      if (ok) {
        this.routeT = -999;
        this.hopFail.delete(key);
        return { kind: "acted" };
      }
    }
    if (burned && this.burns++ < 20) return { kind: "move", input: NO_INPUT };
    this.burns = 0;
    this.failedEdges.set(key, bot.tick);
    this.edgeCache.delete(from);
    this.routeT = -999;
    const B = this.node(to);
    this.lastNote = `tested ${cands.length} jumps from x ${A.x0}-${A.x1 + 1}, y ${A.y} to ${"path" in B ? "a moving platform" : `x ${B.x0}-${B.x1 + 1}, y ${B.y}`} and none landed`;
    bot.say(this.lastNote);
    return { kind: "move", input: NO_INPUT };
  }

  private platPoint(P: Plat, A: Seg): { x: number; y: number } {
    let best = P.path[0]!;
    let bd = Infinity;
    const ax = (A.x0 + A.x1 + 1) / 2;
    for (const p of P.path) {
      const d = Math.abs(p.x - ax) + Math.abs(p.y - A.y) * 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  private landX(B: Seg, fromX: number, tx: number): number {
    const inside = (x: number) => Math.max(B.x0 + 0.6, Math.min(B.x1 + 1 - 0.6, x));
    if (B.x1 - B.x0 < 1) return (B.x0 + B.x1 + 1) / 2;
    const near = inside(fromX);
    return Math.abs(near - fromX) < 0.01 ? inside(tx) : near;
  }

  private takeoffs(A: Seg, to: number, gx: number, gy: number): number[] {
    const lo = A.x0 + 0.05;
    const hi = A.x1 + 1 - 0.05;
    const me = this.bot.me();
    const out: number[] = [];
    const add = (x: number) => {
      const c = Math.max(lo, Math.min(hi, x));
      if (!out.some((o) => Math.abs(o - c) < 0.3)) out.push(c);
    };
    if (gx > hi) add(hi - 0.1);
    else if (gx < lo) add(lo + 0.1);
    else {
      add(gx);
      const B = this.isPlat(to) ? null : this.segs[to]!;
      if (B && gy < A.y) {
        add(B.x0 - 0.4);
        add(B.x1 + 1.4);
        add(B.x0 + 0.5);
        add(B.x1 + 0.5);
      }
    }
    add(me.x);
    if (gx > hi) add(hi - 2.5);
    else if (gx < lo) add(lo + 2.5);
    return out;
  }

  private candidates(A: Seg, to: number, gx: number, gy: number, take: number[]): Macro[] {
    const bot = this.bot;
    const rise = A.y - gy;
    const dir = Math.sign(gx - take[0]!) || Math.sign(gx - bot.me().x) || 1;
    const out: Macro[] = [];
    const add = (m: Partial<Macro>) => out.push({ ...BASE, takeoff: take[0]!, dir, ...m });
    const has = (a: string) => bot.hasAbility(a);
    const isPlat = this.isPlat(to);
    const plat = isPlat ? (this.node(to) as Plat).ref : "";
    if (isPlat) {
      for (const wait of [0, 15, 30, 45, 60, 90, 120, 150, 180, 240]) {
        add({ wait, plat, jump: rise > -0.5 });
        if (rise < 0.5) add({ wait, plat, jump: false });
      }
      return out;
    }
    const B = this.segs[to]!;
    const lcol = this.ladderCol.get(`${A.id}>${to}`);
    if (lcol !== undefined) {
      add({ ladder: lcol, takeoff: lcol + 0.5, jump: false });
      add({ ladder: lcol, takeoff: lcol + 0.5, jump: false, wait: 20 });
    }
    const pc = this.poundCol(A, B);
    if (pc >= 0) {
      const tk = Math.max(A.x0 + 0.4, Math.min(A.x1 + 0.6, pc + 0.5));
      add({ pound: pc, takeoff: tk });
      add({ pound: pc, takeoff: tk, hold: 12 });
      add({ pound: pc });
    }
    const sc = this.swimCol.get(`${A.id}>${to}`);
    if (sc !== undefined) {
      const tk = Math.max(A.x0 + 0.4, Math.min(A.x1 + 0.6, sc + 0.5));
      add({ swim: sc, takeoff: tk });
      add({ swim: sc, takeoff: tk, hold: 20 });
      add({ swim: sc, takeoff: tk, wait: 30 });
      return out;
    }
    const wc = this.wallCol.get(`${A.id}>${to}`);
    if (wc !== undefined) {
      const tk = Math.max(A.x0 + 0.4, Math.min(A.x1 + 0.6, wc + 0.5));
      add({ wall: true, takeoff: tk });
      add({ wall: true, takeoff: tk, dir: -dir });
      add({ wall: true });
      if (has("double_jump")) add({ wall: true, takeoff: tk, doubleAt: 22 });
      add({ wall: true, takeoff: tk, wait: 20 });
      return out;
    }
    if (rise <= 0.01) {
      if (rise < -0.5) add({ jump: false });
      const oc = this.onewayCol(A, B, gx);
      if (oc >= 0) add({ drop: true, takeoff: oc + 0.5, dir: Math.sign(oc + 0.5 - bot.me().x) || dir });
      add({});
      add({ hold: 10 });
      add({ hold: 4 });
      add({ steer: "hold" });
    } else {
      add({});
      add({ steer: "hold" });
      for (const t of take.slice(1)) add({ takeoff: t });
      add({ delay: 10 });
    }
    if (has("double_jump")) {
      add({ doubleAt: 22 });
      add({ doubleAt: 14 });
      for (const t of take.slice(1)) add({ takeoff: t, doubleAt: 20 });
    }
    if (has("dash")) {
      add({ dashAt: 18 });
      add({ dashAt: 8 });
      add({ dashAt: 26 });
      if (has("double_jump")) add({ doubleAt: 22, dashAt: 36 });
    }
    if (has("wall_jump")) {
      add({ wall: true });
      add({ wall: true, steer: "hold", dir: -dir });
      for (const t of take.slice(1)) add({ wall: true, takeoff: t });
    }
    const lc = this.ladderBetween(A, B);
    if (lc >= 0) add({ ladder: lc, takeoff: lc + 0.5, jump: false });
    for (const wait of [20, 50, 90]) {
      add({ wait });
      if (has("dash")) add({ wait, dashAt: 18 });
    }
    for (const t of take.slice(1)) add({ takeoff: t, hold: 12 });
    return out.slice(0, 40);
  }

  private onewayCol(A: Seg, B: Seg, x: number): number {
    let best = -1;
    for (let c = Math.max(A.x0, B.x0); c <= Math.min(A.x1, B.x1); c++) {
      if (this.grid.at(c, A.y) !== Tile.OneWay) continue;
      if (this.grid.at(c - 1, A.y) !== Tile.OneWay && this.grid.at(c + 1, A.y) !== Tile.OneWay) continue;
      if (best < 0 || Math.abs(c + 0.5 - x) < Math.abs(best + 0.5 - x)) best = c;
    }
    return best;
  }

  private ladderBetween(A: Seg, B: Seg): number {
    const g = this.grid;
    const x0 = Math.max(A.x0, B.x0 - 1);
    const x1 = Math.min(A.x1, B.x1 + 1);
    for (let x = x0; x <= x1; x++) {
      const ya = Math.min(A.y, B.y) - 1;
      const yb = Math.max(A.y, B.y);
      for (let y = ya; y <= yb; y++) if (g.at(x, y) === Tile.Ladder) return x;
    }
    return -1;
  }

  private runMacro(raw: Macro, from: number, to: number, gx: number, later: Set<number>): boolean {
    const bot = this.bot;
    const m = this.timed(raw);
    const lock = Math.max(1, Math.round(10 * this.tempo));
    const away = Math.round(4 * this.tempo);
    let phase: "wait" | "approach" | "air" | "ladder" = m.wait > 0 ? "wait" : m.ladder >= 0 ? "ladder" : "approach";
    let t = 0;
    let airT = 0;
    let waited = 0;
    let lastX = bot.me().x;
    let lastY = bot.me().y;
    let wallLock = 0;
    let held = 0;
    const startDeaths = bot.state.stats.deaths;
    const startY = bot.me().y;
    const limit = m.ladder >= 0 ? 900 : 420;
    for (let step = 0; step < limit; step++) {
      const me = bot.me();
      if (bot.state.mode !== "playing") {
        if (bot.state.mode === "transition") return later.size > 0 && to === this.route[this.route.length - 1];
        return false;
      }
      if (Math.abs(me.x - lastX) > 1.6 || Math.abs(me.y - lastY) > 1.6) return false;
      lastX = me.x;
      lastY = me.y;
      const grounded = (me.flags & Flag.Grounded) !== 0;
      let input: InputFrame = { ...NO_INPUT };
      if (phase === "wait") {
        if (++waited >= m.wait) phase = m.ladder >= 0 ? "ladder" : "approach";
        if (m.plat) {
          const dx = m.takeoff - me.x;
          if (Math.abs(dx) > 0.2) input.moveX = Math.sign(dx) * (Math.abs(dx) < 0.6 ? 0.5 : 1);
        }
      } else if (phase === "ladder") {
        const dx = m.ladder + 0.5 - me.x;
        const goingUp = this.nodeY(to) < this.segs[from]!.y;
        if (Math.abs(dx) > 0.15 && me.anim !== "climb") input.moveX = Math.sign(dx) * 0.6;
        input.moveY = goingUp ? -1 : 1;
        if (t > 30 && grounded && me.anim !== "climb" && Math.abs(me.y - startY) > 0.5) return this.landedOk(to, later);
        if (t > 300 && me.anim !== "climb") return false;
      } else if (phase === "approach") {
        let target = m.takeoff;
        if (m.plat) {
          const pe = bot.state.entities.find((e) => e.ref === m.plat);
          if (pe) target = m.takeoff;
        }
        const dx = target - me.x;
        const reached = Math.abs(dx) < 0.12 || (m.dir > 0 ? me.x >= target : me.x <= target) && Math.abs(me.vx) > 1 && Math.sign(me.vx) === m.dir;
        if (!grounded && t > 2) {
          phase = "air";
        } else if (reached || t > 200) {
          if (m.drop) {
            input.moveY = 1;
            input.buttons |= Button.Jump;
            phase = "air";
          } else if (m.jump) {
            if (bot.held & Button.Jump) {
              input.moveX = m.dir;
            } else {
              input.buttons |= Button.Jump;
              input.moveX = m.delay > 0 ? 0 : m.dir;
              phase = "air";
              held = 1;
            }
          } else {
            input.moveX = m.dir;
            if (!grounded) phase = "air";
          }
        } else input.moveX = Math.abs(dx) < 0.5 && m.jump ? Math.sign(dx) * 0.5 : Math.sign(dx);
        if (m.plat && phase === "air") {
          const pe = bot.state.entities.find((e) => e.ref === m.plat);
          if (pe) input.moveX = Math.sign(pe.x - me.x) || m.dir;
        }
      } else {
        airT++;
        if (m.jump && held > 0 && held < m.hold) {
          input.buttons |= Button.Jump;
          held++;
        }
        let steerX = gx;
        if (m.plat) {
          const pe = bot.state.entities.find((e) => e.ref === m.plat);
          if (pe) steerX = pe.x;
        }
        if (airT < m.delay) input.moveX = 0;
        else if (m.steer === "hold") input.moveX = m.dir;
        else {
          const dx = steerX - me.x;
          input.moveX = Math.abs(dx) < 0.25 ? 0 : Math.sign(dx);
        }
        if (m.doubleAt >= 0 && airT === m.doubleAt) {
          input.buttons |= Button.Jump;
          held = 1;
        }
        if (m.doubleAt >= 0 && airT === m.doubleAt - 1) input.buttons &= ~Button.Jump;
        if (m.dashAt >= 0 && airT === m.dashAt) {
          input.buttons |= Button.Dash;
          input.moveX = Math.sign(steerX - me.x) || m.dir;
        }
        if (m.pound >= 0 && airT >= 8) {
          const over = Math.abs(me.x - (m.pound + 0.5)) < 1.2;
          if (over || me.vy > 0) {
            input.moveY = 1;
            if (airT % 4 === 0) input.buttons |= Button.Attack;
          }
          if (!over) input.moveX = Math.sign(m.pound + 0.5 - me.x);
        }
        if (m.swim >= 0) {
          const inWater = this.grid.at(Math.floor(me.x), Math.floor(me.y - SIDE.bodyH / 2)) === Tile.Water;
          if (inWater && airT % 12 === 0) input.buttons |= Button.Jump;
          else if (inWater && airT % 12 > m.hold / 2) input.buttons &= ~Button.Jump;
          const high = me.y - this.nodeY(to) < 1.2;
          const dx = (high ? gx : m.swim + 0.5) - me.x;
          input.moveX = Math.abs(dx) < 0.2 ? 0 : Math.sign(dx);
        }
        if (m.wall && !grounded) {
          const side = this.wallSide(me);
          if (wallLock > 0) {
            wallLock--;
            input.moveX = wallLock > away ? -this.lastWall : this.lastWall * 0.0;
          } else if (side !== 0 && me.vy > -3 / this.tempo) {
            if (bot.held & Button.Jump) input.buttons &= ~Button.Jump;
            else {
              input.buttons |= Button.Jump;
              input.moveX = -side;
              this.lastWall = side;
              wallLock = lock;
              held = 1;
            }
          } else if (side === 0 && airT > 4) {
            const nearTop = me.y - this.nodeY(to) < 2.2;
            if (nearTop || this.lastWall === 0) input.moveX = Math.sign(gx - me.x);
            else input.moveX = this.wallWithin(me, -this.lastWall, 5) ? -this.lastWall : this.lastWall;
          }
        }
        if (grounded && airT > 2) {
          const node = this.current();
          if (node === to || later.has(node)) return bot.state.stats.deaths === startDeaths;
          if (m.pound >= 0 && node < 0 && airT < 200) {
            input.buttons |= Button.Jump;
            bot.step(input);
            t++;
            continue;
          }
          if (node === from && airT < 6) {
            phase = "approach";
            airT = 0;
          } else return false;
        }
        if (airT > 260 && me.vy <= 0) return false;
        if (this.loose && !grounded && input.moveX === 0 && Math.abs(me.vx) > AIR_BRAKE) input.moveX = -Math.sign(me.vx);
      }
      bot.step(input);
      t++;
    }
    void this.platRider;
    return false;
  }

  private lastWall = 0;
  private platRider = 0;

  private landedOk(to: number, later: Set<number>): boolean {
    const n = this.current();
    return n === to || later.has(n);
  }

  private nodeY(id: number): number {
    const s = this.node(id);
    return "path" in s ? s.path[0]!.y : s.y;
  }

  private wallWithin(me: EntityView, dir: number, n: number): boolean {
    const y = Math.floor(me.y - SIDE.bodyH / 2);
    for (let k = 1; k <= n; k++) if (this.solidCell(Math.floor(me.x + dir * k), y)) return true;
    return false;
  }

  private wallSide(me: EntityView): number {
    const y0 = me.y - SIDE.bodyH * 0.8;
    const y1 = me.y - SIDE.bodyH * 0.25;
    for (const s of [-1, 1]) {
      const x = me.x + s * (HW + 0.08);
      if (this.bot.sim.solidAt(x, y0) || this.bot.sim.solidAt(x, y1)) return s;
    }
    return 0;
  }

  private ride(from: number, to: number, key: string): Drive {
    const bot = this.bot;
    const P = this.node(from) as Plat;
    const pe = this.platEntity(P);
    const me = bot.me();
    const B = this.segs[to]!;
    const n = (this.hopFail.get(key) ?? 0) + 1;
    this.hopFail.set(key, n);
    if (n > 60 * 12) {
      this.failedEdges.set(key, bot.tick);
      this.edgeCache.delete(from);
      this.hopFail.delete(key);
      this.routeT = -999;
      return { kind: "move", input: NO_INPUT };
    }
    const near = Math.max(0, B.x0 - me.x, me.x - (B.x1 + 1)) < this.env.maxGap + 1 && me.y - B.y > -this.env.maxClimb - 0.5 && me.y - B.y < 8;
    if (near && n % 8 === 0 && bot.trialsLeft > 0) {
      const later = new Set(this.route.slice(1));
      const gx = this.landX(B, me.x, B.x0);
      const dir = Math.sign(gx - me.x) || 1;
      for (const m of [{ ...BASE, takeoff: me.x, dir }, { ...BASE, takeoff: me.x, dir, jump: false }, { ...BASE, takeoff: me.x, dir, steer: "hold" as const }]) {
        if (bot.trial(() => this.runMacro(m, from, to, gx, later))) {
          this.hopFail.delete(key);
          this.routeT = -999;
          return { kind: "acted" };
        }
      }
    }
    const dx = pe ? pe.x - me.x : 0;
    return { kind: "move", input: { ...NO_INPUT, moveX: Math.abs(dx) > 0.5 ? Math.sign(dx) * 0.4 : 0 } };
  }
}
