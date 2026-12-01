/**
 * Recolour shader. Rotates the asset's dominant hue band (centred on
 * `Asset.hue`) by the slot's `hue` while leaving other hues, greys and
 * outlines alone, then multiplies by `tint`. Used once per (asset, hue, tint)
 * to bake a texture, so sprites keep batching at runtime.
 */
import { Container, Filter, GlProgram, Rectangle, Sprite, Texture, defaultFilterVert, type Renderer } from "pixi.js";
import { rgb } from "./color";

const fragment = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uCenter;
uniform float uShift;
uniform float uWidth;
uniform vec3 uTint;

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  vec4 c = texture(uTexture, vTextureCoord);
  if (c.a <= 0.001) { finalColor = c; return; }
  vec3 col = c.rgb / c.a;
  vec3 hsv = rgb2hsv(col);
  // Circular distance from the band centre, in turns.
  float d = abs(fract(hsv.x - uCenter + 0.5) - 0.5);
  float w = 1.0 - smoothstep(uWidth, uWidth + 0.07, d);
  // Leave near-greys alone: outlines and metal keep their colour.
  w *= smoothstep(0.08, 0.22, hsv.y);
  hsv.x = fract(hsv.x + uShift * w);
  col = hsv2rgb(hsv) * uTint;
  finalColor = vec4(col * c.a, c.a);
}
`;

export class RecolorFilter extends Filter {
  constructor(centerDeg: number, shiftDeg: number, tint = 0xffffff, bandDeg = 32) {
    const [r, g, b] = rgb(tint);
    super({
      glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: "gen-recolor" }),
      resources: {
        recolor: {
          uCenter: { value: (((centerDeg % 360) + 360) % 360) / 360, type: "f32" },
          uShift: { value: shiftDeg / 360, type: "f32" },
          uWidth: { value: bandDeg / 360, type: "f32" },
          uTint: { value: new Float32Array([r / 255, g / 255, b / 255]), type: "vec3<f32>" },
        },
      },
      resolution: 1,
    });
  }
}

/**
 * The same hue-band rotation on the CPU, one pass over the image. Used for
 * baking because it does not depend on render-to-texture state (the GPU bake
 * came back black on some drivers); runs once per (asset, hue, tint).
 */
export function recolorCanvas(img: CanvasImageSource & { width: number; height: number }, centerDeg: number, shiftDeg: number, tint: number, bandDeg = 32): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  const [tr, tg, tb] = rgb(tint);
  const center = ((((centerDeg % 360) + 360) % 360) / 360), shift = shiftDeg / 360, width = bandDeg / 360;
  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! < 3) continue;
    const r = d[i]! / 255, gg = d[i + 1]! / 255, b = d[i + 2]! / 255;
    const max = Math.max(r, gg, b), min = Math.min(r, gg, b), delta = max - min;
    const s = max ? delta / max : 0;
    let h = 0;
    if (delta) h = max === r ? ((gg - b) / delta + 6) % 6 : max === gg ? (b - r) / delta + 2 : (r - gg) / delta + 4;
    h /= 6;
    const dist = Math.abs((((h - center + 0.5) % 1) + 1) % 1 - 0.5);
    const w = (1 - smooth(width, width + 0.07, dist)) * smooth(0.08, 0.22, s);
    let nr = r, ng = gg, nb = b;
    if (w > 0.001) {
      const nh = ((((h + shift * w) % 1) + 1) % 1) * 6;
      const k = (n: number) => (n + nh) % 6;
      const f = (n: number) => max - max * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
      nr = f(5);
      ng = f(3);
      nb = f(1);
    }
    d[i] = nr * tr;
    d[i + 1] = ng * tg;
    d[i + 2] = nb * tb;
  }
  g.putImageData(data, 0, 0);
  return c;
}

/** Bake a recoloured copy of a whole texture. The caller owns the result. */
export function bakeRecolor(renderer: Renderer, tex: Texture, centerDeg: number, shiftDeg: number, tint: number): Texture {
  const res = tex.source.resource as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (typeof document !== "undefined" && res && typeof res.width === "number") {
    try {
      return Texture.from(recolorCanvas(res, centerDeg, shiftDeg, tint));
    } catch {
      /* fall through to the GPU bake */
    }
  }
  const sprite = new Sprite(tex);
  sprite.filters = [new RecolorFilter(centerDeg, shiftDeg, tint)];
  const wrap = new Container();
  wrap.addChild(sprite);
  const out = renderer.generateTexture({
    target: wrap,
    frame: new Rectangle(0, 0, tex.width, tex.height),
    resolution: 1,
    clearColor: [0, 0, 0, 0],
  });
  wrap.destroy({ children: true });
  return out;
}
