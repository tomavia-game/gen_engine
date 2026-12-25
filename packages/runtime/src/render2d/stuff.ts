import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { STUFF, Stuff, type Area, type StuffView, STUFF_LIVE } from "@gen/spec";
import type { Tones } from "@gen/design";
import { hex, mix } from "../assets/color";
import { hash01, noise1 } from "../assets/hash";
import { cellArt, cracksArt, emberArt, FLAME, FLAME_FRAMES, flameArt, smokeArt, STUFF_PAD, STUFF_PX } from "../powers/stuffArt";
import { newReading, readCell, smokeAlpha, type StuffLook, type StuffPlan } from "../powers/stuffPlan";
import { stuffTone, type StuffTone } from "../powers/stuffTone";
import { T, type SceneCtx, type ViewRect } from "./context";
import type { Camera } from "./camera";
import type { Fx } from "./fx";
import type { LightLayer } from "./lighting";
import { WALL_H } from "./terrain/top";

class Pool {
  private list: Sprite[] = [];
  private n = 0;

  constructor(readonly root: Container, private make: () => Sprite = () => new Sprite()) {}

  begin(): void {
    this.n = 0;
  }

  next(tex: Texture): Sprite {
    let s = this.list[this.n];
    if (!s) {
      this.list.push((s = this.make()));
      this.root.addChild(s);
    }
    this.n++;
    if (s.texture !== tex) s.texture = tex;
    s.visible = true;
    return s;
  }

  end(): void {
    for (let i = this.n; i < this.list.length && this.list[i]!.visible; i++) this.list[i]!.visible = false;
  }

  destroy(): void {
    for (const s of this.list) if (!s.destroyed) s.destroy();
  }
}

export interface StuffScene2 {
  view: ViewRect;
  time: number;
  dt: number;
  calm: boolean;
  hero: { x: number; y: number } | null;
}

const WET = 0x7c93b4;

export class StuffLayer2 {
  readonly under = new Container();
  readonly smoke = new Container();
  readonly glow = new Container();
  private tone: StuffTone;
  private flat: Pool;
  private tall: Pool;
  private flames: Pool;
  private embers: Pool;
  private puffs: Pool;
  private fluids = new Graphics();
  private lines = new Graphics();
  private wires = new Graphics();
  private arcs = new Graphics();
  private marks = new Graphics();
  private read = newReading();
  private side: boolean;
  private spit = 0;

  constructor(private ctx: SceneCtx, private area: Area, private tones: Tones, private plan: StuffPlan, sorted: Container) {
    this.tone = stuffTone(tones);
    this.side = area.view === "side";
    const flat = new Container(), tall = this.side ? new Container() : sorted, fire = this.side ? new Container() : sorted, ember = new Container();
    this.flat = new Pool(flat);
    this.tall = new Pool(tall);
    this.flames = new Pool(fire);
    this.embers = new Pool(ember, () => {
      const s = new Sprite();
      s.anchor.set(0.5);
      s.blendMode = "add";
      return s;
    });
    this.puffs = new Pool(this.smoke, () => {
      const s = new Sprite();
      s.anchor.set(0.5);
      return s;
    });
    this.under.addChild(this.wires, flat);
    if (this.side) this.under.addChild(tall);
    this.under.addChild(this.fluids, this.marks);
    if (this.side) this.under.addChild(fire);
    this.arcs.blendMode = "add";
    this.glow.addChild(ember, this.arcs, this.lines);
  }

  private art(key: string, make: () => HTMLCanvasElement): Texture {
    const t = this.tones;
    return this.ctx.lib.canvasTexture(`stf:${t.family}:${t.ground}:${t.dark}:${t.accent}:${t.second}:${key}`, make);
  }

  private cell(l: StuffLook): Texture {
    return this.art(`${l.kind}:${l.shape}:${l.mask}:${l.seed}`, () => cellArt(this.tones, this.tone, l));
  }

  frame(v: StuffView, q: StuffScene2, fx: Fx, lights: LightLayer, cam: Camera): void {
    const { plan, tone, side } = this, r = this.read, x0 = Math.max(0, Math.floor(q.view.x0) - 2), x1 = Math.min(v.w - 1, Math.ceil(q.view.x1) + 2), y0 = Math.max(0, Math.floor(q.view.y0) - 2), y1 = Math.min(v.h - 1, Math.ceil(q.view.y1) + 3);
    const pools = [this.flat, this.tall, this.flames, this.embers, this.puffs], fire = hex(tone.fire);
    for (const p of pools) p.begin();
    this.fluids.clear();
    this.arcs.clear();
    this.marks.clear();
    this.spit -= q.dt;
    const spit = this.spit <= 0;
    if (spit) this.spit = 0.09;
    const beat = q.calm ? Math.floor(q.time * 1.5) : Math.floor(q.time * 18);
    let lit = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * v.w + x;
      if (!v.kind[i] && !v.fire[i] && !v.charge[i] && !v.smoke[i] && !this.plan.gates.size && !v.hung.length) continue;
      readCell(v, i, r);
      const look = plan.look(v, i), depth = plan.fluid(v, i);
      const h01 = hash01(x, y, 3);
      if (look) this.drawCell(look, x, y, v, i, q.time);
      if (depth > 0) this.drawFluid(v, i, x, y, depth, q.time);
      const cx = x + 0.5, cy = y + 0.5;
      if (r.near || r.catching > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(q.time * (r.catching > 0 ? 8 + r.catching * 10 : 4) + h01 * 6), a = r.catching > 0 ? 0.5 + 0.5 * r.catching : 0.24;
        const s = this.embers.next(this.art("ember", () => emberArt(tone)));
        s.position.set(cx * T, (cy - (side || !look?.raised ? 0 : WALL_H * 0.7)) * T);
        s.width = s.height = T * (1.7 + r.catching * 0.5);
        s.alpha = a * (q.calm ? 0.85 : 0.65 + 0.35 * pulse);
        s.tint = 0xffffff;
        if (r.catching > 0.12) this.flame(x, y, 0.28 + r.catching * 0.4, h01, q.time, look);
        if (r.catching > 0 && spit && h01 > 0.3) fx.puff(cx, y + 0.2, 0x5a5452, 0.3, 0.8, 0.9, 0.5, 0, -1.2);
      }
      if (r.burning > 0) {
        this.flame(x, y, 0.75 + 0.5 * r.burning, h01, q.time, look, side && y > 0 && v.fire[i - v.w]! >= STUFF_LIVE);
        const s = this.embers.next(this.ctx.tex.glow);
        s.position.set(cx * T, (cy - 0.3) * T);
        s.width = s.height = T * 3;
        s.tint = fire;
        s.alpha = 0.2 * r.burning;
        if ((x + y) % 2 === 0 && lit < 26) {
          lights.add(cam, cx, cy - 0.3, 3.4, fire, 0.75 * r.burning, 0.5, 0.35);
          lit++;
        }
        if (spit && Math.random() < 0.12) fx.flame(cx, y + 0.3, 0.4, 0.2);
      }
      if (r.heat > 0.06) {
        this.marks.rect(x * T, (y - (side || !look?.raised ? 0 : WALL_H)) * T, T, T * (side || !look?.raised ? 1 : 1 + WALL_H)).fill({ color: hex(tone.heat), alpha: 0.12 + 0.5 * r.heat * (0.85 + 0.15 * Math.sin(q.time * 5 + h01 * 4)) });
        if ((x + y) % 2 === 0) lights.add(cam, cx, cy, 2, hex(tone.heat), 0.5 * r.heat, 0, 0.6);
      }
      if (r.warning > 0 || r.live) this.drawCharge(v, i, x, y, r.warning, r.live, beat, q.calm, look?.raised && !side ? WALL_H : 0, lights, cam);
      const sa = smokeAlpha(r.smoke);
      if (sa > 0) this.drawSmoke(x, y, sa, r.smoke, q.time, h01);
    }
    for (const p of pools) p.end();
    this.drawLinks(v, q);
  }

  private drawCell(l: StuffLook, x: number, y: number, v: StuffView, i: number, time: number): void {
    const r = this.read, tex = this.cell(l), k = T / STUFF_PX, up = !this.side && l.raised && l.shape !== "tuft" ? WALL_H : 0, tall = l.shape === "tuft" ? 0.35 : 0;
    let tint = 0xffffff;
    if (r.wet) tint = mix(tint, WET, 0.75 * r.wet);
    if (r.catching) tint = mix(tint, 0x5a2a18, r.catching * 0.55);
    if (r.burning) tint = mix(tint, 0x2a1510, 0.72);
    const pool = l.raised ? this.tall : this.flat, creak = l.kind === Stuff.Prop && v.level[i]! > 0 ? Math.sin(time * 46) * 2.5 : 0;
    const put = (yy: number, h: number, shade: number, tex2 = tex) => {
      const s = pool.next(tex2);
      s.anchor.set(0, 0);
      s.scale.set(k, k * h);
      s.position.set(x * T - STUFF_PAD * k + creak, yy * T - STUFF_PAD * k * h);
      s.tint = shade < 1 ? mix(0x000000, tint, shade) : tint;
      s.alpha = 1;
      s.zIndex = (y + 1) * T - 1;
      return s;
    };
    if (l.shape === "tuft") {
      const s = pool.next(tex);
      s.anchor.set(0.5, 1);
      s.scale.set(k * (r.burning ? 0.92 : 1), k * (r.burning ? 0.6 + 0.4 * r.burning : 1));
      s.position.set((x + 0.5) * T, (y + 1) * T + STUFF_PAD * k);
      s.skew.x = Math.sin(time * 1.6 + x * 0.8 + y) * 0.05;
      s.tint = tint;
      s.alpha = 1;
      s.zIndex = (y + 0.94) * T;
      return;
    }
    if (up) {
      if (!(l.mask & 4)) put(y + 1 - WALL_H, WALL_H, 0.62);
      put(y - WALL_H, 1, 1);
    } else put(y - tall, 1, 1);
    if (r.thaw > 0.02) {
      const s = put(y - up, 1, 1, this.art("cracks", () => cracksArt(this.tones, this.tone)));
      s.alpha = 0.25 + 0.75 * r.thaw;
      if (r.thaw > 0.6) s.x += Math.sin(time * 40) * 1.4;
    }
  }

  private flame(x: number, y: number, k: number, h01: number, time: number, look: StuffLook | null, under = false): void {
    const frame = Math.floor(time * 12 + h01 * 8) % FLAME_FRAMES, variant = Math.floor(h01 * 3), { side } = this;
    const s = this.flames.next(this.art(`flame:${frame}:${variant}`, () => flameArt(this.tones, this.tone, frame, variant)));
    s.anchor.set(0.5, 1);
    const w = (under ? 1.5 : 1.2) * (0.7 + 0.3 * k) * (0.86 + h01 * 0.28), h = (under ? 1.85 : 1.45) * k * (0.88 + ((h01 * 7) % 1) * 0.26), sway = side ? ((h01 * 13) % 1 - 0.5) * 0.36 + Math.sin(time * 5 + h01 * 9) * 0.05 : 0;
    s.width = w * T * (h01 > 0.5 ? 1 : -1);
    s.height = h * T;
    const foot = side ? y + 1.02 : y + 0.9 - (look?.raised && look.shape !== "tuft" ? WALL_H * 0.8 : 0);
    s.position.set((x + 0.5 + sway) * T, foot * T);
    s.zIndex = (y + 1) * T + 1;
    s.alpha = 1;
  }

  private drawFluid(v: StuffView, i: number, x: number, y: number, depth: number, time: number): void {
    const g = this.fluids, t = this.tone, oil = v.kind[i] === Stuff.Oil, w = v.w;
    const body = hex(oil ? t.oil : t.water), shine = hex(oil ? t.oilSheen : t.waterLight), a = oil ? 0.94 : 0.72;
    const level = (j: number) => (v.kind[j] === v.kind[i] ? v.amount[j]! / STUFF.full : -1);
    if (this.side) {
      const above = i >= w ? level(i - w) : -1, l = x > 0 ? level(i - 1) : -1, r = x < w - 1 ? level(i + 1) : -1;
      const wave = (px: number) => Math.sin(px * 2.4 + time * 2.6) * 0.03 + Math.sin(px * 5.1 - time * 1.7) * 0.014;
      if (above > 0) {
        g.rect(x * T, y * T, T, T).fill({ color: body, alpha: a });
        return;
      }
      const top = y + 1 - Math.max(0.12, depth * 0.94), ly = l >= 0 ? (top + y + 1 - Math.max(0.12, l * 0.94)) / 2 : top + (oil ? 0.05 : 0), ry = r >= 0 ? (top + y + 1 - Math.max(0.12, r * 0.94)) / 2 : top + (oil ? 0.05 : 0);
      const p = [x, ly + wave(x), x + 0.5, top + wave(x + 0.5), x + 1, ry + wave(x + 1)];
      g.poly([...p, x + 1, y + 1, x, y + 1].map((n) => n * T)).fill({ color: body, alpha: a });
      g.moveTo(p[0]! * T, p[1]! * T).lineTo(p[2]! * T, p[3]! * T).lineTo(p[4]! * T, p[5]! * T).stroke({ width: oil ? 4 : 5, color: shine, alpha: 0.9 });
      return;
    }
    const near = (j: number, ok: boolean) => ok && level(j) > 0;
    const n = near(i - w, y > 0), s = near(i + w, y < v.h - 1), e = near(i + 1, x < w - 1), q = near(i - 1, x > 0);
    const R = 0.5 - (oil ? 0.02 : 0.05), k = 0.72 + 0.28 * Math.min(1, depth * 2);
    const L = q ? 0 : 0.5 - R * k, Rr = e ? 1 : 0.5 + R * k, U = n ? 0 : 0.5 - R * k, D = s ? 1 : 0.5 + R * k, c = 0.34;
    const pts: number[] = [];
    const corner = (cx: number, cy: number, sx: number, sy: number, round: boolean, a0: number) => {
      if (!round) return void pts.push(x + cx, y + cy);
      for (let m = 0; m <= 4; m++) {
        const an = a0 + (m / 4) * (Math.PI / 2), wob = 1 + 0.12 * noise1((x + cx) * 3 + (y + cy) * 5, 2);
        pts.push(x + cx + sx * c + Math.cos(an) * c * wob, y + cy + sy * c + Math.sin(an) * c * wob);
      }
    };
    corner(L, U, 1, 1, !n && !q, Math.PI);
    corner(Rr, U, -1, 1, !n && !e, -Math.PI / 2);
    corner(Rr, D, -1, -1, !s && !e, 0);
    corner(L, D, 1, -1, !s && !q, Math.PI / 2);
    g.poly(pts.map((p) => p * T)).fill({ color: body, alpha: a });
    const h = hash01(x, y, 11), u = (time * 0.35 + h) % 1;
    if (oil) g.ellipse((x + 0.35 + h * 0.3) * T, (y + 0.4 + h * 0.2) * T, 0.24 * T, 0.1 * T).fill({ color: shine, alpha: 0.5 }).ellipse((x + 0.3 + h * 0.3) * T, (y + 0.36 + h * 0.2) * T, 0.11 * T, 0.04 * T).fill({ color: 0xffffff, alpha: 0.4 });
    else g.ellipse((x + 0.25 + h * 0.5) * T, (y + 0.3 + ((h * 7) % 1) * 0.4) * T, 0.26 * u * T, 0.12 * u * T).stroke({ width: 3, color: shine, alpha: (1 - u) * 0.8 });
  }

  private drawCharge(v: StuffView, i: number, x: number, y: number, warn: number, live: number, beat: number, calm: boolean, up: number, lights: LightLayer, cam: Camera): void {
    const g = this.arcs, t = this.tone, c = hex(t.charge), on = live > 0, yy = y - up;
    const charged = (j: number) => v.charge[j]! > 0;
    g.rect(x * T, yy * T, T, T).fill({ color: c, alpha: on ? 0.24 : 0.05 + 0.13 * warn });
    const blink = calm || on || Math.floor(beat / 2) % 2 === 0;
    if (blink) {
      const w = on ? 6 : 3 + warn * 3, al = on ? 0.95 : 0.5 + 0.5 * warn;
      if (i < v.w || !charged(i - v.w)) g.moveTo(x * T, yy * T).lineTo((x + 1) * T, yy * T).stroke({ width: w, color: c, alpha: al });
      if (i + v.w >= v.w * v.h || !charged(i + v.w)) g.moveTo(x * T, (yy + 1) * T).lineTo((x + 1) * T, (yy + 1) * T).stroke({ width: w, color: c, alpha: al * 0.7 });
    }
    if (!on && hash01(x, y, beat) > 0.3 + warn * 0.4) return;
    for (let n = 0; n < (on ? 2 : 1); n++) {
      const pts: number[] = [], h = (m: number) => hash01(x * 5 + m, y * 3 + n, beat);
      const len = on ? 1 : 0.45, ox = on ? 0 : h(20) * 0.5;
      for (let m = 0; m <= 5; m++) pts.push((x + ox + (m / 5) * len) * T, (yy + 0.12 + h(m) * 0.76) * T);
      const path = () => {
        g.moveTo(pts[0]!, pts[1]!);
        for (let m = 2; m < pts.length; m += 2) g.lineTo(pts[m]!, pts[m + 1]!);
      };
      path();
      g.stroke({ width: on ? 7 : 4, color: c, alpha: 0.75 });
      path();
      g.stroke({ width: on ? 3 : 1.8, color: hex(t.chargeCore), alpha: 1 });
    }
    if (on && (x + y) % 3 === 0) lights.add(cam, x + 0.5, y + 0.5, 3, c, 0.7, calm ? 0 : 0.4, 0.5);
  }

  private drawSmoke(x: number, y: number, a: number, amount: number, time: number, h01: number): void {
    if (a < 0.3 && (x + y) % 2) return;
    const v = Math.floor(h01 * 4), s = this.puffs.next(this.art(`smoke:${v}`, () => smokeArt(this.tones, this.tone, v)));
    const size = 1.7 + Math.min(1, amount / 160) * 0.8;
    s.position.set((x + 0.5 + noise1(time * 0.3 + h01 * 30, 1) * 0.3) * T, (y + 0.5 + noise1(time * 0.35 + h01 * 50, 2) * 0.25) * T);
    s.width = s.height = size * T * (1 + 0.08 * Math.sin(time * 0.9 + h01 * 9));
    s.rotation = (h01 - 0.5) * 0.7 + Math.sin(time * 0.25 + h01 * 12) * 0.2;
    s.alpha = a;
  }

  private drawLinks(v: StuffView, q: StuffScene2): void {
    const g = this.wires, top = this.lines, t = this.tones, dark = hex(t.dark), hot = hex(this.tone.charge), off = hex(this.tone.metal), accent = hex(t.accent), w = v.w;
    g.clear();
    top.clear();
    const at = (c: number) => [((c % w) + 0.5) * T, (Math.floor(c / w) + 0.5) * T] as const;
    this.plan.links.forEach((l, k) => {
      if (l.kind === "wire" && l.from.length && l.cells.length) {
        const [ax, ay] = at(l.from[0]!), [bx, by] = at(l.cells[this.side ? 0 : Math.floor(l.cells.length / 2)]!), on = !!v.wires[k];
        const route = () => (this.side ? g.moveTo(ax, ay).lineTo(ax, by - T * 0.9).lineTo(bx, by - T * 0.9).lineTo(bx, by) : g.moveTo(ax, ay).lineTo(bx, ay).lineTo(bx, by));
        route().stroke({ width: 13, color: dark, alpha: 0.95, join: "round" });
        route().stroke({ width: 6, color: on ? hot : off, alpha: 1, join: "round" });
        top.circle(ax, ay, 0.13 * T).fill({ color: on ? hot : accent, alpha: on ? 1 : 0.55 + 0.35 * Math.sin(q.time * 3) });
      } else if (l.kind === "hang" || l.kind === "latch") {
        const off2 = l.kind === "hang" ? Math.max(0, v.hung[k] ?? 0) % 1000 : 0, gone = l.kind === "hang" ? (v.hung[k] ?? -1) >= 0 : !!v.wires[k];
        if (gone) return;
        for (const c of l.from) {
          const [ax, ay] = at(c), [bx, by] = at(l.cells[0]! + off2 * w);
          g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 9, color: dark, alpha: 0.9 });
          g.moveTo(ax, ay).lineTo(bx, by).stroke({ width: 4, color: hex(this.tone.timberLight), alpha: 1 });
        }
      } else if (l.kind === "watch") {
        const seen = l.cells.some((c) => v.tiles[c] === 1);
        for (const c of l.from) {
          const [x, y] = at(c), hero = q.hero, ang = hero ? Math.atan2(hero.y * T - y, hero.x * T - x) : 0;
          if (seen && hero) top.moveTo(x, y).lineTo(hero.x * T, hero.y * T).stroke({ width: 4, color: accent, alpha: 0.55 });
          top.circle(x, y, 0.42 * T).fill({ color: dark, alpha: 1 }).circle(x + Math.cos(ang) * 6, y + Math.sin(ang) * 6, 0.24 * T).fill({ color: seen ? accent : hex(t.light), alpha: seen ? 1 : 0.6 }).circle(x + Math.cos(ang) * 10, y + Math.sin(ang) * 10, 0.1 * T).fill({ color: dark });
        }
      } else if (l.kind === "channel") {
        for (const c of l.cells) {
          const x = (c % w) * T, y = Math.floor(c / w) * T, has = (d: number) => l.cells.includes(c + d);
          const edge = (x0: number, y0: number, x1: number, y1: number) => g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: 7, color: off, alpha: 0.9 });
          if (!has(-1)) edge(x, y, x, y + T);
          if (!has(1)) edge(x + T, y, x + T, y + T);
          if (!has(w)) edge(x, y + T, x + T, y + T);
          if (!this.side && !has(-w)) edge(x, y, x + T, y);
        }
      } else if (l.kind === "spring") {
        for (const c of l.cells) {
          const [x, y] = at(c);
          g.roundRect(x - 0.32 * T, y - 0.52 * T, 0.64 * T, 0.3 * T, 6).fill(off).stroke({ width: 4, color: dark });
          for (let n = 0; n < 3; n++) {
            const u = (q.time * 1.2 + n / 3) % 1;
            top.circle(x + (n - 1) * 5, y - 0.2 * T + u * 0.7 * T, 4).fill({ color: hex(this.tone.waterLight), alpha: 1 - u });
          }
        }
      } else if (l.kind === "spark") {
        for (const c of l.cells) {
          const [x, y] = at(c);
          for (let n = 0; n < 3; n++) top.circle(x, y, (0.16 + n * 0.12) * T).stroke({ width: 4, color: n % 2 ? off : hot, alpha: 0.9 });
        }
      } else if (l.kind === "flame") {
        for (const c of l.cells) {
          const [x, y] = at(c);
          if (this.side && v.kind[c] === Stuff.Metal) g.rect(x - T / 2, y + T * 0.36, T, T * 0.14).fill(dark).rect(x - T / 2, y + T * 0.36, T, 4).fill(off);
        }
      }
    });
  }

  destroy(): void {
    for (const p of [this.flat, this.tall, this.flames, this.embers, this.puffs]) p.destroy();
    for (const c of [this.under, this.smoke, this.glow]) c.destroy({ children: true });
  }
}
