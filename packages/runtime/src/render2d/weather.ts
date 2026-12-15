/**
 * Weather particles for every WEATHER id. Screen space with camera parallax:
 * when the view moves, particles shift as if they sat at a depth in the
 * world. Lit weather (rain, snow, leaves) sits under the lighting layer;
 * glowing weather (embers, fireflies, spores) sits over it.
 */
import { Container, Sprite, type Texture } from "pixi.js";
import type { Palette } from "@gen/design";
import { hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import type { SharedTextures } from "./context";
import type { BiomeLook } from "../assets/biomes";

interface WP {
  s: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number;
  phase: number;
  size: number;
  alpha: number;
}

export interface WeatherDef {
  tex: keyof SharedTextures["particle"];
  count: number;
  glow: boolean;
  /** Velocity in screen heights per second. */
  vx: [number, number];
  vy: [number, number];
  size: [number, number];
  alpha: [number, number];
  sway: number;
  spin: number;
  colors: number[];
  /** Restrict to the lower part of the screen (fog). */
  band?: [number, number];
  stretch?: number;
  pulse?: boolean;
}

/**
 * The particle definition of a WEATHER id. `open`: the game is an open world (`spec.open`). Only
 * fog differs: an open world gets #143's faint banks along the bottom edge (its 3D views carry the
 * fog as distance haze); a regional game keeps the rolling fog over the lower part of the screen,
 * which is all the fog it has.
 */
export function weatherDef(id: string, p: Palette, look: BiomeLook, open: boolean): WeatherDef | null {
  const haze = hex(p.haze);
  switch (id) {
    case "rain":
    case "storm":
      return { tex: "streak", count: id === "storm" ? 360 : 200, glow: false, vx: [-0.25, -0.18], vy: [1.6, 2.1], size: [0.022, 0.03], alpha: [0.25, 0.5], sway: 0, spin: 0, colors: [lighten(haze, 0.4)], stretch: 1 };
    case "snow":
      return { tex: "flake", count: 170, glow: false, vx: [-0.05, 0.03], vy: [0.06, 0.16], size: [0.006, 0.016], alpha: [0.6, 1], sway: 0.03, spin: 0, colors: [0xffffff, 0xeaf4ff] };
    case "embers":
      return { tex: "dot", count: 80, glow: true, vx: [-0.04, 0.04], vy: [-0.16, -0.05], size: [0.005, 0.011], alpha: [0.6, 1], sway: 0.04, spin: 0, colors: [0xffa040, 0xff6a20, 0xffd070], pulse: true };
    case "fireflies":
      return { tex: "dot", count: 45, glow: true, vx: [-0.02, 0.02], vy: [-0.02, 0.02], size: [0.008, 0.014], alpha: [0.5, 1], sway: 0.05, spin: 0, colors: [0xfff27a, 0xd8ff7a], pulse: true };
    case "leaves":
      return { tex: "leaf", count: 45, glow: false, vx: [0.02, 0.08], vy: [0.05, 0.11], size: [0.012, 0.02], alpha: [0.8, 1], sway: 0.06, spin: 2.5, colors: [look.foliage, mix(look.foliage, 0xe0902a, 0.5), 0xd0702a, 0xb84a24] };
    case "petals":
      return { tex: "petal", count: 55, glow: false, vx: [0.03, 0.1], vy: [0.03, 0.08], size: [0.008, 0.013], alpha: [0.8, 1], sway: 0.05, spin: 3, colors: [0xffc2dc, 0xffe0ee, 0xff9ac4] };
    case "dust":
      return { tex: "dot", count: 90, glow: false, vx: [-0.01, 0.02], vy: [-0.01, 0.01], size: [0.003, 0.006], alpha: [0.25, 0.55], sway: 0.02, spin: 0, colors: [lighten(hex(p.key), 0.4)] };
    case "fog":
      if (!open) return { tex: "smoke", count: 16, glow: false, vx: [0.01, 0.03], vy: [-0.003, 0.003], size: [0.4, 0.7], alpha: [0.22, 0.36], sway: 0, spin: 0, colors: [lighten(haze, 0.3)], band: [0.55, 1.05] };
      // #143: thin, faint, grey banks along the bottom edge, clear of the player at the centre of the
      // view (the 2D top view has no distance to haze); the lighting layer darkens them at night.
      return { tex: "smoke", count: 12, glow: false, vx: [0.006, 0.016], vy: [-0.002, 0.002], size: [0.18, 0.3], alpha: [0.1, 0.18], sway: 0, spin: 0, colors: [mix(lighten(haze, 0.3), 0xd0d4da, 0.7)], band: [0.94, 1.1] };
    case "spores":
      return { tex: "dot", count: 60, glow: true, vx: [-0.015, 0.015], vy: [-0.05, -0.015], size: [0.006, 0.012], alpha: [0.4, 0.9], sway: 0.03, spin: 0, colors: [hex(p.accent), lighten(hex(p.accent), 0.4)], pulse: true };
    case "bubbles":
      return { tex: "bubble", count: 50, glow: false, vx: [-0.01, 0.01], vy: [-0.12, -0.05], size: [0.008, 0.02], alpha: [0.4, 0.8], sway: 0.03, spin: 0, colors: [0xdff8ff] };
    default:
      return null;
  }
}

export class Weather {
  readonly under = new Container();
  readonly over = new Container();
  private ps: WP[] = [];
  private def: WeatherDef | null = null;
  private id = "";
  private time = 0;
  private lastCam: { x: number; y: number } | null = null;
  private nextLightning = 4;
  /** Called when a storm lightning strike happens. */
  onLightning: (() => void) | null = null;
  private r = rng(1234);

  /** `open`: the game is an open world (`spec.open`); it picks the fog (weatherDef). */
  constructor(private tex: SharedTextures, private palette: Palette, private look: BiomeLook, private quality: "low" | "high", private open: boolean) {
    this.over.blendMode = "add";
  }

  set(id: string, palette?: Palette, look?: BiomeLook): void {
    if (palette) this.palette = palette;
    if (look) this.look = look;
    if (id === this.id && !palette) return;
    this.id = id;
    for (const p of this.ps) p.s.destroy();
    this.ps = [];
    this.def = weatherDef(id, this.palette, this.look, this.open);
    if (!this.def) return;
    const d = this.def;
    const n = Math.round(d.count * (this.quality === "low" ? 0.4 : 1));
    for (let i = 0; i < n; i++) {
      const s = new Sprite(this.tex.particle[d.tex] as Texture);
      s.anchor.set(0.5);
      s.tint = d.colors[i % d.colors.length]!;
      (d.glow ? this.over : this.under).addChild(s);
      const depth = 0.5 + this.r() * 0.9;
      this.ps.push({
        s,
        x: this.r(),
        y: d.band ? d.band[0] + this.r() * (d.band[1] - d.band[0]) : this.r(),
        vx: lerp(d.vx, this.r()),
        vy: lerp(d.vy, this.r()),
        depth,
        phase: this.r() * 6.28,
        size: lerp(d.size, this.r()) * depth,
        alpha: lerp(d.alpha, this.r()),
      });
    }
  }

  update(dt: number, camX: number, camY: number, ppt: number, w: number, h: number): void {
    this.time += dt;
    const d = this.def;
    if (!d) return;
    // Camera parallax, converted to screen fractions.
    let dcx = 0, dcy = 0;
    if (this.lastCam) {
      dcx = ((camX - this.lastCam.x) * ppt) / w;
      dcy = ((camY - this.lastCam.y) * ppt) / h;
      if (Math.abs(dcx) > 0.5 || Math.abs(dcy) > 0.5) dcx = dcy = 0;
    }
    this.lastCam = { x: camX, y: camY };
    const aspect = h / w;
    for (const p of this.ps) {
      p.x += (p.vx * aspect + Math.sin(this.time * 1.3 + p.phase) * d.sway * aspect) * dt * p.depth - dcx * p.depth;
      p.y += p.vy * dt * p.depth - dcy * p.depth;
      if (d.band) {
        if (p.y < d.band[0] - 0.1) p.y = d.band[1];
        if (p.y > d.band[1] + 0.1) p.y = d.band[0];
      } else {
        if (p.y > 1.05) {
          p.y -= 1.1;
          p.x = this.r();
        } else if (p.y < -0.05) {
          p.y += 1.1;
          p.x = this.r();
        }
      }
      if (p.x > 1.1) p.x -= 1.2;
      else if (p.x < -0.1) p.x += 1.2;
      const s = p.s;
      s.position.set(p.x * w, p.y * h);
      const size = p.size * h;
      const tw = s.texture.width || 64;
      if (d.stretch) {
        s.rotation = Math.atan2(p.vy, p.vx * aspect) - Math.PI / 2;
        s.scale.set(size / tw * 1.4, (size * 14) / tw);
      } else {
        s.scale.set(size / tw * (d.tex === "smoke" ? 2.4 : 1), size / tw * (d.tex === "smoke" ? 1 : 1));
        if (d.spin) s.rotation = this.time * d.spin * (p.phase > 3 ? 1 : -1) + p.phase;
      }
      s.alpha = d.pulse ? p.alpha * (0.55 + 0.45 * Math.sin(this.time * 3 + p.phase * 3)) : p.alpha;
    }
    if (this.id === "storm") {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        this.nextLightning = 4 + this.r() * 6;
        this.onLightning?.();
      }
    }
  }

  destroy(): void {
    this.under.destroy({ children: true });
    this.over.destroy({ children: true });
    this.ps = [];
  }
}

const lerp = (r: [number, number], t: number) => r[0] + (r[1] - r[0]) * t;
