/**
 * Vehicles of an open world. With directional art (`vehicle:<id>` resolving to
 * an asset with `frames.dir`), a vehicle is a billboard whose frame is chosen
 * from its heading relative to the camera in eight 45-degree sectors: five
 * drawn (toward the viewer, toward and right, right, away and right, away)
 * and three mirrored. Without art it is a low-poly model in its own colour
 * (vehicleModel.ts), which reads correctly from every angle.
 *
 * Either way it gets a contact shadow, sits on the ground (boats on the water,
 * pitched to the slope), mounts bob, headlights and tail lights glow at night
 * and throw light pools on the road, sirens flash red and blue.
 *
 * Damage shows in stages (wreckPlan.ts; docs/feedback/streams/b-visuals.md): grey smoke from
 * the engine end that darkens as health falls, then dark smoke with sparks and a flicker, then
 * on the fuse a charred body with large flames, a smoke column and a fire light, and after the
 * blast a burnt, crumpled hulk whose smoke dies away. The burnt body keeps the vehicle's heading:
 * its picture comes from wreck art with five views, else the vehicle's own frames charred in the
 * browser (assets/derive.ts), never a single fixed view for a vehicle that has directional art.
 */
import * as THREE from "three";
import { Flag, type EntityView, type GameSpec, type Vehicle } from "@gen/spec";
import { creatureArt } from "../../assets/placeholders";
import type { AssetLibrary } from "../../assets/library";
import type { SharedUniforms } from "../billboard";
import { DynCards } from "./crowd";
import type { BlobLayer } from "../blobs";
import type { Fx3 } from "../fx";
import type { Lighting } from "../lighting";
import type { Frame3, TexBridge } from "../textures";
import type { GlowBatch } from "./glows";
import { buildVehicleGeometry, makeVehicleMaterial, vehicleSize, type VehicleUniforms } from "./vehicleModel";
import { tagColor } from "./fallbackArt";
import type { BlastVehicle } from "../fx";
import type { Decals3 } from "./decals";
import { crumpleOf } from "../../assets/derive";
import { rng } from "../../assets/hash";
import { HUSK_RIM, INSIDE_FX, NIGHT_READ, WRECK_DEBRIS, bakeAhead, burntHold, debrisLayout, emitOnTime, farFlames, flamePlan, fullFxSet, groundLight, insideFlames, lampLight, mountDown, huskTint, nightSmoke, rimStrength, rimTint, smoulder, stageDepth, stageFx, stageOf, vehicleStage, wreckArt, type DebrisBit, type SlotLayout, type StageFx, type VehStage, type WreckSource } from "./wreckPlan";
import type { DynCard } from "./crowd";
import { OWN_PULSE_S, ownMarked } from "./feedback";
import { MOTION, dirView, isJump, limitTurn, prevAngle, prevPose, ticksSince, viewAngle, type DirView } from "./smooth";

export interface VehicleEnv {
  spec: GameSpec;
  lib: AssetLibrary;
  tex: TexBridge;
  shared: SharedUniforms;
  blobs: BlobLayer;
  glows: GlowBatch;
  lights: Lighting;
  fx: Fx3;
  /** Scorch marks under burning vehicles (decals.ts); absent in tests. */
  decals?: Decals3;
  ground: (x: number, y: number) => number;
  stand: (x: number, y: number) => number;
  /** Open sky under a point (assets/skyFloor.ts): a boat or hover vehicle crossing it casts no contact shadow. */
  void?: (x: number, y: number) => boolean;
  quality: "low" | "high";
}

/**
 * Directional frame for a heading seen from a camera yaw: index 0..4 into
 * `frames.dir` (toward viewer, toward-right, right, away-right, away) and
 * whether to mirror it. Headings are sim radians (0 east, pi/2 south).
 * Given the view shown last frame (`prev`), it is kept until the heading is
 * MOTION.viewBand degrees past the boundary (smooth.ts `dirView`), so a vehicle
 * held near a boundary does not flick between two views.
 */
export function dirFrame(heading: number, camYaw: number, prev?: DirView | null): DirView {
  return dirView(viewAngle(heading, camYaw), prev);
}

interface Car {
  id: number;
  ref: string;
  kind: string;
  /** Model mode. */
  mesh: THREE.Mesh | null;
  u: VehicleUniforms | null;
  mat: THREE.Material | null;
  frames: Frame3[] | null;
  /** Length in tiles the art's side view spans (Asset.tiles for vehicles). */
  len: number;
  art: boolean;
  recheck: number;
  px: number; py: number; cx: number; cy: number; pd: number; cd: number; tick: number;
  x: number; y: number; dir: number; speed: number; turn: number; roll: number;
  seen: boolean;
  phase: number;
  rider: boolean;
  /** Asset id of the vehicle's own art (the bake key of its charred frames). */
  assetId: string;
  /** Damage stage last frame, and seconds in the wreck stage. */
  stage: VehStage;
  wreckAge: number;
  /** Share of health last drawn, for the painted flames' size (wreckPlan.flamePlan). */
  hpFrac: number;
  /** The blast was drawn for it (fx.ts asked through `blastAt`). */
  blasted: boolean;
  /** Burnt body: where its picture comes from, decided once its art has loaded. */
  burnt: { source: WreckSource; frames: Frame3[] | null; len: number; wait?: boolean; key?: string } | null;
  burntCheck: number;
  /** `TexBridge.epoch` and `charVersion` when `burnt` was chosen (wreckPlan.burntHold). */
  burntEpoch: number;
  burntVer: number;
  /** `TexBridge.epoch` when the own frames were taken: a sweep since disposed them. */
  texEpoch: number;
  /** The charred bake of the own frames was asked for ahead (wreckPlan.bakeAhead). */
  prebaked: boolean;
  /** Emission accumulators (per second rates, wreckPlan.emitOnTime). */
  acc: { smoke: number; flame: number; spark: number };
  /** The card drawn last frame, so a removed hulk can sink away. */
  last: { tex: THREE.Texture; card: DynCard } | null;
  /** The sim ticked a teleport this frame: the drawn heading snaps instead of turning (smooth.ts limitTurn). */
  snapped: boolean;
  /** The direction view drawn last frame, for the hysteresis of `dirFrame`. */
  view: DirView | null;
  /** The husk's debris (wreckPlan.debrisLayout) with its pieces' UVs on the side view `src`. */
  debris?: { src: THREE.Vector4; bits: { b: DebrisBit; uv: THREE.Vector4 }[] };
}

/** A hulk the sim removed (stream C's "gone"), sinking out of sight for GHOST_S seconds. */
interface Ghost {
  tex: THREE.Texture;
  card: DynCard;
  t: number;
}
const GHOST_S = 0.9;

export class Vehicles3 {
  readonly group = new THREE.Group();
  private cars = new Map<number, Car>();
  private geos = new Map<string, THREE.BufferGeometry>();
  /** Vehicles with directional art: one instanced draw per sheet (crowd.ts). */
  readonly cards: DynCards;
  private defs = new Map<string, Vehicle>();
  private time = 0;
  private ghosts: Ghost[] = [];
  /** Scatter of smoke and flames (the renderer's own stream; only the sim must be deterministic). */
  private rnd = rng(4242);
  /** Vehicles with damage effects this frame, emitted after the pass so the nearest get the full show. */
  /** `inside`: the player's own vehicle with the camera in it (first person), drawn thinner (wreckPlan.insideFlames). */
  private fxq: { c: Car; fx: StageFx; d: number; inside?: boolean }[] = [];
  /** The camera's focus (the player), for choosing which vehicles get full fire and smoke. */
  focus = { x: 0, y: 0 };
  /** Light pool requests are capped: the nearest few vehicles get real lights. */
  private near: { d: number; x: number; y: number; dir: number; siren: boolean; pl: boolean }[] = [];

  constructor(private env: VehicleEnv) {
    for (const v of env.spec.vehicles ?? []) this.defs.set(v.id, v);
    this.cards = new DynCards(env.shared, { lean: 0.15, castShadow: env.quality === "high", fade: true });
    this.group.add(this.cards.group);
  }

  /** Colour of the ring under the player's own parked vehicle (feedback.ownMarkColor of the palette accent). */
  ownColor = 0x7dd3fc;
  /** Last pulse of each own vehicle's ring (renderer seconds). */
  private ownPulse = new Map<number, number>();

  /** Where a vehicle is drawn, its heading, kind and size (fx.ts skids), or null. */
  shape(id: number): { x: number; y: number; dir: number; kind: string; len: number; wid: number; speed: number } | null {
    const c = this.cars.get(id);
    if (!c) return null;
    const [L, W] = vehicleSize(c.kind);
    return { x: c.x, y: c.y, dir: c.dir, kind: c.kind, len: L, wid: W, speed: c.speed };
  }

  /**
   * The player's own vehicle, parked: a soft glow on the ground under it and a ring that pulses
   * out from it now and then, in the friendly accent colour. Never on the one being driven.
   */
  private ownMark(c: Car, base: number, L: number, W: number): void {
    const env = this.env;
    const r = Math.max(L, W) * 0.62;
    env.glows.pool(c.x, base + 0.05, c.y, r * 1.5, r * 1.5, c.dir, this.ownColor, 0.35);
    // A soft beacon over the roof, gently bobbing: reads from all three cameras, by day too.
    const roof = c.kind === "heavy" ? 2.4 : c.kind === "bike" ? 1.6 : 1.8;
    env.glows.add(c.x, base + roof + 0.12 * Math.sin(this.time * 2.4), c.y, 1.1, this.ownColor, 0.85);
    const last = this.ownPulse.get(c.id) ?? -Infinity;
    if (this.time - last >= OWN_PULSE_S) {
      this.ownPulse.set(c.id, this.time);
      env.fx.ring(c.x, c.y, 0.07, this.ownColor, r * 0.8, r * 1.5, OWN_PULSE_S * 0.9, 1);
    }
  }

  /** Where a vehicle is drawn this frame (for the camera), or null. */
  pose(id: number): { x: number; y: number; dir: number; speed: number } | null {
    const c = this.cars.get(id);
    return c ? { x: c.x, y: c.y, dir: c.dir, speed: c.speed } : null;
  }

  private geometry(kind: string, color: number, siren: boolean, rider: boolean): THREE.BufferGeometry {
    const k = `${kind}|${color}|${siren}|${rider}`;
    let g = this.geos.get(k);
    if (!g) this.geos.set(k, (g = buildVehicleGeometry(kind, color, siren, rider)));
    return g;
  }

  private colorOf(def: Vehicle | undefined, id: number): number {
    const c = def ? tagColor(def.look.tags) : null;
    if (c !== null) return c;
    // Traffic without a named colour gets a seeded paint.
    const paints = [0xc8352e, 0x3a6ac8, 0xe8c23a, 0xeeeeea, 0x26262c, 0x4a9a4a, 0x9aa0a8, 0xe8782a];
    return paints[id % paints.length]!;
  }

  private ensure(e: EntityView, tick: number): Car {
    let c = this.cars.get(e.id);
    const rider = (e.flags & Flag.Driving) !== 0;
    if (c && c.ref === e.ref && c.rider === rider) return c;
    const keep = c && c.ref === e.ref ? { stage: c.stage, wreckAge: c.wreckAge, blasted: c.blasted } : null;
    if (c) this.drop(c);
    const def = this.defs.get(e.ref);
    const kind = def?.kind ?? "car";
    c = {
      id: e.id, ref: e.ref, kind, mesh: null, u: null, mat: null, frames: null, len: 0, art: false, recheck: 0,
      px: e.x, py: e.y, cx: e.x, cy: e.y, pd: e.dir, cd: e.dir, tick, x: e.x, y: e.y, dir: e.dir, speed: 0, turn: 0, roll: 0,
      seen: true, phase: (e.id * 0.618) % 1, rider, snapped: true, view: null,
      assetId: "", stage: vehicleStage(e), wreckAge: 0, hpFrac: 1, blasted: false, burnt: null, burntCheck: 0, acc: { smoke: 0, flame: 0, spark: 0 }, last: null,
      burntEpoch: this.env.tex.epoch, burntVer: 0, texEpoch: this.env.tex.epoch, prebaked: false,
    };
    if (keep) Object.assign(c, keep);
    this.cars.set(e.id, c);
    return c;
  }

  /** Directional art for a vehicle slot, when it exists and has loaded. */
  private artFrames(ref: string, kind: string): { frames: Frame3[]; len: number; id: string } | null {
    const key = `vehicle:${ref}`;
    const lib = this.env.lib;
    if (lib.has(key)) {
      const v = lib.visual(key, `ph:vehicle:${ref}`, () => creatureArt("npc", ref, { accent: 0xffffff, tint: 0xffffff }));
      const f = !v.placeholder && v.frames.dir?.length ? this.env.tex.frames(v, key).dir : undefined;
      if (f?.length) return { frames: f, len: v.tiles * v.scale, id: v.id };
    }
    // Mounts without art stand as creature cards (a box horse would look worse than a painted beast).
    if (kind === "mount") {
      const v = lib.visual(key, `ph:mount:${ref}`, () => creatureArt("enemy", ref, { accent: 0xffffff, tint: 0xd8c8b0 }));
      const f = this.env.tex.frames(v, key).idle ?? this.env.tex.frames(v, key).walk;
      return f ? { frames: f, len: 0, id: v.id } : null;
    }
    return null;
  }

  /** What a slot resolves to in the bundle: five views, one view, or nothing (wreckPlan.wreckArt's probe). */
  private layout(key: string): SlotLayout {
    if (!this.env.lib.has(key)) return null;
    const a = this.env.lib.pool(key)[0];
    if (!a) return null;
    return (a.frames.dir?.length ?? 0) >= 5 ? "dir" : "single";
  }

  /** Frames of a wreck slot once loaded: its five views, or its one view. */
  private slotFrames(key: string, dir: boolean): { frames: Frame3[]; len: number } | null {
    const v = this.env.lib.visual(key, `ph:wreck:${key}`, () => creatureArt("npc", key, { accent: 0x333333, tint: 0x333333 }));
    if (v.placeholder) return null;
    const fr = this.env.tex.frames(v, key);
    const f = dir ? fr.dir : (fr.wreck ?? fr.idle)?.slice(0, 1);
    return f?.length ? { frames: f, len: v.tiles * v.scale } : null;
  }

  /**
   * The burnt body of a vehicle (Design 3): decided once, then kept, so it never swaps view.
   * Art that is resolved but still loading is waited for, with the charred own frames meanwhile.
   */
  private burntBody(c: Car, dt: number): NonNullable<Car["burnt"]> {
    const tex = this.env.tex;
    if (c.burnt) {
      const hold = burntHold({ epoch: c.burntEpoch, ver: c.burntVer, wait: !!c.burnt.wait, check: c.burntCheck }, tex.epoch, tex.charVersion);
      if (hold === "keep") {
        c.burntCheck -= dt;
        return c.burnt;
      }
      if (hold === "drop") c.burnt = null;
    }
    const pick = wreckArt(c.ref, c.kind, c.art && !!c.frames && c.frames.length >= 5, (k) => this.layout(k), c.art && !!c.frames && c.frames.length < 5);
    let out: NonNullable<Car["burnt"]> | null = null;
    if ((pick.source === "own" || pick.source === "class" || pick.source === "single") && pick.key) {
      const f = this.slotFrames(pick.key, pick.source !== "single");
      if (f) out = { source: pick.source, frames: f.frames, len: f.len, key: pick.key };
    }
    const loaded = !!out;
    if (!out && c.art && c.frames) {
      // Derived: the vehicle's own frames on a charred bake of its sheet, baked off the hot frame
      // (TexBridge.pumpChars). Null frames draw darkened: while the bake is pending (`wait`, looked
      // at again when a bake finishes) or for good when the image cannot be read.
      const f = tex.charred(c.frames, c.assetId || c.ref);
      out = { source: "derived", frames: f ?? null, len: c.len, wait: f === undefined };
    }
    out ??= { source: "model", frames: null, len: 0 };
    c.burnt = out;
    c.burntEpoch = tex.epoch;
    c.burntVer = tex.charVersion;
    // Settled once the chosen art drew or nothing better can come; else look again shortly.
    c.burntCheck = loaded || pick.source === "derived" || pick.source === "model" ? Infinity : 0.5;
    return out;
  }

  /**
   * The vehicle an explosion at (x, y) is, for fx.ts: the one named, else a burning one within a
   * tile and a half. It is marked as blown up so its hulk starts from the blast.
   */
  /** The kind of a vehicle the layer draws (fx.ts: a mount gets no smoke puff, sparks or blast). */
  kindOf(id: number): string | null {
    return this.cars.get(id)?.kind ?? null;
  }

  blastAt(x: number, y: number, id?: number): BlastVehicle | null {
    let best: Car | null = id !== undefined ? (this.cars.get(id) ?? null) : null;
    if (!best) {
      let bd = 2.25;
      for (const c of this.cars.values()) {
        if (c.blasted || c.stage !== "burning") continue;
        const d = (c.x - x) ** 2 + (c.y - y) ** 2;
        if (d < bd) (bd = d), (best = c);
      }
    }
    if (!best) return null;
    best.blasted = true;
    const [L, W] = vehicleSize(best.kind);
    return { kind: best.kind, dir: best.dir, len: L, wid: W, x: best.x, y: best.y };
  }

  sync(list: readonly EntityView[], tick: number, alpha: number, dt: number, camYaw: number, playerVehicle: number): void {
    this.time += dt;
    const env = this.env;
    for (const c of this.cars.values()) c.seen = false;
    this.near.length = 0;
    this.fxq.length = 0;
    this.cards.begin();
    for (const e of list) {
      if (e.kind !== "vehicle") continue;
      const c = this.ensure(e, tick);
      c.seen = true;
      if (tick !== c.tick) {
        // From the pose one tick back, even when this frame ran several steps (smooth.ts).
        const n = ticksSince(c.tick, tick);
        const jump = isJump(Math.hypot(e.x - c.cx, e.y - c.cy), n);
        c.px = jump ? e.x : prevPose(c.cx, e.x, n);
        c.py = jump ? e.y : prevPose(c.cy, e.y, n);
        c.pd = jump ? e.dir : prevAngle(c.cd, e.dir, n);
        c.snapped ||= jump;
        c.cx = e.x;
        c.cy = e.y;
        c.cd = e.dir;
        c.tick = tick;
      }
      const x = c.px + (c.cx - c.px) * alpha, y = c.py + (c.cy - c.py) * alpha;
      let dd = c.cd - c.pd;
      dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      // The drawn heading turns no faster than MOTION.maxDrawnTurn: a wall glance swings, never snaps.
      const dir = limitTurn(c.snapped ? undefined : c.dir, c.pd + dd * alpha, ((MOTION.maxDrawnTurn * Math.PI) / 180) * dt);
      c.snapped = false;
      const sp = Math.hypot(e.vx, e.vy) * (Math.cos(Math.atan2(e.vy, e.vx) - dir) < 0 ? -1 : 1);
      c.turn += (dd * 60 - c.turn) * Math.min(1, dt * 6);
      c.x = x;
      c.y = y;
      c.dir = dir;
      c.speed = sp;
      this.draw(c, e, camYaw, dt, e.id === playerVehicle);
    }
    for (const [id, c] of this.cars) if (!c.seen) {
      // A hulk the sim took away sinks out of sight rather than vanishing; a car that blew up is hidden by its fireball.
      if (c.stage === "wreck" && c.last) this.ghosts.push({ tex: c.last.tex, card: { ...c.last.card }, t: 0 });
      this.drop(c);
      this.cars.delete(id);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i]!;
      g.t += dt;
      if (g.t >= GHOST_S) {
        this.ghosts.splice(i, 1);
        continue;
      }
      const k = g.t / GHOST_S;
      this.cards.add(g.tex, { ...g.card, z: g.card.z - k * g.card.h * 0.7, r: g.card.r * (1 - k * 0.6), g: g.card.g * (1 - k * 0.6), b: g.card.b * (1 - k * 0.6) });
    }
    this.emitFx(dt);
    this.cards.end();
    // Real point lights for the nearest few: the player's vehicle and sirens first.
    const lamps = this.lampsOn;
    for (const n of this.near) {
      if (n.siren) {
        const red = Math.sin(this.time * 14) > 0;
        env.lights.add({ x: n.x, y: n.y, h: 2.2, r: 7, color: red ? 0xff3a30 : 0x3a6aff, i: 1.4, prio: n.pl ? 9 : 6 });
      } else if (lamps > 0.05) {
        env.lights.add({ x: n.x + Math.cos(n.dir) * 3, y: n.y + Math.sin(n.dir) * 3, h: 1.4, r: 6.5, color: 0xffe6b8, i: lamps * 1.3, prio: n.pl ? 8 : 4 });
      }
    }
  }

  /** Headlights on (0..1), set from day and night each frame. */
  lampsOn = 0;
  /** How far into night the scene is (0 day, 1 night; daynight.ts), for smoke and husks that must read in the dark. */
  night = 0;
  /** F1: first person in a vehicle sits inside it, so the player's own vehicle is not drawn. */
  hideOwn = false;
  /** The street lamps of the loaded chunks (OpenWorld3D), for how dark the ground under a husk is (wreckPlan.lampLight); none: unlit. */
  lampsAt: (() => Iterable<{ readonly lamps: readonly { x: number; y: number; r: number }[] }>) | null = null;
  /** Debris round husks (wreckPlan.debrisLayout); a harness turns it off to take a husk's body alone (dev/strip.ts). */
  showDebris = true;
  /**
   * F1: the fade band of a horizon camera (cards dither through the shared uniform; the
   * low-poly fallback models are hidden beyond it), or null for the overhead camera.
   */
  fade: { x: number; y: number; outer: number } | null = null;

  private draw(c: Car, e: EntityView, camYaw: number, dt: number, isPlayer: boolean): void {
    const env = this.env;
    const def = this.defs.get(c.ref);
    const boat = c.kind === "boat";
    const mount = c.kind === "mount";
    const base = boat ? env.stand(c.x, c.y) : env.ground(c.x, c.y);
    const [L, W] = vehicleSize(c.kind);
    const stage = stageOf(c.kind, e);
    if (stage !== c.stage) {
      if (stage === "burning") {
        // The body chars in a burst of flame, which also hides the swap to the charred picture.
        // Not round the camera of a first person sitting in it: the glow's flash is the cue there.
        if (!(isPlayer && this.hideOwn)) for (let i = 0; i < (env.quality === "high" ? 10 : 5); i++) env.fx.flame(c.x + (i / 10 - 0.5) * L * 0.7, c.y, 0.4, 0.9);
        env.fx.glow(c.x, c.y, 0.8, 0xffb060, Math.max(L, W) * 0.7, 0.3, 0.9);
      }
      if (stage === "wreck") c.wreckAge = 0;
      c.stage = stage;
    }
    if (stage === "wreck") c.wreckAge += dt;
    const frac = e.maxHp > 0 ? e.hp / e.maxHp : 1;
    c.hpFrac = frac;
    const sfx = stageFx(stage, stageDepth(stage, frac), c.wreckAge, env.quality, frac);
    const siren = (e.flags & Flag.Siren) !== 0 && sfx.lamps;
    const hurt = e.hurtT >= 0 && e.hurtT < 8 ? 1 - e.hurtT / 8 : 0;
    const f0 = this.fade;
    // A mount the sim took down is gone (wreckPlan.mountDown): never a standing, bobbing husk.
    if (mountDown(c.kind, e) || (isPlayer && this.hideOwn) || (f0 && Math.hypot(c.x - f0.x, c.y - f0.y) > f0.outer)) {
      if (c.mesh) c.mesh.visible = false;
      // Fire and smoke still show from inside the car and from the fade band's edge.
      if (sfx.smoke > 0 || sfx.flames > 0) this.fxq.push({ c, fx: sfx, d: Math.hypot(c.x - this.focus.x, c.y - this.focus.y), inside: isPlayer && this.hideOwn });
      return;
    }
    if (c.mesh) c.mesh.visible = true;
    if (c.texEpoch !== env.tex.epoch) {
      // The bridge disposed its textures since (an area change's sweep, destroy): the own frames and
      // the burnt body are taken again, never drawn from a disposed texture.
      c.texEpoch = env.tex.epoch;
      c.burnt = null;
      c.prebaked = false;
      if (c.art) {
        c.art = false;
        c.frames = null;
        c.recheck = 0;
      }
    }
    c.recheck -= dt;
    if (!c.art && c.recheck <= 0) {
      c.recheck = 0.5;
      const a = this.artFrames(c.ref, c.kind);
      if (a) {
        c.frames = a.frames;
        c.len = a.len;
        c.assetId = a.id;
        c.art = true;
        c.burnt = null;
        c.prebaked = false;
        if (c.mesh) {
          c.mesh.removeFromParent();
          c.mat?.dispose();
          c.mesh = null;
        }
      }
    }
    const sirenA = siren ? (Math.sin(this.time * 14) > 0 ? 1 : 0.08) : 0;
    const sirenB = siren ? 1.08 - sirenA : 0;
    // The charred bake is asked for from the smoking stage on, so it is ready when the body burns.
    if (!c.prebaked && c.art && c.frames && bakeAhead(c.kind, stage)) {
      c.prebaked = true;
      // Only when the burnt body will be derived (no wreck art of its own or of its class).
      if (wreckArt(c.ref, c.kind, c.frames.length >= 5, (k) => this.layout(k), c.frames.length < 5).source === "derived") env.tex.charred(c.frames, c.assetId || c.ref);
    }
    const burnt = sfx.charred ? this.burntBody(c, dt) : null;
    const crumple = sfx.crumpled ? crumpleOf(c.id) : null;
    // The picture: the burnt body's frames when it has them, else the vehicle's own (darkened when burnt).
    const bodyFrames = burnt?.frames ?? (c.art ? c.frames : null);
    if (bodyFrames && c.mesh) {
      c.mesh.removeFromParent();
      c.mat?.dispose();
      c.mesh = null;
    }
    if (bodyFrames) {
      const frames = bodyFrames;
      const dirSet = frames.length >= 5;
      // Five views follow the heading; a single wreck view (a vehicle with no directional art) mirrors by side.
      // The view changes only a few degrees past a sector boundary (stream C, smooth.ts): no flicker between two views in a turn.
      const pick = dirSet ? (c.view = dirFrame(c.dir, camYaw, c.view)) : { i: 0, flip: !burnt && Math.cos(c.dir - camYaw + Math.PI / 2) < 0 };
      const f = frames[Math.min(frames.length - 1, pick.i)]!;
      // All frames of a sheet share one scale: the side view's width is the vehicle's length.
      const side = frames[Math.min(frames.length - 1, 2)]!;
      const len = (burnt?.frames ? burnt.len : c.len) || L;
      const k = mount && !c.len ? 1.9 / side.h : len / side.w;
      const hh = f.h * k * (crumple?.squash ?? 1);
      const ww = f.w * k;
      const bob = mount ? Math.abs(Math.sin(this.time * Math.max(2, Math.abs(c.speed) * 1.2) + c.phase * 6)) * 0.12 : boat ? Math.sin(this.time * 1.6 + c.phase * 6) * 0.06 : 0;
      // A burnt body whose picture could not be charred draws dark; a hit flashes bright.
      const dark = sfx.charred && !burnt?.frames;
      // Painted wreck art is rust more than soot: darker while the fire is fresh, lighter as it cools.
      const painted = burnt?.frames && (burnt.source === "own" || burnt.source === "class") ? (stage === "burning" ? 0.5 : 0.5 + 0.35 * Math.min(1, c.wreckAge / 20)) : 1;
      // Dented and smoking dull the body's own picture toward soot (wreckPlan.ts `soot`); a hit still flashes over it.
      // A husk keeps a floor of light by night (wreckPlan.huskTint): lit by the scene, it would sink into the dark street.
      const derived = burnt?.source === "derived" && !!burnt.frames;
      const lift = stage === "wreck" ? huskTint(this.night, c.wreckAge, derived ? NIGHT_READ.huskLiftDerived : NIGHT_READ.huskLift) : 1;
      const k2 = (dark ? 0.23 : painted < 1 ? painted : (1 - sfx.soot * 0.6) * (1 + hurt * 1.1)) * lift;
      // A derived husk's tyres burnt away: it sinks by them and sits on its belly (the ground hides what is below it).
      const belly = derived && stage === "wreck" && dirSet ? hh * (crumple?.belly ?? 0) : 0;
      const card: DynCard = { x: c.x, y: c.y, z: base + bob - (crumple?.sink ?? 0) - belly, w: ww, h: hh, uv: f.uv, ax: f.ax, ay: f.ay, flip: pick.flip, r: k2, g: k2 * (dark ? 0.9 : 1), b: k2 * (dark ? 0.9 : 1), lean: crumple ? crumple.lean * (pick.flip ? -1 : 1) : 0 };
      this.cards.add(f.tex, card);
      c.last = { tex: f.tex, card };
      if (stage === "wreck" && burnt?.frames && dirSet) this.husk(c, card, pick.i, frames, camYaw, k2, derived);
    } else {
      c.last = null;
      if (!c.mesh) {
        const m = makeVehicleMaterial();
        c.mat = m.mat;
        c.u = m.u;
        c.mesh = new THREE.Mesh(this.geometry(c.kind, this.colorOf(def, c.id), !!def?.siren, c.rider), m.mat);
        c.mesh.castShadow = env.quality === "high";
        c.mesh.receiveShadow = false;
        this.group.add(c.mesh);
      }
      // Pitch to the slope along the heading, a little body roll into turns.
      const fx = Math.cos(c.dir), fy = Math.sin(c.dir);
      const zf = boat ? base : env.ground(c.x + fx * L * 0.4, c.y + fy * L * 0.4);
      const zb = boat ? base : env.ground(c.x - fx * L * 0.4, c.y - fy * L * 0.4);
      const pitch = Math.atan2(zf - zb, L * 0.8);
      c.roll += (Math.max(-0.08, Math.min(0.08, -c.turn * Math.abs(c.speed) * 0.01)) - c.roll) * Math.min(1, dt * 5);
      const bob = boat ? Math.sin(this.time * 1.6 + c.phase * 6) * 0.06 : c.kind === "hover" ? 0.15 + Math.sin(this.time * 3 + c.phase * 6) * 0.05 : 0;
      c.mesh.position.set(c.x, base + bob - (crumple?.sink ?? 0), c.y);
      c.mesh.rotation.set(0, 0, 0);
      c.mesh.rotation.order = "YZX";
      c.mesh.rotation.y = -c.dir;
      c.mesh.rotation.z = pitch;
      // A crumpled hulk sags to one side and sits lower.
      c.mesh.rotation.x = crumple ? crumple.lean * 1.5 : c.roll;
      c.mesh.scale.set(1, crumple?.squash ?? 1, 1);
      const u = c.u!;
      u.uLamps.value = sfx.lamps ? this.lampsOn : 0;
      u.uSirenA.value = sirenA;
      u.uSirenB.value = sirenB;
      u.uFlash.value = hurt * 0.5;
      (c.mat as THREE.MeshLambertMaterial).color.set(sfx.charred ? new THREE.Color(0x2e2826).multiplyScalar(stage === "wreck" ? huskTint(this.night, c.wreckAge) : 1).getHex() : sfx.soot > 0 ? new THREE.Color(0xffffff).multiplyScalar(1 - sfx.soot * 0.6).getHex() : 0xffffff);
    }
    // Contact shadow, longer along the vehicle.
    const r = Math.max(L, W) * 0.55;
    if (!env.void?.(c.x, c.y)) env.blobs.add(c.x, c.y, r, r * 0.6, boat ? 0.25 : 0.7);
    // Lamp glow sprites and road light pools at night; siren flashes any time.
    const fx = Math.cos(c.dir), fy = Math.sin(c.dir), rx = -fy, ry = fx;
    const lamps = sfx.lamps ? this.lampsOn : 0;
    if (lamps > 0.02 && !mount) {
      const front = L / 2 + 0.05, back = -L / 2 - 0.05, side = W / 2 - 0.2;
      const hy = base + (c.kind === "heavy" ? 0.6 : 0.45);
      for (const s of c.kind === "bike" ? [0] : [-side, side]) env.glows.add(c.x + fx * front + rx * s, hy, c.y + fy * front + ry * s, 0.9, 0xfff0d0, 0.55 * lamps);
      for (const s of c.kind === "bike" ? [0] : [-side, side]) env.glows.add(c.x + fx * back + rx * s, hy, c.y + fy * back + ry * s, 0.6, 0xff3020, 0.45 * lamps);
      if (!boat) env.glows.pool(c.x + fx * front, base + 0.06, c.y + fy * front, W * 1.4, 6.5, c.dir, 0xffe2b0, 0.22 * lamps);
    }
    if (siren) {
      const top = base + (c.kind === "heavy" ? 1.85 : c.kind === "bike" ? 1.0 : 1.1);
      const red = Math.sin(this.time * 14) > 0;
      env.glows.add(c.x - rx * 0.3, top, c.y - ry * 0.3, 2.2, 0xff2a20, red ? 0.9 : 0.1);
      env.glows.add(c.x + rx * 0.3, top, c.y + ry * 0.3, 2.2, 0x2a5aff, red ? 0.1 : 0.9);
      if (lamps > 0.3) env.glows.pool(c.x - fx * 3, base + 0.05, c.y - fy * 3, 7, 7, c.dir, red ? 0xff3020 : 0x3050ff, 0.18);
    }
    if (ownMarked(e.flags, isPlayer)) this.ownMark(c, base, L, W);
    if (sfx.scorch > 0) env.decals?.hold(c.id, c.x, c.y, Math.max(L, W) * 0.6, sfx.scorch, dt);
    if (sfx.smoke > 0 || sfx.flames > 0 || sfx.sparks > 0 || sfx.light > 0) this.fxq.push({ c, fx: sfx, d: Math.hypot(c.x - this.focus.x, c.y - this.focus.y) });
    // Queue for a real light: within the pool's reach of the focus is decided by Lighting.
    if (sfx.lamps) this.near.push({ d: 0, x: c.x, y: c.y, dir: c.dir, siren, pl: isPlayer });
  }

  /**
   * The husk at rest (wreckPlan.ts, "the husk at rest"): by night its pale rim over the body, as strong as the ground
   * under it is dark (never by day, never under a lamp), and its debris, pieces of its own burnt side view lying
   * round it on the scorch. Both use textures the husk already draws with (the bake's rim sheet is one more card
   * batch, at night only), and both stay where the vehicle id puts them.
   */
  private husk(c: Car, body: DynCard, view: number, frames: Frame3[], camYaw: number, k2: number, derived: boolean): void {
    const env = this.env;
    // Toward the camera on the ground (a chase or overhead camera looks along (sin yaw, -cos yaw)): the rim lies just in front of the body.
    const tx = -Math.sin(camYaw), ty = Math.cos(camYaw);
    // The rim of the body as drawn: the charred bake's (derived), or the painted wreck art's own (by its slot).
    const s = rimStrength(groundLight(this.night, lampLight(this.lampsAt?.() ?? [], c.x, c.y, this.lampsOn)));
    if (s > 0.03 && (derived ? !!c.frames : !!c.burnt?.key)) {
      const rim = derived ? env.tex.rimmed(c.frames!, c.assetId || c.ref) : env.tex.rimOf(frames, c.burnt!.key!);
      const f = rim?.[Math.min(rim.length - 1, view)];
      if (f) {
        const k = k2 * rimTint(s);
        this.cards.add(f.tex, { ...body, x: body.x + tx * HUSK_RIM.toward, y: body.y + ty * HUSK_RIM.toward, uv: f.uv, r: k * HUSK_RIM.warm[0], g: k * HUSK_RIM.warm[1], b: k * HUSK_RIM.warm[2] });
      }
    }
    if (!this.showDebris) return;
    const side = frames[Math.min(frames.length - 1, 2)]!;
    const [L, W] = vehicleSize(c.kind);
    // The pieces' UVs are cut once per side view (a new texture or bake gives a new one).
    if (c.debris?.src !== side.uv) c.debris = { src: side.uv, bits: debrisLayout(c.id, L, W).map((b) => ({ b, uv: new THREE.Vector4(side.uv.x + side.uv.z * b.u, side.uv.y + side.uv.w * b.v, side.uv.z * b.du, side.uv.w * b.dv) })) };
    const hx = Math.cos(c.dir), hy = Math.sin(c.dir);
    for (const { b, uv } of c.debris.bits) {
      const px = c.x + hx * b.along - hy * b.across, py = c.y + hy * b.along + hx * b.across;
      // The piece's own aspect, flattened: it lies on the scorch, half sunk into the ash.
      const h = ((b.size * b.dv * side.h) / Math.max(1e-6, b.du * side.w)) * 0.6;
      const ka = k2 * WRECK_DEBRIS.ash;
      this.cards.add(side.tex, { x: px, y: py, z: env.ground(px, py) - h * 0.25, w: b.size, h, uv, ax: 0.5, ay: 1, flip: b.flip, r: ka, g: ka, b: ka * 0.94 });
    }
  }

  /**
   * Smoke, flames, sparks and the fire light of damaged vehicles, on time (rates per second, so
   * frame rate does not change how much shows). The nearest FULL_FX_VEHICLES get the full effect,
   * the rest a quarter, so a pile-up stays cheap.
   */
  /**
   * What was drawn for a vehicle last frame, for the browser proof (scripts/state-flow.mjs): the art
   * source ("art" own frames, "model", or the burnt body's WreckSource), the frame index into the
   * frames drawn (-1 when none), the mirror flag, the heading and the stage. Reads state only.
   */
  debug(id: number): { source: string; frame: number; frames: number; flip: boolean; dir: number; stage: string } | null {
    const c = this.cars.get(id);
    if (!c) return null;
    // Which list the drawn card's frame came from: the burnt body's, else the vehicle's own.
    const uv = c.last?.card.uv;
    const inBurnt = uv && c.burnt?.frames ? c.burnt.frames.findIndex((f) => f.uv === uv) : -1;
    const inOwn = uv && c.frames ? c.frames.findIndex((f) => f.uv === uv) : -1;
    const source = inBurnt >= 0 ? c.burnt!.source : inOwn >= 0 ? "art" : "model";
    const frames = inBurnt >= 0 ? c.burnt!.frames!.length : inOwn >= 0 ? c.frames!.length : 0;
    return { source, frame: inBurnt >= 0 ? inBurnt : inOwn, frames, flip: c.last?.card.flip ?? false, dir: c.dir, stage: c.stage };
  }

  private emitFx(dt: number): void {
    if (!this.fxq.length) return;
    const env = this.env, fx = env.fx;
    const full = fullFxSet(this.fxq.map((q) => ({ id: q.c.id, d: q.d })));
    for (const { c, fx: s, inside } of this.fxq) {
      const k = full.has(c.id) ? 1 : 0.25;
      const [L, W] = vehicleSize(c.kind);
      const base = c.kind === "boat" ? env.stand(c.x, c.y) : env.ground(c.x, c.y);
      const hx = Math.cos(c.dir), hy = Math.sin(c.dir);
      const top = c.kind === "heavy" ? 1.3 : c.kind === "bike" ? 0.6 : 0.8;
      // The engine end is the front, where the smoke starts until the whole body burns.
      const ex = c.x + hx * L * 0.32, ey = c.y + hy * L * 0.32;
      const sm = emitOnTime(c.acc.smoke, s.smoke * k, dt);
      c.acc.smoke = sm.acc;
      const whole = s.charred;
      // By night the smoke is lifted off the dark ground, and lit warm from below over a fire (wreckPlan.nightSmoke).
      const smokeColor = nightSmoke(s.smokeColor, this.night, c.stage === "burning");
      for (let i = 0; i < sm.n; i++) {
        const t = whole ? this.rnd() - 0.5 : 0;
        fx.stagePuff(whole ? c.x + hx * L * t * 0.7 : ex, whole ? c.y + hy * L * t * 0.7 : ey, top * 0.8, s.smokeSize, s.smokeRise, s.smokeLife, smokeColor, s.smokeAlpha);
      }
      // Painted flames (`fx:fire`) stand on the body where the procedural ones would rise; a few
      // procedural ones stay on top as embers. Without the art the procedural flames are the fire.
      const painted = s.flames > 0 && !!fx.art?.has("fire");
      if (painted) {
        // Beyond the nearest few: fewer flames, never see-through ones (wreckPlan.farFlames).
        const plan = flamePlan(c.stage, stageDepth(c.stage, c.hpFrac), c.wreckAge, L, env.quality, c.id);
        for (const f of inside ? insideFlames(plan) : k === 1 ? plan : farFlames(plan)) {
          fx.art!.flame(c.x + hx * L * f.along - hy * W * f.side, c.y + hy * L * f.along + hx * W * f.side, base + top * (c.stage === "smoking" ? 0.75 : 0.35), f.h, f.phase);
        }
      }
      const fl = emitOnTime(c.acc.flame, s.flames * k * (painted ? 0.25 : 1) * (inside ? INSIDE_FX.flames : 1), dt);
      c.acc.flame = fl.acc;
      for (let i = 0; i < fl.n; i++) {
        // Inside, the flames rise from the bonnet ahead of the seat, never round the camera.
        const t = inside ? 0.3 + this.rnd() * 0.15 : whole ? this.rnd() - 0.5 : 0.1 + this.rnd() * 0.2;
        const w = (this.rnd() - 0.5) * W * (whole ? 0.6 : 0.3);
        fx.flame(c.x + hx * L * t * 0.8 - hy * w, c.y + hy * L * t * 0.8 + hx * w, top * (whole ? 0.45 : 0.7) + (painted ? top * 0.5 : 0), s.flameSize * (painted ? 0.4 : 1));
      }
      const sp = emitOnTime(c.acc.spark, s.sparks * k, dt);
      c.acc.spark = sp.acc;
      for (let i = 0; i < sp.n; i++) fx.sparks(ex, ey, top * 0.6, 0xffb050, 4, 3.5);
      // A burning body glows: a flickering halo over it, so the fire reads by day and from far off.
      if (s.flames >= 10 * (env.quality === "low" ? 0.5 : 1)) env.glows.add(c.x, base + top * 0.8, c.y, Math.max(L, W) * 1.5, 0xff7a28, (0.32 + 0.12 * Math.sin(this.time * 13 + c.phase * 7)) * k * (inside ? INSIDE_FX.glow : 1));
      // A smouldering husk glows faintly over its embers: lost in daylight, it keeps the husk in sight at night.
      const sg = c.stage === "wreck" ? smoulder(c.wreckAge).glow : 0;
      if (sg > 0) env.glows.add(c.x, base + top * 0.45, c.y, Math.max(L, W) * 0.85, 0xff6a24, sg * (0.85 + 0.15 * Math.sin(this.time * 3.1 + c.phase * 5)) * k);
      if (s.light > 0 && k === 1) env.lights.add({ x: c.x, y: c.y, h: base + 1.4, r: s.light, color: 0xff8a30, i: 1.6, prio: 6, flicker: 1 });
    }
  }

  private drop(c: Car): void {
    c.mesh?.removeFromParent();
    c.mat?.dispose();
  }

  clear(): void {
    for (const c of this.cars.values()) this.drop(c);
    this.cars.clear();
    this.ghosts.length = 0;
  }

  dispose(): void {
    this.clear();
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
    this.cards.dispose();
  }
}
