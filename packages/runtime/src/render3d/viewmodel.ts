/**
 * First-person hands and the thing they hold (F1, D2; docs/FLESHOUT.md), drawn in code from
 * low-poly shapes tinted from the palette: no art except a food item's own picture. Rendered
 * after the world in its own scene and camera with a cleared depth buffer (`Post3.render`'s
 * overlay), so a wall an arm's length away never cuts through the gun.
 *
 * What is held (`heldKind`, pure): the current arsenal weapon or the player's primary weapon
 * by its kind and its name's own noun, its look words only when the name says nothing (a pistol, a long gun, a bow, a blade, a club, a bomb or a sling
 * stone, bare fists); in a survival game the tool that fits the block last hit (or the best
 * one carried) when bare-handed; the rod while a line is out; in a vehicle what its kind gives
 * the rider (`seatView`: a car's wheel, a bike's handlebars, a mount's reins over the animal's
 * neck and ears from its own rear-facing art, nothing in a boat or on a cart). A
 * food item shows in the hand for a moment when the player eats (its library picture when
 * it has one, `itemArt`).
 *
 * Hands have a forearm with a cuff, a palm, four fingers and a thumb, curled round a grip
 * or loose for fists. Motion is driven by the view: a walk bob and sway with the player's
 * speed, a swing for melee attacks and mining hits (also when the player's sprite starts an
 * attack without an event), a kick and a muzzle flash for shots, a dip when the held thing
 * changes, hands reaching hand over hand up a ladder, both hands on the handle of a zip
 * line, a bite when eating, the wheel turning with the steering, and a reload: the hands
 * dip and tilt the weapon toward the body, hold while it reloads and come back up.
 *
 * The player's own body is hidden in first person, so its status looks (burning, chilled,
 * poisoned, stunned) show as a soft tint at the edge of the screen instead (`statusEdge`),
 * drawn last in this overlay scene: one extra draw only while a status is on.
 */
import * as THREE from "three";
import type { GameSpec, SimEvent, SimState } from "@gen/spec";
import type { Palette } from "@gen/design";
import { hex, mix } from "../assets/color";
import { isStunned } from "../assets/stateLook";
import { reloadDip, statusEdge } from "./open/feedback";

export type HeldKind = "fists" | "pistol" | "rifle" | "bow" | "throw" | "blade" | "club" | "bomb" | "pick" | "axe" | "shovel" | "rod" | "wheel" | "bars" | "reins" | "seat";

/** What first person shows of the vehicle the player is in. */
export type SeatView = "wheel" | "bars" | "reins" | "none";

/**
 * What first person shows for a vehicle kind (VEHICLE_KINDS in @gen/spec), pure (#239):
 * - cars, fast cars and heavies: the steering wheel and the dashboard;
 * - bikes and hover-bikes: handlebars, no dashboard;
 * - a mount (horse, lizard, giant bird): reins in both hands and the animal's neck and head from
 *   behind, never car parts;
 * - a boat or a cart: nothing (no wheel where it makes no sense; a proper bow or shafts would
 *   be more than this view needs), and so is a kind this list does not know.
 * A vehicle whose kind the state does not name is a car, as the 3D layer draws it.
 */
export function seatView(kind: string | undefined): SeatView {
  switch (kind ?? "car") {
    case "car":
    case "fast_car":
    case "heavy":
      return "wheel";
    case "bike":
    case "hover":
      return "bars";
    case "mount":
      return "reins";
    default:
      return "none";
  }
}

const SEAT_HELD: Record<SeatView, HeldKind> = { wheel: "wheel", bars: "bars", reins: "reins", none: "seat" };
/** Dev switch (harness `seatview=0`): off shows the wheel in every vehicle, as before #239, for before shots. */
export const SEAT_VIEW = { on: true };

const LONG = /rifle|shotgun|carbine|musket|sniper|launcher|cannon|repeater|crossbow|blunderbuss|minigun/i;
const BOW = /\bbow\b|longbow|shortbow/i;
const SLING = /sling|slingshot/i;

type NounKind = Extract<HeldKind, "pistol" | "rifle" | "bow" | "throw" | "blade" | "club" | "pick" | "axe" | "shovel"> | "gun";
const MELEE_NOUNS: readonly [NounKind, RegExp][] = [
  ["pick", /^(pick|pickaxe|pickax|mattock)s?$/],
  ["axe", /^(\w*axe|ax|hatchet|tomahawk)s?$/],
  ["shovel", /^(shovel|spade)s?$/],
  ["blade", /^(\w*sword|\w*blade|\w*knife|dagger|\w*spear|machete|sabre|saber|cutlass|rapier|scimitar|katana|cleaver|sickle|harpoon|lance|trident|pike)s?$/],
  ["club", /^(\w*club|\w*hammer|mallet|maul|mace|bat|baton|cudgel|bludgeon|staff|stick|wrench|crowbar|oar|paddle|pipe|crook|torch)s?$/],
];
const RANGED_NOUNS: readonly [NounKind, RegExp][] = [
  ["rifle", /^(\w*rifle|\w*shotgun|carbine|musket|sniper|launcher|cannon|repeater|crossbow|blunderbuss|minigun)s?$/],
  ["bow", /^(bow|longbow|shortbow)s?$/],
  ["throw", /^(sling|slingshot|stone|rock|pebble)s?$/],
  ["pistol", /^(pistol|revolver|handgun)s?$/],
  ["gun", /^\w*gun$/],
];

export function nounKind(name: string, ranged: boolean): NounKind | null {
  const words = name.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const cut = words.findIndex((w, i) => i > 0 && (w === "of" || w === "with"));
  const nouns = ranged ? [...RANGED_NOUNS, ...MELEE_NOUNS] : MELEE_NOUNS;
  for (const w of (cut < 0 ? words : words.slice(0, cut)).reverse()) {
    const hit = nouns.find(([, re]) => re.test(w));
    if (hit) return hit[0];
  }
  return null;
}

/** What the player holds now, by the weapon or tool the state names. Pure, for tests. */
export function heldKind(spec: GameSpec, state: SimState, lastTool: string | null): HeldKind {
  if (state.open?.vehicle) return SEAT_VIEW.on ? SEAT_HELD[seatView(state.open.vehicle.kind)] : "wheel";
  if (state.open?.needs?.fishing) return "rod";
  const ars = state.open?.arsenal;
  const id = ars ? ars.weapons[ars.current] : spec.player.primary;
  const w = spec.weapons.find((x) => x.id === id);
  const kind = w?.kind ?? "none";
  const look = w?.look?.tags ?? "";
  const ranged = /^ranged_|auto_shot/.test(kind);
  const noun = w ? nounKind(w.name, ranged) ?? nounKind(w.id, ranged) : null;
  if (ranged) return noun && noun !== "gun" ? noun : (BOW.test(look) ? "bow" : SLING.test(look) ? "throw" : LONG.test(look) ? "rifle" : "pistol");
  if (kind === "thrown_bomb") return "bomb";
  if (noun && noun !== "gun" && kind !== "none") return noun;
  if (kind === "melee_thrust" || kind === "boomerang") return "blade";
  const bare = !w || kind === "none" || /fist|punch|hand|knuckle|unarmed/i.test(`${w.id} ${w.name}`);
  if (bare) {
    const inv = state.player.inventory;
    const tools = spec.items.filter((i) => i.kind === "tool" && (inv[i.id] ?? 0) > 0 && i.ref !== "rod");
    const want = lastTool && tools.find((t) => t.ref === lastTool) ? lastTool : tools.find((t) => t.ref === "pick") ? "pick" : tools[0]?.ref;
    if (want === "pick" || want === "axe" || want === "shovel") return want;
    return "fists";
  }
  if (/\b(axe|hatchet|tomahawk)\b/i.test(look)) return "axe";
  return /sword|blade|knife|dagger|spear|machete|sabre|saber|cutlass|rapier/i.test(look) ? "blade" : "club";
}

/** Both hands hold it (a long gun, a bow, a wheel, a big tool): the left arm moves to it. */
export function twoHanded(k: HeldKind): boolean {
  return k === "rifle" || k === "bow" || k === "wheel" || k === "bars" || k === "reins" || k === "pick" || k === "axe" || k === "shovel" || k === "rod";
}

/** In a vehicle: the hands ride with it (no walk bob, no reload dip). */
const riding = (k: HeldKind | ""): boolean => k === "wheel" || k === "bars" || k === "reins" || k === "seat";

/**
 * The hands' pose for what the player is doing besides holding: "climb" hand over hand up or
 * down a ladder, pipe or vines; "zip" both hands up on the handle; "vault" a push forward;
 * "" for none. From the `climb` event the explore system sends at the start of a move, held
 * while the player's height keeps changing (`rise`, tiles per second). Pure, for tests.
 */
export function actPose(kind: string, age: number, rise: number): "" | "climb" | "zip" | "vault" {
  if (kind === "vault") return age < 0.45 ? "vault" : "";
  if (kind !== "up" && kind !== "down" && kind !== "zip") return "";
  if (age > 6) return "";
  if (age > 0.3 && Math.abs(rise) < 0.15) return "";
  return kind === "zip" ? "zip" : "climb";
}

/**
 * The rest poses below put the wrists about a quarter of the view's height above its bottom
 * edge at the overlay camera's 60 degrees; this lifts the whole rig there.
 */
const RAISE = 0.1;
const FILL = new THREE.Color(0.62, 0.58, 0.52);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A cylinder lying along -z (forward), from z0 back to z1, radius r (r2 at the far end). */
const rod = (r: number, z0: number, z1: number, r2 = r, seg = 8, x = 0, y = 0): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r2, r, Math.abs(z1 - z0), seg).rotateX(-Math.PI / 2).translate(x, y, (z0 + z1) / 2);
/** An upright cylinder (along y) from y0 to y1. */
const post = (r: number, y0: number, y1: number, r2 = r, seg = 8, x = 0, z = 0): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r2, r, Math.abs(y1 - y0), seg).translate(x, (y0 + y1) / 2, z);

/** A library picture of an item for the hand (food), or null to draw one in code. */
export type ItemArt = (id: string) => { tex: THREE.Texture; uv: THREE.Vector4; w: number; h: number } | null;
/** A mount's rear-facing frame (its directional art's "away" view) by vehicle id, or null when it has none loaded. */
export type MountArt = (ref: string) => { tex: THREE.Texture; uv: THREE.Vector4; w: number; h: number } | null;

/**
 * The part of a mount's rear-facing frame a rider sees over its neck: the top share of the frame
 * (ears, head and mane above the saddle), drawn low in the view with its bottom off screen.
 */
export const NECK_CROP = 0.4;
/** The neck's size and place in the overlay camera's space (60 degree lens, 0.01 to 10). */
const NECK = { h: 0.4, y: -0.48, z: -0.75 };

const EDGE_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Clear in the middle, the status colour rising toward the edges and corners; the shock jitters it sideways. */
const EDGE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uA, uJit, uAspect;
varying vec2 vUv;
void main() {
  vec2 q = (vUv - 0.5 + vec2(uJit, 0.0)) * vec2(uAspect, 1.0);
  float r = length(q) / length(vec2(uAspect, 1.0) * 0.5);
  float e = smoothstep(0.4, 1.0, r);
  gl_FragColor = vec4(uColor, e * uA);
}`;

export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.01, 10);
  private rig = new THREE.Group();
  private held = new THREE.Group();
  private right = new THREE.Group();
  private left = new THREE.Group();
  private food = new THREE.Group();
  private foodMat: THREE.MeshBasicMaterial;
  private foodTex: THREE.Texture | null = null;
  private flash: THREE.Mesh;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x404040, 1.2);
  private sun = new THREE.DirectionalLight(0xffffff, 1);
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private built: THREE.BufferGeometry[] = [];
  private kind: HeldKind | "" = "";
  private swingT = 0;
  private kickT = 0;
  private dipT = 0;
  private eatT = 0;
  /** Seconds since the reload started (Infinity when none) and since it ended (null while reloading). */
  private reloadAge = Infinity;
  private reloadDone: number | null = null;
  private edge: THREE.Mesh;
  private edgeU = { uColor: { value: new THREE.Color() }, uA: { value: 0 }, uJit: { value: 0 }, uAspect: { value: 16 / 9 } };
  private walk = 0;
  private sway = 0;
  private time = 0;
  private lastTool: string | null = null;
  private toolT = 0;
  private act = "";
  private actAge = 99;
  private liftPrev = 0;
  private rise = 0;
  private wheel: THREE.Object3D | null = null;
  /** The mount's neck card (reins), its texture, and the mount it was cut from ("" when none). */
  private neck: THREE.Mesh | null = null;
  private neckTex: THREE.Texture | null = null;
  private neckMat: THREE.MeshLambertMaterial;
  private mountRef = "";
  private gait = 0;
  private skin: THREE.MeshLambertMaterial;
  private sleeve: THREE.MeshLambertMaterial;
  private cuff: THREE.MeshLambertMaterial;
  private metal: THREE.MeshLambertMaterial;
  private dark: THREE.MeshLambertMaterial;
  private wood: THREE.MeshLambertMaterial;
  private accent: THREE.MeshLambertMaterial;
  private string: THREE.LineBasicMaterial;
  private rein: THREE.LineBasicMaterial;
  /** Rest transforms of the two arms for the current kind (animated around these). */
  private restR = { p: new THREE.Vector3(), r: new THREE.Euler() };
  private restL = { p: new THREE.Vector3(), r: new THREE.Euler() };

  constructor(private spec: GameSpec, palette: Palette, private itemArt: ItemArt = () => null, private mountArt: MountArt = () => null) {
    const m = (c: number) => {
      const x = new THREE.MeshLambertMaterial({ color: c });
      this.mats.push(x);
      return x;
    };
    this.skin = m(mix(0xd9a37e, hex(palette.key), 0.15));
    this.sleeve = m(mix(hex(palette.accent), 0x2a2a30, 0.45));
    this.cuff = m(mix(hex(palette.accent), 0x15151a, 0.7));
    this.metal = m(mix(0x4a4e56, hex(palette.shadow), 0.25));
    this.dark = m(0x1f2024);
    this.wood = m(mix(0x7a5232, hex(palette.near), 0.2));
    this.accent = m(hex(palette.accent));
    this.string = new THREE.LineBasicMaterial({ color: 0xe8e2d0 });
    this.mats.push(this.string);
    this.rein = new THREE.LineBasicMaterial({ color: 0x4a2e1c });
    this.mats.push(this.rein);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.mats.push(fm);
    this.flash = new THREE.Mesh(this.geo(new THREE.OctahedronGeometry(0.06, 0)), fm);
    this.foodMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
    this.mats.push(this.foodMat);
    this.neckMat = new THREE.MeshLambertMaterial({ transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    this.mats.push(this.neckMat);
    this.food.visible = false;
    this.sun.position.set(0.4, 1, 0.6);
    this.scene.add(this.hemi, this.sun, this.rig);
    this.rig.add(this.right, this.left, this.held);
    // The food is not in the rig: the rig lowers the held thing while eating, the food rises.
    this.scene.add(this.food);
    // The status tint: a full-screen quad in clip space, strongest at the edges, over the hands.
    const em = new THREE.ShaderMaterial({
      vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG, uniforms: this.edgeU,
      transparent: true, depthTest: false, depthWrite: false,
    });
    this.mats.push(em);
    this.edge = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(2, 2)), em);
    this.edge.frustumCulled = false;
    this.edge.renderOrder = 10;
    this.edge.visible = false;
    this.scene.add(this.edge);
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  /** A mesh whose geometry belongs to the current kind (freed when the kind changes). */
  private part(g: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    this.built.push(g);
    return new THREE.Mesh(g, mat);
  }

  /**
   * One arm, wrist at the group's origin, forearm running back toward the viewer (+z).
   * `grip` curls the fingers round a handle (along x); "fist" closes them; "open" spreads them.
   */
  private arm(side: number, grip: "grip" | "fist" | "open"): THREE.Group {
    const a = new THREE.Group();
    // A short, slim forearm: a long one reaches past the eye and fills the bottom of the view.
    a.add(this.part(rod(0.04, 0.28, 0.04, 0.036, 9), this.sleeve));
    a.add(this.part(rod(0.041, 0.07, 0.02, 0.041, 9), this.cuff));
    a.add(this.part(box(0.085, 0.032, 0.09, 0, 0, -0.035), this.skin));
    const curl = grip === "open" ? 0.15 : grip === "grip" ? 1.25 : 1.6;
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Group();
      const x = (i - 1.5) * 0.02 * side;
      f.position.set(x, 0.004, -0.078);
      f.rotation.x = -curl * (0.85 + (i === 0 || i === 3 ? 0.1 : 0));
      f.add(this.part(box(0.017, 0.02, 0.042 - Math.abs(i - 1.5) * 0.004, 0, 0, -0.019), this.skin));
      a.add(f);
    }
    const th = new THREE.Group();
    th.position.set(-0.042 * side, -0.006, -0.03);
    th.rotation.set(-0.3, 0.6 * side, 0);
    th.add(this.part(box(0.02, 0.022, 0.045, 0, 0, -0.02), this.skin));
    a.add(th);
    return a;
  }

  /** Rebuild the hands and the held thing for a kind. */
  private build(kind: HeldKind): void {
    this.kind = kind;
    for (const g of [this.right, this.left, this.held]) {
      for (const c of [...g.children]) g.remove(c);
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
    }
    for (const g of this.built) g.dispose();
    this.built = [];
    this.wheel = null;
    if (this.neck) this.scene.remove(this.neck);
    this.neck = null;
    this.neckTex?.dispose();
    this.neckTex = null;
    const setArm = (grp: THREE.Group, rest: { p: THREE.Vector3; r: THREE.Euler }, side: number, grip: "grip" | "fist" | "open", p: [number, number, number], r: [number, number, number]) => {
      grp.add(this.arm(side, grip));
      rest.p.set(...p);
      rest.r.set(...r);
      grp.position.copy(rest.p);
      grp.rotation.copy(rest.r);
    };
    const R = (grip: "grip" | "fist" | "open", p: [number, number, number], r: [number, number, number] = [0.15, 0, 0]) => setArm(this.right, this.restR, 1, grip, p, r);
    const L = (grip: "grip" | "fist" | "open", p: [number, number, number], r: [number, number, number] = [0.15, 0, 0]) => setArm(this.left, this.restL, -1, grip, p, r);
    const h = new THREE.Group();
    this.held.add(h);
    switch (kind) {
      case "wheel": {
        const w = new THREE.Group();
        w.add(this.part(new THREE.TorusGeometry(0.17, 0.018, 8, 24), this.dark));
        w.add(this.part(box(0.3, 0.022, 0.022), this.metal), this.part(box(0.022, 0.16, 0.022, 0, -0.08, 0), this.metal));
        w.position.set(0, -0.26, -0.5);
        w.rotation.x = -0.35;
        h.add(w);
        h.add(this.part(box(0.9, 0.12, 0.25, 0, -0.42, -0.62), this.dark));
        this.wheel = w;
        R("grip", [0.16, -0.25, -0.42], [0.5, 0, 0.3]);
        L("grip", [-0.16, -0.25, -0.42], [0.5, 0, -0.3]);
        return;
      }
      case "bars": {
        // A bike's or hover-bike's handlebars: one bar across with a grip at each end, no dashboard.
        const b = new THREE.Group();
        b.add(this.part(rod(0.012, -0.21, 0.21).rotateY(Math.PI / 2), this.metal));
        b.add(this.part(rod(0.02, -0.21, -0.13).rotateY(Math.PI / 2), this.dark), this.part(rod(0.02, 0.13, 0.21).rotateY(Math.PI / 2), this.dark));
        b.add(this.part(post(0.016, -0.2, 0), this.metal));
        b.position.set(0, -0.27, -0.46);
        h.add(b);
        this.wheel = b;
        R("grip", [0.17, -0.25, -0.42], [0.5, 0, 0.15]);
        L("grip", [-0.17, -0.25, -0.42], [0.5, 0, -0.15]);
        return;
      }
      case "reins": {
        // A rider's view: the mount's neck and ears from behind (its own art), the reins from both fists to the bit.
        const art = this.mountRef ? this.mountArt(this.mountRef) : null;
        if (art) {
          const t = art.tex.clone();
          // Library textures are not flipped (v runs down from the top): sample the top NECK_CROP of the frame upright.
          t.repeat.set(art.uv.z, -art.uv.w * NECK_CROP);
          t.offset.set(art.uv.x, art.uv.y + art.uv.w * NECK_CROP);
          t.needsUpdate = true;
          this.neckTex = t;
          this.neckMat.map = t;
          this.neckMat.needsUpdate = true;
          const w = NECK.h * (art.w / Math.max(1, art.h * NECK_CROP));
          const g = new THREE.PlaneGeometry(w, NECK.h).translate(0, NECK.h / 2, 0);
          this.built.push(g);
          const n = new THREE.Mesh(g, this.neckMat);
          n.position.set(0, NECK.y, NECK.z);
          n.renderOrder = -1;
          // The neck is not in the rig: the hands sway with the rider, the head nods with the gait.
          this.scene.add(n);
          this.neck = n;
        }
        const line = (x: number) => {
          const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, -0.31, -0.4), new THREE.Vector3(x * 0.25, NECK.y + NECK.h * 0.55, NECK.z + 0.02)]);
          this.built.push(g);
          return new THREE.Line(g, this.rein);
        };
        // Hands low and apart, either side of the mane, so the head between them stays in view.
        h.add(line(0.16), line(-0.16));
        R("fist", [0.18, -0.33, -0.38], [0.35, 0, 0.25]);
        L("fist", [-0.18, -0.33, -0.38], [0.35, 0, -0.25]);
        return;
      }
      case "seat":
        // A boat or a cart: nothing in the hands, nothing of the vehicle (never a car's wheel).
        return;
      case "fists":
        R("fist", [0.2, -0.24, -0.36]);
        L("fist", [-0.2, -0.24, -0.36]);
        return;
      case "pistol": {
        R("grip", [0.15, -0.24, -0.33], [0.1, 0, 0]);
        L("grip", [0.06, -0.27, -0.36], [0.25, 0.4, 0.5]);
        h.add(this.part(box(0.05, 0.05, 0.24, 0, 0.04, -0.1), this.dark));
        h.add(this.part(box(0.046, 0.04, 0.2, 0, 0.0, -0.08), this.metal));
        h.add(this.part(rod(0.012, -0.22, -0.25, 0.012, 8, 0, 0.045), this.dark));
        h.add(this.part(box(0.042, 0.11, 0.06, 0, -0.06, 0.0).rotateX(-0.25), this.wood));
        h.add(this.part(box(0.008, 0.012, 0.012, 0, 0.072, -0.19), this.accent));
        h.add(this.part(new THREE.TorusGeometry(0.025, 0.005, 4, 10, Math.PI).rotateY(Math.PI / 2).translate(0, -0.025, -0.04), this.metal));
        h.position.set(0.15, -0.19, -0.37);
        this.flash.position.set(0.15, -0.15, -0.66);
        this.held.add(this.flash);
        return;
      }
      case "rifle": {
        R("grip", [0.15, -0.25, -0.26], [0.1, 0, 0]);
        L("grip", [0.04, -0.24, -0.56], [0.1, 0.25, 0.9]);
        h.add(this.part(box(0.05, 0.07, 0.32, 0, 0, -0.18), this.dark));
        h.add(this.part(rod(0.014, -0.34, -0.72, 0.014, 8, 0, 0.018), this.dark));
        h.add(this.part(box(0.052, 0.05, 0.22, 0, -0.012, -0.44), this.wood));
        h.add(this.part(box(0.04, 0.09, 0.2, 0, -0.03, 0.1).rotateX(0.12), this.wood));
        h.add(this.part(box(0.03, 0.09, 0.04, 0, -0.08, -0.14).rotateX(0.2), this.metal));
        h.add(this.part(rod(0.016, -0.12, -0.28, 0.016, 8, 0, 0.06), this.metal));
        h.position.set(0.14, -0.2, -0.3);
        this.flash.position.set(0.14, -0.18, -1.05);
        this.held.add(this.flash);
        return;
      }
      case "bow": {
        L("grip", [-0.05, -0.17, -0.5], [0.05, 0, 1.45]);
        R("grip", [0.12, -0.2, -0.3], [0.2, 0, 0]);
        const arc = this.part(new THREE.TorusGeometry(0.34, 0.012, 5, 18, Math.PI * 0.72).rotateZ(Math.PI * 0.64), this.wood);
        h.add(arc);
        h.add(this.part(box(0.03, 0.08, 0.03, -0.3, 0, 0), this.cuff));
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0.105, 0.31, 0), new THREE.Vector3(0.1, -0.31, 0)]);
        this.built.push(g);
        h.add(new THREE.Line(g, this.string));
        h.position.set(0.25, -0.15, -0.55);
        h.rotation.set(0, Math.PI / 2, 0);
        return;
      }
      case "throw":
      case "bomb": {
        R("grip", [0.17, -0.25, -0.33], [0.15, 0, 0]);
        L("open", [-0.2, -0.3, -0.36], [0.3, 0, 0]);
        if (kind === "bomb") {
          h.add(this.part(post(0.045, -0.04, 0.08, 0.04, 10), this.metal));
          h.add(this.part(post(0.016, 0.08, 0.13, 0.018, 6), this.dark));
          h.add(this.part(box(0.02, 0.04, 0.02, 0, 0.15, 0), this.accent));
        } else {
          h.add(this.part(new THREE.IcosahedronGeometry(0.035, 1).translate(0, 0.02, 0), this.metal));
          h.add(this.part(box(0.018, 0.12, 0.004, 0, -0.05, 0.02), this.cuff));
        }
        h.position.set(0.17, -0.22, -0.4);
        return;
      }
      case "rod": {
        R("grip", [0.15, -0.26, -0.33], [0.2, 0, 0]);
        L("grip", [0.07, -0.29, -0.25], [0.3, 0.3, 0.3]);
        h.add(this.part(post(0.009, 0, 0.95, 0.004, 6), this.wood));
        h.add(this.part(post(0.016, -0.12, 0.1, 0.014, 8), this.cuff));
        h.add(this.part(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 10).rotateZ(Math.PI / 2).translate(0.035, 0.02, 0), this.metal));
        h.position.set(0.15, -0.24, -0.36);
        h.rotation.set(-0.95, 0.12, -0.12);
        return;
      }
      default: {
        // Melee weapons and tools: a handle up from the right fist and a head by kind.
        const two = twoHanded(kind);
        R("grip", [0.17, -0.25, -0.33], [0.1, 0, 0]);
        if (two) L("grip", [0.1, -0.31, -0.26], [0.3, 0.2, 0.2]);
        else L("open", [-0.21, -0.3, -0.36], [0.3, 0, 0]);
        if (kind === "blade") {
          h.add(this.part(post(0.016, -0.06, 0.08, 0.016, 8), this.cuff));
          h.add(this.part(box(0.15, 0.022, 0.035, 0, 0.09, 0), this.accent));
          const blade = new THREE.CylinderGeometry(0.004, 0.028, 0.5, 4).scale(1, 1, 0.25).translate(0, 0.35, 0);
          h.add(this.part(blade, this.metal));
        } else if (kind === "club") {
          h.add(this.part(post(0.018, -0.06, 0.32, 0.024, 8), this.wood));
          h.add(this.part(post(0.024, 0.32, 0.56, 0.036, 8), this.wood));
          h.add(this.part(post(0.02, -0.06, 0.06, 0.02, 8), this.cuff));
        } else {
          h.add(this.part(post(0.016, -0.08, 0.56, 0.016, 8), this.wood));
          if (kind === "pick") {
            h.add(this.part(new THREE.CylinderGeometry(0.004, 0.022, 0.2, 5).rotateZ(Math.PI / 2).translate(0.1, 0.52, 0), this.metal));
            h.add(this.part(new THREE.CylinderGeometry(0.004, 0.022, 0.2, 5).rotateZ(-Math.PI / 2).translate(-0.1, 0.52, 0), this.metal));
            h.add(this.part(box(0.05, 0.05, 0.05, 0, 0.52, 0), this.metal));
          } else if (kind === "axe") {
            h.add(this.part(box(0.06, 0.09, 0.05, 0.01, 0.48, 0), this.metal));
            h.add(this.part(new THREE.CylinderGeometry(0.17, 0.05, 0.15, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.12).rotateZ(Math.PI / 2).translate(-0.09, 0.48, 0), this.metal));
          } else if (kind === "shovel") {
            h.add(this.part(box(0.16, 0.2, 0.014, 0, 0.66, 0), this.metal));
            h.add(this.part(box(0.1, 0.02, 0.03, 0, 0.54, 0), this.metal));
          }
        }
        h.position.set(0.17, -0.25, -0.38);
        // Tipped forward so a tool's head shows in the upper right, not off the top.
        h.rotation.set(two ? -0.85 : -0.5, 0.15, two ? -0.45 : -0.25);
      }
    }
  }

  /** Light the hands like the world around them (the scene's hemisphere and key light). */
  setLight(hemiSky: THREE.Color, hemiGround: THREE.Color, hemiI: number, keyColor: THREE.Color, keyI: number): void {
    // Lit like the world, but never black: the hands carry a little light of their own at night.
    this.hemi.color.copy(hemiSky).lerp(FILL, 0.35);
    this.hemi.groundColor.copy(hemiGround).lerp(FILL, 0.25);
    // A night sky colour is near black: keep the hands at least this bright (shots at 23:00).
    const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    if (lum(this.hemi.color) < 0.45) this.hemi.color.lerp(FILL, 0.6);
    if (lum(this.hemi.groundColor) < 0.3) this.hemi.groundColor.lerp(FILL, 0.4);
    this.hemi.intensity = Math.max(0.75, hemiI);
    this.sun.color.copy(keyColor);
    this.sun.intensity = Math.max(0.3, keyI * 0.8);
  }

  resize(aspect: number, fov: number): void {
    if (this.camera.aspect === aspect && this.camera.fov === fov) return;
    this.camera.aspect = aspect;
    this.edgeU.uAspect.value = aspect;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  /** Show a food item in the hand, raised to the mouth (its library picture, else a code-drawn bite). */
  private showFood(id: string): void {
    for (const c of [...this.food.children]) this.food.remove(c);
    this.foodTex?.dispose();
    this.foodTex = null;
    const art = this.itemArt(id);
    if (art) {
      const t = art.tex.clone();
      // Library textures are not flipped (v runs down from the top): sample the frame upside down so it stands upright.
      t.repeat.set(art.uv.z, -art.uv.w);
      t.offset.set(art.uv.x, art.uv.y + art.uv.w);
      t.needsUpdate = true;
      this.foodTex = t;
      this.foodMat.map = t;
      this.foodMat.needsUpdate = true;
      const s = 0.16;
      const g = new THREE.PlaneGeometry(s * (art.w / Math.max(1, art.h)), s);
      this.built.push(g);
      this.food.add(new THREE.Mesh(g, this.foodMat));
    } else {
      const g = new THREE.SphereGeometry(0.05, 10, 8).scale(1.3, 0.9, 1);
      this.built.push(g);
      this.food.add(new THREE.Mesh(g, this.accent));
    }
    this.eatT = 1;
  }

  /** Per frame: what is held, events (attacks, shots, mining hits, climbs, eating), walk speed, steering and the player's height above the ground. */
  update(dt: number, state: SimState, events: readonly SimEvent[], speed: number, steer: number, lift = 0): void {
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
      } else if (ev.t === "climb") {
        this.act = ev.state;
        this.actAge = 0;
      } else if (ev.t === "eat") this.showFood(ev.item);
      else if (ev.t === "weapon" && ev.state === "reload") {
        this.reloadAge = 0;
        this.reloadDone = null;
      } else if (ev.t === "weapon" && ev.state === "reloaded" && this.reloadAge !== Infinity) this.reloadDone = 0;
    }
    // A swing the sprite shows without an attack event (an act, a shove) still moves the hands.
    const pe = state.entities.find((e) => e.id === me);
    if (pe && pe.anim === "attack" && pe.animT <= 1 && this.swingT <= 0 && this.kickT <= 0) {
      if (this.kind === "pistol" || this.kind === "rifle" || this.kind === "bow") this.kickT = 1;
      else this.swingT = 1;
    }
    this.toolT = Math.max(0, this.toolT - dt);
    if (this.toolT <= 0) this.lastTool = null;
    const want = heldKind(this.spec, state, this.lastTool);
    const ref = want === "reins" ? state.open?.vehicle?.ref ?? "" : "";
    // A mount's art can land after the player got on: look again until its neck is drawn.
    const neckLate = want === "reins" && !this.neck && !!ref && !!this.mountArt(ref);
    if (want !== this.kind || ref !== this.mountRef || neckLate) {
      this.mountRef = ref;
      if (this.kind) this.dipT = 1;
      this.build(want);
    }
    // Climbing: the height's rate of change, smoothed.
    const r = dt > 0 ? (lift - this.liftPrev) / dt : 0;
    this.liftPrev = lift;
    this.rise += (r - this.rise) * Math.min(1, dt * 12);
    this.actAge += dt;
    const pose = actPose(this.act, this.actAge, this.rise);

    this.walk += dt * Math.min(8, speed) * 1.3;
    const bobAmt = riding(this.kind) || pose ? 0 : Math.min(1, speed / 4);
    this.sway += (Math.min(1, speed / 6) - this.sway) * Math.min(1, dt * 4);
    const bx = Math.sin(this.walk * Math.PI) * 0.018 * bobAmt, by = -Math.abs(Math.cos(this.walk * Math.PI)) * 0.022 * bobAmt;
    this.swingT = Math.max(0, this.swingT - dt / 0.3);
    this.kickT = Math.max(0, this.kickT - dt / 0.16);
    this.dipT = Math.max(0, this.dipT - dt / 0.3);
    this.eatT = Math.max(0, this.eatT - dt / 1.1);
    this.reloadAge += dt;
    if (this.reloadDone !== null) this.reloadDone += dt;
    const rl = this.reloadAge === Infinity || riding(this.kind) ? 0 : reloadDip(this.reloadAge, this.reloadDone);
    const s = Math.sin((1 - this.swingT) * Math.PI) * (this.swingT > 0 ? 1 : 0);
    const idle = Math.sin(this.time * 1.7) * 0.004;
    // The held thing lowers out of sight while the hands climb or hold a zip line, and while eating.
    const away = pose === "climb" || pose === "zip" ? 1 : 0;
    this.rig.position.set(bx + rl * 0.04, RAISE + by - this.dipT * 0.25 + idle - away * 0.35 - rl * 0.16, this.kickT * (this.kind === "rifle" ? 0.07 : 0.05) + rl * 0.05);
    this.rig.rotation.set(this.kickT * (this.kind === "rifle" ? 0.08 : 0.14) - rl * 0.35, 0, -bx * 1.5 * this.sway + rl * 0.45);
    this.held.rotation.set(-s * 1.1, s * 0.35, s * 0.4);
    this.held.position.set(-s * 0.08, s * 0.05, -s * 0.1);
    if (this.eatT > 0) this.held.position.y -= 0.35;
    this.held.visible = away < 1;
    this.right.position.copy(this.restR.p);
    this.right.rotation.copy(this.restR.r);
    this.left.position.copy(this.restL.p);
    this.left.rotation.copy(this.restL.r);
    if (pose === "climb" || pose === "zip") {
      // Hands up in front: hand over hand on a ladder (by how far the body has climbed), both on the handle of a zip line.
      const k = pose === "zip" ? 0 : Math.sin(lift * 3.2);
      this.right.position.set(0.16, 0.0 + 0.1 * k + 0.35, -0.42);
      this.right.rotation.set(1.25, 0, 0.1);
      this.left.position.set(-0.16, 0.0 - 0.1 * k + 0.35, -0.42);
      this.left.rotation.set(1.25, 0, -0.1);
      if (pose === "zip") {
        this.right.position.set(0.1, 0.42, -0.36);
        this.left.position.set(-0.1, 0.42, -0.36);
      }
    } else if (pose === "vault") {
      const v = Math.sin(Math.min(1, this.actAge / 0.45) * Math.PI);
      this.right.position.z -= v * 0.12;
      this.left.position.z -= v * 0.12;
      this.right.position.y -= v * 0.06;
      this.left.position.y -= v * 0.06;
    } else if (this.kind === "fists") {
      // Jab with the right; a melee swing with a held thing swings the arm with it.
      this.right.position.z -= s * 0.22;
      this.right.position.y += s * 0.03;
    } else if (s > 0 && this.kind && !twoHanded(this.kind)) {
      this.right.rotation.x -= s * 0.5;
      this.right.position.y += s * 0.04;
    }
    if (this.eatT > 0) {
      // The food rises from below to the mouth, then is gone.
      const e = 1 - this.eatT;
      const up = Math.min(1, e / 0.35);
      this.food.visible = true;
      this.food.position.set(0.05 - up * 0.04, -0.3 + up * 0.2, -0.32);
      this.food.rotation.set(0, 0, Math.sin(e * 18) * 0.05 * (e > 0.35 ? 1 : 0));
      this.food.scale.setScalar(e > 0.8 ? Math.max(0.01, (1 - e) / 0.2) : 1);
      this.left.position.set(0.05, -0.4 + up * 0.2, -0.26);
      this.left.rotation.set(0.6, 0.3, 0.6);
    } else this.food.visible = false;
    if (this.wheel) this.wheel.rotation.z = -steer * (this.kind === "bars" ? 0.5 : 1.2);
    // The mount's head bobs and nods with its gait, faster and deeper the faster it goes.
    const ride = this.kind === "reins" ? Math.min(1, Math.abs(state.open?.vehicle?.speed ?? 0) / 6) : 0;
    this.gait += dt * (2.2 + ride * 3.5);
    const nod = Math.sin(this.gait * Math.PI * 2) * ride;
    if (this.neck) {
      this.neck.position.set(steer * 0.03, NECK.y + nod * 0.025, NECK.z);
      this.neck.rotation.set(nod * 0.05, 0, -steer * 0.05);
    }
    if (this.kind === "reins") this.rig.position.y += nod * 0.012;
    (this.flash.material as THREE.MeshBasicMaterial).opacity = this.kickT > 0.6 ? 1 : 0;
    this.flash.scale.setScalar(1 + this.kickT * 1.5);
    this.flash.rotation.z = this.time * 40;
    const tint = pe ? statusEdge(pe.flags, isStunned(pe), this.time) : null;
    this.edge.visible = !!tint;
    if (tint) {
      this.edgeU.uColor.value.set(tint.color);
      this.edgeU.uA.value = tint.a;
      this.edgeU.uJit.value = tint.jitter;
    }
  }

  /** The status tint showing at the screen edge now (tests and the coverage probe), or null. */
  get edgeTint(): { color: number; a: number } | null {
    return this.edge.visible ? { color: this.edgeU.uColor.value.getHex(), a: this.edgeU.uA.value } : null;
  }

  dispose(): void {
    for (const g of this.built) g.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.foodTex?.dispose();
    this.neckTex?.dispose();
  }
}
