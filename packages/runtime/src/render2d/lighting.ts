import { Container, Filter, GlProgram, RenderTexture, Sprite, Texture, defaultFilterVert, type Renderer } from "pixi.js";
import type { Palette } from "@gen/design";
import { hex, mix, mul, scale } from "../assets/color";
import { shadowLift } from "../drawn/grade";
import { noise1 } from "../assets/hash";
import { T, type SharedTextures } from "./context";
import type { Camera } from "./camera";

export class LightApplyFilter extends Filter {
  constructor() {
    super({
      glProgram: GlProgram.from({
        vertex: defaultFilterVert,
        name: "gen-light-apply",
        fragment: `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform sampler2D uLight;
uniform float uLift;
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  vec2 screen = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
  vec3 l = texture(uLight, screen).rgb;
  vec3 lit = c.rgb * l;
  if (uLift > 0.0 && c.a > 0.001) lit = pow(lit / c.a, vec3(1.0 - uLift)) * c.a;
  finalColor = vec4(lit, c.a);
}`,
      }),
      resources: { uLight: Texture.WHITE.source, lift: { uLift: { value: 0, type: "f32" } } },
      resolution: "inherit",
    });
  }

  setLift(k: number): void {
    (this.resources.lift as { uniforms: { uLift: number } }).uniforms.uLift = k;
  }

  setLight(t: Texture): void {
    this.resources.uLight = t.source;
  }
}

export interface LightPreset {
  level: number;
  cast: number;
  castAmt: number;
  player: number;
  glow: number;
}

export function lightPreset(id: string, p: Palette): LightPreset {
  switch (id) {
    case "dusk":
      return { level: 0.8, cast: 0xff9a6a, castAmt: 0.3, player: 3.5, glow: 0.45 };
    case "night":
      return { level: 0.6, cast: mix(0x5a6fb0, hex(p.shadow), 0.3), castAmt: 0.45, player: 6.5, glow: 0.85 };
    case "dark":
      return { level: 0.46, cast: mix(0x4a5a8a, hex(p.shadow), 0.5), castAmt: 0.25, player: 8.5, glow: 1 };
    case "interior":
      return { level: 0.72, cast: 0xffb070, castAmt: 0.25, player: 5, glow: 0.7 };
    case "eerie":
      return { level: 0.62, cast: mix(hex(p.accent), hex(p.shadow), 0.55), castAmt: 0.4, player: 6, glow: 0.8 };
    case "day":
    default:
      return { level: 1, cast: 0xffffff, castAmt: 0, player: 0, glow: 0.18 };
  }
}

const EASE: Record<string, readonly [number, number]> = { grit: [0.34, 0.75], ink: [0.22, 0.6], minimal: [0.45, 0.6] };
export const GROUND_FLOOR: Record<string, number> = { grit: 0.27, ink: 0.24, minimal: 0.34 };
const MOST_OPEN = 0.9;

export function readableLevel(family: string, ground: number, level: number): number {
  return Math.max(level, Math.min(MOST_OPEN, (GROUND_FLOOR[family] ?? 0) / Math.max(0.05, ground)));
}

export function drawnPreset(p: LightPreset, family: string, ground = 1): LightPreset {
  const [open, cast] = EASE[family] ?? [0, 1];
  return { ...p, level: p.level >= 1 ? p.level : readableLevel(family, ground, p.level + (1 - p.level) * open), castAmt: p.castAmt * cast, glow: p.glow * (family === "minimal" ? 0.6 : 0.85) };
}

const fillUp = (ambient: number, color: number): number => {
  const ch = (s: number) => Math.round((1 - ((ambient >> s) & 255) / 255) * ((color >> s) & 255));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

export class LightLayer {
  readonly overlay: Sprite;
  readonly glow = new Container();
  private root = new Container();
  private bg: Sprite;
  private pool: Sprite[] = [];
  private glowPool: Sprite[] = [];
  private world: { x: number; y: number; r: number }[] = [];
  private used = 0;
  private glowUsed = 0;
  readonly rt: RenderTexture;
  private time = 0;
  preset: LightPreset;
  ambient = 0xffffff;
  silhouette = false;
  private lightingId = "day";

  setSilhouette(on: boolean): void {
    this.silhouette = on;
    this.setLighting(this.lightingId);
  }
  private readonly downscale: number;

  constructor(private renderer: Renderer, private tex: SharedTextures, private palette: Palette, lighting: string, quality: "low" | "high", private family: string | null = null, private ground = 1) {
    this.downscale = quality === "low" ? 0.25 : 0.5;
    this.rt = RenderTexture.create({ width: 64, height: 64, resolution: 1 });
    this.overlay = new Sprite(this.rt);
    this.overlay.blendMode = "multiply";
    this.bg = new Sprite(tex.white);
    this.root.addChild(this.bg);
    this.glow.blendMode = "add";
    this.preset = this.read(lighting);
    this.setLighting(lighting);
  }

  private read(id: string): LightPreset {
    const p = lightPreset(id, this.palette);
    return this.family ? drawnPreset(p, this.family, this.ground) : p;
  }

  setLighting(id: string): void {
    this.preset = this.silhouette ? { level: 0.12, cast: hex(this.palette.shadow), castAmt: 0.6, player: 0, glow: 0.9 } : this.read(id);
    this.lightingId = id;
    const pal = this.preset.level < 0.7 ? mix(hex(this.palette.ambient), 0xffffff, 0.5) : hex(this.palette.ambient);
    const base = mul(pal, mix(0xffffff, this.preset.cast, this.preset.castAmt));
    this.ambient = scale(base, this.preset.level);
  }

  setPreset(preset: LightPreset): void {
    if (this.silhouette) return;
    this.preset = this.family ? drawnPreset(preset, this.family, this.ground) : preset;
    const pal = preset.level < 0.7 ? mix(hex(this.palette.ambient), 0xffffff, 0.5) : hex(this.palette.ambient);
    this.ambient = scale(mul(pal, mix(0xffffff, this.preset.cast, this.preset.castAmt)), this.preset.level);
  }

  get lift(): number {
    return this.family && !this.silhouette ? shadowLift(this.family, (1 - this.preset.level) / 0.35) : 0;
  }

  get active(): boolean {
    return this.preset.level < 0.99 || this.ambient !== 0xffffff;
  }

  resize(cssW: number, cssH: number): void {
    const w = Math.max(16, Math.ceil(cssW * this.downscale)), h = Math.max(16, Math.ceil(cssH * this.downscale));
    this.rt.resize(w, h);
    this.overlay.width = cssW;
    this.overlay.height = cssH;
  }

  begin(dt: number): void {
    this.time += dt;
    this.used = 0;
    this.glowUsed = 0;
  }

  add(cam: Camera, x: number, y: number, r: number, color: number, intensity = 1, flicker = 0, glow = 1): void {
    const m = r + 4;
    if (x < cam.left - m || y < cam.top - m || x > cam.left + cam.viewW + m || y > cam.top + cam.viewH + m) return;
    const f = flicker ? 1 + noise1(this.time * 9 + x * 3.1 + y, 5) * 0.07 * flicker : 1;
    let s = this.pool[this.used];
    if (!s) {
      s = new Sprite(this.tex.glow);
      s.anchor.set(0.5);
      s.blendMode = "add";
      this.pool.push(s);
      this.root.addChild(s);
      this.world.push({ x: 0, y: 0, r: 0 });
    }
    const w = this.world[this.used]!;
    w.x = x;
    w.y = y;
    w.r = r * f;
    this.used++;
    s.visible = true;
    s.tint = this.family ? fillUp(this.ambient, mix(color, 0xffffff, 0.5)) : mix(color, 0xffffff, 0.55);
    s.alpha = Math.min(1, intensity);
    if (glow > 0 && this.preset.glow > 0) {
      let g = this.glowPool[this.glowUsed];
      if (!g) {
        g = new Sprite(this.tex.glow);
        g.anchor.set(0.5);
        this.glowPool.push(g);
        this.glow.addChild(g);
      }
      this.glowUsed++;
      g.visible = true;
      g.position.set(x * T, y * T);
      g.scale.set((r * 1.1 * f * T) / 128);
      g.tint = color;
      g.alpha = 0.22 * this.preset.glow * glow * Math.min(1, intensity);
    }
  }

  end(cam: Camera, cssW: number, cssH: number): void {
    const k = this.downscale * cam.ppt;
    for (let i = 0; i < this.used; i++) {
      const s = this.pool[i]!, w = this.world[i]!;
      s.position.set((w.x - cam.left) * k, (w.y - cam.top) * k);
      s.scale.set((w.r * 2.2 * k) / 128);
    }
    for (let i = this.used; i < this.pool.length; i++) this.pool[i]!.visible = false;
    for (let i = this.glowUsed; i < this.glowPool.length; i++) this.glowPool[i]!.visible = false;
    this.overlay.visible = this.active;
    if (!this.active) return;
    this.bg.tint = this.ambient;
    this.bg.width = Math.ceil(cssW * this.downscale) + 2;
    this.bg.height = Math.ceil(cssH * this.downscale) + 2;
    this.renderer.render({ container: this.root, target: this.rt, clear: true });
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.glow.destroy({ children: true });
    this.overlay.destroy();
    this.rt.destroy(true);
  }
}
