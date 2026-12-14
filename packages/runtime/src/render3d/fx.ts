/**
 * Feedback driven by sim events, in 3D: sparks that burst in the air, dust
 * that settles, flat shock rings on the ground, death bursts, explosions with
 * a light flash, screen shake and the white or coloured flash. Mirrors the 2D
 * Fx so both renderers answer the same events the same way.
 */
import { VEHICLE, type SimEvent } from "@gen/spec";
import type { Palette } from "@gen/design";
import { elementColor, hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import type { BiomeLook } from "../assets/biomes";
import { PCELL } from "./textures";
import type { Particles } from "./particles";
import { crashLook, rearWheels, skidMarks, type SkidMark } from "./open/feedback";

/**
 * The vehicle blast and the generic explosion (docs/feedback/streams/b-visuals.md, Design 2 and 4).
 * Times in seconds, sizes in tiles, counts at high quality (low quality halves them).
 */
/** The colour of a fire or fuel blast; the painted explosion flipbook is drawn only for it. */
export const FIRE_ORANGE = 0xff8a2a;
export const BLAST = {
  /** White flash over the screen: one or two frames (about 40 ms). */
  flash: 0.6,
  flashDecay: 45,
  /** The smoke column starts a few frames after the flash. */
  smokeDelay: 0.05,
  /** Fireball: hot core, rolling orange body, dark edge; fraction of the blast radius. */
  fireballPuffs: 14,
  fireballLife: 0.75,
  fireballSize: 0.75,
  /** Ground shock ring, to this many radii. */
  ringTo: 1.5,
  ringLife: 0.45,
  sparks: 30,
  /** Spark life, a range. */
  sparkLife: [0.5, 1.5] as readonly [number, number],
  /** Debris chunks thrown out (a range), their life and gravity. */
  debrisMin: 6,
  debrisMax: 10,
  debrisLife: 2.4,
  debrisGravity: 20,
  /** Smoke column: puffs emitted over `smokeFor` seconds, each rising for `smokeLife`. */
  smokePuffs: 16,
  smokeFor: 1.4,
  smokeLife: 2.6,
  /** Light: radius in blast radii, seconds. */
  lightR: 4,
  lightLife: 0.7,
  /** Camera trauma (0..1) by camera: the chase camera takes the full shake, the closer views less. */
  shake: { chase: 1, overhead: 0.6, first: 0.5 } as Readonly<Record<"chase" | "overhead" | "first", number>>,
  /** Flipbook (`fx:explosion` frames): how long each of eight frames is held, ms (about 560 in all), and size in blast radii. */
  flipHold: [40, 50, 60, 70, 75, 80, 90, 95] as readonly number[],
  flipSize: 2.2,
  /** Scorch mark radius in blast radii. */
  scorch: 1.1,
} as const;

/** What the renderer knows about a vehicle that blew up (its own record of it). */
export interface BlastVehicle {
  kind: string;
  /** Heading, sim radians. */
  dir: number;
  /** Length and width, tiles. */
  len: number;
  wid: number;
  x: number;
  y: number;
}

/**
 * Painted effect art a renderer can play when the bundle resolves it (`fx:explosion` frames as
 * a flipbook, `fx:debris_metal` frames as chunks). Absent or false: the procedural stand-in.
 */
export interface FxArtSink {
  has(name: "explosion" | "debris" | "fire" | "smoke"): boolean;
  /** One painted flame standing this frame (`fx:fire`), foot at world height `z`, `h` tiles tall, loop phase 0..1. */
  flame(x: number, y: number, z: number, h: number, phase: number, alpha?: number): void;
  /** One painted smoke puff (`fx:smoke`), the same arguments as Fx3.puff. */
  puff(x: number, y: number, z: number, size: number, rise: number, life: number, color: number, alpha: number, vx?: number, vy?: number): void;
  /** Play a flipbook once at a point (`z` above the ground), `size` tiles wide over `life` seconds. */
  flipbook(name: "explosion", x: number, y: number, z: number, size: number, holdMs: readonly number[]): void;
  /** One thrown chunk with gravity and one bounce. */
  chunk(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number): void;
}

export interface TempLight {
  x: number;
  y: number;
  h: number;
  r: number;
  color: number;
  life: number;
  max: number;
}

/** Blast radius used when only the destruction event announces a vehicle blast. */
const BLAST_R = VEHICLE.explodeRadius;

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
  /** Scorch mark sink (x, y, radius): the open world's decal layer. */
  onScorch: ((x: number, y: number, r: number) => void) | null = null;
  /** Where water is not drawn although the sim says water (open sky between islands): no splash there. */
  noWater: ((x: number, y: number) => boolean) | null = null;
  /**
   * The vehicle an explosion at (x, y) belongs to, from the renderer's own record (a car that was
   * burning there; `id` when the event names it), or null for any other explosion.
   */
  vehicleAt: ((x: number, y: number, id?: number) => BlastVehicle | null) | null = null;
  /** The vehicle layer's kind of a vehicle by id, or null: a mount (an animal) gets no smoke, sparks or blast. */
  vehicleKind: ((id: number) => string | null) | null = null;
  /** The open world's record of a vehicle (where it is drawn, its heading and size), for skids. */
  vehicleShape: ((id: number) => { x: number; y: number; dir: number; kind: string; len: number; wid: number; speed: number } | null) | null = null;
  /** Skid mark sink: the open world's skid decal layer. */
  onSkid: ((m: SkidMark) => void) | null = null;
  /** The id of the vehicle the player drives (-1 on foot), so only the player's own crash shakes the camera. */
  ownVehicle: () => number = () => -1;
  /** The camera the open world draws with, for the blast's shake. */
  view: "overhead" | "chase" | "first" = "overhead";
  /** Painted effect art, when the bundle has it. */
  art: FxArtSink | null = null;
  /** Emissions scheduled a little later (the smoke column after the fireball). */
  private later: { t: number; run: () => void }[] = [];
  /** Blasts drawn in the last moment, so one blast announced by two events draws once. */
  private recent: { x: number; y: number; t: number }[] = [];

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

  sparks(x: number, y: number, z: number, color: number, n: number, speed = 7, life: readonly [number, number] = [0.2, 0.45]): void {
    const o = this.ps.make();
    for (let i = 0; i < this.n(n); i++) {
      const a = this.r() * Math.PI * 2, e = (this.r() - 0.3) * 1.6;
      const sp = speed * (0.4 + this.r() * 0.8);
      Object.assign(o, {
        cell: PCELL.spark, x, y, z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(a) * Math.cos(e) * sp, vz: Math.sin(e) * sp + 2,
        max: life[0] + this.r() * (life[1] - life[0]), size: 0.18 + this.r() * 0.1, size1: 0.04, color: i % 3 === 0 ? 0xffffff : color,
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
      size, size1: size * 0.2, color: this.r() < 0.5 ? 0xffb040 : 0xff6a20, alpha: 0.9, alpha1: 0, add: true, flat: false, upright: true, drag: 0, gravity: 0, vr: 0,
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

  /** A fireball: a white-hot core, rolling orange puffs, a darker rim; or the bundle's flipbook. */
  fireball(x: number, y: number, r: number, color = FIRE_ORANGE, scale = 1): void {
    const R = r * BLAST.fireballSize * scale;
    // The painted flipbook is a fuel fire: only for a fire-coloured blast. Ice, poison and the rest keep their own colour.
    if (color === FIRE_ORANGE && this.art?.has("explosion")) {
      this.art.flipbook("explosion", x, y, R * 0.35, r * BLAST.flipSize * scale, BLAST.flipHold);
      this.glow(x, y, R * 0.5, 0xfff0c0, R * 1.1, 0.18, 1);
      return;
    }
    this.glow(x, y, R * 0.5, 0xfff6d8, R * 1.2, 0.16, 1);
    const o = this.ps.make();
    const n = this.n(BLAST.fireballPuffs);
    for (let i = 0; i < n; i++) {
      const a = this.r() * Math.PI * 2, e = this.r();
      const sp = R * (0.8 + this.r() * 1.4);
      const hot = i < n * 0.35;
      Object.assign(o, {
        cell: PCELL.smoke, x: x + Math.cos(a) * R * 0.2, y: y + Math.sin(a) * R * 0.2, z: R * (0.25 + e * 0.4),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.2 + e * 2.4, max: BLAST.fireballLife * (hot ? 0.55 : 0.8 + this.r() * 0.4),
        size: R * (hot ? 0.7 : 0.9), size1: R * (hot ? 1.2 : 1.9), color: hot ? 0xffe2a0 : mix(color, 0xff5a10, this.r() * 0.5),
        alpha: 1, alpha1: 0, drag: 3.2, gravity: 0, rot: this.r() * 6, vr: (this.r() - 0.5) * 2, add: true, flat: false, smoke: false,
      });
      this.ps.emit(o);
    }
    // The dark rim the fire rolls into.
    for (let i = 0; i < this.n(8); i++) {
      const a = this.r() * Math.PI * 2;
      Object.assign(o, {
        cell: PCELL.smoke, x: x + Math.cos(a) * R * 0.5, y: y + Math.sin(a) * R * 0.5, z: R * 0.6,
        vx: Math.cos(a) * R * 1.5, vy: Math.sin(a) * R * 1.5, vz: 2 + this.r() * 1.5, max: 0.9 + this.r() * 0.4,
        size: R * 0.8, size1: R * 1.8, color: 0x2a2220, alpha: 0.55, alpha1: 0, drag: 3, gravity: 0, rot: this.r() * 6, vr: 0.8, add: false, flat: false, smoke: true,
      });
      this.ps.emit(o);
    }
  }

  /** Dark smoke rising in a column for a while after a blast or over a fire. */
  smokeColumn(x: number, y: number, r: number, puffs: number, over: number, color = 0x26211f): void {
    const n = this.n(puffs);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * over;
      const k = 1 - i / n;
      this.after(t, () => this.puff(x + (this.r() - 0.5) * r * 0.5, y + (this.r() - 0.5) * r * 0.5, r * 0.35, r * (0.45 + 0.25 * k), 2 + this.r() * 1.2, BLAST.smokeLife * (0.8 + this.r() * 0.4), color, 0.75 * (0.5 + 0.5 * k)));
    }
  }

  /** One smoke puff that rises and grows: vehicles' damage smoke and the blast's column. */
  puff(x: number, y: number, z: number, size: number, rise: number, life: number, color: number, alpha: number, vx = 0, vy = 0): void {
    const o = this.ps.make();
    Object.assign(o, {
      cell: PCELL.smoke, x, y, z, vx: vx + (this.r() - 0.5) * 0.5, vy: vy + (this.r() - 0.5) * 0.5, vz: rise * (0.7 + this.r() * 0.6),
      max: life, size, size1: size * 2.4, color, alpha, alpha1: 0, drag: 0.6, gravity: 0, rot: this.r() * 6, vr: (this.r() - 0.5) * 1.2, add: false, flat: false, upright: true, smoke: true,
    });
    this.ps.emit(o);
  }

  /** A vehicle stage's smoke puff: the painted sequence when the bundle has `fx:smoke`, the procedural puff otherwise. */
  stagePuff(x: number, y: number, z: number, size: number, rise: number, life: number, color: number, alpha: number): void {
    if (this.art?.has("smoke")) this.art.puff(x, y, z, size, rise, life, color, alpha);
    else this.puff(x, y, z, size, rise, life, color, alpha);
  }

  /** Chunks thrown by a blast: painted debris when the bundle has it, dark shards otherwise. They fall and bounce. */
  chunks(x: number, y: number, r: number, n: number, color = 0x2c2a2a): void {
    const art = this.art?.has("debris") ? this.art : null;
    const o = this.ps.make();
    for (let i = 0; i < n; i++) {
      const a = this.r() * Math.PI * 2;
      const sp = r * (1.6 + this.r() * 2.2);
      const vz = 5 + this.r() * 6;
      const life = BLAST.debrisLife * (0.8 + this.r() * 0.4);
      const size = 0.3 + this.r() * 0.3;
      if (art) {
        art.chunk(x, y, 0.6, Math.cos(a) * sp, Math.sin(a) * sp, vz, size * 1.4, life);
        continue;
      }
      Object.assign(o, {
        cell: i % 3 === 0 ? PCELL.square : PCELL.shard, x, y, z: 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz,
        max: life, size, size1: size * 0.8, color: mix(color, i % 2 ? 0x000000 : 0x6a4a3a, 0.3),
        alpha: 1, alpha1: 0.7, add: false, flat: false, bounces: 1, gravity: BLAST.debrisGravity, drag: 0.4, rot: this.r() * 6, vr: (this.r() - 0.5) * 14,
      });
      this.ps.emit(o);
      // A spark trails some of them.
      if (i % 2 === 0) this.sparks(x, y, 0.6, 0xffa040, 1, sp);
    }
  }

  /** Whether a blast was already drawn at this point a moment ago (two events announcing one blast). */
  private claimed(x: number, y: number): boolean {
    return this.recent.some((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < 2.25);
  }

  private remember(x: number, y: number): void {
    this.recent.push({ x, y, t: 0.25 });
  }

  /** A generic explosion: element-coloured flash, fireball, ring, sparks, smoke and, for fire, a scorch mark. */
  explosion(x: number, y: number, r: number, element: string): void {
    const c = element && element !== "none" ? elementColor(element) : 0xffa040;
    const fire = !element || element === "none" || element === "fire";
    this.fireball(x, y, r, fire ? FIRE_ORANGE : c, 0.8);
    this.ring(x, y, 0.05, lighten(c, 0.3), r * 0.3, r * 1.2, 0.38);
    this.ring(x, y, 0.05, 0xffffff, r * 0.2, r * 0.85, 0.24);
    this.sparks(x, y, 0.5, c, 18 + Math.round(r * 6), 8 + r * 2);
    this.smokeColumn(x, y, r * 0.8, 6, 0.6, mix(0x3a3036, hex(this.palette.shadow), 0.4));
    this.lights.push({ x, y, h: 1.2, r: r * 3.2, color: c, life: 0, max: 0.4 });
    this.flash(0xfff4e0, 0.25, 6);
    if (fire) this.onScorch?.(x, y, r * 0.6);
    this.addTrauma(Math.min(0.7, 0.2 + r * 0.12));
  }

  /**
   * A vehicle blowing up: a white flash frame, the fireball, a shock ring on the ground, sparks,
   * 6 to 10 chunks of the body thrown out (more for a heavy), a smoke column that rises for a couple
   * of seconds, a big light, a strong shake and a scorch mark. `kind` sizes it; `dir` throws the
   * chunks a little along the body.
   */
  vehicleBlast(x: number, y: number, r: number, kind: string, dir: number): void {
    const big = kind === "heavy" || kind === "boat" ? 1.25 : kind === "bike" ? 0.7 : 1;
    this.flash(0xffffff, BLAST.flash, BLAST.flashDecay);
    this.glow(x, y, 1, 0xffffff, r * 1.4 * big, 0.12, 1);
    this.fireball(x, y, r, FIRE_ORANGE, big);
    this.ring(x, y, 0.06, 0xffd8a0, r * 0.3, r * BLAST.ringTo * big, BLAST.ringLife, 0.9);
    this.ring(x, y, 0.06, 0xffffff, r * 0.2, r * 0.9, 0.22, 0.8);
    this.sparks(x, y, 0.7, 0xffb050, BLAST.sparks, 10 + r * 2, BLAST.sparkLife);
    const span = BLAST.debrisMax - BLAST.debrisMin;
    const n = Math.round((BLAST.debrisMin + this.r() * span) * big);
    this.chunks(x + Math.cos(dir) * 0.3, y + Math.sin(dir) * 0.3, r * 0.6, this.quality === "low" ? Math.max(BLAST.debrisMin - 2, Math.round(n * 0.6)) : n);
    this.dust(x, y, 10, r * 0.8, 0.8, 0.6);
    this.after(BLAST.smokeDelay, () => this.smokeColumn(x, y, r * big, BLAST.smokePuffs, BLAST.smokeFor));
    this.lights.push({ x, y, h: 1.6, r: r * BLAST.lightR * big, color: 0xffa040, life: 0, max: BLAST.lightLife });
    this.onScorch?.(x, y, r * BLAST.scorch * big);
    this.addTrauma(BLAST.shake[this.view]);
  }

  /** Run `fn` after `t` seconds of effect time. */
  private after(t: number, fn: () => void): void {
    if (t <= 0) fn();
    else this.later.push({ t, run: fn });
  }

  /** An explosion event: a vehicle's blast when the renderer knows a vehicle blew up there, else the generic one. */
  private onExplosion(x: number, y: number, r: number, element: string, source?: number): void {
    if (this.claimed(x, y)) return;
    // An animal does not explode: if the sim fires one for a mount, nothing is drawn.
    if (source !== undefined && this.vehicleKind?.(source) === "mount") return;
    const v = this.vehicleAt?.(x, y, source) ?? null;
    this.remember(x, y);
    if (v) this.vehicleBlast(x, y, r, v.kind, v.dir);
    else this.explosion(x, y, r, element);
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
            if (this.noWater?.(ev.x, ev.y)) break;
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
        this.onExplosion(ev.x, ev.y, ev.r, ev.element, ev.source);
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
      case "destruct":
        this.onDestruct(ev);
        break;
      case "crash":
        this.crash(ev);
        break;
      case "vehicle":
        if (ev.state === "skid") this.skid(ev.id, ev.x, ev.y);
        break;
      case "race": {
        // A race gate passed: a gold ring bursts out from it, stars and a light; the last gate bigger.
        const last = ev.i >= ev.of;
        this.ring(ev.x, ev.y, 0.08, 0xffd24a, 0.4, last ? 4 : 2.6, 0.5, 0.95);
        this.ring(ev.x, ev.y, 1.2, 0xfff2b0, 0.3, last ? 2.4 : 1.6, 0.35, 0.8, false);
        this.stars(ev.x, ev.y, 1.2, 0xffd24a, last ? 18 : 10, 1.4, 2.5);
        this.lights.push({ x: ev.x, y: ev.y, h: 1.6, r: last ? 9 : 6, color: 0xffd24a, life: 0, max: 0.6 });
        break;
      }
      case "secret": {
        // A stash or collectible found: a burst of glints and a light where it was (its glint goes out).
        const c = lighten(accent, 0.25);
        this.glow(ev.x, ev.y, 0.6, c, 0.9, 0.45, 1);
        this.stars(ev.x, ev.y, 0.6, c, 14, 0.8, 2.6);
        this.ring(ev.x, ev.y, 0.06, c, 0.2, 1.4, 0.4, 0.85);
        this.lights.push({ x: ev.x, y: ev.y, h: 1, r: 5, color: c, life: 0, max: 0.7 });
        break;
      }
      case "building":
        // In or out of an ordinary building: a short warm flash of the room's light at the door.
        this.glow(ev.x, ev.y, 1.0, 0xffd08a, 0.9, 0.3, 0.9);
        this.ring(ev.x, ev.y, 0.06, 0xffd08a, 0.2, 1.1, 0.3, 0.6);
        this.lights.push({ x: ev.x, y: ev.y, h: 1.4, r: 4.5, color: 0xffc070, life: 0, max: ev.state === "enter" ? 0.35 : 0.5 });
        break;
      default:
        break;
    }
  }

  /**
   * A skid: tyre smoke puffs at the rear wheels and short dark marks on the road (the open
   * world's skid layer). Without the renderer's record of the vehicle, smoke at its centre.
   */
  private skid(id: number, x: number, y: number): void {
    const v = this.vehicleShape?.(id) ?? null;
    const at = v ? rearWheels(v.x, v.y, v.dir, v.len, v.wid, v.kind) : [{ x, y }];
    for (const w of at)
      for (let i = 0; i < this.n(3); i++) this.puff(w.x, w.y, 0.15, 0.35, 0.7, 0.9 + this.r() * 0.4, 0xd8d6d2, 0.5, v ? -Math.cos(v.dir) * 0.8 : 0, v ? -Math.sin(v.dir) * 0.8 : 0);
    if (v && this.onSkid) for (const m of skidMarks(v.x, v.y, v.dir, v.len, v.wid, v.kind, v.speed)) this.onSkid(m);
  }

  /** A crash: sparks thrown toward what was hit and dust, both by impact speed; the camera kicks for the player's own vehicle only. */
  private crash(ev: Extract<SimEvent, { t: "crash" }>): void {
    const c = crashLook(ev.x, ev.y, ev.speed, ev.id === this.ownVehicle(), ev.nx, ev.ny);
    if (c.aim) {
      const o = this.ps.make();
      for (let i = 0; i < this.n(c.sparks); i++) {
        // A cone of about 70 degrees round the contact normal, bouncing up off the impact.
        const a = Math.atan2(c.aim.y, c.aim.x) + (this.r() - 0.5) * 1.2;
        const sp = c.speed * (0.5 + this.r() * 0.8);
        Object.assign(o, {
          cell: PCELL.spark, x: c.at.x, y: c.at.y, z: 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1.5 + this.r() * 3,
          max: 0.25 + this.r() * 0.3, size: 0.18 + this.r() * 0.1, size1: 0.04, color: i % 3 === 0 ? 0xffffff : 0xffd890,
          alpha: 1, alpha1: 0, drag: 3, gravity: 14, rot: this.r() * 6, vr: 0, add: true, flat: false,
        });
        this.ps.emit(o);
      }
    } else this.sparks(c.at.x, c.at.y, 0.5, 0xffd890, c.sparks, c.speed);
    this.dust(c.at.x, c.at.y, c.dust, 0.6 + c.k, 0.6, 0.3 + c.k * 0.2);
    if (c.k > 0.5) this.glow(c.at.x, c.at.y, 0.5, 0xffe0a0, 0.5 + c.k * 0.5, 0.1, 0.9);
    if (c.trauma > 0) this.addTrauma(c.trauma);
  }

  /**
   * A vehicle's change of damage stage (destruction.ts). Dented and smoking get a one-shot puff or
   * spark burst (the lasting smoke is the vehicle layer's); "wreck" is the blast, which the sim
   * fires in the same tick as the explosion: whichever comes first draws it, once.
   */
  private onDestruct(ev: Extract<SimEvent, { t: "destruct" }>): void {
    if (this.vehicleKind?.(ev.id) === "mount") {
      // The sim's one event for a mount: it is hurt and runs off. A scuff of dust where it stood, nothing else.
      if (ev.stage === "gone") this.dust(ev.x, ev.y, 8, 1.2, 0.8, 0.4);
      return;
    }
    if (ev.stage === "dented") {
      this.puff(ev.x, ev.y, 0.6, 0.5, 1.2, 0.9, 0xb4b2ae, 0.55);
      this.sparks(ev.x, ev.y, 0.5, 0xffd080, 4, 4);
    } else if (ev.stage === "smoking") {
      this.puff(ev.x, ev.y, 0.7, 0.8, 1.6, 1.4, 0x2e2b2a, 0.75);
      this.sparks(ev.x, ev.y, 0.6, 0xffb050, 10, 5, [0.3, 0.7]);
    } else if (ev.stage === "wreck" && !this.claimed(ev.x, ev.y)) {
      this.remember(ev.x, ev.y);
      const v = this.vehicleAt?.(ev.x, ev.y, ev.id) ?? null;
      this.vehicleBlast(ev.x, ev.y, BLAST_R, v?.kind ?? "car", v?.dir ?? ev.dir);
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
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i]!;
      l.t -= dt;
      if (l.t <= 0) {
        this.later.splice(i, 1);
        l.run();
      }
    }
    for (let i = this.recent.length - 1; i >= 0; i--) if ((this.recent[i]!.t -= dt) <= 0) this.recent.splice(i, 1);
    this.flashAmt = Math.max(0, this.flashAmt - dt * this.flashDecay * this.flashAmt - dt * 0.2);
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i]!;
      l.life += dt;
      if (l.life >= l.max) this.lights.splice(i, 1);
    }
  }

  clear(): void {
    this.later.length = 0;
    this.recent.length = 0;
    this.lights.length = 0;
    this.flashAmt = 0;
    this.trauma = 0;
  }
}
