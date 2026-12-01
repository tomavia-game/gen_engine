/**
 * Sky gradient, sun or moon, drifting clouds and the parallax backdrop
 * layers. Backdrops come from `area.backdrop` slots (far to near) and are
 * tinted toward the palette's far, mid and near colours with distance haze.
 * Missing layers are filled with procedural silhouettes.
 */
import { Container, Sprite, TilingSprite, type Texture } from "pixi.js";
import { hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import { backdropCanvas, makeCanvas } from "../assets/procedural";
import type { SceneCtx } from "./context";
import type { Camera } from "./camera";

interface Layer {
  sprite: TilingSprite;
  fill: Sprite;
  haze: Sprite;
  /** Horizontal and vertical parallax factors. */
  px: number;
  py: number;
  /** Fraction of the screen height the layer's top sits at when the camera is at mid-height. */
  top: number;
  hPx: number;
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
  private sun: Sprite | null = null;
  private stars: { s: Sprite; fx: number; fy: number }[] = [];
  private clouds: { s: Sprite; speed: number; x: number; y: number }[] = [];
  private layers: Layer[] = [];
  private time = 0;

  constructor(private ctx: SceneCtx, lighting: string) {
    const { palette, lib } = ctx;
    const top = palette.sky[0], hor = palette.sky[1];
    const skyTex = lib.canvasTexture(`sky:${top}:${hor}`, () => gradientCanvas([[0, top], [0.75, hor], [1, hor]]));
    this.sky = new Sprite(skyTex);
    this.container.addChild(this.sky);
    if (ctx.view !== "side") return;
    const r = rng(ctx.area.w * 7 + ctx.area.h);
    const dark = lighting === "night" || lighting === "dark" || lighting === "eerie";
    if (!ctx.look.indoor) {
      if (dark) {
        for (let i = 0; i < 70; i++) {
          const s = new Sprite(ctx.tex.particle.star);
          s.anchor.set(0.5);
          s.alpha = 0.3 + r() * 0.6;
          s.scale.set(0.08 + r() * 0.12);
          this.stars.push({ s, fx: r(), fy: r() * 0.55 });
          this.container.addChild(s);
        }
      }
      // Sun or moon: a soft key-coloured glow high in the sky.
      const sun = new Sprite(ctx.tex.glow);
      sun.anchor.set(0.5);
      sun.tint = dark ? 0xdce8ff : hex(palette.key);
      sun.alpha = dark ? 0.45 : 0.5;
      sun.blendMode = "add";
      this.sun = sun;
      this.container.addChild(sun);
      if (!dark || lighting === "eerie") {
        for (let i = 0; i < 7; i++) {
          const s = new Sprite(ctx.tex.particle.smoke);
          s.anchor.set(0.5);
          s.tint = lighten(hex(palette.haze), 0.5);
          s.alpha = 0.35 + r() * 0.3;
          this.clouds.push({ s, speed: 0.004 + r() * 0.008, x: r(), y: 0.08 + r() * 0.3 });
          this.container.addChild(s);
        }
      }
    }
    // Backdrop layers.
    const keys = ctx.area.backdrop.length ? ctx.area.backdrop.slice(-3) : [];
    const depths: ("far" | "mid" | "near")[] = ["far", "mid", "near"];
    const tints = [hex(palette.far), hex(palette.mid), hex(palette.near)];
    const haze = hex(palette.haze);
    const hazeAmt = [0.5, 0.3, 0.12];
    const tops = [0.3, 0.42, 0.55];
    const pxs = [0.06, 0.16, 0.32];
    for (let i = 0; i < 3; i++) {
      // Map available keys onto depths from the near end, so one key is "near".
      const key = keys.length === 3 ? keys[i] : keys.length === 2 ? (i === 0 ? undefined : keys[i - 1]) : keys.length === 1 ? (i === 2 ? keys[0] : undefined) : undefined;
      const fallbackKey = key ?? `backdrop:${ctx.area.biome}:${depths[i]}`;
      const real = ctx.lib.texture(fallbackKey);
      let tex: Texture;
      let tint: number;
      if (real) {
        tex = real.tex;
        // Painted layers keep some of their own colour; the palette pulls them together.
        tint = mix(lighten(tints[i]!, 0.35), 0xffffff, 0.35);
      } else {
        tex = lib.canvasTexture(`backdrop:${ctx.area.biome}:${depths[i]}:${ctx.look.indoor}`, () => backdropCanvas(depths[i]!, ctx.look.indoor, ctx.area.biome));
        tint = mix(tints[i]!, haze, hazeAmt[i]!);
      }
      const sprite = new TilingSprite({ texture: tex, width: 100, height: tex.height });
      sprite.tint = tint;
      const fill = new Sprite(ctx.tex.white);
      // Below the layer, continue with its darkest colour so tall screens never show a gap.
      fill.tint = mix(tint, 0x000000, real ? 0.35 : 0.2);
      const hazeTex = lib.canvasTexture("haze-grad", () => gradientCanvas([[0, "rgba(255,255,255,0)"], [1, "rgba(255,255,255,1)"]], 64));
      const hz = new Sprite(hazeTex);
      hz.tint = haze;
      hz.alpha = hazeAmt[i]! * 0.8;
      this.container.addChild(sprite, fill, hz);
      this.layers.push({ sprite, fill, haze: hz, px: pxs[i]!, py: 0.05 + i * 0.04, top: tops[i]!, hPx: tex.height });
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
    if (this.sun) {
      this.sun.position.set(screenW * 0.72 - cam.x * ppt * 0.01, screenH * 0.2 - camOffY * 0.02);
      this.sun.scale.set((screenH * 0.42) / 128);
    }
    for (const st of this.stars) st.s.position.set(((((st.fx - cam.x * 0.0008) % 1) + 1) % 1) * screenW, st.fy * screenH - camOffY * 0.01);
    for (const c of this.clouds) {
      const x = ((((c.x + this.time * c.speed - cam.x * 0.002) % 1.4) + 1.4) % 1.4 - 0.2) * screenW;
      c.s.position.set(x, c.y * screenH - camOffY * 0.03);
      c.s.scale.set((screenW * 0.22) / 64, (screenW * 0.08) / 64);
    }
    // Layer height scales with the screen, not the world, so it reads at any zoom.
    for (const L of this.layers) {
      const scale = (screenH * 0.75) / L.hPx;
      const y = screenH * L.top - camOffY * L.py;
      L.sprite.width = screenW;
      L.sprite.height = L.hPx * scale;
      L.sprite.tileScale.set(scale);
      L.sprite.tilePosition.x = -cam.x * ppt * L.px;
      L.sprite.position.set(0, y);
      L.fill.position.set(0, y + L.sprite.height - 6);
      L.fill.width = screenW;
      L.fill.height = Math.max(0, screenH - (y + L.sprite.height) + 8);
      L.haze.position.set(0, y + L.sprite.height * 0.25);
      L.haze.width = screenW;
      L.haze.height = L.sprite.height * 0.75;
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
