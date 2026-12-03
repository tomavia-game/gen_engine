/**
 * First-person hands and the thing they hold (F1, docs/FLESHOUT.md), drawn in code from
 * a few low-poly shapes tinted from the palette: no art. Rendered after the world in its
 * own scene and camera with a cleared depth buffer (`Post3.render`'s overlay), so a wall
 * an arm's length away never cuts through the gun.
 *
 * What is held: the current arsenal weapon or the player's primary weapon; a gun, a
 * blade or club, a bomb or bare fists by weapon kind. In a survival game the tool that
 * fits the block last hit (or the best pick held, with bare hands) shows instead of
 * fists. Driving shows hands on a wheel that turns with the steering.
 *
 * Motion: a walk bob, a swing for melee attacks and mining hits, a kick and a muzzle
 * flash for shots, a dip when the held thing changes.
 */
import * as THREE from "three";
import type { GameSpec, SimEvent, SimState } from "@gen/spec";
import type { Palette } from "@gen/design";
import { hex, mix } from "../assets/color";

export type HeldKind = "fists" | "gun" | "blade" | "club" | "bomb" | "pick" | "axe" | "shovel" | "wheel";

/** What the player holds now, by the weapon or tool the state names. Pure, for tests. */
export function heldKind(spec: GameSpec, state: SimState, lastTool: string | null): HeldKind {
  if (state.open?.vehicle) return "wheel";
  const ars = state.open?.arsenal;
  const id = ars ? ars.weapons[ars.current] : spec.player.primary;
  const w = spec.weapons.find((x) => x.id === id);
  const kind = w?.kind ?? "none";
  if (/^ranged_|auto_shot/.test(kind)) return "gun";
  if (kind === "thrown_bomb") return "bomb";
  if (kind === "melee_thrust" || kind === "boomerang") return "blade";
  const bare = !w || kind === "none" || /fist|punch|hand|unarmed/i.test(`${w.id} ${w.name}`);
  if (bare) {
    const inv = state.player.inventory;
    const tools = spec.items.filter((i) => i.kind === "tool" && (inv[i.id] ?? 0) > 0);
    const want = lastTool && tools.find((t) => t.ref === lastTool) ? lastTool : tools.find((t) => t.ref === "pick") ? "pick" : tools[0]?.ref;
    if (want === "pick" || want === "axe" || want === "shovel") return want;
    return "fists";
  }
  return /sword|blade|knife|dagger|spear|machete|sabre|saber/i.test(`${w.id} ${w.name}`) ? "blade" : "club";
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

const FILL = new THREE.Color(0.62, 0.58, 0.52);

export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.01, 10);
  private rig = new THREE.Group();
  private held = new THREE.Group();
  private hands = new THREE.Group();
  private flash: THREE.Mesh;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1.2);
  private sun = new THREE.DirectionalLight(0xffffff, 1);
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private kind: HeldKind | "" = "";
  private swingT = 0;
  private kickT = 0;
  private dipT = 0;
  private walk = 0;
  private time = 0;
  private lastTool: string | null = null;
  private toolT = 0;
  private wheel: THREE.Object3D | null = null;
  private skin: THREE.MeshLambertMaterial;
  private sleeve: THREE.MeshLambertMaterial;
  private metal: THREE.MeshLambertMaterial;
  private wood: THREE.MeshLambertMaterial;
  private accent: THREE.MeshLambertMaterial;

  constructor(private spec: GameSpec, palette: Palette) {
    const m = (c: number) => {
      const x = new THREE.MeshLambertMaterial({ color: c });
      this.mats.push(x);
      return x;
    };
    this.skin = m(mix(0xd9a37e, hex(palette.key), 0.15));
    this.sleeve = m(mix(hex(palette.accent), 0x2a2a30, 0.45));
    this.metal = m(mix(0x3a3d44, hex(palette.shadow), 0.3));
    this.wood = m(mix(0x7a5232, hex(palette.near), 0.2));
    this.accent = m(hex(palette.accent));
    const fm = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.mats.push(fm);
    this.flash = new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(0.06, 0)), fm);
    this.sun.position.set(0.4, 1, 0.6);
    this.scene.add(this.hemi, this.sun, this.rig);
    this.rig.add(this.hands, this.held);
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private mesh(g: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    return new THREE.Mesh(this.geo(g), mat);
  }

  /** Rebuild the hands and the held thing for a kind. */
  private build(kind: HeldKind): void {
    this.kind = kind;
    for (const g of [this.hands, this.held]) {
      for (const c of [...g.children]) g.remove(c);
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
    }
    this.wheel = null;
    const arm = (side: number, x: number, y: number, z: number, rx = 0) => {
      const a = new THREE.Group();
      a.add(this.mesh(box(0.09, 0.09, 0.34, 0, 0, 0.17), this.sleeve));
      a.add(this.mesh(box(0.085, 0.075, 0.1, 0, 0.005, -0.03), this.skin));
      a.position.set(x * side, y, z);
      a.rotation.x = rx;
      this.hands.add(a);
      return a;
    };
    if (kind === "wheel") {
      const w = new THREE.Group();
      w.add(this.mesh(new THREE.TorusGeometry(0.17, 0.018, 6, 20), this.metal));
      w.add(this.mesh(box(0.3, 0.02, 0.02, 0, 0, 0), this.metal));
      w.position.set(0, -0.26, -0.5);
      w.rotation.x = -0.35;
      this.held.add(w);
      this.held.add(this.mesh(box(0.9, 0.12, 0.25, 0, -0.42, -0.62), this.metal));
      this.wheel = w;
      arm(-1, 0.15, -0.26, -0.45, 0.3);
      arm(1, 0.15, -0.26, -0.45, 0.3);
      return;
    }
    if (kind === "fists") {
      arm(-1, 0.2, -0.24, -0.36, 0.15);
      arm(1, 0.2, -0.24, -0.36, 0.15);
      return;
    }
    // One hand holds the thing on the right; the other rests low on the left.
    arm(1, 0.17, -0.25, -0.33, 0.1);
    if (kind === "gun") {
      arm(-1, 0.02, -0.27, -0.42, 0.2);
      const g = new THREE.Group();
      g.add(this.mesh(box(0.07, 0.09, 0.32, 0, 0, -0.1), this.metal));
      g.add(this.mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8).rotateX(Math.PI / 2).translate(0, 0.02, -0.36), this.metal));
      g.add(this.mesh(box(0.05, 0.12, 0.06, 0, -0.09, 0.02), this.wood));
      g.add(this.mesh(box(0.02, 0.02, 0.04, 0, 0.055, -0.22), this.accent));
      g.position.set(0.15, -0.2, -0.36);
      this.held.add(g);
      this.flash.position.set(0.15, -0.18, -0.85);
      this.held.add(this.flash);
      return;
    }
    const h = new THREE.Group();
    if (kind === "bomb") {
      h.add(this.mesh(new THREE.IcosahedronGeometry(0.07, 1), this.metal));
      h.add(this.mesh(box(0.015, 0.05, 0.015, 0, 0.08, 0), this.accent));
    } else {
      // A handle up from the fist, and a head by kind.
      const long = kind === "blade" ? 0.1 : 0.5;
      h.add(this.mesh(box(0.035, long, 0.035, 0, long / 2, 0), kind === "blade" ? this.metal : this.wood));
      if (kind === "blade") h.add(this.mesh(box(0.05, 0.48, 0.012, 0, 0.36, 0), this.metal), this.mesh(box(0.14, 0.02, 0.04, 0, 0.11, 0), this.accent));
      else if (kind === "club") h.add(this.mesh(box(0.08, 0.2, 0.08, 0, 0.5, 0), this.wood));
      else if (kind === "pick") h.add(this.mesh(box(0.34, 0.04, 0.04, 0, 0.5, 0), this.metal), this.mesh(box(0.05, 0.06, 0.05, 0, 0.5, 0), this.metal));
      else if (kind === "axe") h.add(this.mesh(box(0.03, 0.14, 0.13, 0, 0.46, 0.06), this.metal));
      else if (kind === "shovel") h.add(this.mesh(box(0.15, 0.18, 0.02, 0, 0.58, 0), this.metal));
    }
    h.position.set(0.17, -0.25, -0.38);
    h.rotation.set(-0.5, 0.15, -0.25);
    this.held.add(h);
  }

  /** Light the hands like the world around them (the scene's hemisphere and key light). */
  setLight(hemiSky: THREE.Color, hemiGround: THREE.Color, hemiI: number, keyColor: THREE.Color, keyI: number): void {
    // Lit like the world, but never black: the hands carry a little light of their own at night.
    this.hemi.color.copy(hemiSky).lerp(FILL, 0.35);
    this.hemi.groundColor.copy(hemiGround).lerp(FILL, 0.25);
    this.hemi.intensity = Math.max(0.5, hemiI);
    this.sun.color.copy(keyColor);
    this.sun.intensity = Math.max(0.25, keyI * 0.8);
  }

  resize(aspect: number, fov: number): void {
    if (this.camera.aspect === aspect && this.camera.fov === fov) return;
    this.camera.aspect = aspect;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  /** Per frame: what is held, events (attacks, shots, mining hits), walk speed and steering. */
  update(dt: number, state: SimState, events: readonly SimEvent[], speed: number, steer: number): void {
    this.time += dt;
    const me = state.player.entity;
    for (const ev of events) {
      if (ev.t === "attack" && ev.id === me) {
        if (/melee|swing|thrust|spin/.test(ev.kind) || this.kind === "pick" || this.kind === "axe" || this.kind === "shovel" || this.kind === "fists" || this.kind === "blade" || this.kind === "club") this.swingT = 1;
        else this.kickT = 1;
      } else if (ev.t === "block" && ev.state === "hit") {
        this.lastTool = this.spec.blocks?.find((b) => b.id === ev.block)?.tool ?? null;
        this.toolT = 4;
        this.swingT = 1;
      }
    }
    this.toolT = Math.max(0, this.toolT - dt);
    if (this.toolT <= 0) this.lastTool = null;
    const want = heldKind(this.spec, state, this.lastTool);
    if (want !== this.kind) {
      if (this.kind) this.dipT = 1;
      this.build(want);
    }
    this.walk += dt * Math.min(8, speed) * 1.3;
    const bobAmt = this.kind === "wheel" ? 0 : Math.min(1, speed / 4);
    const bx = Math.sin(this.walk * Math.PI) * 0.012 * bobAmt, by = -Math.abs(Math.cos(this.walk * Math.PI)) * 0.016 * bobAmt;
    this.swingT = Math.max(0, this.swingT - dt / 0.28);
    this.kickT = Math.max(0, this.kickT - dt / 0.16);
    this.dipT = Math.max(0, this.dipT - dt / 0.3);
    const s = Math.sin((1 - this.swingT) * Math.PI) * (this.swingT > 0 ? 1 : 0);
    this.rig.position.set(bx, by - this.dipT * 0.25 + Math.sin(this.time * 1.7) * 0.004, this.kickT * 0.05);
    this.rig.rotation.set(this.kickT * 0.12, 0, 0);
    this.held.rotation.set(-s * 1.1, s * 0.35, s * 0.4);
    this.held.position.set(-s * 0.08, s * 0.05, -s * 0.1);
    if (this.kind === "fists") {
      const k = this.hands.children[1];
      if (k) k.position.z = -0.36 - s * 0.22;
    }
    if (this.wheel) this.wheel.rotation.z = -steer * 1.2;
    (this.flash.material as THREE.MeshBasicMaterial).opacity = this.kickT > 0.6 ? 1 : 0;
    this.flash.scale.setScalar(1 + this.kickT * 1.5);
    this.flash.rotation.z = this.time * 40;
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}
