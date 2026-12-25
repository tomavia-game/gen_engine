import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { Tile, type Area, type EntityView, type SimState } from "@gen/spec";
import type { Tones } from "@gen/design";
import { hex } from "../assets/color";
import { noise1 } from "../assets/hash";
import { blockArt, carvedArt, CELL_PAD, CELL_PX, postArt, POST, sourceArt, spanArt, type SpanLook } from "../powers/art";
import { phaseCells, type PhaseCell } from "../powers/live";
import { motePose, areaMarks, type MotePose, type SiteMark } from "../powers/marks";
import { MOOD, type PowerMood } from "../powers/mood";
import { HeroTrail } from "../powers/trail";
import { powerTone, type PowerTone } from "../powers/tone";
import type { ParticleShape } from "../assets/procedural";
import { T, type SceneCtx, type ViewRect } from "./context";
import type { Fx } from "./fx";
import type { LightLayer } from "./lighting";
import type { Camera } from "./camera";
import { WALL_H } from "./terrain/top";

const RAISED = new Set<number>([Tile.Solid, Tile.Breakable, Tile.Low]);
const SUNK = new Set<number>([Tile.Pit, Tile.Water]);
const MOTE: Record<string, ParticleShape> = { gravity_flip: "dot", time_stop: "dot", recall: "dot", world_swap: "square", size_shift: "square", pour: "dot" };

interface Shown {
  cell: PhaseCell;
  solid: Sprite[];
  ghost: Sprite[];
  k: number;
}

interface Place {
  mark: SiteMark;
  root: Container;
  glow: Container;
  posts: { sprite: Sprite; dead: Texture; x: number; y: number }[];
  motes: { s: Sprite; m: SiteMark["motes"][number] }[];
  tone: PowerTone;
  a: number;
}

interface Hero {
  x: number;
  y: number;
  h: number;
  tall: number;
  up: number;
  facing: number;
  sprite: Sprite;
  body: Container;
}

export interface PowerScene2 {
  hero: Hero | null;
  passed: readonly string[];
  time: number;
  dt: number;
  view: ViewRect;
}

export class PowerLayer2 {
  readonly under = new Container();
  readonly over = new Container();
  readonly add = new Container();
  readonly sorted: Container[] = [];
  private cells: Shown[] = [];
  private places: Place[] = [];
  private halo = new Graphics();
  private front = new Graphics();
  private thread = new Graphics();
  private guard = new Graphics();
  private echo = new Sprite();
  private after: { s: Sprite; t: number }[] = [];
  private spans = new Map<number, { s: Sprite; look: string }>();
  private sources = new Map<number, { s: Sprite; ring: Graphics }>();
  private spanRoot = new Container();
  private sunk = new Container();
  private postRoot = new Container();
  private trail = new HeroTrail();
  private pose: MotePose = { dx: 0, dy: 0, a: 1, k: 1 };
  private tone: PowerTone;
  private toneKey = "";

  constructor(private ctx: SceneCtx, private area: Area, private tones: Tones, private tiles: ArrayLike<number>, private mood: PowerMood) {
    this.tone = powerTone(mood.view ?? { power: ctx.spec.signature?.power ?? "recall", ...(ctx.spec.signature?.substance ? { substance: ctx.spec.signature.substance } : {}) }, tones);
    this.add.blendMode = "add";
    this.halo.blendMode = "normal";
    this.under.addChild(this.postRoot);
    this.buildPlaces();
    this.under.addChild(this.sunk, this.spanRoot, this.front);
    this.over.addChild(this.thread, this.echo, this.halo, this.guard);
    this.echo.visible = false;
    this.buildCells();
  }

  private art(key: string, make: () => HTMLCanvasElement): Texture {
    const t = this.tones;
    return this.ctx.lib.canvasTexture(`pow:${t.family}:${t.ground}:${t.dark}:${t.accent}:${t.second}:${key}`, make);
  }

  private buildPlaces(): void {
    const { area, tones } = this, side = area.view === "side";
    for (const mark of areaMarks(area, this.tiles)) {
      const { site } = mark, tone = powerTone(site, tones);
      const id = `${site.power}:${site.substance ?? ""}`;
      const root = new Container(), glow = new Container(), g = new Graphics();
      root.addChild(g);
      const f = tones.family, main = hex(tone.main), light = hex(tone.light), lw = f === "ink" ? 0.1 : 0.075;
      const column = this.art(`column:${tone.main}`, () => columnCanvas());
      for (const s of mark.strips) {
        const x = s.x0 * T, w = (s.x1 - s.x0) * T;
        if (side) {
          const y = s.up === 1 ? s.y : s.y - 0.17;
          g.rect(x, y * T, w, 0.17 * T).fill({ color: hex(tones.dark), alpha: f === "minimal" ? 0.25 : 0.75 });
          g.rect(x, (y + 0.05) * T, w, lw * T).fill(main);
          for (let q = s.x0 + 0.5; q < s.x1; q += 1) g.rect((q - 0.06) * T, (y + 0.03) * T, 0.12 * T, (lw + 0.04) * T).fill(light);
        } else g.rect(x + 0.35 * T, (s.y - 0.06) * T, w - 0.7 * T, 0.12 * T).fill({ color: main, alpha: 0.9 });
        const c = new Sprite(column);
        c.tint = main;
        c.anchor.set(0, 1);
        c.position.set(x, s.y * T);
        c.width = w;
        c.height = (side ? 2.1 : 0.9) * T * s.up;
        c.alpha = side ? 1 : 0.5;
        glow.addChild(c);
      }
      const carved = this.art(`carved:${id}`, () => carvedArt(tones, tone, site.power, site.substance));
      for (const p of mark.carved) {
        const c = new Sprite(carved);
        c.anchor.set(0.5);
        c.position.set(p.x * T, p.y * T);
        c.scale.set(((side ? 1.05 : 1.5) * T) / 96, ((side ? 1.05 : 1.15) * T) / 96);
        c.alpha = 0.9;
        root.addChild(c);
      }
      const lit = this.art(`post:${id}:1`, () => postArt(tones, tone, site.power, site.substance, true)), dead = this.art(`post:${id}:0`, () => postArt(tones, tone, site.power, site.substance, false));
      const posts = mark.posts.map((p) => {
        const s = new Sprite(lit);
        s.anchor.set(0.5, 1);
        s.scale.set((POST.tiles * T) / POST.h);
        s.position.set(p.x * T, (p.y + 0.04) * T);
        if (side) this.postRoot.addChild(s);
        else {
          s.zIndex = p.y * T;
          this.sorted.push(s);
        }
        return { sprite: s, dead, x: p.x, y: p.y };
      });
      const tex = this.ctx.tex.particle[MOTE[site.power] ?? "dot"];
      const motes = mark.motes.slice(0, this.ctx.quality === "low" ? 16 : 60).map((m) => {
        const s = new Sprite(tex);
        s.anchor.set(0.5);
        s.tint = m.s > 0.5 ? light : main;
        glow.addChild(s);
        return { s, m };
      });
      this.under.addChild(root);
      this.add.addChild(glow);
      this.places.push({ mark, root, glow, posts, motes, tone, a: 1 });
    }
  }

  private buildCells(): void {
    const { area, tones, tone } = this, side = area.view === "side";
    const list = phaseCells(area), by = new Map<string, PhaseCell>();
    for (const c of list) by.set(`${c.x},${c.y},${c.phase},${c.tile}`, c);
    const same = (c: PhaseCell, dx: number, dy: number) => (by.has(`${c.x + dx},${c.y + dy},${c.phase},${c.tile}`) ? 1 : 0);
    for (const cell of list) {
      if (cell.tile === Tile.Empty) continue;
      const mask = same(cell, 0, -1) | (same(cell, 1, 0) << 1) | (same(cell, 0, 1) << 2) | (same(cell, -1, 0) << 3);
      const raised = !side && RAISED.has(cell.tile), sunk = SUNK.has(cell.tile);
      const make = (ghost: boolean): Sprite[] => {
        const one = (h: number, m: number, dy: number, dim: number): Sprite => {
          const s = new Sprite(this.art(`cell:${tone.main}:${cell.tile}:${m}:${cell.phase}:${ghost}:${h}`, () => blockArt(tones, tone, { tile: cell.tile, mask: m, phase: cell.phase, ghost, h })));
          s.scale.set(T / CELL_PX);
          s.position.set(cell.x * T - (CELL_PAD * T) / CELL_PX, (cell.y + dy) * T - (CELL_PAD * T) / CELL_PX);
          s.tint = dim;
          return s;
        };
        if (!raised || ghost) return [one(1, mask, 0, 0xffffff)];
        return [one(1, mask, -WALL_H, 0xffffff), ...(mask & 4 ? [] : [one(WALL_H, mask | 1, 1 - WALL_H, 0x9a9aa4)])];
      };
      const solid = make(false), ghost = make(true);
      if (raised) {
        const row = new Container();
        row.zIndex = (cell.y + 1) * T;
        row.addChild(...solid);
        this.sorted.push(row);
      } else if (sunk) this.sunk.addChild(...solid);
      else this.under.addChild(...solid);
      this.under.addChild(...ghost);
      this.cells.push({ cell, solid, ghost, k: -1 });
    }
  }

  frame(state: SimState, q: PowerScene2, fx: Fx, lights: LightLayer, cam: Camera): void {
    const p = state.power, mood = this.mood, side = this.area.view === "side";
    if (p) {
      const key = `${p.power}:${p.substance ?? ""}`;
      if (key !== this.toneKey) {
        this.toneKey = key;
        this.tone = powerTone(p, this.tones);
      }
    }
    const hy = q.hero ? q.hero.y - (side ? q.hero.h / 2 : 0.3) : 0;
    this.drawCells(p?.on ?? false, q);
    this.drawPlaces(q, lights, cam);
    this.drawObjects(state.entities, q, lights, cam);
    this.drawFront(p?.front, q, fx);
    this.drawGuard(p?.duel, q.time);
    this.trail.step(q.hero ? { x: q.hero.x, y: q.hero.y } : null, state.areaId, q.dt);
    this.drawRecall(p?.power === "recall" ? p.mark : undefined, q);
    this.halo.clear();
    if (q.hero && p && mood.halo.alpha > 0.02) this.drawHalo(q.hero, side, q.time, p.limit);
    if (q.hero && mood.level > 0.02) lights.add(cam, q.hero.x, hy, 2.8, hex(this.tone.main), 0.42 * mood.level, 0, 0.8);
  }

  private drawCells(on: boolean, q: PowerScene2): void {
    const now = on ? 2 : 1, hero = q.hero, reach = this.mood.wave * 14;
    for (const s of this.cells) {
      const gone = !!s.cell.site && q.passed.includes(s.cell.site);
      const want = gone ? 0 : s.cell.phase === now ? 1 : 0;
      const near = !hero || Math.hypot(s.cell.x + 0.5 - hero.x, s.cell.y + 0.5 - hero.y) < reach + 1.5;
      const k = s.k < 0 ? want : near ? s.k + (want - s.k) * Math.min(1, q.dt * 22) : s.k;
      s.k = Math.abs(k - want) < 0.01 ? want : k;
      for (const a of s.solid) (a.alpha = s.k), (a.visible = s.k > 0.01);
      const wave = 0.8 + 0.2 * Math.sin(q.time * 1.8 + s.cell.x * 0.5 + s.cell.y * 0.7);
      for (const a of s.ghost) (a.alpha = gone ? 0 : (1 - s.k) * wave), (a.visible = a.alpha > 0.01);
    }
  }

  private drawPlaces(q: PowerScene2, lights: LightLayer, cam: Camera): void {
    const v = q.view, still = 1 - this.mood.still, side = this.area.view === "side";
    for (const p of this.places) {
      const { rect } = p.mark.site;
      const vis = rect.x < v.x1 + 2 && rect.x + rect.w > v.x0 - 2 && rect.y < v.y1 + 4 && rect.y + rect.h > v.y0 - 4;
      p.root.visible = p.glow.visible = vis;
      const done = q.passed.includes(p.mark.key);
      p.a += ((done ? 0 : 1) - p.a) * Math.min(1, q.dt * 2.5);
      if (done) for (const post of p.posts) if (post.sprite.texture !== post.dead) post.sprite.texture = post.dead;
      if (!vis) continue;
      const breathe = 0.78 + 0.22 * Math.sin(q.time * 1.7 * (0.3 + 0.7 * still));
      p.root.alpha = 0.22 + 0.78 * p.a;
      p.glow.alpha = p.a * breathe;
      if (p.a > 0.05) for (const post of p.posts) lights.add(cam, post.x, post.y - (side ? 1.5 : 0.6), side ? 3.6 : 2.6, hex(p.tone.main), (side ? 0.85 : 0.4) * p.a, 0, side ? 1 : 0.45);
      for (const { s, m } of p.motes) {
        const o = motePose(p.mark.power, m.h, m.s, q.time, this.pose);
        s.position.set((m.x + o.dx) * T, (m.y + o.dy) * T);
        s.alpha = o.a * 0.85;
        s.width = s.height = (0.1 + m.s * 0.1) * o.k * T;
      }
    }
  }

  private drawObjects(list: readonly EntityView[], q: PowerScene2, lights: LightLayer, cam: Camera): void {
    for (const s of this.spans.values()) s.s.visible = false;
    for (const s of this.sources.values()) s.s.visible = s.ring.visible = false;
    const side = this.area.view === "side";
    for (const e of list) {
      if (e.kind !== "object") continue;
      if (e.variant === "span") this.span(e, side, q.time);
      else if (e.variant === "power_source") this.source(e, side, q, lights, cam);
    }
  }

  private span(e: EntityView, side: boolean, time: number): void {
    const look = (["on", "tell", "spawn", "off"].includes(e.anim) ? e.anim : "off") as SpanLook;
    let s = this.spans.get(e.id);
    if (!s) {
      this.spans.set(e.id, (s = { s: new Sprite(), look: "" }));
      this.spanRoot.addChild(s.s);
    }
    if (s.look !== look) {
      s.look = look;
      s.s.texture = this.art(`span:${this.tone.main}:${e.w}:${e.h}:${look}`, () => spanArt(this.tones, this.tone, e.w, e.h, look));
    }
    s.s.visible = true;
    s.s.width = e.w * T;
    s.s.height = e.h * T;
    s.s.position.set((e.x - e.w / 2) * T, (side ? e.y - e.h : e.y - e.h / 2) * T);
    s.s.alpha = look === "tell" ? 0.72 + 0.28 * Math.sin(time * 14) : look === "spawn" ? 0.6 + 0.4 * Math.sin(time * 9) : 1;
  }

  private source(e: EntityView, side: boolean, q: PowerScene2, lights: LightLayer, cam: Camera): void {
    let s = this.sources.get(e.id);
    if (!s) {
      const p = this.mood.view;
      const spr = new Sprite(this.art(`source:${p?.power}:${p?.substance ?? ""}`, () => sourceArt(this.tones, this.tone, p?.power ?? "recall", p?.substance)));
      spr.anchor.set(0.5, 0.98);
      spr.scale.set((1.9 * T) / 128);
      spr.position.set(e.x * T, e.y * T);
      const ring = new Graphics();
      const n = 40;
      for (let i = 0; i < n; i += 2) ring.arc(0, 0, 5 * T, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2).stroke({ width: 5, color: hex(this.tone.main), alpha: 0.55 }).beginPath();
      ring.position.set(e.x * T, (side ? e.y - 0.5 : e.y) * T);
      this.sources.set(e.id, (s = { s: spr, ring }));
      this.under.addChild(ring, spr);
    }
    s.s.visible = s.ring.visible = true;
    s.ring.rotation = q.time * 0.12 * (1 - this.mood.still);
    s.ring.alpha = 0.6 + 0.3 * Math.sin(q.time * 2);
    lights.add(cam, e.x, e.y - 1, 5, hex(this.tone.main), 0.8, 0, 1);
  }

  private frontT = 0;
  private drawFront(f: NonNullable<SimState["power"]>["front"], q: PowerScene2, fx: Fx): void {
    const g = this.front;
    g.clear();
    if (!f) return;
    const v = q.view, dark = hex(this.tones.dark), glow = hex(this.tones.accent), x = f.axis === "x";
    const lo = (x ? v.y0 : v.x0) - 2, hi = (x ? v.y1 : v.x1) + 2, back = (x ? (f.toward > 0 ? v.x0 : v.x1) : f.toward > 0 ? v.y0 : v.y1) - f.toward * 6;
    if ((f.at - back) * f.toward <= 0) return;
    for (const [off, color, alpha] of [[0.55, glow, 0.4], [0.18, glow, 0.95], [0, dark, 1]] as const) {
      const pts: number[] = [];
      for (let a = lo; a <= hi; a += 0.5) {
        const jag = noise1(a * 1.3 + q.time * 1.2, 3) * 0.55 + noise1(a * 3.1 - q.time * 2, 9) * 0.22;
        const edge = f.at + (off + jag) * f.toward;
        pts.push(...(x ? [edge * T, a * T] : [a * T, edge * T]));
      }
      pts.push(...(x ? [back * T, hi * T, back * T, lo * T] : [hi * T, back * T, lo * T, back * T]));
      g.poly(pts).fill({ color, alpha });
    }
    this.frontT -= q.dt;
    if (this.frontT > 0) return;
    this.frontT = 0.08;
    const a = lo + 2 + Math.random() * (hi - lo - 4);
    fx.debris(x ? f.at + 0.4 * f.toward : a, x ? a : f.at + 0.4 * f.toward, this.ctx.look.ground, 2);
  }

  private drawGuard(d: NonNullable<SimState["power"]>["duel"], time: number): void {
    const g = this.guard;
    g.clear();
    if (!d) return;
    const y = (d.y - (this.area.view === "side" ? 0.8 : 0.4)) * T, x = d.x * T, r = 1.35 * T, main = hex(this.tone.main), light = hex(this.tone.light);
    const n = Math.max(1, d.maxHp), gap = d.open ? 0.34 : 0.1, spin = d.open ? 0 : time * 0.5;
    for (let i = 0; i < n; i++) {
      const a0 = spin - Math.PI / 2 + (i / n) * Math.PI * 2 + gap / 2, a1 = spin - Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 - gap / 2;
      const left = i < d.hp;
      g.beginPath().arc(x, y, r, a0, a1).stroke({ width: d.open ? 5 : 10, color: left ? (d.open ? light : main) : hex(this.tones.dark), alpha: left ? (d.open ? 0.55 : 0.95) : 0.5, cap: "butt" });
    }
    if (d.open) {
      const k = 0.5 + 0.5 * Math.sin(time * 9);
      g.beginPath().arc(x, y, r * (0.62 - 0.08 * k), 0, Math.PI * 2).stroke({ width: 4, color: hex(this.tones.accent), alpha: 0.65 + 0.3 * k });
    }
  }

  private drawRecall(mark: { x: number; y: number } | undefined, q: PowerScene2): void {
    const g = this.thread, hero = q.hero;
    g.clear();
    for (let i = this.after.length - 1; i >= 0; i--) {
      const a = this.after[i]!;
      a.t += q.dt;
      a.s.alpha = Math.max(0, 0.5 * (1 - a.t / 0.5));
      if (a.t >= 0.5) {
        a.s.destroy();
        this.after.splice(i, 1);
      }
    }
    this.echo.visible = false;
    if (!hero || !mark) return;
    const lift = this.area.view === "side" ? hero.h * 0.5 : 0.35;
    if (this.mood.fired === "recall") for (const p of this.trail.every(this.trail.last(mark), 7)) this.after.push({ s: this.copy(hero, p.x, p.y, 0.5), t: 0 });
    if (Math.hypot(mark.x - hero.x, mark.y - hero.y) < 0.35) return;
    const path = this.trail.back(mark), main = hex(this.tone.main), flow = (q.time * 1.6) % 0.6;
    let run = flow;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!, b = path[i]!, L = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = 0.6 - run; d < L; d += 0.6) g.circle((a.x + ((b.x - a.x) * d) / L) * T, (a.y - lift + ((b.y - a.y) * d) / L) * T, 0.06 * T).fill({ color: main, alpha: 0.75 });
      run = (run + L) % 0.6;
    }
    const ready = this.mood.halo.usable, k = ready ? 0.62 + 0.12 * Math.sin(q.time * 3) : 0.25;
    this.dress(this.echo, hero, mark.x, mark.y);
    this.echo.tint = hex(this.tone.light);
    this.echo.alpha = k;
    this.echo.visible = true;
    g.ellipse(mark.x * T, mark.y * T, 0.62 * T, 0.18 * T).stroke({ width: 5, color: main, alpha: ready ? 0.95 : 0.4 });
  }

  private dress(s: Sprite, hero: Hero, x: number, y: number): void {
    s.texture = hero.sprite.texture;
    s.anchor.copyFrom(hero.sprite.anchor);
    s.scale.set(hero.body.scale.x * hero.sprite.scale.x, hero.body.scale.y * hero.sprite.scale.y);
    s.position.set(x * T + hero.body.x, y * T + hero.body.y);
    s.rotation = hero.body.rotation;
  }

  private copy(hero: Hero, x: number, y: number, alpha: number): Sprite {
    const s = new Sprite();
    this.dress(s, hero, x, y);
    s.tint = hex(this.tone.main);
    s.alpha = alpha;
    this.over.addChildAt(s, 0);
    return s;
  }

  private drawHalo(hero: Hero, side: boolean, time: number, limit: string): void {
    const h = this.mood.halo, g = this.halo, jolt = h.jolt > 0 ? Math.sin(h.jolt * 70) * 0.09 * (h.jolt / MOOD.shakeFor) : 0;
    const main = hex(this.tone.main), light = hex(this.tone.light), dark = hex(this.tones.dark), dead = hex(this.tones.shade);
    const back = hero.facing < 0 ? 1 : -1, R = side ? hero.tall * 0.56 * T : 0.72 * T, w = h.on ? 7 : 5;
    const [from, len] = side ? [0.95, -1.9] : [-Math.PI / 2, Math.PI * 2];
    g.position.set((hero.x + jolt) * T, (side ? hero.y - hero.h / 2 - ((hero.tall - hero.h) / 2) * hero.up : hero.y) * T);
    g.scale.set(side ? back : 1, side ? hero.up : 0.5);
    g.alpha = h.alpha;
    const arc = (a: number, b: number, width: number, color: number, alpha: number, rr = R) => {
      const p = from + len * a, q = from + len * b;
      if (Math.abs(q - p) > 0.01) g.beginPath().arc(0, 0, rr, Math.min(p, q), Math.max(p, q)).stroke({ width, color, alpha, cap: "butt" });
    };
    if (limit !== "free") {
      const n = h.pips?.of ?? 1, gap = n > 1 ? 0.025 : 0;
      for (let i = 0; i < n; i++) {
        const a = i / n + gap, b = (i + 1) / n - gap, have = h.pips ? i < h.pips.n : true, to = h.pips ? b : a + (b - a) * h.fill;
        arc(a - 0.012, b + 0.012, w + 5, dark, 0.6);
        if (have) arc(a, to, w, h.usable || h.on ? (h.on ? light : main) : dead, h.on ? 0.98 : h.usable ? 0.85 : 0.75);
      }
      if (h.on && this.mood.warn > 0) arc(0, h.fill, w, hex(this.tones.accent), this.mood.warn * (0.5 + 0.5 * Math.sin(time * 9)));
    }
    if (h.jolt > 0 || (!h.usable && !h.on && limit !== "cooldown")) for (const a of [0.2, 0.48, 0.76]) arc(a, a + 0.05, w + 8, h.jolt > 0 ? light : dark, h.jolt > 0 ? 0.95 : 0.7);
    if (h.beat >= 0) g.beginPath().arc(0, 0, R * (1 + h.beat * 0.9), 0, Math.PI * 2).stroke({ width: 4, color: light, alpha: 0.25 + 0.65 * (1 - h.beat) });
  }

  destroy(): void {
    this.under.destroy({ children: true });
    this.over.destroy({ children: true });
    this.add.destroy({ children: true });
    for (const s of this.sorted) if (!s.destroyed) s.destroy({ children: true });
  }
}

function columnCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, "rgba(255,255,255,0)");
  gr.addColorStop(0.6, "rgba(255,255,255,0.14)");
  gr.addColorStop(1, "rgba(255,255,255,0.52)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  return c;
}
