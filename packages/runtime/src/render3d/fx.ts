/**
 * Feedback driven by sim events, in 3D: sparks that burst in the air, dust
 * that settles, flat shock rings on the ground, death bursts, explosions with
 * a light flash, screen shake and the white or coloured flash. Mirrors the 2D
 * Fx so both renderers answer the same events the same way.
 */
import type { SimEvent } from "@gen/spec";
import type { Palette } from "@gen/design";
import { elementColor, hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import type { BiomeLook } from "../assets/biomes";
import { PCELL } from "./textures";
import type { Particles } from "./particles";

export interface TempLight {
  x: number;
  y: number;
  h: number;
  r: number;
  color: number;
  life: number;
  max: number;
}

export class Fx3 {
  readonly lights: TempLight[] = [];
  private r = rng(99);
  flashColor = 0xffffff;
  flashAmt = 0;
  private flashDecay = 4;
  trauma = 0;
  onBreak: ((x: number, y: number) => void) | null = null;
  /** Height of the body centre for an entity id, so hits spark at chest height. */
  bodyH: (id: number) => number = () => 0.7;
  /** Damage number sink (x, y, height, value, colour, big). */
  number: ((x: number, y: number, z: number, v: number, c: number, big: boolean) => void) | null = null;

  constructor(private ps: Particles, private palette: Palette, private look: BiomeLook, private quality: "low" | "high") {}

  setScene(palette: Palette, look: BiomeLook): void {
    this.palette = palette;
    this.look = look;
  }

  addTrauma(t: number): void {
    this.trauma = Math.min(1, this.trauma + t);
  }

  private get dustColor(): number {
    return mix(lighten(this.look.floor, 0.35), hex(this.palette.haze), 0.4);
  }

  private n(k: number): number {
    return this.quality === "low" ? Math.max(1, Math.round(k * 0.5)) : k;
  }

  dust(x: number, y: number, n: number, spread: number, up: number, size = 0.32): void {
    const o = this.ps.make();
    for (let i = 0; i < this.n(n); i++) {
      const a = this.r() * Math.PI * 2;
      const sp = spread * (0.4 + this.r());
      Object.assign(o, {
        cell: PCELL.smoke, x: x + Math.cos(a) * 0.15, y: y + Math.sin(a) * 0.15, z: 0.08,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: up * (0.4 + this.r() * 0.8),
        max: 0.45 + this.r() * 0.35, size: size * (0.6 + this.r() * 0.6), alpha: 0.7, alpha1: 0,
        color: this.dustColor, drag: 4, gravity: 0, rot: this.r() * 6, vr: (this.r() - 0.5) * 3, add: false, flat: false,
      });
      o.size1 = o.size * 2;
      this.ps.emit(o);
    }
  }

  sparks(x: number, y: number, z: number, color: number, n: number, speed = 7): void {
    const o = this.ps.make();
    for (let i = 0; i < this.n(n); i++) {
      const a = this.r() * Math.PI * 2, e = (this.r() - 0.3) * 1.6;
      const sp = speed * (0.4 + this.r() * 0.8);
      Object.assign(o, {
        cell: PCELL.spark, x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(a) * Math.cos(e) * sp, vz: Math.sin(e) * sp + 2,
        max: 0.2 + this.r() * 0.25, size: 0.18 + this.r() * 0.1, size1: 0.04, color: i % 3 === 0 ? 0xffffff : color,
        alpha: 1, alpha1: 0, drag: 4, gravity: 14, rot: this.r() * 6, vr: 0, add: true, flat: false,
      });
      this.ps.emit(o);
    }
  }

  ring(x: number, y: number, z: number, color: number, r0: number, r1: number, life = 0.35, alpha = 0.9, flat = true): void {
    const o = this.ps.make();
    Object.assign(o, { cell: PCELL.ring, x, y, z, max: life, size: r0 * 2, size1: r1 * 2, color, alpha, alpha1: 0, add: true, flat, vx: 0, vy: 0, vz: 0, drag: 0, gravity: 0, vr: 0 });
    this.ps.emit(o);
  }

  glow(x: number, y: number, z: number, color: number, r: number, life: number, alpha = 0.9): void {
    const o = this.ps.make();
    Object.assign(o, { cell: PCELL.glow, x, y, z, max: life, size: r * 2, size1: r * 2.6, color, alpha, alpha1: 0, add: true, flat: false, vx: 0, vy: 0, vz: 0, drag: 0, gravity: 0, vr: 0 });
    this.ps.emit(o);
  }

  stars(x: number, y: number, z: number, color: number, n: number, spread = 0.6, up = 2): void {
    const o = this.ps.make();
    for (let i = 0; i < this.n(n); i++) {
      Object.assign(o, {
        cell: PCELL.star, x: x + (this.r() - 0.5) * spread, y: y + (this.r() - 0.5) * spread, z: z + (this.r() - 0.5) * spread * 0.5,
        vx: (this.r() - 0.5) * 2, vy: (this.r() - 0.5) * 2, vz: up * (0.4 + this.r()), max: 0.5 + this.r() * 0.4,
        size: 0.24 + this.r() * 0.18, size1: 0, color: i % 2 ? 0xffffff : color, alpha: 1, alpha1: 0.2, add: true, flat: false, drag: 2, gravity: 0, vr: 3,
      });
      this.ps.emit(o);
    }
  }

  debris(x: number, y: number, color: number, n: number): void {
    const o = this.ps.make();
    for (let i = 0; i < this.n(n); i++) {
      const a = this.r() * Math.PI * 2;
      const sp = 2 + this.r() * 4;
      Object.assign(o, {
        cell: PCELL.shard, x, y, z: 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 4 + this.r() * 5,
        max: 0.7 + this.r() * 0.4, size: 0.2 + this.r() * 0.16, size1: 0.12, color: mix(color, i % 2 ? 0x000000 : 0xffffff, 0.2),
        alpha: 1, alpha1: 0.6, add: false, flat: false, gravity: 18, drag: 0.6, rot: this.r() * 6, vr: (this.r() - 0.5) * 16,
      });
      this.ps.emit(o);
    }
  }

  droplets(x: number, y: number, color: number, n: number): void {
    const o = this.ps.make();
    for (let i = 0; i < this.n(n); i++) {
      const a = this.r() * Math.PI * 2, sp = 1 + this.r() * 2;
      Object.assign(o, { cell: PCELL.dot, x, y, z: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 3 + this.r() * 3, max: 0.6, size: 0.14, size1: 0.06, color, alpha: 0.9, alpha1: 0, gravity: 16, drag: 0, add: false, flat: false, vr: 0 });
      this.ps.emit(o);
    }
  }

  trail(x: number, y: number, z: number, color: number, size: number, life = 0.25, add = true): void {
    const o = this.ps.make();
    Object.assign(o, { cell: PCELL.dot, x: x + (this.r() - 0.5) * size * 0.3, y: y + (this.r() - 0.5) * size * 0.3, z, max: life, size, size1: size * 0.2, color, alpha: 0.7, alpha1: 0, add, flat: false, vx: 0, vy: 0, vz: 0, drag: 0, gravity: 0, vr: 0 });
    this.ps.emit(o);
  }

  flame(x: number, y: number, z: number, size: number): void {
    const o = this.ps.make();
    Object.assign(o, {
      cell: PCELL.dot, x: x + (this.r() - 0.5) * size * 0.5, y: y + (this.r() - 0.5) * size * 0.3, z,
      vx: (this.r() - 0.5) * 0.4, vy: (this.r() - 0.5) * 0.4, vz: 1.4 + this.r() * 1.4, max: 0.35 + this.r() * 0.25,
      size, size1: size * 0.2, color: this.r() < 0.5 ? 0xffb040 : 0xff6a20, alpha: 0.9, alpha1: 0, add: true, flat: false, drag: 0, gravity: 0, vr: 0,
    });
    this.ps.emit(o);
  }

  /** A melee crescent swept flat above the ground along `dir`. */
  slash(x: number, y: number, z: number, dir: number, reach: number, color: number, spin: boolean, combo: number): void {
    const o = this.ps.make();
    Object.assign(o, {
      cell: PCELL.slash, x, y, z, vx: 0, vy: 0, vz: 0, max: spin ? 0.3 : 0.2, size: reach * 1.6, size1: reach * (spin ? 2.4 : 1.9),
      color, alpha: 0.95, alpha1: 0, rot: -dir + (combo % 2 ? 0.4 : -0.4), vr: spin ? -18 : combo % 2 ? -5 : 5, add: true, flat: true, drag: 0, gravity: 0,
    });
    this.ps.emit(o);
  }

  explosion(x: number, y: number, r: number, element: string): void {
    const c = element && element !== "none" ? elementColor(element) : 0xffa040;
    this.glow(x, y, r * 0.4, lighten(c, 0.5), r * 1.2, 0.3, 1);
    this.ring(x, y, 0.05, lighten(c, 0.3), r * 0.3, r * 1.2, 0.38);
    this.ring(x, y, 0.05, 0xffffff, r * 0.2, r * 0.85, 0.24);
    this.sparks(x, y, 0.5, c, 18 + Math.round(r * 6), 8 + r * 2);
    const o = this.ps.make();
    for (let i = 0; i < this.n(10); i++) {
      const a = this.r() * Math.PI * 2;
      Object.assign(o, {
        cell: PCELL.smoke, x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.3, z: 0.3,
        vx: Math.cos(a) * r * 1.4, vy: Math.sin(a) * r * 1.4, vz: 1.5 + this.r() * 1.5, max: 0.7 + this.r() * 0.4,
        size: r * 0.6, size1: r * 1.3, color: mix(0x3a3036, hex(this.palette.shadow), 0.4), alpha: 0.6, alpha1: 0, drag: 3, gravity: 0, vr: 1, add: false, flat: false,
      });
      this.ps.emit(o);
    }
    this.lights.push({ x, y, h: 1.2, r: r * 3.2, color: c, life: 0, max: 0.4 });
    this.addTrauma(Math.min(0.7, 0.2 + r * 0.12));
  }

  handle(ev: SimEvent): void {
    const accent = hex(this.palette.accent);
    switch (ev.t) {
      case "hit": {
        const c = elementColor(ev.element);
        const n = Math.min(16, 5 + Math.round(ev.dmg / 6));
        const z = this.bodyH(ev.target);
        this.sparks(ev.x, ev.y, z, c, ev.crit ? n * 2 : n, ev.crit ? 9 : 7);
        this.glow(ev.x, ev.y, z, c, ev.crit ? 0.9 : 0.55, 0.12);
        if (ev.crit) this.ring(ev.x, ev.y, z, 0xffffff, 0.2, 1.1, 0.25, 0.9, false);
        if (ev.dmg > 0) this.number?.(ev.x, ev.y, z + 0.4, ev.dmg, ev.crit ? accent : 0xffffff, ev.crit);
        this.addTrauma(ev.crit ? 0.22 : 0.08);
        break;
      }
      case "player_hurt":
        this.sparks(ev.x, ev.y, 0.7, 0xff4a4a, 10, 7);
        this.number?.(ev.x, ev.y, 1.2, ev.dmg, 0xff5a5a, false);
        this.flash(0xff2a2a, 0.22, 5);
        this.addTrauma(0.35);
        break;
      case "blocked":
        this.sparks(ev.x, ev.y, 0.7, 0xbfe6ff, 8, 6);
        this.ring(ev.x, ev.y, 0.7, 0xbfe6ff, 0.2, 0.8, 0.2, 0.9, false);
        break;
      case "death": {
        const big = ev.kind === "boss";
        const c = big ? accent : lighten(hex(this.palette.key), 0.2);
        this.glow(ev.x, ev.y, 0.7, c, big ? 3 : 1, big ? 0.6 : 0.25);
        this.ring(ev.x, ev.y, 0.05, c, 0.2, big ? 4 : 1.4, big ? 0.6 : 0.35);
        this.stars(ev.x, ev.y, 0.7, c, big ? 30 : 8, big ? 2 : 0.8, 3);
        this.dust(ev.x, ev.y, big ? 16 : 6, big ? 3 : 1, 1.5, big ? 0.8 : 0.4);
        this.lights.push({ x: ev.x, y: ev.y, h: 1, r: big ? 9 : 3.5, color: c, life: 0, max: big ? 0.8 : 0.3 });
        if (big) this.addTrauma(0.8);
        break;
      }
      case "spawn":
        if (ev.kind === "enemy" || ev.kind === "boss") {
          this.ring(ev.x, ev.y, 0.05, accent, 0.2, 1.2, 0.3);
          this.dust(ev.x, ev.y, 6, 1, 1);
        }
        break;
      case "move_fx":
        switch (ev.fx) {
          case "jump":
            this.dust(ev.x, ev.y, 5, 0.8, 0.6);
            break;
          case "double_jump":
            this.ring(ev.x, ev.y, 0.3, 0xffffff, 0.2, 0.9, 0.3, 0.7);
            break;
          case "land":
            this.dust(ev.x, ev.y, 8, 1.6, 0.4, 0.36);
            break;
          case "step":
            if (this.r() < 0.6) this.dust(ev.x, ev.y, 1, 0.3, 0.3, 0.22);
            break;
          case "dash":
            this.dust(ev.x, ev.y, 6, 0.8, 0.4, 0.3);
            this.ring(ev.x, ev.y, 0.05, 0xffffff, 0.3, 1.2, 0.25, 0.6);
            break;
          case "wall_jump":
            // Kicked off the wall: a puff of dust at the body's height and a small ring where the foot pushed.
            this.dust(ev.x, ev.y, 6, 0.8, 0.6);
            this.ring(ev.x, ev.y, 0.6, 0xffffff, 0.15, 0.7, 0.22, 0.6, false);
            break;
          case "ground_pound":
            this.dust(ev.x, ev.y, 16, 3, 0.8, 0.5);
            this.ring(ev.x, ev.y, 0.05, 0xffffff, 0.3, 2.2, 0.35, 0.7);
            this.addTrauma(0.45);
            break;
          case "splash":
            this.droplets(ev.x, ev.y, lighten(this.look.water, 0.4), 12);
            this.ring(ev.x, ev.y, -0.18, 0xffffff, 0.2, 1, 0.4, 0.6);
            break;
          case "bounce":
            this.ring(ev.x, ev.y, 0.05, accent, 0.2, 1, 0.3);
            this.stars(ev.x, ev.y, 0.3, 0xffffff, 5);
            break;
          default:
            break;
        }
        break;
      case "shoot":
        this.glow(ev.x, ev.y, 0.7, elementColor(ev.variant), 0.5, 0.1);
        break;
      case "tell":
        this.stars(ev.x, ev.y, 1.6, accent, 3, 0.3, 0.5);
        break;
      case "explosion":
        this.explosion(ev.x, ev.y, ev.r, ev.element);
        break;
      case "pickup":
        this.stars(ev.x, ev.y, 0.5, accent, 8, 0.6, 2.5);
        this.ring(ev.x, ev.y, 0.05, accent, 0.15, 0.9, 0.3);
        break;
      case "object":
        if (ev.state === "break") {
          this.debris(ev.x, ev.y, this.look.wood, 12);
          this.dust(ev.x, ev.y, 8, 1, 1);
          this.onBreak?.(ev.x, ev.y);
          this.addTrauma(0.15);
        } else if (ev.state === "open") this.stars(ev.x, ev.y, 0.6, accent, 10, 0.8, 2);
        else if (ev.state === "on") {
          this.glow(ev.x, ev.y, 0.8, hex(this.palette.key), 1, 0.4);
          this.stars(ev.x, ev.y, 0.8, hex(this.palette.key), 6, 0.5, 1.5);
        } else if (ev.state === "use") this.ring(ev.x, ev.y, 0.05, accent, 0.2, 1, 0.3);
        break;
      case "checkpoint":
        this.stars(ev.x, ev.y, 0.6, hex(this.palette.key), 16, 1, 3);
        this.lights.push({ x: ev.x, y: ev.y, h: 1.2, r: 6, color: hex(this.palette.key), life: 0, max: 0.8 });
        break;
      case "respawn":
        this.ring(ev.x, ev.y, 0.05, 0xffffff, 0.2, 1.6, 0.5);
        this.stars(ev.x, ev.y, 0.7, accent, 10, 1, 1);
        break;
      case "shake":
        this.addTrauma(Math.min(1, 0.12 + ev.amount * 0.15));
        break;
      case "flash":
        this.flash(hex(ev.color, 0xffffff), 0.6, 4);
        break;
      case "boss":
        if (ev.state === "intro") this.addTrauma(0.5);
        if (ev.state === "phase") {
          this.flash(0xffffff, 0.35, 3);
          this.addTrauma(0.5);
        }
        break;
      default:
        break;
    }
  }

  flash(color: number, amt: number, decay: number): void {
    if (amt >= this.flashAmt) {
      this.flashColor = color;
      this.flashAmt = amt;
      this.flashDecay = decay;
    }
  }

  update(dt: number): void {
    this.flashAmt = Math.max(0, this.flashAmt - dt * this.flashDecay * this.flashAmt - dt * 0.2);
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i]!;
      l.life += dt;
      if (l.life >= l.max) this.lights.splice(i, 1);
    }
  }

  clear(): void {
    this.lights.length = 0;
    this.flashAmt = 0;
    this.trauma = 0;
  }
}
