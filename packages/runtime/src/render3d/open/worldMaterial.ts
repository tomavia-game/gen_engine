/**
 * Materials of the open world's static geometry.
 *
 * `makeWorldMaterial`: three's Lambert material (so the sun, the hemisphere
 * fill, point lights, shadows and fog all apply) patched to sample the layer
 * texture array per vertex, cut decals by alpha, light facade windows at
 * night by a hash per window, make glowing blocks glow, and dither a hole in
 * buildings standing between the camera and the player.
 *
 * `makeWaterMaterial`: an animated translucent surface with ripples, a
 * fresnel toward the sky colour and fog.
 */
import * as THREE from "three";
import { SEE_THRU_GLSL, type SharedUniforms } from "../billboard";
import { FACADE_W, WINDOWS_PER, WIN_U0, WIN_U1, WIN_V0, WIN_V1 } from "./fallbackArt";
import { ALPHA_GLASS, ALPHA_WALL } from "./glass";

export interface WorldUniforms {
  uLayers: { value: THREE.Texture | null };
  /** 0 by day to 1 at night: windows and glowing blocks. */
  uNight: { value: number };
  /** Share of windows lit at night. */
  uLit: { value: number };
  /**
   * Cutaway: footprints (x0, z0, x1, z1) of buildings between the camera and the player,
   * and the height above which each is cut (a high value leaves it whole). See `cutaway.ts`.
   */
  uCut: { value: THREE.Vector4[] };
  uCutH: { value: number[] };
}

/** Buildings that can be cut at once (uniform array size). */
export const MAX_CUT = 12;

export function cutUniforms(): Pick<WorldUniforms, "uCut" | "uCutH"> {
  return { uCut: { value: Array.from({ length: MAX_CUT }, () => new THREE.Vector4(0, 0, 0, 0)) }, uCutH: { value: new Array(MAX_CUT).fill(1e4) } };
}

const f = (n: number) => n.toFixed(4);

export function makeWorldMaterial(shared: SharedUniforms, u: WorldUniforms): THREE.MeshLambertMaterial {
  // Both faces: a building cut away for the camera shows the inside of its far walls as a low rim.
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uSeeThru: shared.uSeeThru });
    sh.vertexShader =
      `attribute vec2 aUvw;\nattribute float aLayer;\nattribute vec2 aMeta;\nvarying vec2 vUvw;\nvarying float vLayer;\nvarying vec2 vMeta;\nvarying float vViewDepth;\nvarying vec3 vWorld;\n` +
      sh.vertexShader
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvUvw = aUvw; vLayer = aLayer; vMeta = aMeta; vWorld = position;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvViewDepth = -mvPosition.z;");
    sh.fragmentShader =
      `uniform highp sampler2DArray uLayers;\nuniform float uNight;\nuniform float uLit;\nuniform vec4 uCut[${MAX_CUT}];\nuniform float uCutH[${MAX_CUT}];\nvarying vec2 vUvw;\nvarying float vLayer;\nvarying vec2 vMeta;\nvarying float vViewDepth;\nvarying vec3 vWorld;\n${SEE_THRU_GLSL}\n` +
      `float hh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }\n` +
      `float vn(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(hh(vec3(i, 1.0)), hh(vec3(i + vec2(1.0, 0.0), 1.0)), q.x), mix(hh(vec3(i + vec2(0.0, 1.0), 1.0)), hh(vec3(i + 1.0, 1.0)), q.x), q.y); }\n` +
      sh.fragmentShader
        .replace(
          "#include <clipping_planes_fragment>",
          // Buildings, roofs and trim between the camera and the player open up; the ground never does.
          `#include <clipping_planes_fragment>
bool bld = (vMeta.x > 0.5 && vMeta.x < 2.5) || (vMeta.x > 4.5 && vMeta.x < 5.5);
if (bld) {
  // Cutaway: buildings standing between the camera and the player drop to a low rim.
  for (int i = 0; i < ${MAX_CUT}; i++) {
    vec4 r = uCut[i];
    if (vWorld.y > uCutH[i] && vWorld.x > r.x && vWorld.x < r.z && vWorld.z > r.y && vWorld.z < r.w) discard;
  }
  seeThru(vViewDepth);
}`,
        )
        .replace(
          "#include <map_fragment>",
          `vec4 texel = texture(uLayers, vec3(vUvw, floor(vLayer + 0.5)));
// Library facades fill their whole layer with one copy (two tiles of wall, layers.ts): twice the
// horizontal detail of tiling copies, at no extra memory. Procedural facades span four tiles.
if (vMeta.x > 0.5 && vMeta.x < 1.5 && texel.a < 0.995) texel = texture(uLayers, vec3(vUvw.x * ${f(FACADE_W / 2)}, vUvw.y, floor(vLayer + 0.5)));
if (vMeta.x > 2.5 && vMeta.x < 3.5) { if (texel.a < 0.5) discard; }
diffuseColor.rgb *= texel.rgb;
// Large-scale tone variation so repeated ground never reads as a grid.
if (vMeta.x < 0.5) diffuseColor.rgb *= 0.88 + 0.16 * vn(vWorld.xz / 9.0) + 0.08 * vn(vWorld.xz / 2.3);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
if (vMeta.x > 0.5 && vMeta.x < 1.5 && uNight > 0.01) {
  // Windows: the facade's window rhythm, one hash per window per building.
  float s = -vUvw.y;
  float wu = fract(vUvw.x * ${f(WINDOWS_PER)});
  float fv = fract(s);
  float inWin = step(${f(WIN_U0 * WINDOWS_PER)}, wu) * step(wu, ${f(WIN_U1 * WINDOWS_PER)}) * step(${f(WIN_V0)}, fv) * step(fv, ${f(WIN_V1)});
  vec3 cell = vec3(floor(vUvw.x * ${f(WINDOWS_PER)}), floor(s), vMeta.y);
  // Library facades (alpha marked below 1) are one tile per window bay: light by bay, on the glass (dark pixels).
  bool art = texel.a < 0.995;
  if (art) {
    // One window per tile of wall per storey; the art's own window mask is in alpha (glass.ts), so
    // panes light and brick, siding or sheet metal never do.
    cell = vec3(floor(vUvw.x * ${f(FACADE_W)}), floor(s), vMeta.y);
    inWin = smoothstep(${f(ALPHA_WALL / 255 - 0.01)}, ${f(ALPHA_GLASS / 255 + 0.03)}, texel.a);
  }
  float r = hh(cell + 0.37);
  float lit = step(r, floor(s) < 0.5 ? min(0.9, uLit + 0.35) : uLit);
  float dark = clamp(1.4 - dot(texel.rgb, vec3(0.299, 0.587, 0.114)) * 1.6, 0.25, 1.0);
  vec3 warm = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), step(0.8, hh(cell + 3.1)));
  totalEmissiveRadiance += warm * inWin * lit * dark * uNight * 1.25;
}
if (vMeta.x > 3.5 && vMeta.x < 4.5) totalEmissiveRadiance += texel.rgb * (0.35 + 0.65 * uNight);`,
        );
  };
  mat.customProgramCacheKey = () => "open-world";
  return mat;
}

export interface WaterUniforms {
  uTime: { value: number };
  uDeep: { value: THREE.Color };
  uShallow: { value: THREE.Color };
  uSky: { value: THREE.Color };
  /** Scene light on the water (ambient plus sun), 0..1+. */
  uLight: { value: number };
  /** Direction toward the sun or moon, for the glint. */
  uSun: { value: THREE.Vector3 };
}

export function makeWaterMaterial(u: WaterUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u } as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight;
      uniform vec3 uDeep, uShallow, uSky, uSun;
      varying vec3 vW;
      #include <fog_pars_fragment>
      float n2(vec2 p) { return sin(p.x) * sin(p.y); }
      void main() {
        vec2 p = vW.xz;
        float w = n2(p * 0.9 + vec2(uTime * 0.7, uTime * 0.4)) * 0.5 + n2(p * 2.3 - vec2(uTime * 0.9, -uTime * 0.6)) * 0.3 + n2(p * 5.1 + uTime * 1.3) * 0.2;
        vec3 nrm = normalize(vec3(w * 0.18, 1.0, n2(p.yx * 1.7 + uTime) * 0.12));
        vec3 view = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(0.0, dot(view, nrm)), 3.0);
        vec3 c = mix(uDeep, uShallow, 0.35 + 0.25 * w) * uLight;
        c = mix(c, uSky, clamp(fres * 0.85 + 0.12, 0.0, 0.9));
        float glint = pow(max(0.0, dot(reflect(-uSun, nrm), view)), 60.0);
        c += vec3(1.0, 0.95, 0.85) * glint * 0.8 * clamp(uLight, 0.2, 1.0);
        gl_FragColor = vec4(c, 0.86);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
}
