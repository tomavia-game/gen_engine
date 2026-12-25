import * as THREE from "three";
import { BUILD_LOOK, Flag, type Anim, type AnimName, type EntityView, type GameSpec } from "@gen/spec";
import type { Palette, Tones } from "@gen/design";
import { isPowerShot, shotColor, shotVisual } from "../powers/shots";
import { elementColor, hex, lighten, mix } from "../assets/color";
import { interactBubble } from "../ui/labels";
import { creatureArt, itemArt, objectArt } from "../assets/placeholders";
import { animalArt } from "./open/flesh/wild";
import type { AssetLibrary, Visual } from "../assets/library";
import { objectKey, type BiomeLook } from "../assets/biomes";
import { cardGeometry, makeBillboardMaterial, type CardUniforms, type SharedUniforms } from "./billboard";
import type { Frame3, TexBridge } from "./textures";
import type { BlobLayer } from "./blobs";
import type { Fx3 } from "./fx";
import type { Lighting } from "./lighting";
import type { Sight3 } from "./sight";
import type { Telegraphs3 } from "./telegraphs";
import { fadeAlpha } from "./billboard";
import { viewFacing } from "./facing";
import { isStunned, itemIconRef, objectStandIn } from "../assets/stateLook";
import { isJump, prevPose, ticksSince } from "./open/smooth";
import { flashMemo, flashStep, hitFlash, sizeK, tintedLuma } from "../assets/hitFlash";
import { tellWave } from "../assets/tellPulse";
import { uvLuma } from "../assets/spriteLuma";
import { CardActor, DRAWN_DEATH_S } from "../drawn/play";

const VIEW_TILES2 = 24 * 13.5;

export interface EntView {
  mode: "overhead" | "chase" | "first";
  yaw: number;
  fade: { x: number; y: number; inner: number; outer: number } | null;
}

const ANIM_FRAMES: Record<Anim, AnimName[]> = {
  idle: ["idle"], move: ["walk", "idle"], jump: ["jump", "idle"], fall: ["jump", "idle"], dash: ["jump", "walk", "idle"],
  wall: ["jump", "idle"], climb: ["walk", "idle"], attack: ["attack", "idle"], cast: ["cast", "attack", "idle"],
  tell: ["tell", "attack", "idle"], hurt: ["hurt", "idle"], stun: ["hurt", "idle"], dead: ["dead", "hurt", "idle"],
  hidden: ["idle"], open: ["open", "idle"], closed: ["closed", "idle"], on: ["on", "idle"], off: ["off", "idle"], spawn: ["idle"],
};
const FIT_TYPES = /platform|push_block|crusher|laser_gate/;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export interface EntEnv {
  spec: GameSpec;
  lib: AssetLibrary;
  tex: TexBridge;
  shared: SharedUniforms;
  palette: Palette;
  look: BiomeLook;
  biome: string;
  room: boolean;
  fx: Fx3;
  lights: Lighting;
  telegraphs: Telegraphs3;
  sight: Sight3;
  blobs: BlobLayer;
  quality: "low" | "high";
  glowTex: THREE.Texture;
  ringTex: THREE.Texture;
  markerTex: THREE.Texture;
  darkness: number;
  tones: Tones;
  ground?: (x: number, y: number) => number;
  deck?: (x: number, y: number) => number | null;
}

export function standOn(gz: number, z: number, raised: boolean, deck: number | null): { foot: number; base: number } {
  if (!raised || deck === null) return { foot: gz + z, base: gz };
  return { foot: Math.max(gz + z, deck), base: deck };
}

const OV_VERT = `
uniform vec3 uPos;
uniform vec2 uSize;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 wp = uPos + uCamRight * position.x * uSize.x + uCamUp * position.y * uSize.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

const BAR_FRAG = `
uniform float uFrac, uLag, uAlpha;
uniform vec3 uFill;
varying vec2 vUv;
void main() {
  vec2 px = vUv;
  float border = step(px.x, 0.04) + step(0.96, px.x) + step(px.y, 0.18) + step(0.82, px.y);
  float x = (px.x - 0.04) / 0.92;
  vec3 c = vec3(0.08, 0.05, 0.07);
  if (border < 0.5) {
    if (x < uFrac) c = uFill * (0.85 + 0.3 * smoothstep(0.3, 0.8, px.y));
    else if (x < uLag) c = vec3(1.0);
  }
  gl_FragColor = vec4(c, uAlpha);
  #include <colorspace_fragment>
}`;

const TEX_FRAG = `
uniform sampler2D uTex;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(uTex, vec2(vUv.x, 1.0 - vUv.y));
  if (t.a < 0.01) discard;
  gl_FragColor = vec4(t.rgb, t.a * uAlpha);
  #include <colorspace_fragment>
}`;

function overlayMat(shared: SharedUniforms, frag: string, extra: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: OV_VERT,
    fragmentShader: frag,
    uniforms: { uPos: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2(1, 1) }, uCamRight: shared.uCamRight, uCamUp: shared.uCamUp, uAlpha: { value: 1 }, ...extra },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
}

const WALKS = new Set(["player", "enemy", "boss", "npc", "ped", "creature"]);

class Ent {
  mesh: THREE.Mesh;
  mat: THREE.Material;
  depth: THREE.MeshDepthMaterial;
  u: CardUniforms;
  aura: THREE.Mesh | null = null;
  auraU: CardUniforms | null = null;
  bar: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } | null = null;
  marker: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } | null = null;
  ring: THREE.Mesh | null = null;
  ghost: { mesh: THREE.Mesh; mat: THREE.Material; u: CardUniforms } | null = null;
  pool: THREE.Mesh | null = null;
  visual: Visual | null = null;
  frames: Partial<Record<AnimName, Frame3[]>> = {};
  visualKey = "";
  recheck = 0;
  px = 0; py = 0; pz = 0; cx = 0; cy = 0; cz = 0; tick = -1;
  starT = 0;
  sq = 0; sqV = 0; walk = 0; spawnT = 0; dieT = -1; recoil = 0; lagHp = 1; barAlpha = 0; trailT = 0;
  seen = true;
  phase: number;
  e: EntityView | null = null;
  hT = 1.4;
  memo = flashMemo();
  luma = 0.5;
  lumaKey = "";
  share = 0;
  heldAt = -1;
  actor: CardActor | null = null;
  x = 0; y = 0; z = 0;

  constructor(readonly id: number, geo: THREE.BufferGeometry, env: EntEnv, readonly group: THREE.Group) {
    const m = makeBillboardMaterial({ map: env.glowTex, shared: env.shared, lean: 0.4, fade: true });
    this.mat = m.mat;
    this.depth = m.depth;
    this.u = m.u;
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.depth;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = env.quality === "high";
    this.mesh.renderOrder = 1;
    this.phase = ((id * 0.618) % 1) * 6.28;
    group.add(this.mesh);
  }

  setMap(t: THREE.Texture): void {
    const m = this.mat as THREE.MeshLambertMaterial;
    if (m.map !== t) {
      m.map = t;
      this.depth.map = t;
    }
  }

  dispose(): void {
    for (const o of [this.mesh, this.aura, this.bar?.mesh, this.marker?.mesh, this.ring, this.pool, this.ghost?.mesh]) o?.removeFromParent();
    this.ghost?.mat.dispose();
    this.mat.dispose();
    this.depth.dispose();
    (this.aura?.material as THREE.Material | undefined)?.dispose();
    this.bar?.mat.dispose();
    this.marker?.mat.dispose();
    (this.ring?.material as THREE.Material | undefined)?.dispose();
    (this.pool?.material as THREE.Material | undefined)?.dispose();
  }
}

export class Shadow3 {
  private card: { mesh: THREE.Mesh; mat: THREE.Material; u: CardUniforms };
  private base = new THREE.Color();

  constructor(geo: THREE.BufferGeometry, shared: SharedUniforms, map: THREE.Texture, tint: THREE.Color, group: THREE.Group) {
    const m = makeBillboardMaterial({ map, shared, lean: 0.4, transparent: true, lit: false });
    (m.mat as THREE.MeshBasicMaterial).fog = false;
    this.base.copy(tint);
    (m.mat as THREE.MeshBasicMaterial).color.copy(tint);
    const mesh = new THREE.Mesh(geo, m.mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    m.u.uFlashColor.value.copy(tint);
    m.u.uFlash.value = 0.55;
    this.card = { mesh, mat: m.mat, u: m.u };
    group.add(mesh);
  }

  at(x: number, h: number, y: number): void {
    this.card.mesh.position.set(x, h, y);
  }

  fade(a: number): void {
    (this.card.mat as THREE.MeshBasicMaterial).opacity = a;
    this.card.mesh.visible = a > 0.01;
  }

  dress(from: Entities3, id: number): void {
    const l = from.lookOf(id);
    if (!l) return;
    (this.card.mat as THREE.MeshBasicMaterial).map = l.map;
    this.card.mesh.scale.copy(l.scale);
    this.card.u.aUvU.value.copy(l.u.aUvU.value);
    this.card.u.aCardU.value.copy(l.u.aCardU.value);
  }

  dispose(): void {
    this.card.mesh.removeFromParent();
    this.card.mat.dispose();
  }
}

const IN_SCENE: ReadonlySet<string> = new Set(["span", "power_source"]);
const HELD = new THREE.Color(0xd8f2f8);

export class Entities3 {
  playerScale = 1;
  readonly group = new THREE.Group();
  private ents = new Map<number, Ent>();
  private geo = cardGeometry();
  private flatGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private time = 0;
  playerId = -1;
  view: EntView = { mode: "overhead", yaw: 0, fade: null };

  constructor(private env: EntEnv) {}

  private fadeOf(x: number, y: number): number {
    const f = this.view.fade;
    return f ? fadeAlpha(Math.hypot(x - f.x, y - f.y), f.inner, f.outer) : 1;
  }

  setEnv(env: EntEnv): void {
    this.env = env;
  }

  setDarkness(d: number): void {
    this.env.darkness = d;
  }

  pos(id: number, alpha: number): { x: number; y: number; z: number } | null {
    const g = this.ents.get(id);
    if (!g) return null;
    return { x: g.px + (g.cx - g.px) * alpha, y: g.py + (g.cy - g.py) * alpha, z: g.pz + (g.cz - g.pz) * alpha };
  }

  lookOf(id: number): { map: THREE.Texture; scale: THREE.Vector3; u: CardUniforms } | null {
    const g = this.ents.get(id), map = g && (g.mat as THREE.MeshLambertMaterial).map;
    return g && map ? { map, scale: g.mesh.scale, u: g.u } : null;
  }

  shadowOf(id: number, tint: THREE.Color): Shadow3 | null {
    const l = this.lookOf(id);
    if (!l) return null;
    const s = new Shadow3(this.geo, this.env.shared, l.map, tint, this.group);
    s.dress(this, id);
    return s;
  }

  footZ(id: number): number | null {
    const g = this.ents.get(id);
    return g ? g.z : null;
  }

  height(id: number): number {
    return this.ents.get(id)?.hT ?? 1.2;
  }

  onAttack(id: number, weapon: string, kind: string, dir: number, combo: number): void {
    const g = this.ents.get(id);
    if (!g) return;
    g.actor?.struck(combo, weapon);
    if (!/melee/.test(kind) && kind !== "swing" && kind !== "thrust" && kind !== "spin") {
      g.recoil = 0.12;
      return;
    }
    const w = this.env.spec.weapons.find((q) => q.id === weapon);
    const c = w?.element && w.element !== "none" ? elementColor(w.element) : 0xffffff;
    const reach = (w?.range ?? 3) * 0.25 + 0.8;
    this.env.fx.slash(g.cx + Math.cos(dir) * 0.35, g.cy + Math.sin(dir) * 0.35, 0.55, dir, reach, c, /spin/.test(kind), combo);
    g.sq = -0.1;
  }

  onLand(id: number): void {
    const g = this.ents.get(id);
    if (g) g.sq = -0.28;
  }

  onJump(id: number): void {
    const g = this.ents.get(id);
    if (g) g.sq = 0.22;
  }

  onDeath(id: number): void {
    const g = this.ents.get(id);
    if (g && g.dieT < 0) g.dieT = 0;
  }

  onHit(id: number): void {
    const g = this.ents.get(id);
    if (g) {
      g.sq = -0.12;
      g.barAlpha = 1;
    }
  }

  sync(list: readonly EntityView[], tick: number, alpha: number, dt: number, playerId: number): void {
    this.time += dt;
    this.playerId = playerId;
    for (const g of this.ents.values()) g.seen = false;
    for (const e of list) {
      let g = this.ents.get(e.id);
      if (!g) {
        g = new Ent(e.id, this.geo, this.env, this.group);
        g.px = g.cx = e.x;
        g.py = g.cy = e.y;
        g.pz = g.cz = e.z;
        g.tick = tick;
        g.spawnT = e.kind === "projectile" || e.kind === "player" ? 1 : 0;
        this.ents.set(e.id, g);
      }
      g.seen = true;
      g.e = e;
      if (tick !== g.tick) {
        const n = ticksSince(g.tick, tick);
        const jump = isJump(Math.hypot(e.x - g.cx, e.y - g.cy), n, 3);
        g.px = jump ? e.x : prevPose(g.cx, e.x, n);
        g.py = jump ? e.y : prevPose(g.cy, e.y, n);
        g.pz = jump ? e.z : prevPose(g.cz, e.z, n);
        g.cx = e.x;
        g.cy = e.y;
        g.cz = e.z;
        g.tick = tick;
      }
      if (e.kind === "object" && IN_SCENE.has(e.variant)) g.mesh.visible = false;
      else if (e.flags & Flag.Stopped) this.drawHeld(g, e, alpha);
      else (g.heldAt = -1), this.draw(g, e, alpha, dt);
    }
    for (const [id, g] of this.ents) {
      if (g.seen) continue;
      if (g.dieT < 0) g.dieT = g.e && (g.e.kind === "projectile" || g.e.kind === "pickup") ? 0.25 : 0;
      g.dieT += dt;
      const acted = !!g.actor && !!g.visual?.rig && !!g.e && WALKS.has(g.e.kind);
      if (acted) this.drawnDeath(g, g.e!, dt);
      else this.drawDeath(g);
      if (g.dieT > (acted ? DRAWN_DEATH_S : 0.45)) {
        g.dispose();
        this.ents.delete(id);
      }
    }
  }

  private visualFor(e: EntityView): { v: Visual; key: string } {
    const { lib, spec, palette, look, biome } = this.env;
    const accent = hex(palette.accent);
    const tint = hex(palette.near);
    const flying = (e.flags & Flag.Flying) !== 0;
    switch (e.kind) {
      case "player":
        return { key: "player", v: lib.visual("player", `ph:player:${spec.player.name}`, () => creatureArt("player", spec.player.name, { accent, tint })) };
      case "enemy":
        return { key: `enemy:${e.ref}`, v: lib.visual(`enemy:${e.ref}`, `ph:enemy:${e.ref}:${flying}`, () => creatureArt("enemy", e.ref, { accent, tint, flying })) };
      case "boss":
        return { key: `boss:${e.ref}`, v: lib.visual(`boss:${e.ref}`, `ph:boss:${e.ref}`, () => creatureArt("boss", e.ref, { accent, tint, flying })) };
      case "npc":
        return { key: `npc:${e.ref}`, v: lib.visual(`npc:${e.ref}`, `ph:npc:${e.ref}`, () => creatureArt("npc", e.ref, { accent, tint })) };
      case "ped":
        return { key: `ped:${e.ref}`, v: lib.visual(`ped:${e.ref}`, `ph:ped:${e.ref}`, () => creatureArt("npc", e.ref, { accent, tint })) };
      case "creature": {
        const def = spec.creatures?.find((c) => c.id === e.ref);
        const key = `creature:${e.ref}`;
        return { key, v: lib.visual(key, `ph:creature:${e.ref}`, () => (def ? animalArt(def, e.w, e.h) : creatureArt("enemy", e.ref, { accent, tint }))) };
      }
      case "pickup": {
        const slots = itemIconRef(spec, e.ref).slots;
        const key = slots.find((k) => lib.has(k)) ?? slots[slots.length - 1]!;
        return { key, v: lib.visual(key, `ph:item:${e.ref}`, () => itemArt(e.ref, accent)) };
      }
      case "object": {
        const type = this.objectType(e);
        const key = objectKey(lib, this.env, e.ref, type);
        return { key, v: lib.visual(key, `ph:obj:${type}:${biome}`, () => objectArt(type, look, accent)) };
      }
      default:
        return { key: `proj:${e.ref}`, v: lib.visual(`proj:${e.ref}`, "ph:none", () => itemArt("orb", accent)) };
    }
  }

  private objectType(e: EntityView): string {
    const o = this.env.spec.objects.find((x) => x.id === e.ref);
    return o?.type ?? (e.variant && !e.variant.includes(":") ? BUILD_LOOK[e.variant] ?? e.variant : e.ref);
  }

  private frameFor(g: Ent, e: EntityView): { f: Frame3 | null; procedural: boolean } {
    const names = ANIM_FRAMES[e.anim] ?? ["idle"];
    for (let i = 0; i < names.length; i++) {
      const list = g.frames[names[i]!];
      if (!list || !list.length) continue;
      let idx = 0;
      if (names[i] === "walk") idx = Math.floor(g.walk) % list.length;
      else if (list.length > 1) idx = Math.floor((e.animT / 60) * 8) % list.length;
      return { f: list[idx]!, procedural: i > 0 || names[i] === "idle" };
    }
    return { f: null, procedural: true };
  }

  private aura(g: Ent): { mesh: THREE.Mesh; u: CardUniforms } {
    if (!g.aura) {
      const m = makeBillboardMaterial({ map: this.env.glowTex, shared: this.env.shared, lean: 1, transparent: true, lit: false });
      m.mat.blending = THREE.AdditiveBlending;
      (m.mat as THREE.MeshBasicMaterial).fog = false;
      g.aura = new THREE.Mesh(this.geo, m.mat);
      g.aura.frustumCulled = false;
      g.aura.renderOrder = 4;
      g.auraU = m.u;
      m.u.aCardU.value.set(0.5, 0.5, 1, 0);
      this.group.add(g.aura);
    }
    return { mesh: g.aura, u: g.auraU! };
  }

  private drawHeld(g: Ent, e: EntityView, alpha: number): void {
    if (g.heldAt < 0) g.heldAt = this.time;
    const now = this.time;
    this.time = g.heldAt;
    this.draw(g, e, alpha, 0);
    this.time = now;
    if (e.kind === "projectile") return;
    g.u.uFlashColor.value.copy(HELD);
    g.u.uFlash.value = 0.4;
  }

  private draw(g: Ent, e: EntityView, alpha: number, dt: number): void {
    const env = this.env;
    const x = g.px + (g.cx - g.px) * alpha;
    const y = g.py + (g.cy - g.py) * alpha;
    const ground = env.ground ? env.ground(x, y) : 0;
    const z0 = Math.max(0, g.pz + (g.cz - g.pz) * alpha);
    const raised = ((e.level ?? 0) > 0 || (e.flags & Flag.Raised) !== 0) && !!env.deck;
    const st = standOn(ground, z0, raised, raised ? env.deck!(x, y) : null);
    const gz = st.base;
    const z = st.foot - st.base;
    g.x = x;
    g.y = y;
    g.z = st.foot;
    if (e.kind === "projectile") return this.drawProjectile(g, e, x, y, z + gz, dt);
    if (e.kind === "zone") return this.drawZone(g, e, x, y, gz);

    const key = e.kind + ":" + e.ref;
    g.recheck -= dt;
    if (!g.visual || g.visualKey !== key || (g.visual.placeholder && g.recheck <= 0)) {
      const r = this.visualFor(e);
      g.visual = r.v;
      g.frames = env.tex.frames(r.v, r.key);
      g.visualKey = key;
      g.recheck = 0.25;
    }
    const v = g.visual;
    const horizon = this.view.mode !== "overhead";
    const creatureKind = e.kind === "player" || e.kind === "enemy" || e.kind === "boss" || e.kind === "npc" || e.kind === "ped" || e.kind === "creature";
    const vf = horizon && creatureKind ? viewFacing(e.dir, this.view.yaw, e.facing) : null;
    const picked = this.frameFor(g, e);
    let f = picked.f;
    let procedural = picked.procedural;
    const dirs = g.frames.dir;
    const useDirs = !!vf && !!dirs && dirs.length >= 5 && (e.anim === "idle" || e.anim === "move");
    if (useDirs) {
      f = dirs![vf!.index]!;
      procedural = true;
    }
    const objType = e.kind === "object" ? this.objectType(e) : "";
    const fits = !!objType && FIT_TYPES.test(objType);
    const drawn = v.rig ? (g.actor ??= new CardActor(e.id, env.lib, env.tex, env.spec)).step(e, v, dt, false, fits, vf && vf.view !== "side" ? vf.view : undefined) : null;
    if (drawn) f = drawn.f;
    if (!f) {
      g.mesh.visible = false;
      return;
    }
    g.mesh.visible = true;
    g.setMap(f.tex);
    g.u.aUvU.value.copy(f.uv);

    let hh: number, ww: number;
    if (drawn) {
      hh = drawn.h;
      ww = drawn.w;
    } else if (fits) {
      ww = Math.max(0.6, e.w);
      hh = Math.max(0.6, e.h) * 0.9;
    } else {
      hh = v.tiles * v.scale * (e.scale || 1);
      ww = (hh * f.w) / f.h;
    }
    if (e.kind === "player") (hh *= this.playerScale), (ww *= this.playerScale);
    const flip = vf ? (useDirs ? vf.flip && vf.index > 0 && vf.index < 4 : v.facing === "right" && vf.flip) : v.facing === "right" && e.facing < 0;

    const speed = Math.hypot(e.vx, e.vy);
    const k = 220, dmp = 2 * Math.sqrt(k) * 0.55;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      g.sqV += (-k * g.sq - dmp * g.sqV) * h;
      g.sq += g.sqV * h;
    }
    g.sq = Math.max(-0.45, Math.min(0.45, g.sq));
    let stretch = g.sq, lean = 0, bob = 0, offX = 0;
    const face = e.facing < 0 ? -1 : 1;
    const creature = e.kind === "player" || e.kind === "enemy" || e.kind === "boss" || e.kind === "npc" || e.kind === "ped" || e.kind === "creature";
    const sneak = e.kind === "player" && (e.flags & Flag.Sneaking) !== 0;
    if (creature) {
      if (e.anim === "move" || e.anim === "climb") {
        g.walk += dt * Math.max(2, speed * 1.4) * (sneak ? 0.6 : 1);
        bob = Math.abs(Math.sin(g.walk * Math.PI)) * (procedural ? 0.1 : 0.035) * (sneak ? 0.5 : 1);
        lean = (procedural ? 0.09 : 0.04) * Math.min(1, speed / 7) * (e.vx >= 0 ? 1 : -1);
        if (procedural) stretch += Math.sin(g.walk * Math.PI * 2) * 0.03;
      } else if (e.anim === "idle" || e.anim === "spawn") stretch += Math.sin(this.time * 2.6 + g.phase) * 0.028;
      else if (e.anim === "dash") {
        stretch -= 0.18;
        lean = 0.2 * face;
        g.trailT -= dt;
        if (g.trailT <= 0) {
          g.trailT = 0.03;
          env.fx.trail(x, y, hh * 0.5, mix(hex(env.palette.key), 0xffffff, 0.5), 0.9, 0.18);
        }
      } else if (e.anim === "attack" || e.anim === "cast") {
        const t = Math.min(1, e.animT / 10);
        if (procedural) {
          offX = Math.sin(t * Math.PI) * 0.16 * face;
          stretch -= Math.sin(t * Math.PI) * 0.08;
        }
      } else if (e.anim === "tell") {
        offX = Math.sin(this.time * 60) * 0.035;
        stretch += 0.05 + Math.sin(this.time * 18) * 0.03;
      } else if (e.anim === "hurt") lean = -0.15 * face;
    }
    if (sneak) stretch -= 0.2;
    if (drawn && e.kind !== "pickup") {
      stretch = sneak ? -0.12 : 0;
      lean = bob = offX = 0;
    }
    const stunned = creature && isStunned(e);
    if (stunned && !drawn) lean = Math.sin(this.time * 9) * 0.14;
    const so = objType ? objectStandIn(objType, e.anim, (n) => !!g.frames[n]?.length) : null;
    if (so) offX += so.shiftX * ww;
    if (g.recoil > 0) {
      offX -= g.recoil * face;
      g.recoil = Math.max(0, g.recoil - dt * 0.8);
    }
    if (e.kind === "pickup") {
      bob = 0.25 + Math.sin(this.time * 3 + g.phase) * 0.12;
      lean = Math.sin(this.time * 2 + g.phase) * 0.08;
      if (Math.sin(this.time * 2.3 + g.phase * 5) > 0.985 && env.quality === "high") env.fx.stars(x, y, 0.5 + bob, hex(env.palette.accent), 1, 0.4, 0.5);
    }
    if (objType === "saw") lean = Math.sin(this.time * 8) * 0.3;
    let pop = 1;
    if (g.spawnT < 1) {
      g.spawnT = Math.min(1, g.spawnT + dt / 0.32);
      const t = g.spawnT;
      pop = t < 0.7 ? easeOut(t / 0.7) * 1.15 : 1.15 - ((t - 0.7) / 0.3) * 0.15;
    }
    const sw = ww * (1 - stretch * 0.6) * pop * (so?.narrow ?? 1), sh = hh * (1 + stretch) * pop * (so?.squashY ?? 1);
    g.mesh.scale.set(Math.max(0.01, sw), Math.max(0.01, sh), 1);
    g.mesh.position.set(x + offX, z + bob + gz, y);
    g.u.aCardU.value.set(f.ax, f.ay, flip ? -1 : 1, 0);
    g.u.uShearU.value.set(lean, 0);
    g.hT = drawn && creature ? v.tiles * v.scale * (e.scale || 1) : hh;

    const lift = Math.min(1, z / 3);
    const bw = Math.max(0.35, ww * 0.42) * (1 - lift * 0.4);
    env.blobs.add(x, y, bw, bw * 0.55, (e.kind === "pickup" ? 0.45 : 0.75) * (1 - lift * 0.5), raised ? gz : undefined);

    let tint = v.tint;
    if (e.flags & Flag.Burning) tint = mix(tint, 0xff8a4a, 0.35);
    if (e.flags & Flag.Chilled) tint = mix(tint, 0x9fdcff, 0.45);
    if (e.flags & Flag.Poisoned) tint = mix(tint, 0xaaff6a, 0.35);
    if (e.flags & Flag.Enraged) tint = mix(tint, 0xff5a4a, 0.2 + 0.15 * Math.sin(this.time * 10));
    if (sneak) tint = mix(tint, 0x2a2c3a, 0.35);
    if (e.anim === "tell") tint = mix(tint, hex(env.palette.accent), 0.25 + 0.2 * tellWave(this.time));
    if (so && so.dim < 1) tint = mix(tint, 0x000000, 1 - so.dim);
    const lm = g.mat as THREE.MeshLambertMaterial;
    lm.color.set(tint);
    const share = ((hh * ww) / VIEW_TILES2) * (this.view.mode === "overhead" ? 1 : 3);
    g.share = share;
    const lk = `${f.tex.uuid}|${f.uv.x},${f.uv.y}|${tint}`;
    if (g.lumaKey !== lk) {
      const m = uvLuma(f.tex.image, f.uv);
      if (m !== null) (g.luma = tintedLuma(m, tint)), (g.lumaKey = lk);
    }
    const hf = hitFlash({ share, luma: g.luma, ...flashStep(g.memo, e.hurtT, this.time, share) });
    let fl = hf.strength, scale = 0.95;
    g.u.uFlashColor.value.set(hf.color);
    if (e.anim === "tell") {
      const tf = 0.18 + 0.18 * tellWave(this.time);
      if (tf > fl) {
        fl = tf;
        scale = 0.85;
        g.u.uFlashColor.value.set(lighten(hex(env.palette.accent), 0.4));
      }
    }
    if (so && so.lit > fl) {
      fl = so.lit;
      scale = 0.85;
      g.u.uFlashColor.value.set(0xffffff);
    }
    g.u.uFlash.value = fl * scale;
    let a = 1;
    if (e.kind === "player" && e.flags & Flag.Invulnerable && e.hurtT >= 0 && e.hurtT < 60) a = Math.floor(this.time * 20) % 2 ? 0.35 : 1;
    if (e.anim === "hidden" || (e.flags & Flag.Hidden && e.kind !== "player")) a = 0;
    else if (e.flags & Flag.Hidden) a = 0.45;
    if (e.anim === "dead") a *= drawn ? Math.max(0, Math.min(1, 3.4 - e.animT / 30)) : Math.max(0, 1 - e.animT / 30);
    const self = e.kind === "player" && this.view.mode === "first";
    if (self) a = 0;
    const fade = e.kind === "player" ? 1 : this.fadeOf(x, y);
    if (fade <= 0) a = 0;
    this.setAlpha(g, a);

    const dark = env.darkness;
    g.u.uEmissive.value = e.kind === "player" ? 0.06 + dark * 0.16 : creature ? dark * 0.12 : e.kind === "pickup" ? 0.25 : 0;

    const standGlow = !!so && so.glow > 0;
    const wantAura = standGlow || e.flags & Flag.Elite || (e.kind === "player" && dark > 0.3) || e.kind === "pickup" || e.flags & Flag.Shielded;
    if (wantAura && a > 0) {
      const { mesh, u } = this.aura(g);
      mesh.visible = true;
      const c = standGlow ? (so!.glowWarm ? 0xffd070 : hex(env.palette.key)) : e.flags & Flag.Shielded ? 0x9fdcff : e.kind === "player" ? hex(env.palette.key) : hex(env.palette.accent);
      const r = e.kind === "pickup" ? 1.1 : standGlow ? Math.max(0.8, hh) * 0.9 : hh * 1.2;
      mesh.scale.set(r, r, 1);
      mesh.position.set(x, z + bob + gz + hh * (standGlow ? so!.glowAt : 0.5), y + 0.05);
      const ia = standGlow ? so!.glow * (0.85 + 0.15 * Math.sin(this.time * 3 + g.phase)) : e.kind === "player" ? 0.18 : e.kind === "pickup" ? 0.4 + 0.15 * Math.sin(this.time * 3 + g.phase) : 0.4;
      (mesh.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(ia);
      void u;
    } else if (g.aura) g.aura.visible = false;

    if (env.quality === "high" && creature && a > 0) {
      if (e.flags & Flag.Burning && Math.random() < 0.4) env.fx.flame(x, y, hh * 0.5, 0.25);
      if (e.flags & Flag.Poisoned && Math.random() < 0.15) env.fx.trail(x, y, hh * 0.6, 0x9dff4a, 0.18, 0.5, false);
    }
    if (stunned && a > 0) {
      g.starT -= dt;
      if (g.starT <= 0) {
        g.starT = 0.3;
        env.fx.stars(x, y, z + gz + hh + 0.1, 0xffe27a, 2, 0.35, 0.4);
      }
    }
    const lit = objType && e.anim === "on" && /torch|campfire|checkpoint|flame_jet/.test(objType);
    if (lit && Math.random() < 0.6) env.fx.flame(x, y, hh * (objType === "campfire" ? 0.25 : 0.85), 0.3);

    if (e.light > 0 && e.kind !== "player") env.lights.add({ x, y, h: hh * 0.6 + z + gz, r: e.light, color: hex(env.palette.key), i: 1, prio: 3, flicker: objType ? 1 : 0 });
    else if (lit && /torch|campfire|checkpoint/.test(objType)) env.lights.add({ x, y, h: hh * 0.7 + gz, r: 5, color: 0xffb060, i: 1.2, prio: 3, flicker: 1 });
    else if (e.kind === "pickup") env.lights.add({ x, y, h: 0.6 + gz, r: 2, color: hex(env.palette.accent), i: 0.5, prio: 0 });

    if (e.kind === "player" && !self) {
      if (!g.ring) {
        g.ring = new THREE.Mesh(this.flatGeo, new THREE.MeshBasicMaterial({ map: env.ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        g.ring.renderOrder = 3;
        this.group.add(g.ring);
      }
      const rw = Math.max(0.9, ww) * 1.05;
      g.ring.scale.set(rw, 1, rw * 0.9);
      g.ring.position.set(x, 0.03 + gz, y);
      g.ring.visible = true;
      (g.ring.material as THREE.MeshBasicMaterial).color.set(lighten(hex(env.palette.key), 0.3)).multiplyScalar(0.3 + 0.08 * Math.sin(this.time * 3));
    } else if (g.ring) g.ring.visible = false;
    if (e.kind === "player") this.drawGhost(g, f.tex, self ? 0 : a);
    this.drawBar(g, e, x, y, z + gz + hh, dt, fade > 0);
    this.drawMarker(g, e, x, y, z + gz + hh, fade > 0);
    if (e.sight && e.anim !== "dead" && a > 0) env.sight.draw(e.sight, x, y, gz + 0.04);
    for (const tg of e.telegraphs) env.telegraphs.draw(tg, env.ground ? env.ground(tg.x, tg.y) + 0.03 : undefined);
  }

  private drawGhost(g: Ent, tex: THREE.Texture, a: number): void {
    if (!g.ghost) {
      const m = makeBillboardMaterial({ map: tex, shared: this.env.shared, lean: 0.4, transparent: true, lit: false });
      m.mat.depthTest = false;
      (m.mat as THREE.MeshBasicMaterial).fog = false;
      (m.mat as THREE.MeshBasicMaterial).color.set(0xe8f0ff);
      const mesh = new THREE.Mesh(this.geo, m.mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 19;
      g.ghost = { mesh, mat: m.mat, u: m.u };
      this.group.add(mesh);
    }
    const gh = g.ghost;
    (gh.mat as THREE.MeshBasicMaterial).map = tex;
    gh.mesh.position.copy(g.mesh.position);
    gh.mesh.scale.copy(g.mesh.scale);
    gh.u.aUvU.value.copy(g.u.aUvU.value);
    gh.u.aCardU.value.copy(g.u.aCardU.value);
    gh.u.uShearU.value.copy(g.u.uShearU.value);
    (gh.mat as THREE.MeshBasicMaterial).opacity = 0.28 * a;
    gh.mesh.visible = a > 0.01;
  }

  private setAlpha(g: Ent, a: number): void {
    const m = g.mat as THREE.MeshLambertMaterial;
    m.opacity = a;
    const tr = a < 0.99;
    if (m.transparent !== tr) {
      m.transparent = tr;
      m.depthWrite = !tr;
    }
    g.mesh.visible = a > 0.01;
    g.mesh.castShadow = this.env.quality === "high" && a > 0.5;
  }

  private drawBar(g: Ent, e: EntityView, x: number, y: number, top: number, dt: number, inView = true): void {
    const show = inView && e.kind === "enemy" && e.maxHp > 0 && e.hp < e.maxHp && e.hp > 0;
    const recent = e.hurtT >= 0 && e.hurtT < 150;
    const want = show && recent ? 1 : 0;
    g.barAlpha += (want - g.barAlpha) * Math.min(1, dt * (want ? 12 : 2));
    if (g.barAlpha < 0.02) {
      if (g.bar) g.bar.mesh.visible = false;
      return;
    }
    if (!g.bar) {
      const mat = overlayMat(this.env.shared, BAR_FRAG, { uFrac: { value: 1 }, uLag: { value: 1 }, uFill: { value: new THREE.Color() } });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 20;
      g.bar = { mesh, mat };
      this.group.add(mesh);
    }
    const frac = Math.max(0, e.hp / e.maxHp);
    g.lagHp += (frac - g.lagHp) * Math.min(1, dt * 3);
    if (g.lagHp < frac) g.lagHp = frac;
    const u = g.bar.mat.uniforms;
    g.bar.mesh.visible = true;
    (u.uPos!.value as THREE.Vector3).set(x, top + 0.3, y);
    (u.uSize!.value as THREE.Vector2).set(0.95, 0.16);
    u.uFrac!.value = frac;
    u.uLag!.value = g.lagHp;
    u.uAlpha!.value = g.barAlpha;
    (u.uFill!.value as THREE.Color).set(frac > 0.5 ? mix(0xf2d34a, 0x6ae06a, (frac - 0.5) * 2) : mix(0xe2483a, 0xf2d34a, frac * 2));
  }

  private drawMarker(g: Ent, e: EntityView, x: number, y: number, top: number, inView = true): void {
    const on = inView && interactBubble(e, this.env.spec);
    if (!on) {
      if (g.marker) g.marker.mesh.visible = false;
      return;
    }
    if (!g.marker) {
      const mat = overlayMat(this.env.shared, TEX_FRAG, { uTex: { value: this.env.markerTex } });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 21;
      g.marker = { mesh, mat };
      this.group.add(mesh);
    }
    g.marker.mesh.visible = true;
    const bounce = Math.abs(Math.sin(this.time * 3.2)) * 0.2;
    (g.marker.mat.uniforms.uPos!.value as THREE.Vector3).set(x, top + 0.55 + bounce, y);
    (g.marker.mat.uniforms.uSize!.value as THREE.Vector2).set(0.55, 0.69);
  }

  private drawProjectile(g: Ent, e: EntityView, x: number, y: number, z: number, dt: number): void {
    const env = this.env;
    const own = isPowerShot(e.variant), held = (e.flags & Flag.Stopped) !== 0;
    const col = own ? hex(shotColor(e.variant, env.tones)) : elementColor(e.variant, hex(env.palette.accent));
    const hostile = (e.flags & Flag.Hostile) !== 0;
    const c = own ? col : hostile ? mix(col, hex(env.palette.accent), 0.35) : col;
    const size = Math.max(0.3, Math.max(e.w, e.h)) * (e.scale || 1);
    const h = z + 0.55;
    if (own && g.visualKey !== `shot:${held}`) {
      g.visual = shotVisual(env.lib, env.tones, e.variant, held);
      g.frames = env.tex.frames(g.visual, `shot:${e.variant}:${held}`);
      g.visualKey = `shot:${held}`;
    }
    if (!g.visualKey) {
      g.visualKey = "proj";
      const v = env.lib.has(`proj:${e.ref}`) ? env.lib.visual(`proj:${e.ref}`, "ph:proj", () => itemArt("orb", c)) : null;
      if (v && !v.placeholder) {
        g.visual = v;
        g.frames = env.tex.frames(v, `proj:${e.ref}`);
      }
    }
    const f = g.frames.idle?.[0];
    if (f && g.visual?.rig) this.drawShot(g, e, f, x, h, y, size);
    else if (f) {
      g.setMap(f.tex);
      g.u.aUvU.value.copy(f.uv);
      const hh = (own ? Math.max(size, 0.6) : size) * 1.3;
      g.mesh.scale.set((hh * f.w) / f.h, hh, 1);
      g.u.aCardU.value.set(0.5, 0.5, Math.cos(e.dir) < 0 ? -1 : 1, 0);
      g.u.uEmissive.value = 0.6;
      g.mesh.visible = true;
      g.mesh.position.set(x, h, y);
    } else g.mesh.visible = false;
    g.mesh.castShadow = false;
    const { mesh } = this.aura(g);
    mesh.visible = true;
    mesh.scale.set(size * 2.6, size * 2.6, 1);
    mesh.position.set(x, h, y);
    (mesh.material as THREE.MeshBasicMaterial).color.set(lighten(c, 0.3)).multiplyScalar(f ? 0.6 : 1.1);
    env.blobs.add(x, y, size * 0.5, size * 0.3, 0.35);
    g.trailT -= dt;
    if (g.trailT <= 0) {
      g.trailT = env.quality === "high" ? 0.016 : 0.05;
      env.fx.trail(x, y, h, c, size * 0.9, 0.22);
    }
    env.lights.add({ x, y, h, r: 2.2 * size + 1.5, color: c, i: 0.9, prio: 2 });
    g.hT = 0.6;
    for (const tg of e.telegraphs) env.telegraphs.draw(tg, env.ground ? env.ground(tg.x, tg.y) + 0.03 : undefined);
  }

  private drawShot(g: Ent, e: EntityView, f: Frame3, x: number, h: number, y: number, size: number): void {
    const rig = g.visual!.rig!;
    const v = this.view, along = v.mode === "overhead" ? Math.cos(e.dir) : Math.cos(e.dir) * Math.cos(v.yaw) + Math.sin(e.dir) * Math.sin(v.yaw);
    const hh = Math.max(size * 1.05, rig.tiles) * (f.h / Math.max(1, rig.drawing.h * (rig.frame("idle", 0).unit)));
    g.setMap(f.tex);
    g.u.aUvU.value.copy(f.uv);
    g.mesh.scale.set((hh * f.w) / f.h, hh, 1);
    g.u.aCardU.value.set(f.ax, 0.5, along < 0 ? -1 : 1, 0);
    g.u.uEmissive.value = 0.6;
    g.mesh.visible = true;
    g.mesh.position.set(x, h, y);
  }

  private drawZone(g: Ent, e: EntityView, x: number, y: number, gz = 0): void {
    const env = this.env;
    const c = elementColor(e.variant, hex(env.palette.accent));
    g.mesh.visible = false;
    if (!/explo|blast|shock/.test(e.variant)) {
      if (!g.pool) {
        g.pool = new THREE.Mesh(this.flatGeo, new THREE.MeshBasicMaterial({ map: env.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        g.pool.renderOrder = 3;
        this.group.add(g.pool);
      }
      const br = 1 + Math.sin(this.time * 3 + g.phase) * 0.04;
      g.pool.scale.set(Math.max(1, e.w) * 1.25 * br, 1, Math.max(1, e.h) * 1.25 * br);
      g.pool.position.set(x, 0.04 + gz, y);
      (g.pool.material as THREE.MeshBasicMaterial).color.set(c).multiplyScalar(0.75);
      if (Math.random() < 0.5) {
        const ox = (Math.random() - 0.5) * e.w * 0.7, oy = (Math.random() - 0.5) * e.h * 0.7;
        if (/fire|lava|burn/.test(e.variant)) env.fx.flame(x + ox, y + oy, 0.05, 0.3);
        else env.fx.trail(x + ox, y + oy, 0.1, lighten(c, 0.4), 0.16, 0.6);
      }
    }
    env.lights.add({ x, y, h: 0.8 + gz, r: Math.max(e.w, 2) * 1.3, color: c, i: 0.8, prio: 1 });
    for (const tg of e.telegraphs) env.telegraphs.draw(tg, env.ground ? env.ground(tg.x, tg.y) + 0.03 : undefined);
  }

  private drawnDeath(g: Ent, e: EntityView, dt: number): void {
    const v = g.visual!, c = g.actor!.step(e, v, dt, true);
    if (c) {
      g.setMap(c.f.tex);
      g.u.aUvU.value.copy(c.f.uv);
      g.u.aCardU.value.set(c.f.ax, c.f.ay, g.u.aCardU.value.z, 0);
      g.mesh.scale.set(c.w, c.h, 1);
    }
    g.u.uShearU.value.set(0, 0);
    this.setAlpha(g, Math.max(0, Math.min(1, (DRAWN_DEATH_S - g.dieT) / 0.35)));
    g.u.uFlash.value *= 0.8;
    for (const o of [g.aura, g.bar?.mesh, g.marker?.mesh, g.ring, g.ghost?.mesh]) if (o) o.visible = false;
  }

  private drawDeath(g: Ent): void {
    const t = Math.min(1, g.dieT / 0.4);
    const k = t < 0.25 ? 1.012 : 0.93;
    g.mesh.scale.set(g.mesh.scale.x * k, g.mesh.scale.y * k, 1);
    this.setAlpha(g, 1 - t);
    g.u.uFlashColor.value.set(0xffffff);
    g.u.uFlash.value = (t < 0.3 ? 1 : 1 - t) * (1 - 0.55 * sizeK(g.share));
    if (g.aura) g.aura.visible = false;
    if (g.bar) g.bar.mesh.visible = false;
    if (g.marker) g.marker.mesh.visible = false;
    if (g.ring) g.ring.visible = false;
    if (g.ghost) g.ghost.mesh.visible = false;
    if (g.pool) g.pool.visible = false;
  }

  clear(): void {
    for (const g of this.ents.values()) g.dispose();
    this.ents.clear();
  }

  dispose(): void {
    this.clear();
    this.geo.dispose();
    this.flatGeo.dispose();
  }
}
