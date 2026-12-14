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
import { ALPHA_CURTAIN, ALPHA_GLASS, ALPHA_PLAIN, ALPHA_WALL } from "./glass";
import { FACADE_TEX_PER_U, WINDOW_CELL_GLSL } from "./windowCell";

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
      `uniform highp sampler2DArray uLayers;\nuniform float uNight;\nuniform float uLit;\nuniform vec4 uCut[${MAX_CUT}];\nuniform float uCutH[${MAX_CUT}];\nvarying vec2 vUvw;\nvarying float vLayer;\nvarying vec2 vMeta;\nvarying float vViewDepth;\nvarying vec3 vWorld;\n${SEE_THRU_GLSL}\n${WINDOW_CELL_GLSL}\n` +
      `float hh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }\n` +
      `float vn(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(hh(vec3(i, 1.0)), hh(vec3(i + vec2(1.0, 0.0), 1.0)), q.x), mix(hh(vec3(i + vec2(0.0, 1.0), 1.0)), hh(vec3(i + 1.0, 1.0)), q.x), q.y); }\n` +
      sh.fragmentShader
        .replace(
          "#include <clipping_planes_fragment>",
          // Buildings, roofs and trim between the camera and the player open up; the ground never does.
          `#include <clipping_planes_fragment>
bool bld = (vMeta.x > 0.5 && vMeta.x < 2.5) || (vMeta.x > 4.5 && vMeta.x < 5.5);
// Cutaway: buildings standing between the camera and the player drop to a low rim. The lowest cut
// over this point decides; its footprint gives the distance to the walls for the interior floor.
float cutY = 1e4, cutD = 0.0;
for (int i = 0; i < ${MAX_CUT}; i++) {
  vec4 r = uCut[i];
  if (uCutH[i] < cutY && vWorld.x > r.x && vWorld.x < r.z && vWorld.z > r.y && vWorld.z < r.w) {
    cutY = uCutH[i];
    cutD = min(min(vWorld.x - r.x, r.z - vWorld.x), min(vWorld.z - r.y, r.w - vWorld.z));
  }
}
if (bld) {
  if (vWorld.y > cutY) discard;
  seeThru(vViewDepth);
}`,
        )
        .replace(
          "#include <map_fragment>",
          `vec4 texel = texture(uLayers, vec3(vUvw, floor(vLayer + 0.5)));
// Library facades fill their whole layer with one copy (two tiles of wall, layers.ts): twice the
// horizontal detail of tiling copies, at no extra memory. Procedural facades span four tiles.
if (vMeta.x > 0.5 && vMeta.x < 1.5 && texel.a < 0.995) texel = texture(uLayers, vec3(vUvw.x * ${f(FACADE_TEX_PER_U)}, vUvw.y, floor(vLayer + 0.5)));
if (vMeta.x > 2.5 && vMeta.x < 3.5) { if (texel.a < 0.5) discard; }
diffuseColor.rgb *= texel.rgb;
// A cut-away building reads as a cut: a pale cap along the top of its walls, darker inner faces,
// and a plank floor shaded toward the walls, instead of a flat slab with a hard edge.
if (vMeta.x > 6.5 && vMeta.x < 7.5) {
  float row = floor(vWorld.z * 1.6);
  float plank = floor(vWorld.x * 0.7 + hh(vec3(row, 1.0, vMeta.y)) * 3.0);
  vec3 wood = vec3(0.56, 0.41, 0.28) * (0.82 + 0.3 * hh(vec3(plank, row, vMeta.y)));
  float seam = smoothstep(0.0, 0.08, fract(vWorld.z * 1.6)) * smoothstep(0.0, 0.05, fract(vWorld.x * 0.7 + hh(vec3(row, 1.0, vMeta.y)) * 3.0));
  diffuseColor.rgb = wood * (0.72 + 0.28 * seam) * (0.5 + 0.5 * smoothstep(0.2, 1.6, cutD));
}
if (bld && cutY < 1e3) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.84, 0.76), smoothstep(cutY - 0.16, cutY - 0.11, vWorld.y));
  if (!gl_FrontFacing) diffuseColor.rgb *= 0.6;
}
// A floating island's underside (skyVoid.ts): strata, then darker the deeper it hangs.
if (vMeta.x > 7.5 && vMeta.x < 8.5) {
  float dd = clamp(vMeta.y, 0.0, 1.0);
  diffuseColor.rgb *= (0.86 + 0.2 * vn(vec2(vWorld.y * 1.7, (vWorld.x + vWorld.z) * 0.25))) * mix(1.0, 0.5, dd);
}
// Large-scale tone variation so repeated ground never reads as a grid.
if (vMeta.x < 0.5) diffuseColor.rgb *= 0.88 + 0.16 * vn(vWorld.xz / 9.0) + 0.08 * vn(vWorld.xz / 2.3);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
if (vMeta.x > 0.5 && vMeta.x < 1.5 && uNight > 0.01) {
  // Windows at night. Procedural facades: their own window rhythm. Library facades carry their glass
  // in alpha (glass.ts): punched windows light one per window the art draws, per storey; a curtain wall stays dark glass
  // with a few lit floors, each split into panes; art with no glass found lights a rhythm of its own
  // on homes and shops (kind 1.25) and stays dark on sheds and works.
  // The building's number: rounded, because a varying meant to be constant comes out a hair off on some pixels
  // of a triangle, and the hash of a hair-off number is a different window (stripes and a lit triangle).
  float bid = floor(vMeta.y + 0.5);
  float s = -vUvw.y;
  float fl = floor(s);
  float fv = fract(s);
  float wu = fract(vUvw.x * ${f(WINDOWS_PER)});
  float rhythm = step(${f(WIN_U0 * WINDOWS_PER)}, wu) * step(wu, ${f(WIN_U1 * WINDOWS_PER)}) * step(${f(WIN_V0)}, fv) * step(fv, ${f(WIN_V1)});
  float inWin = rhythm;
  vec3 cell = vec3(floor(vUvw.x * ${f(WINDOWS_PER)}), fl, bid);
  float share = fl < 0.5 ? min(0.9, uLit + 0.35) : uLit;
  float gain = 0.95;
  bool art = texel.a < 0.995;
  if (art) {
    float a = texel.a * 255.0;
    float bay = floor(vUvw.x * ${f(FACADE_W)});
    cell = vec3(bay, fl, bid);
    if (a > ${f((ALPHA_WALL + ALPHA_PLAIN) / 2)}) {
      // No glass in the art: homes and shops get a lit window per bay; ground floors are shops and halls.
      inWin = vMeta.x > 1.1 ? step(0.32, fract(vUvw.x * ${f(FACADE_W)})) * step(fract(vUvw.x * ${f(FACADE_W)}), 0.68) * step(0.3, fv) * step(fv, 0.74) : 0.0;
      share = fl < 0.5 ? 0.75 : uLit * 1.1;
    } else if (vMeta.x > 1.3 && a < ${f((ALPHA_CURTAIN + ALPHA_WALL) / 2)}) {
      // A tower's glass: a floor is lit or not as a whole office, panes within it mostly lit (only towers:
      // on low buildings the edges of punched windows blend through the curtain alpha and would speckle),
      // mullions between panes and a dark band at each slab.
      float pu = fract(vUvw.x * ${f(FACADE_W * 3)});
      float slab = step(0.1, fv) * step(fv, 0.9);
      inWin = step(0.06, pu) * step(pu, 0.94) * slab * (a > ${f((ALPHA_GLASS + ALPHA_CURTAIN) / 2)} ? 1.0 : 1.0 - smoothstep(${f(ALPHA_GLASS / 255 + 0.03)}, ${f(ALPHA_WALL / 255 - 0.01)}, texel.a));
      float floorOn = step(hh(vec3(fl, bid, 7.0)), uLit * 0.75);
      share = floorOn * 0.85;
      cell = vec3(floor(vUvw.x * ${f(FACADE_W * 3)}), fl, bid);
      gain = 0.9 * (0.75 + 0.25 * fv);
      // Unlit glass keeps a faint cold sheen so towers keep their shape against the sky.
      totalEmissiveRadiance += vec3(0.05, 0.07, 0.11) * uNight * (1.0 - floorOn);
    } else {
      inWin = 1.0 - smoothstep(${f(ALPHA_GLASS / 255 + 0.03)}, ${f(ALPHA_WALL / 255 - 0.01)}, texel.a);
      // One decision per window the art draws, read from the same u the colour was sampled at (windowCell.ts).
      if (inWin > 0.0) cell = vec3(winCell(floor(vLayer + 0.5), vUvw.x, vUvw.y), fl, bid + 0.25);
    }
  }
  float r = hh(cell + 0.37);
  float lit = step(r, share);
  float dark = clamp(1.4 - dot(texel.rgb, vec3(0.299, 0.587, 0.114)) * 1.6, 0.25, 1.0);
  // Mostly warm lamplight, some cooler screens; a soft falloff toward the top of each window.
  vec3 warm = mix(vec3(1.0, 0.7, 0.36), vec3(0.72, 0.82, 1.0), step(0.84, hh(cell + 3.1)));
  warm *= 0.8 + 0.35 * hh(cell + 5.7);
  totalEmissiveRadiance += warm * inWin * lit * dark * uNight * gain;
}
if (vMeta.x > 3.5 && vMeta.x < 4.5) totalEmissiveRadiance += texel.rgb * (0.35 + 0.65 * uNight);`,
        )
        // The deep end of an island's underside melts into the haze of the void below it.
        .replace(
          "#include <fog_fragment>",
          `#include <fog_fragment>
#ifdef USE_FOG
if (vMeta.x > 7.5 && vMeta.x < 8.5) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(vMeta.y, 0.0, 1.0) * 0.65);
#endif`,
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

/**
 * Water: deeper and darker away from the banks (the chunk writes the distance to the shore into
 * `aUvw.x`, 0 on the bank to 1 four tiles out), see-through and lighter in the shallows, a band of
 * foam that laps at the shore, slow ripples and drifting bright streaks so it moves when seen from
 * above, a fresnel toward the sky colour at grazing angles, and a sun or moon glint.
 */
export function makeWaterMaterial(u: WaterUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u } as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      attribute vec2 aUvw;
      varying vec3 vW;
      varying float vShore;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vShore = aUvw.x;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight;
      uniform vec3 uDeep, uShallow, uSky, uSun;
      varying vec3 vW;
      varying float vShore;
      #include <fog_pars_fragment>
      float n2(vec2 p) { return sin(p.x) * sin(p.y); }
      void main() {
        vec2 p = vW.xz;
        float w = n2(p * 0.9 + vec2(uTime * 0.7, uTime * 0.4)) * 0.5 + n2(p * 2.3 - vec2(uTime * 0.9, -uTime * 0.6)) * 0.3 + n2(p * 5.1 + uTime * 1.3) * 0.2;
        vec3 nrm = normalize(vec3(w * 0.18, 1.0, n2(p.yx * 1.7 + uTime) * 0.12));
        vec3 view = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(0.0, dot(view, nrm)), 3.0);
        float depth = smoothstep(0.0, 1.0, vShore);
        vec3 c = mix(uShallow, uDeep, 0.25 + 0.75 * depth) * (0.92 + 0.16 * w) * uLight;
        c = mix(c, uSky, clamp(fres * 0.7 + 0.06, 0.0, 0.8));
        // Drifting streaks of light: two warped bands crossing slowly, thin and soft.
        float s1 = sin(p.x * 0.55 + p.y * 0.25 + sin(p.y * 0.4 + uTime * 0.5) * 1.6 + uTime * 0.9);
        float s2 = sin(p.y * 0.7 - p.x * 0.2 + sin(p.x * 0.5 - uTime * 0.4) * 1.4 - uTime * 0.7);
        float streak = pow(max(0.0, s1 * s2), 12.0);
        c += uSky * streak * 0.3 * clamp(uLight, 0.15, 1.0);
        // Foam where the water meets the bank, lapping in and out.
        float lap = 0.1 + 0.05 * sin(uTime * 1.6 + (p.x + p.y) * 0.8);
        float foam = (1.0 - smoothstep(lap * 0.4, lap, vShore)) * (0.55 + 0.45 * n2(p * 3.1 + uTime * 0.8));
        c = mix(c, vec3(0.92, 0.95, 0.96) * max(uLight, 0.25), clamp(foam, 0.0, 0.8));
        float glint = pow(max(0.0, dot(reflect(-uSun, nrm), view)), 60.0);
        c += vec3(1.0, 0.95, 0.85) * glint * 0.8 * clamp(uLight, 0.2, 1.0);
        gl_FragColor = vec4(c, mix(0.72, 0.95, depth));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
}
