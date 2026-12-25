import * as THREE from "three";
import { Stuff, Tile, type Area, type StuffView } from "@gen/spec";
import type { Tones } from "@gen/design";
import { hex, mix } from "../assets/color";
import { hash01, noise1 } from "../assets/hash";
import { arcArt, cellArt, chargedArt, cracksArt, emberArt, FLAME_FRAMES, flameArt, puddleArt, smokeArt, strip, STUFF_PAD, STUFF_PX } from "../powers/stuffArt";
import { newReading, readCell, smokeAlpha, type StuffLook, type StuffPlan } from "../powers/stuffPlan";
import { stuffTone, type StuffTone } from "../powers/stuffTone";
import { InstBag, SpriteBag } from "./bags";
import { col, LOW_H, WALL_H, WATER_Y, type Ctx3 } from "./context";
import type { Fx3 } from "./fx";
import type { Lighting } from "./lighting";

const FLAT = flipped(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
const BOX = flipped(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
const WET = 0x7c93b4;
const REACH = { x: 19, n: 16, s: 9 } as const;

export interface StuffScene3 {
  time: number;
  dt: number;
  calm: boolean;
  hero: { x: number; y: number };
}

export class StuffLayer3 {
  readonly group = new THREE.Group();
  private own: { dispose(): void }[] = [];
  private bags = new Map<string, InstBag>();
  private flames: SpriteBag;
  private smoke: SpriteBag;
  private embers: SpriteBag;
  private arcs: SpriteBag;
  private tufts: SpriteBag;
  private tone: StuffTone;
  private read = newReading();
  private spit = 0;
  private wires: { mat: THREE.MeshBasicMaterial; k: number }[] = [];
  private eyes: { k: number; pupil: THREE.Mesh; mat: THREE.MeshBasicMaterial; x: number; y: number; cells: readonly number[] }[] = [];

  constructor(private ctx: Ctx3, private area: Area, private tones: Tones, private plan: StuffPlan) {
    const t = tones, s = (this.tone = stuffTone(tones)), sh = ctx.shared, low = ctx.quality === "low";
    const all = Array.from({ length: FLAME_FRAMES * 3 }, (_, i) => i);
    this.flames = new SpriteBag(this.art("flames", () => strip(all.map((i) => flameArt(t, s, i % FLAME_FRAMES, Math.floor(i / FLAME_FRAMES))))), all.length, sh, 400, { foot: true, lean: 0.35, order: 7 });
    this.smoke = new SpriteBag(this.art("smokes", () => strip([0, 1, 2, 3].map((v) => smokeArt(t, s, v)))), 4, sh, low ? 200 : 500, { lean: 0.8, order: 9 });
    this.embers = new SpriteBag(this.art("ember", () => emberArt(s)), 1, sh, 300, { add: true, lean: 0.9, order: 6 });
    this.arcs = new SpriteBag(this.art("arcs", () => strip([0, 1, 2, 3, 4, 5].map((v) => arcArt(s, v)))), 6, sh, 500, { lean: 0.8, order: 8 });
    this.tufts = new SpriteBag(this.art("tufts", () => strip([0, 1, 2, 3, 4].map((v) => cellArt(t, s, { kind: Stuff.Brush, shape: "tuft", mask: 0, seed: v })))), 5, sh, 500, { foot: true, lean: 0.35, order: 1 });
    this.group.add(this.flames.mesh, this.smoke.mesh, this.embers.mesh, this.arcs.mesh, this.tufts.mesh);
    this.links();
  }

  private art(key: string, make: () => HTMLCanvasElement): THREE.Texture {
    const t = this.tones;
    return this.ctx.tex.canvas(`stf3:${t.family}:${t.ground}:${t.dark}:${t.accent}:${t.second}:${key}`, make);
  }

  private keep<D extends { dispose(): void }>(d: D): D {
    this.own.push(d);
    return d;
  }

  private bag(key: string, make: () => InstBag): InstBag {
    let b = this.bags.get(key);
    if (!b) {
      this.bags.set(key, (b = make()));
      b.begin();
      this.group.add(b.root);
    }
    return b;
  }

  private cellTex(l: Pick<StuffLook, "kind" | "shape" | "mask" | "seed">): THREE.Texture {
    return this.art(`${l.kind}:${l.shape}:${l.mask}:${l.seed}`, () => trimmed(cellArt(this.tones, this.tone, l)));
  }

  private block(l: StuffLook): InstBag {
    const flat = l.shape === "bars" || l.shape === "gate" ? 15 : l.mask;
    return this.bag(`b:${l.kind}:${l.shape}:${flat}:${l.seed}`, () => {
      const clear = l.kind === Stuff.Ice, glow = clear ? 0.35 : 0.1;
      const mat = (mask: number, shape = l.shape) => {
        const map = this.cellTex({ ...l, shape, mask });
        return this.keep(new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, ...(clear ? { transparent: true, opacity: 0.9 } : {}), ...(l.shape === "bars" ? { alphaTest: 0.4 } : {}) }));
      };
      const side = mat(l.shape === "bars" ? 0 : 2 | 8), top = l.shape === "bars" ? mat(15, "block") : mat(flat);
      return new InstBag(BOX, [side, side, top, top, side, side], true);
    });
  }

  private flat(key: string, tex: () => THREE.Texture, order: number, o: THREE.MeshLambertMaterialParameters & { add?: boolean } = {}): InstBag {
    return this.bag(`f:${key}`, () => {
      const { add, ...rest } = o;
      const base = { map: tex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - order, polygonOffsetUnits: -2 - order };
      const mat = add ? new THREE.MeshBasicMaterial({ ...base, blending: THREE.AdditiveBlending, fog: false }) : new THREE.MeshLambertMaterial({ ...base, ...rest });
      return new InstBag(FLAT, this.keep(mat), false, order);
    });
  }

  frame(v: StuffView, q: StuffScene3, fx: Fx3, lights: Lighting): void {
    const r = this.read, { plan, tone } = this, sprites = [this.flames, this.smoke, this.embers, this.arcs, this.tufts];
    const x0 = Math.max(0, Math.floor(q.hero.x - REACH.x)), x1 = Math.min(v.w - 1, Math.floor(q.hero.x + REACH.x)), y0 = Math.max(0, Math.floor(q.hero.y - REACH.n)), y1 = Math.min(v.h - 1, Math.floor(q.hero.y + REACH.s));
    for (const b of this.bags.values()) b.begin();
    for (const s of sprites) s.begin();
    const amb = lights.hemi.color, shade = Math.min(1, 0.3 + lights.hemi.intensity * 0.22 + lights.key.intensity * 0.16), lit = mix(0x000000, amb.getHex(), shade);
    const beat = q.calm ? Math.floor(q.time * 1.5) : Math.floor(q.time * 18), fire = hex(tone.fire), charge = hex(tone.charge);
    this.spit -= q.dt;
    const spit = this.spit <= 0;
    if (spit) this.spit = 0.1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * v.w + x;
      if (!v.kind[i] && !v.fire[i] && !v.charge[i] && !v.smoke[i] && !plan.gates.size && !v.hung.length) continue;
      readCell(v, i, r);
      const look = plan.look(v, i), h01 = hash01(x, y, 3), cx = x + 0.5, cy = y + 0.5;
      let tint = 0xffffff;
      if (r.wet) tint = mix(tint, WET, 0.75 * r.wet);
      if (r.catching) tint = mix(tint, 0x7a3a20, r.catching * 0.55);
      if (r.burning) tint = mix(tint, 0x2a1510, 0.72);
      if (r.heat) tint = mix(tint, hex(tone.heat), 0.75 * r.heat);
      const tile = v.tiles[i]!, h = !look?.raised || look.shape === "tuft" ? 0 : tile === Tile.Low ? LOW_H : WALL_H;
      if (look?.shape === "tuft") this.tufts.add(cx, 0, cy + 0.3, 1.18, 1.35 * (r.burning ? 0.55 + 0.45 * r.burning : 1), look.seed, h01 > 0.5, mix(0x000000, mix(tint, lit, 0.5), Math.max(0.35, shade)), 1, Math.sin(q.time * 1.5 + x + y) * 0.03);
      else if (look && h) this.block(look).add(cx, 0, cy, 1.004, h, 1.004, tint);
      else if (look) this.flat(`${look.kind}:${look.shape}:${look.mask}:${look.seed}`, () => this.cellTex(look), 1, look.kind === Stuff.Ice ? { emissive: col(tone.ice), emissiveIntensity: 0.18 } : {}).add(cx, look.kind === Stuff.Ice && plan.area.tiles[i] === Tile.Water ? -0.02 : 0.012, cy, 1, 1, 1, tint);
      if (r.thaw > 0.02) this.flat("cracks", () => this.art("cracks", () => trimmed(cracksArt(this.tones, tone))), 2).add(cx, h + 0.02, cy, 0.6 + 0.4 * r.thaw, 1, 0.6 + 0.4 * r.thaw, 0xffffff);
      if (plan.fluid(v, i) > 0) this.puddle(v, i, cx, cy, q.time, h01, lights);
      if (r.near || r.catching > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(q.time * (r.catching > 0 ? 8 + r.catching * 10 : 4) + h01 * 6);
        this.embers.add(cx, h * 0.6 + 0.25, cy, 1.9 + r.catching * 0.5, 1.9 + r.catching * 0.5, 0, false, 0xffffff, (r.catching > 0 ? 0.5 + 0.5 * r.catching : 0.24) * (q.calm ? 0.85 : 0.65 + 0.35 * pulse));
        if (r.catching > 0.12) this.flame(cx, cy, h * 0.5, 0.28 + r.catching * 0.4, h01, q.time);
        if (r.catching > 0 && spit && h01 > 0.4) fx.puff(cx, cy, h + 0.3, 0.3, 1.2, 0.9, 0x5a5452, 0.5);
      }
      if (r.burning > 0) {
        this.flame(cx, cy, h * 0.6, 0.75 + 0.5 * r.burning, h01, q.time);
        if ((x + y) % 2 === 0) lights.add({ x: cx, y: cy, h: h + 0.9, r: 4.5, color: fire, i: 1.3 * r.burning, prio: 4, flicker: 1 });
        if (spit && h01 > 0.8) fx.flame(cx, cy, h + 0.4, 0.2);
      }
      if (r.heat > 0.1 && (x + y) % 2 === 0) lights.add({ x: cx, y: cy + 0.6, h: 0.8, r: 2.4, color: hex(tone.heat), i: 0.8 * r.heat, prio: 2 });
      if (r.warning > 0 || r.live) {
        const on = r.live > 0, blink = on || q.calm || Math.floor(beat / 2) % 2 === 0;
        this.flat("charged", () => this.art("charged", () => chargedArt(tone)), 3, { add: true }).add(cx, h + 0.03, cy, 1, 1, 1, mix(0x000000, charge, on ? 0.8 : blink ? 0.25 + 0.45 * r.warning : 0.12));
        if (on || hash01(x, y, beat) < 0.3 + 0.4 * r.warning) for (let n = 0; n < (on ? 2 : 1); n++) this.arcs.add(cx, h + 0.25 + hash01(x, n, beat) * 0.3, cy, on ? 1.15 : 0.7, on ? 0.9 : 0.5, Math.floor(hash01(x + n, y, beat + 7) * 6), n === 1, 0xffffff, 1, (hash01(x, y + n, beat + 3) - 0.5) * 1.2);
        if (on && (x + y) % 3 === 0) lights.add({ x: cx, y: cy, h: h + 0.8, r: 3.5, color: charge, i: 1.2, prio: 3 });
      }
      const a = smokeAlpha(r.smoke);
      if (a > 0 && (a > 0.3 || (x + y) % 2 === 0)) {
        const size = 1.8 + Math.min(1, r.smoke / 160) * 0.9;
        this.smoke.add(cx + noise1(q.time * 0.3 + h01 * 30, 1) * 0.3, 0.85 + h01 * 0.4, cy + noise1(q.time * 0.35 + h01 * 50, 2) * 0.25, size, size, Math.floor(h01 * 4), false, mix(0x000000, 0xffffff, Math.max(0.45, shade)), a * 0.85, (h01 - 0.5) * 0.7 + Math.sin(q.time * 0.25 + h01 * 12) * 0.2);
      }
    }
    for (const b of this.bags.values()) b.end();
    for (const s of sprites) s.end();
    this.showLinks(v, q);
  }

  private flame(x: number, y: number, h: number, k: number, h01: number, time: number): void {
    const frame = (Math.floor(time * 12 + h01 * 8) % FLAME_FRAMES) + Math.floor(h01 * 3) * FLAME_FRAMES;
    this.flames.add(x, h, y + 0.2, 1.2 * (0.7 + 0.3 * k), 1.5 * k, frame, h01 > 0.5, 0xffffff, 1);
  }

  private puddle(v: StuffView, i: number, x: number, y: number, time: number, h01: number, lights: Lighting): void {
    const kind = v.kind[i]!, w = v.w, same = (j: number, ok: boolean) => (ok && v.kind[j] === kind && v.amount[j]! > 0 ? 1 : 0), cx = i % w;
    const mask = same(i - w, i >= w) | (same(i + 1, cx < w - 1) << 1) | (same(i + w, i + w < w * v.h) << 2) | (same(i - 1, cx > 0) << 3), oil = kind === Stuff.Oil;
    const deep = v.tiles[i] === Tile.Water, k = mask ? 1 : 0.6 + 0.4 * Math.min(1, v.amount[i]! / 3);
    this.flat(`puddle:${oil}:${mask}`, () => this.art(`puddle:${oil}:${mask}`, () => puddleArt(this.tones, this.tone, oil, mask)), 2, { emissive: col(oil ? this.tone.oilSheen : this.tone.water), emissiveIntensity: oil ? 0.05 : 0.14 }).add(x, (deep ? WATER_Y : 0) + 0.018 + Math.sin(time + h01 * 6) * 0.002, y, k, 1, k, 0xffffff);
    void lights;
  }

  private links(): void {
    const t = this.tones, w = this.area.w, dark = this.keep(new THREE.MeshLambertMaterial({ color: col(t.dark) })), at = (c: number) => [(c % w) + 0.5, Math.floor(c / w) + 0.5] as const;
    const bar = (mat: THREE.Material, ax: number, ay: number, bx: number, by: number, wide: number, h: number) => {
      const m = new THREE.Mesh(BOX, mat);
      m.position.set((ax + bx) / 2, 0.01, (ay + by) / 2);
      m.scale.set(Math.abs(bx - ax) + wide, h, Math.abs(by - ay) + wide);
      this.group.add(m);
      return m;
    };
    this.plan.links.forEach((l, k) => {
      if (l.kind === "wire" && l.from.length && l.cells.length) {
        const [ax, ay] = at(l.from[0]!), [bx, by] = at(l.cells[Math.floor(l.cells.length / 2)]!), mat = this.keep(new THREE.MeshBasicMaterial({ color: col(this.tone.metal) }));
        for (const [m, wide, h] of [[dark, 0.2, 0.05], [mat, 0.09, 0.08]] as const) bar(m, ax, ay, bx, ay, wide, h), bar(m, bx, ay, bx, by, wide, h);
        this.wires.push({ mat, k });
      } else if (l.kind === "latch") {
        const mat = this.keep(new THREE.MeshLambertMaterial({ color: col(this.tone.timberLight) }));
        for (const c of l.from) {
          const [ax, ay] = at(c), [bx, by] = at(l.cells[0]!);
          bar(mat, ax, ay, bx, ay, 0.1, 0.12);
          bar(mat, bx, ay, bx, by, 0.1, 0.12);
        }
      } else if (l.kind === "watch") for (const c of l.from) {
        const [x, y] = at(c), post = bar(dark, x, y, x, y, 0.5, 1.5), mat = this.keep(new THREE.MeshBasicMaterial({ color: col(t.light) })), pupil = new THREE.Mesh(this.keep(new THREE.SphereGeometry(0.24, 12, 10)), mat);
        post.castShadow = true;
        pupil.position.set(x, 1.65, y);
        this.group.add(pupil);
        this.eyes.push({ k, pupil, mat, x, y, cells: l.cells });
      } else if (l.kind === "flame" || l.kind === "spark" || l.kind === "spring") for (const c of l.cells) {
        const [x, y] = at(c);
        bar(dark, x, y, x, y, 0.8, 0.1);
      }
    });
  }

  private showLinks(v: StuffView, q: StuffScene3): void {
    for (const { mat, k } of this.wires) mat.color.copy(col(v.wires[k] ? this.tone.charge : this.tone.metal));
    for (const e of this.eyes) {
      const seen = e.cells.some((c) => v.tiles[c] === Tile.Solid), a = Math.atan2(q.hero.y - e.y, q.hero.x - e.x);
      e.mat.color.copy(col(seen ? this.tones.accent : this.tones.light));
      e.pupil.position.set(e.x + Math.cos(a) * 0.2, 1.65, e.y + Math.sin(a) * 0.2);
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const b of this.bags.values()) b.dispose();
    for (const s of [this.flames, this.smoke, this.embers, this.arcs, this.tufts]) s.dispose();
    for (const d of this.own) d.dispose();
  }
}

function trimmed(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = STUFF_PX;
  c.getContext("2d")!.drawImage(src, -STUFF_PAD, -STUFF_PAD);
  return c;
}

function flipped(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return g;
}
