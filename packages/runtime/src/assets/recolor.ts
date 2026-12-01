/**
 * Recolour shader. Rotates the asset's dominant hue band (centred on
 * `Asset.hue`) by the slot's `hue` while leaving other hues, greys and
 * outlines alone, then multiplies by `tint`. Used once per (asset, hue, tint)
 * to bake a texture, so sprites keep batching at runtime.
 */
import { Container, Filter, GlProgram, Rectangle, Sprite, defaultFilterVert, type Renderer, type Texture } from "pixi.js";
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

/** Bake a recoloured copy of a whole texture. The caller owns the result. */
export function bakeRecolor(renderer: Renderer, tex: Texture, centerDeg: number, shiftDeg: number, tint: number): Texture {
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
