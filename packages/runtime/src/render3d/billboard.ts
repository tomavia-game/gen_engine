import * as THREE from "three";

export interface SharedUniforms {
  uCamRight: { value: THREE.Vector3 };
  uCamUp: { value: THREE.Vector3 };
  uCamBack: { value: THREE.Vector3 };
  uTime: { value: number };
  uSeeThru: { value: THREE.Vector4 };
  uSeePerson: { value: THREE.Vector4 };
  uFade: { value: THREE.Vector4 };
}

export function makeShared(): SharedUniforms {
  return {
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamBack: { value: new THREE.Vector3(0, 0, 1) },
    uTime: { value: 0 },
    uSeeThru: { value: new THREE.Vector4(-1e4, -1e4, 0, 0) },
    uSeePerson: { value: new THREE.Vector4(-1e4, -1e4, 0, 0) },
    uFade: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
}

export function fadeAlpha(d: number, inner: number, outer: number): number {
  if (outer <= 0) return 1;
  if (d <= inner) return 1;
  if (d >= outer) return 0;
  const t = (d - inner) / Math.max(1e-6, outer - inner);
  return 1 - t * t * (3 - 2 * t);
}

const FADE_GLSL = `
uniform vec4 uFade;
varying float vFadeD;
void fadeBand() {
  if (uFade.w <= 0.0) return;
  float a = 1.0 - smoothstep(uFade.z, uFade.w, vFadeD);
  // Interleaved gradient noise: a fine, stable dither in screen space.
  float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (a < 0.999 && a <= th) discard;
}
`;

export const CARD_NEAR_FADE = { from: 0.3, to: 1.0 } as const;
export const SCENERY_NEAR_FADE = { from: 0.5, to: 1.8 } as const;
export type NearKind = "block" | "scenery";
const BAND: Record<NearKind, { from: number; to: number }> = { block: CARD_NEAR_FADE, scenery: SCENERY_NEAR_FADE };

export const CARD_NEAR = { on: true };

export function cardNearFade(d: number, kind: NearKind = "block"): number {
  const b = BAND[kind];
  const t = Math.min(1, Math.max(0, (d - b.from) / (b.to - b.from)));
  return t * t * (3 - 2 * t);
}

const glf = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

export function nearCardGlsl(kind: NearKind): string {
  const b = BAND[kind];
  return `
varying vec3 vEyeP;
void nearCard() {
  float a = smoothstep(${glf(b.from)}, ${glf(b.to)}, length(vEyeP));
  float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (a < 0.999 && a <= th) discard;
}
`;
}

export const SEE_THRU_GLSL = `
uniform vec4 uSeeThru;
float bayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float i = q.x + q.y * 4.0;
  // 4x4 ordered dither thresholds.
  float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for (int k = 0; k < 16; k++) if (float(k) == i) return (m[k] + 0.5) / 16.0;
  return 0.5;
}
void seeThru(float viewDepth) {
  if (uSeeThru.w <= 0.0) return;
  // Only what is nearer the camera than the player by a margin.
  float nearer = smoothstep(0.05, 0.45, uSeeThru.z - viewDepth);
  if (nearer <= 0.0) return;
  vec2 d = gl_FragCoord.xy - uSeeThru.xy;
  d.y *= 0.8;
  float r = length(d) / uSeeThru.w;
  float hole = (1.0 - smoothstep(0.55, 1.0, r)) * nearer;
  if (hole * 0.97 > bayer4(gl_FragCoord.xy)) discard;
}
`;

const SEE_WIDE_GLSL = `
void seeWide(float viewDepth) {
  if (uSeeThru.w <= 0.0) return;
  float nearer = smoothstep(0.1, 0.8, uSeeThru.z - viewDepth);
  vec2 d = gl_FragCoord.xy - uSeeThru.xy;
  float r = length(d) / (uSeeThru.w * 2.1);
  float hole = (1.0 - smoothstep(0.42, 1.0, r)) * nearer;
  if (hole * 0.95 > bayer4(gl_FragCoord.xy)) discard;
}
`;

export const SEE_PERSON_GLSL = `
uniform vec4 uSeePerson;
void seePerson(float viewDepth) {
  if (uSeePerson.w <= 0.0) return;
  float nearer = smoothstep(0.02, 0.2, uSeePerson.z - viewDepth);
  vec2 d = gl_FragCoord.xy - uSeePerson.xy;
  d.y *= 0.8;
  float hole = (1.0 - smoothstep(0.6, 1.0, length(d) / uSeePerson.w)) * nearer;
  if (hole * 0.97 > bayer4(gl_FragCoord.xy)) discard;
}
`;

export const SEE_PERSON_R = 0.085;

export function personToShow<E extends { id: number; kind: string; x: number; y: number }>(entities: readonly E[], from: { x: number; y: number }): E | undefined {
  let best: E | undefined, bd = Infinity;
  for (const e of entities) {
    if (e.kind !== "npc") continue;
    const d = Math.hypot(e.x - from.x, e.y - from.y);
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

const BB_HEAD = `
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamBack;
uniform float uTime;
uniform float uLean;
#ifdef USE_INSTANCING
attribute vec4 aUv;
attribute vec4 aCard;
#else
uniform vec4 aUvU;
uniform vec4 aCardU;
uniform vec2 uShearU;
#endif
varying float vViewDepth;
varying vec2 vCardUv;
varying float vFadeD;
varying vec3 vEyeP;
uniform vec4 uFade;
vec3 bbWorld;
`;

const BB_BEGIN = `
#ifdef USE_INSTANCING
  vec4 uvr = aUv; vec4 card = aCard;
  mat4 bm = modelMatrix * instanceMatrix;
#else
  vec4 uvr = aUvU; vec4 card = aCardU;
  mat4 bm = modelMatrix;
#endif
#ifdef USE_INSTANCING
  // Instanced cards are scaled quads that never use their z column: its x carries a lean (crowd.ts DynCard.lean).
  vec2 shear = vec2(instanceMatrix[2].x, 0.0);
#else
  vec2 shear = uShearU;
#endif
  vec3 origin = bm[3].xyz;
  vFadeD = length(origin.xz - uFade.xy);
  float sw = length(bm[0].xyz);
  float sh = length(bm[1].xyz);
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), uCamUp, uLean));
  // Flipping mirrors the UVs and pivot rather than the quad, so the lit face always faces the camera.
  bool flipped = card.z < 0.0;
  float px = (position.x - (flipped ? 1.0 - card.x : card.x)) * sw;
  float py = (position.y - (1.0 - card.y)) * sh;
  float ux = flipped ? 1.0 - uv.x : uv.x;
  float sway = card.w * position.y * position.y * (sin(uTime * 1.4 + origin.x * 0.7 + origin.z * 0.3) + 0.3 * sin(uTime * 2.9 + origin.x * 1.3));
  // shear.x leans the card (procedural lean and rotation), shear.y lifts it (bob, height above ground).
  bbWorld = origin + uCamRight * (px + sway * sh + py * shear.x) + up * (py + shear.y);
  vec3 transformed = vec3(0.0);
  vCardUv = vec2(uvr.x + ux * uvr.z, uvr.y + (1.0 - uv.y) * uvr.w);
#ifdef USE_MAP
  vMapUv = vCardUv;
#endif
`;

const BB_PROJECT = `
  vec4 mvPosition = viewMatrix * vec4(bbWorld, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  vViewDepth = -mvPosition.z;
  vEyeP = mvPosition.xyz;
`;

function patchVertex(src: string): string {
  return BB_HEAD + src
    .replace("#include <uv_vertex>", "#include <uv_vertex>\n")
    .replace("#include <begin_vertex>", BB_BEGIN)
    .replace("#include <project_vertex>", BB_PROJECT)
    .replace("#include <worldpos_vertex>", "vec4 worldPosition = vec4(bbWorld, 1.0);")
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(uCamBack * 0.55 + vec3(0.0, 0.85, 0.0));")
    .replace("#include <defaultnormal_vertex>", "vec3 transformedNormal = normalize((viewMatrix * vec4(objectNormal, 0.0)).xyz);");
}

export interface BillboardOptions {
  map: THREE.Texture | null;
  shared: SharedUniforms;
  lean?: number;
  instanced?: boolean;
  seeThru?: boolean;
  alphaTest?: number;
  transparent?: boolean;
  lit?: boolean;
  fade?: boolean;
  nearFade?: NearKind;
  wide?: boolean;
}

export interface CardUniforms {
  aUvU: { value: THREE.Vector4 };
  aCardU: { value: THREE.Vector4 };
  uFlash: { value: number };
  uFlashColor: { value: THREE.Color };
  uEmissive: { value: number };
  uLean: { value: number };
  uShearU: { value: THREE.Vector2 };
}

export function cardUniforms(lean: number): CardUniforms {
  return {
    aUvU: { value: new THREE.Vector4(0, 0, 1, 1) },
    aCardU: { value: new THREE.Vector4(0.5, 1, 1, 0) },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(1, 1, 1) },
    uEmissive: { value: 0 },
    uLean: { value: lean },
    uShearU: { value: new THREE.Vector2(0, 0) },
  };
}

export function makeBillboardMaterial(o: BillboardOptions): { mat: THREE.Material; depth: THREE.MeshDepthMaterial; u: CardUniforms } {
  const u = cardUniforms(o.lean ?? 0.45);
  const lit = o.lit ?? true;
  const mat = lit
    ? new THREE.MeshLambertMaterial({ map: o.map, transparent: !!o.transparent, alphaTest: o.transparent ? 0 : o.alphaTest ?? 0.42, depthWrite: !o.transparent, side: THREE.DoubleSide })
    : new THREE.MeshBasicMaterial({ map: o.map, transparent: !!o.transparent, alphaTest: o.transparent ? 0 : o.alphaTest ?? 0.42, depthWrite: !o.transparent, side: THREE.DoubleSide });
  const key = `bb|${lit}|${!!o.instanced}|${!!o.seeThru}|${!!o.fade}|${o.nearFade ?? ""}|${!!o.wide}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, o.shared, u);
    sh.vertexShader = patchVertex(sh.vertexShader);
    sh.fragmentShader =
      `uniform float uFlash;\nuniform vec3 uFlashColor;\nuniform float uEmissive;\nvarying float vViewDepth;\n${o.seeThru ? SEE_THRU_GLSL + SEE_PERSON_GLSL + (o.wide ? SEE_WIDE_GLSL : "") : ""}\n${o.fade ? FADE_GLSL : ""}\n${o.nearFade ? nearCardGlsl(o.nearFade) : ""}\n` +
      sh.fragmentShader
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${o.seeThru ? `seeThru(vViewDepth);seePerson(vViewDepth);${o.wide ? "seeWide(vViewDepth);" : ""}` : ""}${o.fade ? "fadeBand();" : ""}${o.nearFade ? "nearCard();" : ""}`)
        .replace(
          "#include <opaque_fragment>",
          `outgoingLight = mix(outgoingLight, uFlashColor, uFlash) + diffuseColor.rgb * uEmissive;\n#include <opaque_fragment>`,
        );
  };
  mat.customProgramCacheKey = () => key;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: o.map, alphaTest: 0.5, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, o.shared, u);
    sh.vertexShader = patchVertex(sh.vertexShader);
    sh.fragmentShader = `varying float vViewDepth;\n${o.fade ? FADE_GLSL : ""}\n` + (o.fade ? sh.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfadeBand();") : sh.fragmentShader);
  };
  depth.customProgramCacheKey = () => `${key}|depth`;
  return { mat, depth, u };
}

export function cardGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 1, 4);
  g.translate(0.5, 0.5, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e5);
  return g;
}

export interface CardSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  uv: THREE.Vector4;
  ax: number;
  ay: number;
  flip: boolean;
  sway: number;
  color: THREE.Color;
  near?: NearKind;
}

export function buildBatch(tex: THREE.Texture, cards: CardSpec[], shared: SharedUniforms, opts: { lean: number; castShadow: boolean; seeThru: boolean; glow?: boolean; nearFade?: NearKind; wide?: boolean }): THREE.InstancedMesh {
  const geo = cardGeometry();
  const n = cards.length;
  const aUv = new Float32Array(n * 4);
  const aCard = new Float32Array(n * 4);
  const { mat, depth } = makeBillboardMaterial({ map: tex, shared, lean: opts.lean, instanced: true, seeThru: opts.seeThru, transparent: opts.glow, lit: !opts.glow, nearFade: opts.nearFade, wide: opts.wide });
  if (opts.glow) {
    mat.blending = THREE.AdditiveBlending;
    (mat as THREE.MeshBasicMaterial).fog = false;
  }
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  cards.forEach((c, i) => {
    m.makeScale(c.w, c.h, 1);
    m.setPosition(c.x, c.z, c.y);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.color);
    aUv.set([c.uv.x, c.uv.y, c.uv.z, c.uv.w], i * 4);
    aCard.set([c.ax, c.ay, c.flip ? -1 : 1, c.sway], i * 4);
  });
  geo.setAttribute("aUv", new THREE.InstancedBufferAttribute(aUv, 4));
  geo.setAttribute("aCard", new THREE.InstancedBufferAttribute(aCard, 4));
  mesh.customDepthMaterial = depth;
  mesh.castShadow = opts.castShadow;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export class CardCollector {
  private by = new Map<THREE.Texture, CardSpec[]>();

  add(tex: THREE.Texture, c: CardSpec): void {
    let l = this.by.get(tex);
    if (!l) this.by.set(tex, (l = []));
    l.push(c);
  }

  get size(): number {
    let n = 0;
    for (const l of this.by.values()) n += l.length;
    return n;
  }

  build(shared: SharedUniforms, opts: { lean: number; castShadow: boolean; seeThru: boolean; glow?: boolean; wide?: boolean }): THREE.InstancedMesh[] {
    const out: THREE.InstancedMesh[] = [];
    for (const [tex, cards] of this.by) if (cards.length) out.push(buildBatch(tex, cards, shared, opts));
    return out;
  }
}
