import * as THREE from "three";
import { Tile, type Area, type EntityView, type SimState } from "@gen/spec";
import type { Tones } from "@gen/design";
import { blockArt, carvedArt, sourceArt, spanArt, type SpanLook } from "../powers/art";
import { phaseCells, type PhaseCell } from "../powers/live";
import { motePose, areaMarks, type MotePose, type SiteMark } from "../powers/marks";
import type { PowerMood } from "../powers/mood";
import { HeroTrail } from "../powers/trail";
import { powerTone, type PowerTone } from "../powers/tone";
import { sink } from "@gen/design";
import { Arc3 } from "./arcs";
import { col, LOW_H, WALL_H, type Ctx3 } from "./context";
import type { Entities3, Shadow3 } from "./entities";
import type { Fx3 } from "./fx";
import type { Lighting } from "./lighting";
import type { TerrainBuild } from "./terrain";

const FLAT = upright(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
const BOX = upright(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
const STAND = upright(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
const HEIGHT: Partial<Record<number, number>> = { [Tile.Solid]: WALL_H, [Tile.Breakable]: WALL_H, [Tile.Low]: LOW_H };
const SHUT = new Set<number>([Tile.Pit, Tile.Water]);

interface Block {
  cell: PhaseCell;
  body: THREE.Mesh | null;
  ghost: THREE.Mesh;
  k: number;
  open: boolean;
}

interface Place {
  mark: SiteMark;
  root: THREE.Group;
  glows: THREE.MeshBasicMaterial[];
  lamps: THREE.MeshBasicMaterial[];
  points: THREE.Points;
  tone: PowerTone;
  a: number;
}

export interface PowerScene3 {
  passed: readonly string[];
  time: number;
  dt: number;
  hero: { x: number; y: number; foot: number } | null;
  entities: Entities3;
  playerId: number;
}

export class PowerLayer3 {
  readonly group = new THREE.Group();
  private own: { dispose(): void }[] = [];
  private blocks: Block[] = [];
  private places: Place[] = [];
  private halo = new Arc3(4);
  private guard = new Arc3(5);
  private markRing = new Arc3(4);
  private path: THREE.Points;
  private front: THREE.Mesh | null = null;
  private frontMat: THREE.ShaderMaterial | null = null;
  private spans = new Map<number, { mesh: THREE.Mesh; tops: Map<string, THREE.Material[]> }>();
  private sources = new Map<number, { root: THREE.Group; ring: Arc3; gem: THREE.Mesh }>();
  private trail = new HeroTrail();
  private echo: Shadow3 | null = null;
  private after: { s: Shadow3; t: number }[] = [];
  private pose: MotePose = { dx: 0, dy: 0, a: 1, k: 1 };
  private tone: PowerTone;
  private toneKey = "";
  private main = new THREE.Color();
  private light = new THREE.Color();
  private dark: THREE.Color;
  private dead: THREE.Color;
  private accent: THREE.Color;

  constructor(private ctx: Ctx3, private area: Area, private tones: Tones, private mood: PowerMood, private terrain: TerrainBuild) {
    const sig = ctx.spec.signature;
    this.tone = powerTone(mood.view ?? { power: sig?.power ?? "recall", ...(sig?.substance ? { substance: sig.substance } : {}) }, tones);
    this.main.copy(col(this.tone.main));
    this.light.copy(col(this.tone.light));
    this.dark = col(sink(tones.dark, 0.3));
    this.dead = col(tones.shade);
    this.accent = col(tones.accent);
    this.path = this.dots(200, 0.16, this.tone.main);
    this.path.renderOrder = 4;
    this.group.add(this.halo.mesh, this.guard.mesh, this.markRing.mesh, this.path);
    this.halo.mesh.visible = this.guard.mesh.visible = this.markRing.mesh.visible = this.path.visible = false;
    for (const m of areaMarks(area, ctx.area.tiles)) this.place(m);
    this.cells();
  }

  private keep<D extends { dispose(): void }>(d: D): D {
    this.own.push(d);
    return d;
  }

  private art(key: string, make: () => HTMLCanvasElement): THREE.Texture {
    const t = this.tones;
    return this.ctx.tex.canvas(`pow:${t.family}:${t.ground}:${t.dark}:${t.accent}:${t.second}:${key}`, make);
  }

  private dots(n: number, size: number, color: string): THREE.Points {
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = this.keep(new THREE.PointsMaterial({ size, map: this.art("dot", dotCanvas), color: col(color), transparent: true, depthWrite: false, fog: false, opacity: 0.9 }));
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  private place(mark: SiteMark): void {
    const { tones } = this, site = mark.site, tone = powerTone(site, tones), id = `${site.power}:${site.substance ?? ""}`;
    const root = new THREE.Group(), glows: THREE.MeshBasicMaterial[] = [], lamps: THREE.MeshBasicMaterial[] = [];
    const flat = this.keep(new THREE.MeshBasicMaterial({ color: col(tone.main), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const carved = this.keep(new THREE.MeshBasicMaterial({ map: this.art(`carved:${id}`, () => carvedArt(tones, tone, site.power, site.substance)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    const veil = this.keep(new THREE.MeshBasicMaterial({ map: this.art("veil", veilCanvas), color: col(tone.main), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    glows.push(flat, carved);
    const plane = (m: THREE.Material, x: number, y: number, w: number, h: number) => {
      const p = new THREE.Mesh(FLAT, m);
      p.position.set(x, 0.02, y);
      p.scale.set(w, 1, h);
      p.renderOrder = 2;
      root.add(p);
      return p;
    };
    for (const s of mark.strips) {
      plane(flat, (s.x0 + s.x1) / 2, s.y, s.x1 - s.x0 - 0.7, 0.13);
      const v = new THREE.Mesh(STAND, veil);
      v.position.set((s.x0 + s.x1) / 2, 0, s.y);
      v.scale.set(s.x1 - s.x0 - 0.7, 1.5, 1);
      v.renderOrder = 5;
      root.add(v);
    }
    for (const c of mark.carved) plane(carved, c.x, c.y, 1.7, 1.7);
    const stone = this.keep(new THREE.MeshLambertMaterial({ color: col(tones.family === "minimal" ? tones.shade : tones.dark).lerp(col(tones.ground), tones.family === "ink" ? 0.1 : 0.35) }));
    const face = this.keep(new THREE.MeshBasicMaterial({ map: this.art(`carved:${id}`, () => carvedArt(tones, tone, site.power, site.substance)), color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
    const cap = this.keep(new THREE.MeshBasicMaterial({ color: col(tone.light), fog: false }));
    lamps.push(face, cap);
    for (const p of mark.posts) {
      const body = new THREE.Mesh(BOX, stone);
      body.position.set(p.x, 0, p.y - 0.2);
      body.scale.set(0.52, 1.75, 0.4);
      body.castShadow = body.receiveShadow = true;
      const lid = new THREE.Mesh(BOX, cap);
      lid.position.set(p.x, 1.75, p.y - 0.2);
      lid.scale.set(0.4, 0.09, 0.28);
      const sign = new THREE.Mesh(STAND, face);
      sign.position.set(p.x, 1.05, p.y + 0.012);
      sign.scale.set(0.5, 0.5, 1);
      root.add(body, lid, sign);
    }
    const list = mark.motes.slice(0, this.ctx.quality === "low" ? 24 : 80);
    const points = this.dots(Math.max(1, list.length), 0.13, tone.light);
    points.visible = list.length > 0;
    mark.motes = list;
    root.add(points);
    this.group.add(root);
    this.places.push({ mark, root, glows, lamps: [...lamps, veil], points, tone, a: 1 });
  }

  private cells(): void {
    const list = phaseCells(this.area), by = new Set(list.map((c) => `${c.x},${c.y},${c.phase},${c.tile}`)), { tones, tone } = this;
    const same = (c: PhaseCell, dx: number, dy: number) => (by.has(`${c.x + dx},${c.y + dy},${c.phase},${c.tile}`) ? 1 : 0);
    const mats = new Map<string, THREE.Material>();
    const mat = (key: string, make: () => THREE.Material) => {
      let m = mats.get(key);
      if (!m) mats.set(key, (m = this.keep(make())));
      return m;
    };
    for (const cell of list) {
      if (cell.tile === Tile.Empty) continue;
      const mask = same(cell, 0, -1) | (same(cell, 1, 0) << 1) | (same(cell, 0, 1) << 2) | (same(cell, -1, 0) << 3);
      const h = HEIGHT[cell.tile] ?? 0, sunk = SHUT.has(cell.tile);
      const tex = (m: number, ghost: boolean) => this.art(`cell3:${tone.main}:${cell.tile}:${m}:${cell.phase}:${ghost}`, () => trimmed(blockArt(tones, tone, { tile: cell.tile === Tile.Hazard ? Tile.Solid : cell.tile, mask: m, phase: cell.phase, ghost })));
      let body: THREE.Mesh | null = null;
      if (h) {
        const top = mat(`t:${cell.tile}:${mask}:${cell.phase}`, () => new THREE.MeshLambertMaterial({ map: tex(mask, false), emissive: 0xffffff, emissiveMap: tex(mask, false), emissiveIntensity: 0.28 }));
        const wall = mat(`w:${cell.tile}:${cell.phase}`, () => new THREE.MeshLambertMaterial({ map: tex(mask | 2 | 8, false), emissive: 0xffffff, emissiveMap: tex(mask | 2 | 8, false), emissiveIntensity: 0.22 }));
        body = new THREE.Mesh(BOX, [wall, wall, top, top, wall, wall]);
        body.castShadow = body.receiveShadow = true;
      } else if (!sunk) {
        body = new THREE.Mesh(this.thorns(cell), mat(`s:${cell.phase}`, () => new THREE.MeshLambertMaterial({ color: col(cell.phase === 2 ? tone.other : tone.main), emissive: col(cell.phase === 2 ? tone.other : tone.main), emissiveIntensity: 0.35, flatShading: true })));
        body.castShadow = true;
      }
      if (body) {
        body.position.set(cell.x + 0.5, 0, cell.y + 0.5);
        this.group.add(body);
      }
      const ghost = new THREE.Mesh(FLAT, mat(`g:${cell.tile}:${mask}:${cell.phase}`, () => new THREE.MeshBasicMaterial({ map: tex(mask, true), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
      ghost.position.set(cell.x + 0.5, 0.025, cell.y + 0.5);
      ghost.renderOrder = 2;
      this.group.add(ghost);
      this.blocks.push({ cell, body, ghost, k: -1, open: false });
    }
  }

  private thorns(c: PhaseCell): THREE.BufferGeometry {
    const pos: number[] = [];
    for (let i = 0; i < 9; i++) {
      const x = -0.33 + (i % 3) * 0.33, z = -0.33 + Math.floor(i / 3) * 0.33, r = 0.13, h = 0.42 + ((c.x * 7 + c.y * 13 + i * 5) % 7) * 0.035;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, b = a + Math.PI / 2;
        pos.push(x + Math.cos(b) * r, 0, z + Math.sin(b) * r, x + Math.cos(a) * r, 0, z + Math.sin(a) * r, x, h, z);
      }
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }

  frame(state: SimState, q: PowerScene3, fx: Fx3, lighting: Lighting): void {
    const p = state.power, m = this.mood;
    if (p) {
      const key = `${p.power}:${p.substance ?? ""}`;
      if (key !== this.toneKey) {
        this.toneKey = key;
        this.tone = powerTone(p, this.tones);
        this.main.copy(col(this.tone.main));
        this.light.copy(col(this.tone.light));
        (this.path.material as THREE.PointsMaterial).color.copy(this.main);
      }
    }
    this.drawCells(p?.on ?? false, q);
    this.drawPlaces(q, lighting);
    this.drawObjects(state.entities, q, lighting);
    this.drawFront(p?.front, q, fx);
    this.drawGuard(p?.duel, q.time);
    this.trail.step(q.hero ? { x: q.hero.x, y: q.hero.y } : null, state.areaId, q.dt);
    this.drawRecall(p?.power === "recall" ? p.mark : undefined, q);
    const h = m.halo, jolt = h.jolt > 0 ? Math.sin(h.jolt * 70) * 0.09 : 0;
    if (q.hero && p && h.alpha > 0.02 && p.limit !== "free") {
      const warn = h.on && m.warn > 0 && Math.sin(q.time * 9) > 0 ? this.accent : null;
      this.halo.set(q.hero.x + jolt, q.hero.foot + 0.05, q.hero.y, 0.78, {
        fill: h.fill, alpha: h.alpha, main: warn ?? (h.usable || h.on ? (h.on ? this.light : this.main) : this.dead), dark: this.dark, pips: h.pips, wide: h.on ? 0.075 : 0.055, jolt: h.jolt > 0 ? 1 : 0, beat: h.beat,
      });
    } else this.halo.mesh.visible = false;
    if (q.hero && m.level > 0.02) lighting.add({ x: q.hero.x, y: q.hero.y, h: 1.4, r: 4, color: this.main.getHex(), i: 0.9 * m.level, prio: 6 });
  }

  private drawCells(on: boolean, q: PowerScene3): void {
    const now = on ? 2 : 1, reach = this.mood.wave * 14;
    for (const b of this.blocks) {
      const gone = !!b.cell.site && q.passed.includes(b.cell.site), want = gone ? 0 : b.cell.phase === now ? 1 : 0;
      const near = !q.hero || Math.hypot(b.cell.x + 0.5 - q.hero.x, b.cell.y + 0.5 - q.hero.y) < reach + 1.5;
      const k = b.k < 0 ? want : near ? b.k + (want - b.k) * Math.min(1, q.dt * 22) : b.k;
      b.k = Math.abs(k - want) < 0.01 ? want : k;
      const h = HEIGHT[b.cell.tile] ?? 1;
      if (b.body) {
        b.body.visible = b.k > 0.01;
        b.body.scale.set(1, Math.max(0.01, b.k * h), 1);
      } else if (b.open !== b.k > 0.5 && !gone) {
        b.open = b.k > 0.5;
        this.terrain.setCell(b.cell.x, b.cell.y, { tile: b.open ? b.cell.tile : Tile.Empty });
      }
      b.ghost.visible = !gone && b.k < 0.95;
    }
  }

  private drawPlaces(q: PowerScene3, lighting: Lighting): void {
    for (const p of this.places) {
      const done = q.passed.includes(p.mark.key);
      p.a += ((done ? 0 : 1) - p.a) * Math.min(1, q.dt * 2.5);
      const breathe = 0.8 + 0.2 * Math.sin(q.time * 1.7);
      for (const m of p.glows) m.opacity = 0.2 + 0.75 * p.a;
      for (const m of p.lamps) (m.opacity = m.transparent ? p.a * breathe : 1), m.transparent || m.color.copy(col(p.tone.light)).lerp(this.dead, 1 - p.a);
      p.points.visible = p.a > 0.05 && p.mark.motes.length > 0;
      if (p.a < 0.05) continue;
      const pos = p.points.geometry.attributes.position as THREE.BufferAttribute;
      p.mark.motes.forEach((m, i) => {
        const o = motePose(p.mark.power, m.h, m.s, q.time, this.pose);
        pos.setXYZ(i, m.x + o.dx, 0.1 - o.dy, m.y);
      });
      pos.needsUpdate = true;
      (p.points.material as THREE.PointsMaterial).opacity = 0.85 * p.a;
      const r = p.mark.site.rect;
      if (!q.hero || Math.hypot(r.x + r.w / 2 - q.hero.x, r.y + r.h / 2 - q.hero.y) < 26) for (const s of p.mark.posts) lighting.add({ x: s.x, y: s.y + 0.4, h: 1.5, r: 3.4, color: col(p.tone.main).getHex(), i: 0.9 * p.a, prio: 2 });
    }
  }

  private drawObjects(list: readonly EntityView[], q: PowerScene3, lighting: Lighting): void {
    for (const s of this.spans.values()) s.mesh.visible = false;
    for (const s of this.sources.values()) s.root.visible = s.ring.mesh.visible = false;
    for (const e of list) {
      if (e.kind !== "object") continue;
      if (e.variant === "span") this.span(e, q.time);
      else if (e.variant === "power_source") this.source(e, q, lighting);
    }
  }

  private span(e: EntityView, time: number): void {
    const look = (["on", "tell", "spawn", "off"].includes(e.anim) ? e.anim : "off") as SpanLook;
    let s = this.spans.get(e.id);
    if (!s) {
      s = { mesh: new THREE.Mesh(BOX), tops: new Map() };
      this.spans.set(e.id, s);
      this.group.add(s.mesh);
    }
    let mats = s.tops.get(look);
    if (!mats) {
      const tex = this.art(`span:${this.tone.main}:${e.w}:${e.h}:${look}`, () => spanArt(this.tones, this.tone, e.w, e.h, look)), here = look === "on" || look === "tell";
      const top = here ? new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, transparent: true }) : new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
      const side = here ? new THREE.MeshLambertMaterial({ color: col(this.tone.dark) }) : new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      mats = [side, side, this.keep(top), side, side, side];
      this.keep(side);
      s.tops.set(look, mats);
    }
    const solid = look === "on" || look === "tell", shake = look === "tell" ? Math.sin(time * 38) * 0.03 : 0;
    s.mesh.material = mats;
    s.mesh.visible = true;
    s.mesh.castShadow = s.mesh.receiveShadow = solid;
    s.mesh.renderOrder = solid ? 0 : 3;
    s.mesh.position.set(e.x + shake, solid ? -0.24 : 0, e.y);
    s.mesh.scale.set(e.w, solid ? 0.27 : 0.02, e.h);
    if (look === "spawn") (mats[2] as THREE.MeshBasicMaterial).opacity = 0.6 + 0.4 * Math.sin(time * 9);
  }

  private source(e: EntityView, q: PowerScene3, lighting: Lighting): void {
    let s = this.sources.get(e.id);
    if (!s) {
      const root = new THREE.Group(), v = this.mood.view, t = this.tones;
      const stone = this.keep(new THREE.MeshLambertMaterial({ color: col(t.dark).lerp(col(t.ground), 0.35) }));
      for (const [w, h, y] of [[1.1, 0.28, 0], [0.7, 0.3, 0.28]] as const) {
        const b = new THREE.Mesh(BOX, stone);
        b.scale.set(w, h, w * 0.8);
        b.position.y = y;
        b.castShadow = true;
        root.add(b);
      }
      const gem = new THREE.Mesh(this.keep(new THREE.OctahedronGeometry(0.42)), this.keep(new THREE.MeshLambertMaterial({ color: this.main, emissive: this.main, emissiveIntensity: 0.9, flatShading: true })));
      gem.position.y = 1.15;
      gem.castShadow = true;
      const card = new THREE.Mesh(STAND, this.keep(new THREE.MeshBasicMaterial({ map: this.art(`src:${this.toneKey}`, () => sourceArt(t, this.tone, v?.power ?? "recall", v?.substance)), transparent: true, depthWrite: false, opacity: 0 })));
      card.visible = false;
      root.add(gem, card);
      root.position.set(e.x, 0, e.y);
      const ring = new Arc3(3);
      this.sources.set(e.id, (s = { root, ring, gem }));
      this.group.add(root, ring.mesh);
    }
    s.root.visible = true;
    s.gem.rotation.y = q.time * 0.8;
    s.gem.position.y = 1.15 + Math.sin(q.time * 1.6) * 0.06;
    s.ring.set(e.x, 0.04, e.y, 5, { fill: 1, alpha: 0.75, main: this.main, dark: this.dark, wide: 0.012, dashed: true });
    lighting.add({ x: e.x, y: e.y, h: 1.3, r: 5, color: this.main.getHex(), i: 1.4, prio: 4 });
  }

  private frontT = 0;
  private drawFront(f: NonNullable<SimState["power"]>["front"], q: PowerScene3, fx: Fx3): void {
    if (!f) {
      if (this.front) this.front.visible = false;
      return;
    }
    if (!this.front) {
      this.frontMat = this.keep(new THREE.ShaderMaterial({ vertexShader: FRONT_VERT, fragmentShader: FRONT_FRAG, transparent: true, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uDark: { value: this.dark }, uGlow: { value: this.accent }, uSize: { value: new THREE.Vector2(1, 1) } } }));
      this.front = new THREE.Mesh(this.keep(new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).translate(-0.5, 0.5, 0)), this.frontMat);
      this.front.renderOrder = 6;
      this.group.add(this.front);
    }
    const x = f.axis === "x", len = 60, wide = 80, at = q.hero ? (x ? q.hero.y : q.hero.x) : 0;
    this.front.visible = true;
    this.front.scale.set(len, 2.6, wide);
    this.front.rotation.y = x ? (f.toward > 0 ? 0 : Math.PI) : f.toward > 0 ? -Math.PI / 2 : Math.PI / 2;
    this.front.position.set(x ? f.at : at, -0.05, x ? at : f.at);
    this.frontMat!.uniforms.uTime!.value = q.time;
    (this.frontMat!.uniforms.uSize!.value as THREE.Vector2).set(len, wide);
    this.frontT -= q.dt;
    if (this.frontT > 0) return;
    this.frontT = 0.07;
    const a = at + (Math.random() - 0.5) * 16;
    fx.dust(x ? f.at + 0.3 * f.toward : a, x ? a : f.at + 0.3 * f.toward, 3, 1.6, 1.8, 0.5);
  }

  private drawGuard(d: NonNullable<SimState["power"]>["duel"], time: number): void {
    if (!d) return void (this.guard.mesh.visible = false);
    this.guard.mesh.rotation.y = d.open ? 0 : time * 0.5;
    this.guard.set(d.x, 0.07, d.y, 1.5 + (d.open ? 0.1 * Math.sin(time * 9) : 0), { fill: 1, alpha: d.open ? 0.6 : 0.95, main: d.open ? this.accent : this.main, dark: this.dark, pips: { n: d.hp, of: Math.max(2, d.maxHp) }, wide: d.open ? 0.03 : 0.07 });
  }

  private drawRecall(mark: { x: number; y: number } | undefined, q: PowerScene3): void {
    for (let i = this.after.length - 1; i >= 0; i--) {
      const a = this.after[i]!;
      a.t += q.dt;
      a.s.fade(Math.max(0, 0.45 * (1 - a.t / 0.5)));
      if (a.t < 0.5) continue;
      a.s.dispose();
      this.after.splice(i, 1);
    }
    const hero = q.hero, far = !!hero && !!mark && Math.hypot(mark.x - hero.x, mark.y - hero.y) >= 0.35;
    this.path.visible = this.markRing.mesh.visible = far;
    if (hero && mark && this.mood.fired === "recall") for (const p of this.trail.every(this.trail.last(mark), 7)) {
      const s = q.entities.shadowOf(q.playerId, this.main);
      if (!s) break;
      s.at(p.x, 0, p.y);
      this.after.push({ s, t: 0 });
    }
    if (!far || !mark) return void this.echo?.fade(0);
    const ready = this.mood.halo.usable;
    this.echo ??= q.entities.shadowOf(q.playerId, this.light);
    this.echo?.dress(q.entities, q.playerId);
    this.echo?.at(mark.x, 0, mark.y);
    this.echo?.fade(ready ? 0.6 + 0.12 * Math.sin(q.time * 3) : 0.22);
    this.markRing.set(mark.x, 0.04, mark.y, 0.62, { fill: 1, alpha: ready ? 0.95 : 0.4, main: this.main, dark: this.dark });
    const list = this.trail.back(mark), pos = this.path.geometry.attributes.position as THREE.BufferAttribute;
    let n = 0, run = (q.time * 1.6) % 0.6;
    for (let i = 1; i < list.length && n < 200; i++) {
      const a = list[i - 1]!, b = list[i]!, L = Math.hypot(b.x - a.x, b.y - a.y);
      for (let d = 0.6 - run; d < L && n < 200; d += 0.6) pos.setXYZ(n++, a.x + ((b.x - a.x) * d) / L, 0.35, a.y + ((b.y - a.y) * d) / L);
      run = (run + L) % 0.6;
    }
    this.path.geometry.setDrawRange(0, n);
    pos.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const a of [this.halo, this.guard, this.markRing, ...[...this.sources.values()].map((s) => s.ring)]) a.dispose();
    this.echo?.dispose();
    for (const a of this.after) a.s.dispose();
    for (const d of this.own) d.dispose();
  }
}

const FRONT_VERT = `
varying vec3 vL;
uniform vec2 uSize;
void main() {
  vL = vec3(position.x * uSize.x, position.y, (modelMatrix * vec4(position, 1.0)).x + (modelMatrix * vec4(position, 1.0)).z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRONT_FRAG = `
varying vec3 vL;
uniform float uTime;
uniform vec3 uDark, uGlow;
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 12.9) * 43758.5), fract(sin((i + 1.0) * 12.9) * 43758.5), f); }
void main() {
  float ragged = 0.62 + 0.38 * n1(vL.z * 0.9 + uTime * 0.7) * n1(vL.z * 2.7 - uTime * 1.3 + 9.0);
  float edge = -vL.x;
  float a = edge > 0.02 ? 1.0 : step(vL.y, ragged);
  float jag = 0.5 * n1(vL.z * 1.6 + uTime) + 0.25 * n1(vL.z * 4.1 - uTime * 2.0);
  if (edge > 0.02 && edge < jag) discard;
  if (a < 0.5) discard;
  float glow = edge > 0.02 ? 1.0 - smoothstep(jag, jag + 0.35, edge) : smoothstep(0.35, 0.0, vL.y) * 0.8 + smoothstep(ragged - 0.12, ragged, vL.y);
  gl_FragColor = vec4(mix(uDark, uGlow, clamp(glow, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}`;

function dotCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(16, 16, 11, 0, Math.PI * 2);
  g.fill();
  return c;
}

function veilCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, "rgba(255,255,255,0)");
  gr.addColorStop(1, "rgba(255,255,255,0.4)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  return c;
}

function trimmed(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 80;
  c.getContext("2d")!.drawImage(src, -8, -8);
  return c;
}

function upright(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return g;
}
