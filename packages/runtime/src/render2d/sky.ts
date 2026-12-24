/**
 * Sky gradient, horizon glow, sun or moon, painted clouds, stars and the
 * parallax backdrop layers. Backdrops come from `area.backdrop` slots (far to
 * near), sized by the asset's `tiles` so they share the world's scale, and
 * tinted toward the palette's far, mid and near colours with distance haze.
 * Missing layers are filled with procedural silhouettes.
 *
 * Layers are rows of plain sprites rather than tiling sprites: a tiling
 * sprite also wraps vertically, which bleeds the layer's bottom row into a
 * thin line along its top edge.
 */
import { Container, Sprite, type Texture } from "pixi.js";
import { roofed } from "../assets/biomes";
import { hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import { backdropCanvas, cloudCanvas, makeCanvas } from "../assets/procedural";
import type { SceneCtx } from "./context";
import type { Camera } from "./camera";

interface Layer {
  row: Container;
  tiles: Sprite[];
  fill: Sprite;
  haze: Sprite;
  tex: Texture;
  /** Horizontal and vertical parallax factors. */
  px: number;
  py: number;
  /** Where the layer's bottom sits, as a fraction of the screen height, with the camera at mid-height. */
  bottom: number;
  /** Height in tiles (real art) or 0 to size by the screen (procedural). */
  heightTiles: number;
}

function gradientCanvas(stops: [number, string][], h = 256): HTMLCanvasElement {
  const [c, g] = makeCanvas(2, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, h);
  return c;
}

export class SkyLayer {
  readonly container = new Container();
  private sky: Sprite;
  private glow: Sprite | null = null;
  private sun: Sprite | null = null;
  private stars: { s: Sprite; fx: number; fy: number }[] = [];
  private clouds: { s: Sprite; speed: number; x: number; y: number; k: number }[] = [];
  private layers: Layer[] = [];
  private time = 0;

  constructor(private ctx: SceneCtx, lighting: string) {
    const { palette, lib } = ctx;
    const top = palette.sky[0], hor = palette.sky[1];
    const skyTex = lib.canvasTexture(`sky:${top}:${hor}`, () => gradientCanvas([[0, top], [0.7, hor], [1, hor]]));
    this.sky = new Sprite(skyTex);
    this.container.addChild(this.sky);
    if (ctx.view !== "side") return;
    const r = rng(ctx.area.w * 7 + ctx.area.h);
    const night = lighting === "night" || lighting === "dark";
    const key = hex(palette.key);
    const farKey = ctx.area.backdrop.length >= 3 ? ctx.area.backdrop.slice(-3)[0]! : `backdrop:${ctx.area.biome}:far`;
    if (!roofed(ctx.look, lib.choose(farKey)?.asset)) {
      // A warm band of light along the horizon gives the sky depth even in grey palettes.
      const glow = new Sprite(lib.canvasTexture("horizon-glow", () => gradientCanvas([[0, "rgba(255,255,255,0)"], [0.75, "rgba(255,255,255,0.55)"], [1, "rgba(255,255,255,0.2)"]], 64)));
      glow.tint = night ? mix(key, hex(palette.shadow), 0.6) : key;
      glow.blendMode = "add";
      glow.alpha = night ? 0.25 : lighting === "dusk" ? 0.7 : 0.45;
      this.glow = glow;
      this.container.addChild(glow);
      if (night || lighting === "eerie") {
        for (let i = 0; i < 90; i++) {
          const s = new Sprite(ctx.tex.particle.star);
          s.anchor.set(0.5);
          s.alpha = 0.25 + r() * 0.65;
          s.scale.set(0.06 + r() * 0.14);
          this.stars.push({ s, fx: r(), fy: r() * 0.6 });
          this.container.addChild(s);
        }
      }
      // Sun or moon: a disc in a soft halo.
      const sun = new Sprite(ctx.tex.glowHard);
      sun.anchor.set(0.5);
      sun.tint = night ? 0xe6eeff : lighten(key, 0.3);
      sun.alpha = night ? 0.8 : 0.65;
      sun.blendMode = "add";
      this.sun = sun;
      this.container.addChild(sun);
      const nClouds = lighting === "dark" ? 0 : 6;
      for (let i = 0; i < nClouds; i++) {
        const s = new Sprite(lib.canvasTexture(`cloud:${i % 3}`, () => cloudCanvas(i % 3)));
        s.anchor.set(0.5, 1);
        s.tint = night ? mix(hex(palette.far), 0x8090b0, 0.4) : mix(0xffffff, hex(palette.haze), 0.25);
        s.alpha = night ? 0.35 : 0.85;
        this.clouds.push({ s, speed: 0.003 + r() * 0.006, x: r(), y: 0.12 + r() * 0.26, k: 0.7 + r() * 0.6 });
        this.container.addChild(s);
      }
    }
    // Backdrop layers.
    const keys = ctx.area.backdrop.length ? ctx.area.backdrop.slice(-3) : [];
    const depths: ("far" | "mid" | "near")[] = ["far", "mid", "near"];
    const tints = [hex(palette.far), hex(palette.mid), hex(palette.near)];
    const haze = hex(palette.haze);
    const hazeAmt = [0.45, 0.25, 0.1];
    const bottoms = [0.66, 0.76, 0.9];
    const pxs = [0.06, 0.16, 0.32];
    for (let i = 0; i < 3; i++) {
      // Map available keys onto depths from the near end, so one key is "near".
      const k = keys.length === 3 ? keys[i] : keys.length === 2 ? (i === 0 ? undefined : keys[i - 1]) : keys.length === 1 ? (i === 2 ? keys[0] : undefined) : undefined;
      const slotKey = k ?? `backdrop:${ctx.area.biome}:${depths[i]}`;
      const real = ctx.lib.texture(slotKey);
      let tex: Texture;
      let tint: number;
      if (real) {
        tex = real.tex;
        // Painted layers keep most of their own colour; the palette pulls them together and haze pushes far ones back.
        tint = mix(0xffffff, mix(tints[i]!, haze, hazeAmt[i]!), 0.35 + (2 - i) * 0.12);
      } else {
        tex = lib.canvasTexture(`backdrop:${ctx.area.biome}:${depths[i]}:${ctx.look.indoor}`, () => backdropCanvas(depths[i]!, ctx.look.indoor, ctx.area.biome));
        tint = mix(tints[i]!, haze, hazeAmt[i]!);
      }
      const row = new Container();
      const fill = new Sprite(ctx.tex.white);
      // Below the layer, continue with its darkest colour so tall screens never show a gap.
      fill.tint = mix(tint, 0x000000, 0.45);
      const hazeTex = lib.canvasTexture("haze-grad", () => gradientCanvas([[0, "rgba(255,255,255,0)"], [1, "rgba(255,255,255,1)"]], 64));
      const hz = new Sprite(hazeTex);
      hz.tint = haze;
      hz.alpha = hazeAmt[i]! * 0.9;
      this.container.addChild(fill, row, hz);
      const layer: Layer = { row, tiles: [], fill, haze: hz, tex, px: pxs[i]!, py: 0.04 + i * 0.04, bottom: bottoms[i]!, heightTiles: real ? real.choice.asset?.tiles ?? 7 : 0 };
      for (let n = 0; n < 4; n++) {
        const s = new Sprite(tex);
        s.anchor.set(0, 1);
        s.tint = tint;
        row.addChild(s);
        layer.tiles.push(s);
      }
      this.layers.push(layer);
    }
  }

  update(cam: Camera, screenW: number, screenH: number, dt: number): void {
    this.time += dt;
    this.sky.width = screenW;
    this.sky.height = screenH;
    if (this.ctx.view !== "side") return;
    const ppt = cam.ppt;
    const midY = this.ctx.area.h * 0.5;
    const camOffY = (cam.y - midY) * ppt;
    if (this.glow) {
      this.glow.position.set(0, screenH * 0.25 - camOffY * 0.03);
      this.glow.width = screenW;
      this.glow.height = screenH * 0.5;
    }
    if (this.sun) {
      this.sun.position.set(screenW * 0.74 - cam.x * ppt * 0.01, screenH * 0.18 - camOffY * 0.02);
      this.sun.scale.set((screenH * 0.2) / 128);
    }
    for (const st of this.stars) st.s.position.set(((((st.fx - cam.x * 0.0008) % 1) + 1) % 1) * screenW, st.fy * screenH - camOffY * 0.01);
    for (const c of this.clouds) {
      const x = ((((c.x + this.time * c.speed - cam.x * 0.003) % 1.4) + 1.4) % 1.4 - 0.2) * screenW;
      c.s.position.set(x, c.y * screenH - camOffY * 0.03);
      c.s.scale.set((screenH * 0.36 * c.k) / 320);
    }
    for (const L of this.layers) {
      // Real art keeps its painted height in tiles (slightly compressed so far layers stay behind);
      // procedural silhouettes size by the screen.
      const h = L.heightTiles ? L.heightTiles * ppt * 0.85 : screenH * 0.55;
      const scale = h / L.tex.height;
      const w = L.tex.width * scale;
      // Vertical parallax is bounded: in tall levels the layers would otherwise slide off screen.
      const bottom = screenH * L.bottom - Math.max(-0.18 * screenH, Math.min(0.18 * screenH, camOffY * L.py));
      const off = ((((-cam.x * ppt * L.px) % w) + w) % w) - w;
      const need = Math.ceil(screenW / w) + 2;
      for (let i = 0; i < L.tiles.length; i++) {
        const s = L.tiles[i]!;
        s.visible = i < need;
        s.scale.set(scale);
        s.position.set(Math.round(off + i * w), bottom);
      }
      if (need > L.tiles.length) {
        for (let i = L.tiles.length; i < need; i++) {
          const s = new Sprite(L.tex);
          s.anchor.set(0, 1);
          s.tint = L.tiles[0]!.tint;
          L.row.addChild(s);
          L.tiles.push(s);
        }
      }
      L.fill.position.set(0, bottom - 4);
      L.fill.width = screenW;
      L.fill.height = Math.max(0, screenH - bottom + 8);
      L.haze.position.set(0, bottom - h * 0.55);
      L.haze.width = screenW;
      L.haze.height = h * 0.55;
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
