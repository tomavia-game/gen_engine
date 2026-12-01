/**
 * Pooled particle system. Sprites are created once up to a cap and recycled
 * (oldest first when full), so bursts never allocate. Units are tiles and
 * seconds; the containers live in world space.
 */
import { Container, Sprite, type Texture } from "pixi.js";
import { T } from "./context";

interface P {
  s: Sprite;
  on: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  a0: number;
  a1: number;
  vr: number;
  /** Stretch along velocity (sparks, rain). 0 for none. */
  stretch: number;
  add: boolean;
}

export interface EmitOpts {
  tex: Texture;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  life: number;
  size: number;
  size1?: number;
  color?: number;
  alpha?: number;
  alpha1?: number;
  add?: boolean;
  gravity?: number;
  drag?: number;
  rot?: number;
  vr?: number;
  stretch?: number;
}

export class Particles {
  readonly normal = new Container();
  readonly add = new Container();
  private ps: P[] = [];
  private next = 0;

  constructor(private cap: number) {}

  get count(): number {
    let n = 0;
    for (const p of this.ps) if (p.on) n++;
    return n;
  }

  /** Reused options object so hot paths can emit without allocating. */
  readonly o: EmitOpts = { tex: null as unknown as Texture, x: 0, y: 0, life: 1, size: 0.2 };

  reset(o: EmitOpts = this.o): EmitOpts {
    o.vx = 0; o.vy = 0; o.size1 = undefined; o.color = 0xffffff; o.alpha = 1; o.alpha1 = 0;
    o.add = false; o.gravity = 0; o.drag = 0; o.rot = 0; o.vr = 0; o.stretch = 0;
    return o;
  }

  emit(o: EmitOpts): void {
    let p: P | undefined;
    if (this.ps.length < this.cap) {
      const s = new Sprite(o.tex);
      s.anchor.set(0.5);
      p = { s, on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, s0: 1, s1: 1, a0: 1, a1: 0, vr: 0, stretch: 0, add: false };
      this.ps.push(p);
    } else {
      // Recycle: prefer a dead slot near the cursor, else the oldest live one.
      for (let i = 0; i < this.ps.length; i++) {
        const q = this.ps[(this.next + i) % this.ps.length]!;
        if (!q.on) {
          p = q;
          break;
        }
      }
      p ??= this.ps[this.next]!;
      this.next = (this.next + 1) % this.ps.length;
    }
    const s = p.s;
    s.texture = o.tex;
    p.on = true;
    p.x = o.x;
    p.y = o.y;
    p.vx = o.vx ?? 0;
    p.vy = o.vy ?? 0;
    p.g = o.gravity ?? 0;
    p.drag = o.drag ?? 0;
    p.life = 0;
    p.max = o.life;
    p.s0 = o.size;
    p.s1 = o.size1 ?? o.size;
    p.a0 = o.alpha ?? 1;
    p.a1 = o.alpha1 ?? 0;
    p.vr = o.vr ?? 0;
    p.stretch = o.stretch ?? 0;
    s.rotation = o.rot ?? 0;
    s.tint = o.color ?? 0xffffff;
    const wantAdd = !!o.add;
    if (p.add !== wantAdd || !s.parent) {
      p.add = wantAdd;
      (wantAdd ? this.add : this.normal).addChild(s);
    }
    s.visible = true;
    this.place(p);
  }

  private place(p: P): void {
    const t = p.life / p.max;
    const size = (p.s0 + (p.s1 - p.s0) * t) * T;
    const s = p.s;
    const tw = s.texture.width || 64;
    s.position.set(p.x * T, p.y * T);
    if (p.stretch > 0) {
      const sp = Math.hypot(p.vx, p.vy);
      s.rotation = Math.atan2(p.vy, p.vx);
      s.scale.set((size * (1 + sp * p.stretch)) / tw, size / tw);
    } else s.scale.set(size / tw);
    s.alpha = p.a0 + (p.a1 - p.a0) * t;
  }

  update(dt: number): void {
    for (const p of this.ps) {
      if (!p.on) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.on = false;
        p.s.visible = false;
        continue;
      }
      p.vy += p.g * dt;
      if (p.drag) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vr && !p.stretch) p.s.rotation += p.vr * dt;
      this.place(p);
    }
  }

  clear(): void {
    for (const p of this.ps) {
      p.on = false;
      p.s.visible = false;
    }
  }

  destroy(): void {
    this.normal.destroy({ children: true });
    this.add.destroy({ children: true });
    this.ps = [];
  }
}
