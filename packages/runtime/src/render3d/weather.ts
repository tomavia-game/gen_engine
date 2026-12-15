/**
 * WEATHER ids as particle systems in 3D space, spawned in a volume around
 * what the camera sees: rain and storm streaks with splashes and lightning,
 * snow, embers, fireflies, leaves, petals, dust, rolling ground fog, spores
 * and bubbles.
 */
import { hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import type { Palette } from "@gen/design";
import type { BiomeLook } from "../assets/biomes";
import { PCELL } from "./textures";
import type { Particles } from "./particles";

/** #143: fog banks lie this far from the camera's focus, tiles (nearest, furthest): the player's surroundings stay clear. */
export const FOG_BANK_RING: readonly [number, number] = [8, 18];

export class Weather3 {
  private id = "none";
  private acc = 0;
  private r = rng(7);
  private lightningT = 4;
  onLightning: (() => void) | null = null;
  /** The haze colour the fog banks take (the open world's scene fog); null: a grey from the palette. */
  tint: number | null = null;

  /**
   * `open`: the game is an open world (`spec.open`). Only fog differs: an open world draws its fog as
   * distance haze (open/fogHaze.ts) and gets #143's faint ground banks in a ring; the regional diorama
   * has no haze, so it keeps the rolling fog through the view.
   */
  constructor(private ps: Particles, private palette: Palette, private look: BiomeLook, private quality: "low" | "high", private open: boolean) {}

  set(id: string, palette?: Palette, look?: BiomeLook): void {
    this.id = id || "none";
    if (palette) this.palette = palette;
    if (look) this.look = look;
    this.ps.clear();
  }

  /** Per second, at high quality. */
  private rate(): number {
    switch (this.id) {
      case "rain": return 260;
      case "storm": return 520;
      case "snow": return 110;
      case "embers": return 60;
      case "fireflies": return 9;
      case "leaves": return 14;
      case "petals": return 18;
      case "dust": return 30;
      case "fog": return this.open ? 5 : 9;
      case "spores": return 20;
      case "bubbles": return 16;
      default: return 0;
    }
  }

  update(dt: number, fx: number, fy: number): void {
    if (this.id === "none") return this.ps.update(dt);
    const rate = this.rate() * (this.quality === "low" ? 0.4 : 1);
    this.acc += rate * dt;
    const r = this.r;
    const o = this.ps.make();
    while (this.acc >= 1) {
      this.acc -= 1;
      // Spawn volume: wider than the view, reaching further north (away from the camera).
      const x = fx + (r() - 0.5) * 34, y = fy - 16 + r() * 26;
      switch (this.id) {
        case "rain":
        case "storm": {
          const sp = this.id === "storm" ? 24 : 18;
          Object.assign(o, { cell: PCELL.streak, x, y, z: 6 + r() * 4, vx: this.id === "storm" ? -3 : -1, vy: 0, vz: -sp, max: 0.55, size: 0.5, size1: 0.5, color: mix(0xcfe6ff, hex(this.palette.haze), 0.3), alpha: 0.45, alpha1: 0.45, rot: Math.PI / 2 + 0.08, vr: 0, add: false, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          if (r() < 0.25) {
            Object.assign(o, { cell: PCELL.ring, x: x - 0.5, y, z: 0.03, vx: 0, vy: 0, vz: 0, max: 0.3, size: 0.05, size1: 0.45, color: 0xdfefff, alpha: 0.5, alpha1: 0, rot: 0, add: true, flat: true });
            o.x = fx + (r() - 0.5) * 30;
            o.y = fy - 12 + r() * 20;
            this.ps.emit(o);
          }
          break;
        }
        case "snow":
          Object.assign(o, { cell: PCELL.flake, x, y, z: 7 + r() * 3, vx: (r() - 0.5) * 0.8, vy: (r() - 0.5) * 0.6, vz: -1.2 - r() * 0.8, max: 7, size: 0.1 + r() * 0.12, size1: 0.1, color: 0xffffff, alpha: 0.9, alpha1: 0.6, rot: r() * 6, vr: (r() - 0.5) * 2, add: false, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          break;
        case "embers":
          Object.assign(o, { cell: PCELL.dot, x, y, z: r() * 1.5, vx: (r() - 0.5) * 0.8, vy: (r() - 0.5) * 0.8, vz: 0.8 + r() * 1.2, max: 3 + r() * 2, size: 0.08 + r() * 0.08, size1: 0.02, color: r() < 0.5 ? 0xffb040 : 0xff6a20, alpha: 1, alpha1: 0, rot: 0, vr: 0, add: true, flat: false, drag: 0.2, gravity: 0 });
          this.ps.emit(o);
          break;
        case "fireflies":
          Object.assign(o, { cell: PCELL.glow, x, y, z: 0.4 + r() * 2, vx: (r() - 0.5) * 0.6, vy: (r() - 0.5) * 0.6, vz: (r() - 0.5) * 0.3, max: 4 + r() * 3, size: 0.28, size1: 0.2, color: lighten(hex(this.palette.accent), 0.3), alpha: 0.95, alpha1: 0, rot: 0, vr: 0, add: true, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          break;
        case "leaves":
        case "petals":
          Object.assign(o, { cell: this.id === "leaves" ? PCELL.leaf : PCELL.petal, x, y, z: 5 + r() * 4, vx: 0.8 + r() * 0.8, vy: (r() - 0.5) * 0.6, vz: -0.7 - r() * 0.5, max: 9, size: 0.2 + r() * 0.12, size1: 0.18, color: this.id === "leaves" ? mix(this.look.foliage, 0xd0702a, r()) : mix(0xffc0d8, 0xffffff, r() * 0.5), alpha: 1, alpha1: 0.8, rot: r() * 6, vr: (r() - 0.5) * 4, add: false, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          break;
        case "dust":
          Object.assign(o, { cell: PCELL.dot, x, y, z: r() * 3, vx: (r() - 0.5) * 0.4, vy: (r() - 0.5) * 0.4, vz: (r() - 0.5) * 0.2, max: 4, size: 0.06 + r() * 0.06, size1: 0.06, color: lighten(hex(this.palette.haze), 0.4), alpha: 0.55, alpha1: 0, rot: 0, vr: 0, add: true, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          break;
        case "fog": {
          if (!this.open) {
            Object.assign(o, { cell: PCELL.smoke, x, y, z: 0.3 + r() * 0.6, vx: 0.4 + r() * 0.3, vy: (r() - 0.5) * 0.2, vz: 0, max: 8, size: 3 + r() * 3, size1: 5, color: hex(this.palette.haze), alpha: 0.13, alpha1: 0, rot: r() * 6, vr: (r() - 0.5) * 0.1, add: false, flat: false, drag: 0, gravity: 0, smoke: true });
            this.ps.emit(o);
            break;
          }
          // #143: the haze itself is the scene fog (open/fogHaze.ts). These are thin banks lying on the
          // ground, faint and slow, in a ring away from the player: never a sprite over the lens.
          const ang = r() * Math.PI * 2, rad = FOG_BANK_RING[0] + r() * (FOG_BANK_RING[1] - FOG_BANK_RING[0]);
          Object.assign(o, { cell: PCELL.smoke, x: fx + Math.cos(ang) * rad, y: fy + Math.sin(ang) * rad, z: 0.04, vx: 0.25 + r() * 0.15, vy: (r() - 0.5) * 0.1, vz: 0, max: 10, size: 4 + r() * 3, size1: 7, color: this.tint ?? mix(lighten(hex(this.palette.haze), 0.3), 0xd0d4da, 0.7), alpha: 0.07, alpha1: 0, rot: r() * 6, vr: (r() - 0.5) * 0.05, add: false, flat: true, drag: 0, gravity: 0, smoke: true });
          this.ps.emit(o);
          break;
        }
        case "spores":
          Object.assign(o, { cell: PCELL.glow, x, y, z: r() * 2, vx: (r() - 0.5) * 0.3, vy: (r() - 0.5) * 0.3, vz: 0.25 + r() * 0.3, max: 6, size: 0.16, size1: 0.1, color: lighten(hex(this.palette.accent), 0.2), alpha: 0.85, alpha1: 0, rot: 0, vr: 0, add: true, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          break;
        case "bubbles":
          Object.assign(o, { cell: PCELL.bubble, x, y, z: r() * 0.5, vx: (r() - 0.5) * 0.3, vy: 0, vz: 0.9 + r() * 0.8, max: 4, size: 0.12 + r() * 0.16, size1: 0.2, color: 0xdff8ff, alpha: 0.75, alpha1: 0, rot: 0, vr: 0, add: false, flat: false, drag: 0, gravity: 0 });
          this.ps.emit(o);
          break;
      }
    }
    if (this.id === "storm") {
      this.lightningT -= dt;
      if (this.lightningT <= 0) {
        this.lightningT = 3 + r() * 6;
        this.onLightning?.();
      }
    }
    this.ps.update(dt);
  }
}
