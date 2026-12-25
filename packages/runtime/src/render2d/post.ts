import { BlurFilter, Filter, GlProgram, RendererType, Texture, TexturePool, defaultFilterVert, type FilterSystem, type RenderSurface } from "pixi.js";
import type { Palette } from "@gen/design";
import { hex, rgb, toHsl } from "../assets/color";

export const TREATMENT_MODES: Record<string, number> = { painted: 0, pixel: 1, silhouette: 2, noir: 3, dream: 4, neon: 5, grit: 6, ink: 7, minimal: 8 };

const fragment = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform highp vec4 uInputClamp;
uniform float uMode;
uniform float uSat;
uniform float uContrast;
uniform vec3 uLift;
uniform float uLiftAmt;
uniform vec3 uAccent;
uniform vec3 uKey;
uniform float uPixel;
uniform float uTime;
uniform float uVignette;
uniform float uFade;
uniform vec3 uFlash;
uniform float uFlashAmt;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 sampleAt(vec2 uv) { return texture(uTexture, clamp(uv, uInputClamp.xy, uInputClamp.zw)).rgb; }

void main() {
  vec2 uv = vTextureCoord;
  vec2 px = uInputSize.zw;
  vec2 screen = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
  int mode = int(uMode + 0.5);
  if (mode == 1) {
    // Pixel: snap to a coarse grid.
    vec2 cell = px * uPixel;
    uv = (floor(uv / cell) + 0.5) * cell;
  }
  vec3 c = sampleAt(uv);

  // Palette grade.
  float l = luma(c);
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  c = mix(c, c + uLift * 0.35, uLiftAmt * (1.0 - smoothstep(0.0, 0.45, l)));

  if (mode == 0) {
    // Painted: warm highlights, paper grain.
    float g = hash(floor(screen * uOutputFrame.zw / 2.0)) - 0.5;
    c += g * 0.035;
    c = mix(c, c * (0.85 + 0.3 * uKey), 0.12 * smoothstep(0.5, 1.0, l));
  } else if (mode == 1) {
    // Pixel: a limited palette with a light 2x2 ordered dither per cell.
    vec2 cellId = floor(vTextureCoord / (px * uPixel));
    float bayer = (mod(cellId.x, 2.0) * 2.0 + mod(cellId.y, 2.0)) / 4.0 - 0.375;
    float levels = 10.0;
    c = floor(c * levels + bayer * 0.4 + 0.5) / levels;
  } else if (mode == 2) {
    // Silhouette: crush mids to dark shapes, keep bright backdrops glowing.
    // The play layer is already dark (LightLayer.silhouette); lift the glowing sky and key light.
    float lum = luma(c);
    float glow = smoothstep(0.25, 0.75, lum);
    c = mix(c * 0.9 + uLift * 0.05, c * 1.12 + uKey * 0.1, glow);
  } else if (mode == 3) {
    // Noir: monochrome except near the accent hue.
    vec3 hsv = rgb2hsv(c);
    vec3 acc = rgb2hsv(uAccent);
    float d = abs(fract(hsv.x - acc.x + 0.5) - 0.5);
    float keep = (1.0 - smoothstep(0.012, 0.035, d)) * smoothstep(0.3, 0.5, hsv.y) * smoothstep(0.3, 0.5, hsv.z);
    float m = luma(c);
    m = smoothstep(0.05, 0.95, m);
    c = mix(vec3(m) * vec3(1.0, 0.98, 0.95), c * 1.15, keep);
    c += (hash(screen * 731.0 + uTime) - 0.5) * 0.06;
  } else if (mode == 4) {
    // Dream: pastel lift and soft colour.
    c = mix(c, vec3(1.0, 0.95, 0.98), 0.06);
    c = mix(c, c * vec3(1.02, 0.97, 1.05), 0.5);
  } else if (mode == 5) {
    // Neon: dark world, bright saturated edges.
    float e = 0.0;
    vec2 o = px * 1.5;
    float tl = luma(sampleAt(uv + vec2(-o.x, -o.y))), tr = luma(sampleAt(uv + vec2(o.x, -o.y)));
    float bl = luma(sampleAt(uv + vec2(-o.x, o.y))), br = luma(sampleAt(uv + vec2(o.x, o.y)));
    float gx = (tr + br) - (tl + bl), gy = (bl + br) - (tl + tr);
    // Only real edges glow: painted textures are full of soft detail that would otherwise sparkle everywhere.
    e = smoothstep(0.12, 0.4, length(vec2(gx, gy)));
    vec3 hsv = rgb2hsv(c);
    vec3 edgeCol = mix(uAccent, uKey, step(0.5, fract(hsv.x + 0.25)));
    edgeCol = mix(edgeCol, normalize(c + 0.05) * 1.4, 0.4);
    c = c * 0.28 + edgeCol * e * 1.3;
  } else if (mode == 6) {
    float lum = luma(c);
    c = mix(vec3(lum), c, 0.92);
    c = mix(c, c * 0.7 + uLift * 0.3, (1.0 - smoothstep(0.0, 0.32, lum)) * 0.55);
    c = mix(c, c * (0.62 + 0.46 * uKey), smoothstep(0.42, 0.95, lum) * 0.5);
    vec2 cell = floor(screen * uOutputFrame.zw / 1.5);
    float g = hash(cell + floor(uTime * 12.0) * 17.0) - 0.5;
    c += g * (0.075 - 0.045 * lum);
  } else if (mode == 7) {
    float lum = luma(c);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.42);
    vec2 q = screen * uOutputFrame.zw / 5.0;
    q = vec2(q.x + q.y, q.x - q.y) * 0.7071;
    float dotr = length(fract(q) - 0.5);
    float want = 0.52 * (1.0 - smoothstep(0.1, 0.42, lum)) * smoothstep(0.02, 0.1, lum);
    c *= 1.0 - 0.42 * (1.0 - smoothstep(want - 0.08, want + 0.08, dotr)) * step(0.02, want);
  } else if (mode == 8) {
    c = mix(c, c * (0.94 + 0.08 * uKey), 0.5);
  }

  // Vignette.
  vec2 d = screen - 0.5;
  float v = 1.0 - dot(d, d) * uVignette * 1.6;
  c *= clamp(v, 0.0, 1.0);

  // Screen flash and fades.
  c = mix(c, uFlash, uFlashAmt);
  c *= (1.0 - uFade);
  finalColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

const v3 = (c: number) => {
  const [r, g, b] = rgb(c);
  return new Float32Array([r / 255, g / 255, b / 255]);
};

export function treatmentAccent(p: Palette, treatment: string): number {
  const a = hex(p.accent);
  if (treatment !== "noir") return a;
  const [h] = toHsl(a);
  return h > 40 && h < 170 ? 0xe23b4a : a;
}

export class PostFilter extends Filter {
  constructor() {
    super({
      glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: "gen-post" }),
      resources: {
        post: {
          uMode: { value: 0, type: "f32" },
          uSat: { value: 1, type: "f32" },
          uContrast: { value: 1, type: "f32" },
          uLift: { value: new Float32Array([0, 0, 0]), type: "vec3<f32>" },
          uLiftAmt: { value: 0.15, type: "f32" },
          uAccent: { value: new Float32Array([1, 0.8, 0.3]), type: "vec3<f32>" },
          uKey: { value: new Float32Array([1, 1, 1]), type: "vec3<f32>" },
          uPixel: { value: 4, type: "f32" },
          uTime: { value: 0, type: "f32" },
          uVignette: { value: 0.3, type: "f32" },
          uFade: { value: 0, type: "f32" },
          uFlash: { value: new Float32Array([1, 1, 1]), type: "vec3<f32>" },
          uFlashAmt: { value: 0, type: "f32" },
        },
      },
      resolution: "inherit",
    });
  }

  get u(): Record<string, unknown> {
    return (this.resources.post as { uniforms: Record<string, unknown> }).uniforms;
  }

  configure(p: Palette, treatment: string): void {
    const u = this.u;
    const mode = TREATMENT_MODES[treatment] ?? 0;
    u.uMode = mode;
    const sat = p.saturation * (mode === 4 ? 0.9 : mode === 0 ? 1.06 : mode === 5 ? 1.3 : 1);
    const con = p.contrast * (mode === 4 ? 0.92 : mode === 3 ? 1.15 : mode === 0 ? 1.04 : 1);
    u.uSat = sat;
    u.uContrast = con;
    u.uLift = v3(hex(p.shadow));
    u.uLiftAmt = mode >= 6 ? 0 : 0.25;
    u.uAccent = v3(treatmentAccent(p, treatment));
    u.uKey = v3(hex(p.key));
    u.uVignette = mode === 6 ? 0.62 : mode === 7 ? 0.42 : mode === 8 ? 0.14 : mode === 3 ? 0.75 : mode === 2 ? 0.55 : mode === 4 ? 0.35 : 0.3;
  }

  setFlash(color: number, amt: number): void {
    this.u.uFlash = v3(color);
    this.u.uFlashAmt = amt;
  }
}

const brightFrag = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uThreshold;
void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(uThreshold, uThreshold + 0.25, l);
  finalColor = vec4(c.rgb * k, c.a * k);
}`;

const combineFrag = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform sampler2D uBlurred;
uniform float uStrength;
void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  vec4 b = texture(uBlurred, vTextureCoord);
  finalColor = vec4(c.rgb + b.rgb * uStrength, c.a);
}`;

export class BloomFilter extends Filter {
  private bright = new Filter({
    glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment: brightFrag, name: "gen-bright" }),
    resources: { b: { uThreshold: { value: 0.65, type: "f32" } } },
  });
  private blur = new BlurFilter({ strength: 10, quality: 2, kernelSize: 7 });
  private combine = new Filter({
    glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment: combineFrag, name: "gen-bloom-combine" }),
    resources: { uBlurred: Texture.EMPTY.source, c: { uStrength: { value: 0.6, type: "f32" } } },
  });

  constructor() {
    super({ compatibleRenderers: RendererType.WEBGL, resources: {}, resolution: "inherit" });
    this.padding = 0;
  }

  set(threshold: number, strength: number, radius: number): void {
    (this.bright.resources.b as { uniforms: { uThreshold: number } }).uniforms.uThreshold = threshold;
    (this.combine.resources.c as { uniforms: { uStrength: number } }).uniforms.uStrength = strength;
    this.blur.strength = radius;
  }

  override apply(fm: FilterSystem, input: Texture, output: RenderSurface, clear: boolean): void {
    const a = TexturePool.getSameSizeTexture(input);
    const b = TexturePool.getSameSizeTexture(input);
    fm.applyFilter(this.bright, input, a, true);
    this.blur.apply(fm, a, b, true);
    this.combine.resources.uBlurred = b.source;
    this.combine.blendMode = this.blendMode;
    fm.applyFilter(this.combine, input, output, clear);
    TexturePool.returnTexture(a);
    TexturePool.returnTexture(b);
  }
}

export function bloomFor(treatment: string): [number, number, number] | null {
  switch (treatment) {
    case "dream":
      return [0.82, 0.5, 14];
    case "neon":
      return [0.35, 1.1, 10];
    case "silhouette":
      return [0.6, 0.6, 12];
    case "grit":
      return [0.74, 0.3, 14];
    case "ink":
      return [0.86, 0.22, 8];
    case "minimal":
      return [0.84, 0.18, 16];
    case "painted":
      return [0.78, 0.35, 10];
    default:
      return null;
  }
}
