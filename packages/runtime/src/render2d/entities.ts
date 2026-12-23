/**
 * Entity drawing. One pooled view per sim entity: sprite frames keyed by
 * `EntityView.anim`, procedural motion wherever frames are missing (breathing,
 * walk bob and lean, squash and stretch, hurt flash, tell shiver, death pop,
 * spawn pop-in), weapon swings with trails, shadows, health bars, pickup bob
 * and sparkle, interact markers, projectiles, zones and telegraphs.
 */
import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { Flag, type Anim, type AnimName, type EntityView, type GameSpec } from "@gen/spec";
import type { Palette } from "@gen/design";
import { elementColor, hex, lighten, mix, mul } from "../assets/color";
import { flashMemo, flashStep, ghostLook as foeGhost, hitFlash, sizeK, tintedLuma } from "../assets/hitFlash";
import { tellWave } from "../assets/tellPulse";
import { spriteLuma } from "../assets/spriteLuma";
import { interactBubble } from "../ui/labels";
import { creatureArt, itemArt, objectArt, weaponArt } from "../assets/placeholders";
import { makeCanvas, poolCanvas } from "../assets/procedural";
import type { AssetLibrary, Visual, VisualFrame } from "../assets/library";
import type { BiomeLook } from "../assets/biomes";
import { T, type SharedTextures } from "./context";
import type { Fx } from "./fx";
import type { LightLayer } from "./lighting";
import type { Camera } from "./camera";
import type { SightLayer } from "./sight";
import type { TelegraphLayer } from "./telegraphs";
import { topLook, topLookInit } from "./open/flesh2d/look";
import { isStunned, itemIconRef, objectStandIn, walks } from "../assets/stateLook";
import { isJump, prevPose, ticksSince } from "../render3d/open/smooth";
import { GHOST_PLAIN, ghostStyle, type CoverBox } from "./cover";
import { drawnBody, mayCover, type DrawnBody } from "./drawn";

const ANIM_FRAMES: Record<Anim, AnimName[]> = {
  idle: ["idle"],
  move: ["walk", "idle"],
  jump: ["jump", "idle"],
  fall: ["jump", "idle"],
  dash: ["jump", "walk", "idle"],
  wall: ["jump", "idle"],
  climb: ["walk", "idle"],
  attack: ["attack", "idle"],
  cast: ["cast", "attack", "idle"],
  tell: ["tell", "attack", "idle"],
  hurt: ["hurt", "idle"],
  stun: ["hurt", "idle"],
  dead: ["dead", "hurt", "idle"],
  hidden: ["idle"],
  open: ["open", "idle"],
  closed: ["closed", "idle"],
  on: ["on", "idle"],
  off: ["off", "idle"],
  spawn: ["idle"],
};

/** Object types drawn stretched to their collider instead of at sprite height. */
const FIT_TYPES = /platform|push_block|crusher|laser_gate/;

const SIDE_ORDER: Record<string, number> = { zone: 0, object: 1, npc: 2, ped: 2, creature: 2, vehicle: 2, pickup: 3, enemy: 4, boss: 5, player: 6, projectile: 7 };

export interface EntityEnv {
  spec: GameSpec;
  lib: AssetLibrary;
  tex: SharedTextures;
  palette: Palette;
  look: BiomeLook;
  biome: string;
  view: "side" | "top";
  fx: Fx;
  lights: LightLayer;
  telegraphs: TelegraphLayer;
  sight: SightLayer;
  cam: Camera;
  quality: "low" | "high";
}

interface Swing {
  t: number;
  dur: number;
  kind: string;
  dir: number;
  side: number;
  combo: number;
  weapon: string;
  element: string;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

class EntityGfx {
  readonly root = new Container();
  readonly body = new Container();
  readonly sprite = new Sprite();
  readonly flash = new Sprite();
  readonly rim = new Sprite();
  readonly shadow: Sprite;
  readonly aura: Sprite;
  weapon: Sprite | null = null;
  slash: Sprite | null = null;
  bar: { bg: Sprite; fill: Sprite; lag: Sprite; c: Container } | null = null;
  marker: Sprite | null = null;
  /** Top view: a faint copy of the player drawn above walls and canopies, so it never vanishes behind them. */
  ghost: Sprite | null = null;
  weaponUp = false;
  ring: Sprite | null = null;
  fit: Graphics | null = null;
  visual: Visual | null = null;
  visualKey = "";
  // Interpolation.
  px = 0;
  py = 0;
  pz = 0;
  cx = 0;
  cy = 0;
  cz = 0;
  tick = -1;
  // Motion state.
  sq = 0;
  sqV = 0;
  walk = 0;
  spawnT = 0;
  dieT = -1;
  wasGrounded = true;
  lastAnim: Anim = "idle";
  lastVy = 0;
  swing: Swing | null = null;
  lagHp = 1;
  barAlpha = 0;
  recoil = 0;
  seen = true;
  phase: number;
  trailT = 0;
  recheck = 0;
  /** Seconds to the next stun star. */
  starT = 0;
  e: EntityView | null = null;
  /** Hurt flash memory (assets/hitFlash.ts): tells a new hit from the same one and keeps its peak. */
  memo = flashMemo();
  /** Mean luminance of the drawn frame with its tint, and the frame it was measured on. */
  luma = 0.5;
  lumaTex: Texture | null = null;
  lumaTint = -1;
  /** The body's sprite box over the view's area, from the last draw. */
  share = 0;

  constructor(readonly id: number, env: EntityEnv) {
    this.shadow = new Sprite(env.tex.shadow);
    this.shadow.anchor.set(0.5);
    this.aura = new Sprite(env.tex.glow);
    this.aura.anchor.set(0.5);
    this.aura.blendMode = "add";
    this.aura.visible = false;
    this.flash.blendMode = "add";
    this.flash.tint = 0xffffff;
    this.flash.alpha = 0;
    this.rim.visible = false;
    this.body.addChild(this.rim, this.sprite, this.flash);
    this.root.addChild(this.shadow, this.aura, this.body);
    this.phase = (id * 0.618) % 1 * 6.28;
  }
}

export class EntityLayer {
  /** Sorted world layer (entities; in top view also walls and mid decor). */
  readonly layer = new Container();
  /** Above lighting: bars, markers. */
  readonly overlay = new Container();
  private gfx = new Map<number, EntityGfx>();
  private time = 0;
  private markerTex: Texture;
  private playerId = -1;
  private readonly tl = topLookInit();
  /** Visible area in tiles; entities well outside it skip drawing. */
  view = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 };
  /**
   * Regional top view (render2d/cover.ts): how much of the player scenery hides this frame and how bright
   * that scenery is lit (0..1). Null keeps the ghost as it was (the open world's 2D layer does not set it).
   */
  ghostCover: { wall: number; faded: number; under: number } | null = null;

  constructor(private env: EntityEnv) {
    this.layer.sortableChildren = true;
    this.markerTex = env.lib.canvasTexture(`marker:${env.palette.accent}`, () => markerCanvas(hex(env.palette.accent)));
  }

  setEnv(env: EntityEnv): void {
    this.env = env;
    this.markerTex = env.lib.canvasTexture(`marker:${env.palette.accent}`, () => markerCanvas(hex(env.palette.accent)));
  }

  get(id: number): EntityGfx | undefined {
    return this.gfx.get(id);
  }

  /** Interpolated world position (tiles) of an entity, for the camera and lights. */
  pos(id: number, alpha: number): { x: number; y: number } | null {
    const g = this.gfx.get(id);
    if (!g) return null;
    return { x: g.px + (g.cx - g.px) * alpha, y: g.py + (g.cy - g.py) * alpha };
  }

  /* -------------------------------------------------------------- events */

  onAttack(id: number, weapon: string, kind: string, dir: number, combo: number): void {
    const g = this.gfx.get(id);
    if (!g) return;
    if (!/melee/.test(kind) && kind !== "swing" && kind !== "thrust" && kind !== "spin") {
      // Ranged and other attacks: a small recoil so firing has weight.
      g.recoil = 0.12;
      return;
    }
    const w = this.env.spec.weapons.find((x) => x.id === weapon);
    const spin = /spin/.test(kind), thrust = /thrust/.test(kind);
    g.swing = {
      t: 0,
      dur: spin ? 0.32 : thrust ? 0.16 : combo >= 2 ? 0.24 : 0.18,
      kind: spin ? "spin" : thrust ? "thrust" : "swing",
      dir,
      side: combo % 2 === 0 ? 1 : -1,
      combo,
      weapon,
      element: w?.element ?? "none",
    };
  }

  onLand(id: number): void {
    const g = this.gfx.get(id);
    if (g) {
      g.sq = -0.28;
      g.sqV = 0;
    }
  }

  onJump(id: number): void {
    const g = this.gfx.get(id);
    if (g) {
      g.sq = 0.22;
      g.sqV = 0;
    }
  }

  onDeath(id: number): void {
    const g = this.gfx.get(id);
    if (g && g.dieT < 0) g.dieT = 0;
  }

  onHit(target: number): void {
    const g = this.gfx.get(target);
    if (g) {
      g.sq = -0.12;
      g.barAlpha = 1;
    }
  }

  /* --------------------------------------------------------------- sync */

  sync(entities: readonly EntityView[], tick: number, alpha: number, dt: number, playerId: number): void {
    this.time += dt;
    this.playerId = playerId;
    for (const g of this.gfx.values()) g.seen = false;
    for (const e of entities) {
      // Open world: vehicles are drawn by render2d/open/vehicles.ts.
      if (e.kind === "vehicle") continue;
      let g = this.gfx.get(e.id);
      if (!g) {
        g = new EntityGfx(e.id, this.env);
        g.px = g.cx = e.x;
        g.py = g.cy = e.y;
        g.pz = g.cz = e.z;
        g.tick = tick;
        g.spawnT = e.kind === "projectile" || e.kind === "player" ? 1 : 0;
        g.wasGrounded = (e.flags & Flag.Grounded) !== 0;
        this.gfx.set(e.id, g);
        this.layer.addChild(g.root);
      }
      g.seen = true;
      g.e = e;
      if (tick !== g.tick) {
        // New sim tick: shift current to previous. Large jumps (teleports, respawns) snap.
        // From the pose one tick back, even when this frame ran several steps (render3d/open/smooth.ts).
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
      const v = this.view;
      const m = e.kind === "boss" ? 12 : 6;
      const vis = e.x > v.x0 - m && e.x < v.x1 + m && e.y > v.y0 - m && e.y < v.y1 + m;
      // The player in a vehicle is drawn as the vehicle.
      g.root.visible = vis && !(e.kind === "player" && e.flags & Flag.Driving);
      if (g.bar) g.bar.c.visible = vis && g.bar.c.visible;
      if (g.marker) g.marker.visible = vis && g.marker.visible;
      if (vis || e.telegraphs.length) this.draw(g, e, alpha, dt);
      else {
        // Keep interpolation and spawn state current while off screen.
        g.spawnT = 1;
      }
    }
    const pg = this.gfx.get(playerId);
    if (pg && pg.e && pg.seen && this.env.view === "top") this.drawGhost(pg, pg.root.visible ? this.occluder(pg) : null);
    // Entities that left the state: play out death or fade, then free.
    for (const [id, g] of this.gfx) {
      if (g.seen) continue;
      if (g.dieT < 0) g.dieT = g.e && (g.e.kind === "projectile" || g.e.kind === "pickup") ? 0.25 : 0;
      g.dieT += dt;
      this.drawDeath(g);
      if (g.dieT > 0.45) {
        this.free(g);
        this.gfx.delete(id);
      }
    }
  }

  private free(g: EntityGfx): void {
    g.root.destroy({ children: true });
    if (g.bar) g.bar.c.destroy({ children: true });
    if (g.marker) g.marker.destroy();
    if (g.ghost) g.ghost.destroy();
  }

  private visualFor(e: EntityView): Visual {
    const { lib, spec, palette, look, biome } = this.env;
    const accent = hex(palette.accent);
    const tint = hex(palette.near);
    const flying = (e.flags & Flag.Flying) !== 0;
    switch (e.kind) {
      case "player":
        return lib.visual("player", `ph:player:${spec.player.name}`, () => creatureArt("player", spec.player.name, { accent, tint }));
      case "enemy":
        return lib.visual(`enemy:${e.ref}`, `ph:enemy:${e.ref}:${flying}`, () => creatureArt("enemy", e.ref, { accent, tint, flying }));
      case "boss":
        return lib.visual(`boss:${e.ref}`, `ph:boss:${e.ref}`, () => creatureArt("boss", e.ref, { accent, tint, flying }));
      case "npc":
        return lib.visual(`npc:${e.ref}`, `ph:npc:${e.ref}`, () => creatureArt("npc", e.ref, { accent, tint }));
      case "ped":
        return lib.visual(`ped:${e.ref}`, `ph:ped:${e.ref}`, () => creatureArt("npc", e.ref, { accent, tint }));
      // V1 animals (G2): their own art when the library has it, else a creature placeholder, never the projectile orb.
      case "creature":
        return lib.visual(`creature:${e.ref}`, `ph:creature:${e.ref}`, () => creatureArt("enemy", e.ref, { accent, tint }));
      case "pickup": {
        // A block item shows its block's art and a gun its weapon, as the bag and hotbar do.
        const slots = itemIconRef(spec, e.ref).slots;
        const key = slots.find((k) => lib.has(k)) ?? slots[slots.length - 1]!;
        return lib.visual(key, `ph:item:${e.ref}`, () => itemArt(e.ref, accent));
      }
      case "object": {
        const type = this.objectType(e);
        const key = lib.has(`object:${e.ref}`) ? `object:${e.ref}` : `objtype:${type}:${biome}`;
        return lib.visual(key, `ph:obj:${type}:${biome}`, () => objectArt(type, look, accent));
      }
      default:
        return lib.visual(`proj:${e.ref}`, `ph:none`, () => itemArt("orb", accent));
    }
  }

  private objectType(e: EntityView): string {
    const o = this.env.spec.objects.find((x) => x.id === e.ref);
    return o?.type ?? (e.variant && !e.variant.includes(":") ? e.variant : e.ref);
  }

  private frameFor(g: EntityGfx, e: EntityView, v: Visual): { f: VisualFrame; procedural: boolean } {
    const names = ANIM_FRAMES[e.anim] ?? ["idle"];
    for (let i = 0; i < names.length; i++) {
      const list = v.frames[names[i]!];
      if (!list || !list.length) continue;
      let idx = 0;
      if (names[i] === "walk") idx = Math.floor(g.walk) % list.length;
      else if (list.length > 1) idx = Math.floor((e.animT / 60) * 8) % list.length;
      // The first choice being present means the frames carry the pose.
      return { f: list[idx]!, procedural: i > 0 || names[i] === "idle" };
    }
    return { f: { tex: v.texture, ax: 0.5, ay: 1 }, procedural: true };
  }

  private draw(g: EntityGfx, e: EntityView, alpha: number, dt: number): void {
    const env = this.env;
    const top = env.view === "top";
    const x = g.px + (g.cx - g.px) * alpha;
    const y = g.py + (g.cy - g.py) * alpha;
    // Open worlds: roofs are flat in top view, so a raised body gets a small lift instead of its height; sneaking dims it.
    const tl = topLook(top ? e.flags : 0, g.pz + (g.cz - g.pz) * alpha, this.tl);
    const z = tl.z;
    g.root.position.set(x * T, y * T);
    g.root.zIndex = top ? (y + tl.sort) * T + (e.kind === "projectile" ? 4 : e.kind === "zone" ? -T * 2 : 0) : SIDE_ORDER[e.kind]! * 1000;

    if (e.kind === "projectile") return this.drawProjectile(g, e, x, y, z, dt);
    if (e.kind === "zone") return this.drawZone(g, e, x, y);

    const key = e.kind + ":" + e.ref;
    // A placeholder is re-checked a few times a second in case its texture has since loaded.
    g.recheck -= dt;
    if (!g.visual || g.visualKey !== key || (g.visual.placeholder && g.recheck <= 0)) {
      g.visual = this.visualFor(e);
      g.visualKey = key;
      g.recheck = 0.25;
    }
    const v = g.visual;
    const { f, procedural } = this.frameFor(g, e, v);
    if (g.sprite.texture !== f.tex) {
      g.sprite.texture = f.tex;
      g.flash.texture = f.tex;
    }
    g.sprite.anchor.set(f.ax, f.ay);
    g.flash.anchor.set(f.ax, f.ay);

    // Size: the visual's intended height times slot and entity scale.
    let sx: number, sy: number;
    const objType = e.kind === "object" ? this.objectType(e) : "";
    if (objType && FIT_TYPES.test(objType)) {
      sx = (e.w * T) / f.tex.width;
      sy = (e.h * T) / f.tex.height;
    } else {
      const h = v.tiles * v.scale * (e.scale || 1) * T;
      sx = sy = h / f.tex.height;
    }
    const flip = v.facing === "right" ? (e.facing < 0 ? -1 : 1) : 1;

    // Procedural motion.
    const speed = Math.hypot(e.vx, top ? e.vy : 0);
    const grounded = (e.flags & Flag.Grounded) !== 0 || top;
    if (!top && grounded && !g.wasGrounded && g.lastVy > 4) {
      g.sq = -Math.min(0.32, 0.12 + g.lastVy * 0.012);
      g.sqV = 0;
    }
    g.wasGrounded = grounded;
    g.lastVy = e.vy;
    // Damped spring back to neutral, sub-stepped so long frames cannot blow it up.
    const k = 220, d = 2 * Math.sqrt(k) * 0.55;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      g.sqV += (-k * g.sq - d * g.sqV) * h;
      g.sq += g.sqV * h;
    }
    g.sq = Math.max(-0.45, Math.min(0.45, g.sq));
    let stretch = g.sq + tl.squash;
    let lean = 0, bob = 0, offX = 0;
    const creature = e.kind === "player" || e.kind === "enemy" || e.kind === "boss" || e.kind === "npc";
    // Animals and passers-by walk with the same cycle (their walk frames advance with it).
    const walker = walks(e.kind);
    if (walker) {
      if (e.anim === "move" || e.anim === "climb") {
        g.walk += dt * Math.max(2, speed * 1.4);
        bob = -Math.abs(Math.sin(g.walk * Math.PI)) * (procedural ? 0.1 : 0.035);
        lean = (procedural ? 0.09 : 0.04) * Math.min(1, speed / 7) * (e.vx >= 0 ? 1 : -1);
        if (procedural) stretch += Math.sin(g.walk * Math.PI * 2) * 0.03;
      } else if (e.anim === "idle" || e.anim === "spawn") {
        stretch += Math.sin(this.time * 2.6 + g.phase) * 0.028;
      } else if (e.anim === "jump") {
        if (procedural || e.vy < -3) stretch += Math.min(0.16, Math.max(0, -e.vy) * 0.012);
        lean = Math.max(-0.12, Math.min(0.12, e.vx * 0.012));
      } else if (e.anim === "fall") {
        stretch += Math.min(0.1, Math.max(0, e.vy) * 0.006);
      } else if (e.anim === "dash") {
        stretch -= 0.18;
        lean = 0.2 * (e.facing < 0 ? -1 : 1);
        g.trailT -= dt;
        if (g.trailT <= 0) {
          g.trailT = 0.03;
          this.ghost(g, x, y);
        }
      } else if (e.anim === "attack" || e.anim === "cast") {
        const t = Math.min(1, e.animT / 10);
        if (procedural) {
          offX = Math.sin(t * Math.PI) * 0.16 * (e.facing < 0 ? -1 : 1);
          stretch -= Math.sin(t * Math.PI) * 0.08;
        }
      } else if (e.anim === "tell") {
        // Shiver and swell: the enemy is about to do something.
        offX = Math.sin(this.time * 60) * 0.035;
        stretch += 0.05 + Math.sin(this.time * 18) * 0.03;
      } else if (e.anim === "hurt") {
        lean = -0.15 * (e.facing < 0 ? -1 : 1);
      } else if (e.anim === "wall") {
        stretch += 0.06;
      }
    }
    // Stunned (a foe's stun anim, or the player's Stunned flag): the body wobbles under circling stars.
    const stunned = walker && isStunned(e);
    if (stunned) lean = Math.sin(this.time * 9) * 0.14;
    // An object state the art has no frame for gets a drawn stand-in (a chest lit inside, a door ajar).
    const so = objType ? objectStandIn(objType, e.anim, (n) => !!v.frames[n]?.length) : null;
    if (so) offX += so.shiftX * ((f.tex.width * sx) / T);
    if (g.recoil > 0) {
      offX -= g.recoil * (e.facing < 0 ? -1 : 1);
      g.recoil = Math.max(0, g.recoil - dt * 0.8);
    }
    if (e.kind === "pickup") {
      bob = -0.18 - Math.sin(this.time * 3 + g.phase) * 0.1;
      lean = Math.sin(this.time * 2 + g.phase) * 0.08;
      if (Math.sin(this.time * 2.3 + g.phase * 5) > 0.985 && env.quality === "high") env.fx.stars(x + (Math.random() - 0.5) * 0.4, y - 0.5, hex(env.palette.accent), 1, 0.3, 0.5);
    }
    if (objType === "saw") lean = this.time * 8;

    // Spawn pop-in with overshoot.
    let pop = 1;
    if (g.spawnT < 1) {
      g.spawnT = Math.min(1, g.spawnT + dt / 0.32);
      const t = g.spawnT;
      pop = t < 0.7 ? easeOut(t / 0.7) * 1.15 : 1.15 - ((t - 0.7) / 0.3) * 0.15;
    }

    const sxF = sx * (1 - stretch * 0.6) * pop * tl.scale;
    const syF = sy * (1 + stretch) * pop * tl.scale;
    g.body.scale.set((flip * sxF * (so?.narrow ?? 1)) / sx, (syF * (so?.squashY ?? 1)) / sy);
    g.sprite.scale.set(sx, sy);
    g.flash.scale.set(sx, sy);
    g.body.rotation = lean;
    g.body.position.set(offX * T, (bob - z) * T);

    // Shadow: always in top view; side view only for grounded creatures.
    const hTiles = (f.tex.height * sy) / T;
    if (top || (grounded && creature)) {
      g.shadow.visible = true;
      const lift = Math.min(1, z / 3);
      const w = Math.max(0.5, (f.tex.width * Math.abs(sx)) / T) * (top ? 0.7 : 0.6) * (1 - lift * 0.4);
      g.shadow.scale.set((w * T) / 128, (w * T * (top ? 0.45 : 0.3)) / 64);
      g.shadow.alpha = (e.kind === "pickup" ? 0.5 : 0.75) * (1 - lift * 0.5) * tl.shadowAlpha;
      g.shadow.position.set(tl.shadowDx * T, top ? tl.shadowDy * T : 2);
    } else g.shadow.visible = false;

    // Tints and flashes.
    let tint = v.tint;
    if (e.flags & Flag.Burning) tint = mix(tint, 0xff8a4a, 0.35);
    if (e.flags & Flag.Chilled) tint = mix(tint, 0x9fdcff, 0.45);
    if (e.flags & Flag.Poisoned) tint = mix(tint, 0xaaff6a, 0.35);
    if (e.flags & Flag.Enraged) tint = mix(tint, 0xff5a4a, 0.2 + 0.15 * Math.sin(this.time * 10));
    if (e.anim === "tell") tint = mix(tint, hex(env.palette.accent), 0.25 + 0.2 * tellWave(this.time));
    if (so && so.dim < 1) tint = mix(tint, 0x000000, 1 - so.dim);
    g.sprite.tint = tint;
    // Hurt flash (assets/hitFlash.ts, #142): capped and shortened for a body that fills much of
    // the screen (then an outline flash carries the hit), warm instead of white on pale art, and
    // not re-armed to full by hits inside the refractory time.
    const wTiles = (f.tex.width * Math.abs(sx) * tl.scale) / T;
    const share = (wTiles * ((f.tex.height * sy * tl.scale) / T)) / Math.max(1, env.cam.viewW * env.cam.viewH);
    g.share = share;
    const luma = this.lumaOf(g, f.tex, tint);
    const hf = hitFlash({ share, luma, ...flashStep(g.memo, e.hurtT, this.time, share) });
    let fl = hf.strength;
    let flashTint = hf.mode === "tint" ? mul(hf.color, tint) : 0xffffff;
    let flashAdd = hf.mode === "add";
    const lit = so ? so.lit : 0;
    const tellFl = e.anim === "tell" ? 0.18 + 0.18 * tellWave(this.time) : 0;
    if (Math.max(lit, tellFl) > fl) {
      fl = Math.max(lit, tellFl) * 0.9;
      flashTint = 0xffffff;
      flashAdd = true;
    }
    g.flash.tint = flashTint;
    g.flash.blendMode = flashAdd ? "add" : "normal";
    g.flash.alpha = fl;
    g.flash.visible = fl > 0.01;
    let a = 1;
    if (e.kind === "player" && e.flags & Flag.Invulnerable && e.hurtT >= 0 && e.hurtT < 60) a = Math.floor(this.time * 20) % 2 ? 0.35 : 1;
    if (e.anim === "hidden" || (e.flags & Flag.Hidden && e.kind !== "player")) a = 0;
    else if (e.flags & Flag.Hidden) a = 0.45;
    if (e.anim === "dead") a *= Math.max(0, 1 - e.animT / 30);
    g.body.alpha = a * tl.alpha;
    // Rim: a slightly larger copy behind the sprite outlines creatures against busy painted scenery.
    // Hostiles get a dark red edge, the player a warm light one; one extra batched sprite each.
    if (creature) {
      g.rim.visible = true;
      if (g.rim.texture !== f.tex) g.rim.texture = f.tex;
      g.rim.anchor.set(0.5);
      // A large body's hit shows as an outline flash: the rim grows to a visible edge in the flash colour.
      const grow = 1 + 0.09 / Math.max(0.6, hTiles) + 0.035 * hf.rim;
      g.rim.scale.set(sx * grow, sy * (1 + (grow - 1) * 0.7));
      g.rim.position.set((0.5 - f.ax) * f.tex.width * sx, (0.5 - f.ay) * f.tex.height * sy);
      const hostile = (e.flags & Flag.Hostile) !== 0;
      // In dark scenes a dark edge disappears, so hostiles get a dim red glow instead.
      const dim = env.lights.preset.level < 0.6;
      g.rim.tint = e.kind === "player" ? 0xfff2d8 : hostile ? (dim ? 0xff5a48 : 0x3a0a14) : 0x1a1424;
      const sil = env.lights.silhouette;
      g.rim.alpha = e.kind === "player" ? (sil ? 1 : 0.55) : hostile ? (dim ? (sil ? 0.75 : 0.4) : 0.7) : 0.4;
      if (sil && e.kind === "player") g.rim.tint = hex(env.palette.key);
      g.rim.blendMode = e.kind === "player" || (hostile && dim) ? "add" : "normal";
      if (hf.rim > 0.05) {
        g.rim.tint = hf.mode === "tint" ? hf.color : 0xffffff;
        g.rim.alpha = Math.max(g.rim.alpha, hf.rim);
        g.rim.blendMode = "normal";
      }
    } else g.rim.visible = false;

    // Aura: elites glow, the player gets a faint backlight in dark scenes so it stays the clearest thing.
    const darkScene = env.lights.preset.level < 0.6;
    if (so && so.glow > 0) {
      g.aura.visible = true;
      g.aura.tint = so.glowWarm ? 0xffd070 : hex(env.palette.key);
      g.aura.scale.set((Math.max(0.8, hTiles) * 0.9 * T) / 64);
      g.aura.position.set(0, (bob - z - hTiles * so.glowAt) * T);
      g.aura.alpha = so.glow * (0.85 + 0.15 * Math.sin(this.time * 3 + g.phase));
    } else if (e.flags & Flag.Elite || (e.kind === "player" && darkScene) || e.kind === "pickup" || (e.flags & Flag.Shielded)) {
      g.aura.visible = true;
      const col = e.flags & Flag.Shielded ? 0x9fdcff : e.kind === "player" ? hex(env.palette.key) : hex(env.palette.accent);
      g.aura.tint = col;
      const r = e.kind === "pickup" ? 0.9 : hTiles * 0.9;
      g.aura.scale.set((r * T) / 64);
      g.aura.position.set(0, (bob - z - (e.kind === "pickup" ? 0.3 : hTiles * 0.5)) * T);
      g.aura.alpha = e.kind === "player" ? 0.22 : e.kind === "pickup" ? 0.35 + 0.15 * Math.sin(this.time * 3 + g.phase) : 0.4;
    } else g.aura.visible = false;

    // Status particles.
    if (env.quality === "high" && creature && a > 0) {
      if (e.flags & Flag.Burning && Math.random() < 0.4) env.fx.flame(x, y - hTiles * 0.5, 0.25);
      if (e.flags & Flag.Poisoned && Math.random() < 0.15) env.fx.trail(x + (Math.random() - 0.5) * 0.5, y - hTiles * 0.6, 0x9dff4a, 0.18, 0.5, false);
    }
    if (stunned && a > 0) {
      g.starT -= dt;
      if (g.starT <= 0) {
        g.starT = 0.3;
        env.fx.stars(x, y - z - hTiles - 0.1, 0xffe27a, 2, 0.35, 0.4);
      }
    }
    if (objType && e.anim === "on" && /torch|campfire|checkpoint|flame_jet/.test(objType) && Math.random() < 0.6) {
      env.fx.flame(x, y - hTiles * (objType === "campfire" ? 0.25 : 0.85), 0.32, objType === "flame_jet" ? -3 : -1);
    }

    // Lights from the entity.
    if (e.light > 0) env.lights.add(env.cam, x, y - hTiles * 0.6, e.light, e.kind === "player" ? 0xffe2b0 : hex(env.palette.key), 1, objType ? 1 : 0);
    else if (objType && e.anim === "on" && /torch|campfire|checkpoint/.test(objType)) env.lights.add(env.cam, x, y - hTiles * 0.7, 5, 0xffb060, 1, 1);
    else if (e.kind === "pickup") env.lights.add(env.cam, x, y - 0.4, 1.6, hex(env.palette.accent), 0.7, 0, 0.6);
    // In dark scenes every creature carries a faint light of its own so it always reads.
    if (creature && e.kind !== "player" && env.lights.preset.level < 0.7) env.lights.add(env.cam, x, y - hTiles * 0.5, Math.max(1.6, hTiles * 1.1), e.flags & Flag.Hostile ? 0xffd0c0 : 0xffffff, 0.5, 0, 0);

    this.drawSwing(g, hTiles, dt);
    if (e.kind === "player" && env.view === "top") {
      // The see-through copy is drawn after every body is placed (sync), so it knows what covers the player.
      // A soft ring at the feet marks the player among busy painted scenery.
      if (!g.ring) {
        g.ring = new Sprite(env.tex.particle.ring);
        g.ring.anchor.set(0.5);
        g.root.addChildAt(g.ring, 1);
      }
      const rw = Math.max(0.9, (f.tex.width * Math.abs(sx)) / T) * 0.95;
      g.ring.scale.set((rw * T) / 64, (rw * T * 0.42) / 64);
      g.ring.tint = lighten(hex(env.palette.key), 0.3);
      g.ring.alpha = 0.32 + 0.08 * Math.sin(this.time * 3);
    }
    this.drawBar(g, e, x, y, hTiles, dt);
    this.drawMarker(g, e, x, y, hTiles);
    if (e.sight && e.anim !== "dead" && a > 0) env.sight.draw(e.sight, x, env.view === "side" ? y - e.h / 2 : y);
    for (const tg of e.telegraphs) env.telegraphs.draw(tg);
  }

  private ghost(g: EntityGfx, x: number, y: number): void {
    const o = this.env.fx;
    o.trail(x, y - 0.7, mix(hex(this.env.palette.key), 0xffffff, 0.5), 0.9, 0.18, true);
  }

  private drawSwing(g: EntityGfx, hTiles: number, dt: number): void {
    const s = g.swing;
    if (!s) {
      if (g.weapon) g.weapon.visible = false;
      if (g.slash) g.slash.visible = false;
      return;
    }
    s.t += dt;
    const k = Math.min(1, s.t / s.dur);
    const env = this.env;
    if (!g.weapon) {
      const v = env.lib.visual(`weapon:${s.weapon}`, `ph:weapon:${s.weapon}`, () => weaponArt(s.weapon, hex(env.palette.accent)));
      const f = v.frames.idle?.[0];
      g.weapon = new Sprite(f?.tex ?? v.texture);
      g.weaponUp = !!v.roles?.includes("vertical");
      g.weapon.anchor.set(f?.ax ?? 0.1, f?.ay ?? 0.5);
      g.slash = new Sprite(env.tex.particle.slash);
      g.slash.anchor.set(0.5);
      g.slash.blendMode = "add";
      g.root.addChild(g.slash, g.weapon);
    }
    const w = g.weapon, sl = g.slash!;
    const hasAttackFrames = !!g.visual?.frames.attack;
    w.visible = !hasAttackFrames;
    sl.visible = true;
    const reach = (this.env.spec.weapons.find((q) => q.id === s.weapon)?.range ?? 3) * 0.25 + 0.8;
    const cy = -hTiles * 0.45 * T;
    const wl = reach * 0.85 * T;
    // Library weapons are drawn pointing up ("vertical") or right; the blade length follows that axis.
    w.scale.set(wl / (g.weaponUp ? w.texture.height : w.texture.width));
    let ang = s.dir;
    let ext = 0.15;
    if (s.kind === "swing") {
      const arc = s.combo >= 2 ? 2.6 : 2.1;
      ang = s.dir + s.side * (-arc / 2 + arc * easeOut(k));
    } else if (s.kind === "spin") ang = s.dir + Math.PI * 2 * easeOut(k);
    else ext = 0.1 + Math.sin(k * Math.PI) * 0.45;
    w.rotation = ang + (g.weaponUp ? Math.PI / 2 : 0);
    w.position.set(Math.cos(ang) * ext * T, cy + Math.sin(ang) * ext * T);
    // Trail: a crescent that sweeps with the blade and fades.
    const col = s.element !== "none" ? elementColor(s.element) : 0xffffff;
    sl.tint = col;
    sl.rotation = s.kind === "thrust" ? s.dir : ang - s.side * 0.5;
    sl.scale.set((reach * 1.25 * T) / 64, ((s.kind === "thrust" ? 0.5 : 1) * reach * 1.25 * T * (s.kind === "swing" ? s.side : 1)) / 64);
    sl.position.set(Math.cos(s.dir) * 0.15 * T, cy);
    sl.alpha = (1 - k) * 0.85;
    if (k >= 1) {
      g.swing = null;
      w.visible = false;
      sl.visible = false;
    }
  }

  private drawBar(g: EntityGfx, e: EntityView, x: number, y: number, hTiles: number, dt: number): void {
    const show = (e.kind === "enemy") && e.maxHp > 0 && e.hp < e.maxHp && e.hp > 0;
    const recent = e.hurtT >= 0 && e.hurtT < 150;
    const want = show && recent ? 1 : 0;
    g.barAlpha += (want - g.barAlpha) * Math.min(1, dt * (want ? 12 : 2));
    if (g.barAlpha < 0.02) {
      if (g.bar) g.bar.c.visible = false;
      return;
    }
    if (!g.bar) {
      const c = new Container();
      const mk = (tint: number) => {
        const s = new Sprite(this.env.tex.white);
        s.tint = tint;
        c.addChild(s);
        return s;
      };
      g.bar = { c, bg: mk(0x140c12), lag: mk(0xffffff), fill: mk(0x6ae06a) };
      this.overlay.addChild(c);
    }
    const b = g.bar;
    b.c.visible = true;
    b.c.alpha = g.barAlpha;
    const frac = Math.max(0, e.hp / e.maxHp);
    g.lagHp += (frac - g.lagHp) * Math.min(1, dt * 3);
    if (g.lagHp < frac) g.lagHp = frac;
    const W = 0.9 * T, H = 0.11 * T;
    const bx = x * T - W / 2, by = (y - hTiles - 0.32) * T;
    b.bg.position.set(bx - 3, by - 3);
    b.bg.width = W + 6;
    b.bg.height = H + 6;
    b.lag.position.set(bx, by);
    b.lag.width = W * g.lagHp;
    b.lag.height = H;
    b.fill.position.set(bx, by);
    b.fill.width = W * frac;
    b.fill.height = H;
    b.fill.tint = frac > 0.5 ? mix(0xf2d34a, 0x6ae06a, (frac - 0.5) * 2) : mix(0xe2483a, 0xf2d34a, frac * 2);
  }

  /** Mean luminance of a body's frame with its tint, measured when the frame or tint changes. */
  private lumaOf(g: EntityGfx, tex: Texture, tint: number): number {
    if (g.lumaTex !== tex || g.lumaTint !== tint) {
      const m = spriteLuma(tex.source?.resource, tex.frame);
      if (m === null) return g.luma;
      g.luma = tintedLuma(m, tint);
      g.lumaTex = tex;
      g.lumaTint = tint;
    }
    return g.luma;
  }

  /**
   * #142: the luminance of the largest foe drawn in front of the player that covers it (top view:
   * a body further down the screen is in front), or null when nothing does. A boss twice the
   * player's height standing just below it hides it; the ghost then shows through with contrast.
   */
  private occluder(pg: EntityGfx): number | null {
    const pb = pg.body.getBounds();
    if (pb.width <= 0) return null;
    let best: EntityGfx | null = null, area = 0;
    const p = drawnOf(pg);
    for (const g of this.gfx.values()) {
      if (g === pg || !mayCover(drawnOf(g), p)) continue;
      const b = g.body.getBounds();
      const ix = Math.min(b.maxX, pb.maxX) - Math.max(b.minX, pb.minX), iy = Math.min(b.maxY, pb.maxY) - Math.max(b.minY, pb.minY);
      // Covers at least a third of the player's box.
      if (ix <= 0 || iy <= 0 || ix * iy < pb.width * pb.height * 0.33) continue;
      if (b.width * b.height > area) (best = g), (area = b.width * b.height);
    }
    return best ? best.luma : null;
  }

  /** The luminance of the foe covering the player this frame (occluder), or null: read by ghostLook. */
  private ghostFoe: number | null = null;

  private drawGhost(g: EntityGfx, occluderLuma: number | null = null): void {
    if (!g.ghost) {
      g.ghost = new Sprite(g.sprite.texture);
      this.overlay.addChildAt(g.ghost, 0);
    }
    const s = g.ghost;
    s.texture = g.sprite.texture;
    s.anchor.copyFrom(g.sprite.anchor);
    s.position.set(g.root.x + g.body.x, g.root.y + g.body.y);
    s.scale.set(g.body.scale.x * g.sprite.scale.x, g.body.scale.y * g.sprite.scale.y);
    s.rotation = g.body.rotation;
    this.ghostFoe = occluderLuma;
    s.visible = g.root.visible;
    this.ghostLook(g);
  }

  private ghostLook(g: EntityGfx): void {
    const s = g.ghost;
    if (!s) return;
    // #142 first: under a foe drawn in front (a boss), a stronger copy in the colour that contrasts with that body.
    if (this.ghostFoe !== null) {
      const look = foeGhost(this.ghostFoe);
      s.tint = look.tint;
      s.alpha = look.alpha * g.body.alpha;
      s.visible = g.root.visible;
      return;
    }
    const gc = this.ghostCover;
    if (!gc) {
      s.tint = GHOST_PLAIN.tint;
      // Drawn over itself it changes nothing visible; behind a wall or canopy it shows a soft figure.
      s.alpha = GHOST_PLAIN.alpha * g.body.alpha;
      return;
    }
    // Regional top view: the scenery over the player is already faded (cover.ts). The ghost is always drawn, as
    // before (it is what shows a hero standing behind a boss or a tall object); behind faded scenery it takes an
    // ink that contrasts with what covers them (cover.ts `ghostStyle`).
    const look = ghostStyle(gc.wall, gc.faded, gc.under);
    s.tint = look.tint;
    s.alpha = look.alpha * g.body.alpha;
    s.visible = g.root.visible;
  }

  /** Set this frame's cover of the player (after the cover pass, which runs after `sync`) and restyle the ghost. */
  setGhostCover(c: { wall: number; faded: number; under: number } | null): void {
    this.ghostCover = c;
    const g = this.gfx.get(this.playerId);
    if (g) this.ghostLook(g);
  }

  /** The drawn box of an entity's body sprite in tiles, with its sort line (render2d/cover.ts). */
  private boxOf(g: EntityGfx, out: CoverBox): CoverBox {
    const t = g.sprite.texture;
    const w = t.width * Math.abs(g.sprite.scale.x * g.body.scale.x), h = t.height * Math.abs(g.sprite.scale.y * g.body.scale.y);
    const x = g.root.x + g.body.x, y = g.root.y + g.body.y;
    out.x0 = (x - w * g.sprite.anchor.x) / T;
    out.x1 = out.x0 + w / T;
    out.y0 = (y - h * g.sprite.anchor.y) / T;
    out.y1 = out.y0 + h / T;
    out.foot = g.root.zIndex / T;
    return out;
  }

  /**
   * Who scenery must not hide, as drawn boxes: the player first, then threats on screen (enemies,
   * bosses), then people a marker points at (an interact marker, or `marked`, the guide's target).
   */
  coverSubjects(marked: number | undefined, out: CoverBox[] = []): CoverBox[] {
    out.length = 0;
    const v = this.view;
    const pg = this.gfx.get(this.playerId);
    if (pg?.e && pg.root.visible) out.push(this.boxOf(pg, { x0: 0, y0: 0, x1: 0, y1: 0, foot: 0 }));
    else return out;
    for (const g of this.gfx.values()) {
      const e = g.e;
      if (!e || g === pg || !g.seen || !g.root.visible) continue;
      // A foe that is not drawn (a hidden ambusher: `apply` gives it alpha 0; a dying one) is no subject: fading the bush in front of it would give it away.
      if (!drawnBody(e, g.dieT, g.body.alpha)) continue;
      const threat = e.kind === "boss" || (e.kind === "enemy" && (e.flags & Flag.Hostile) !== 0);
      const markedOne = e.id === marked || (!!g.marker?.visible && (e.kind === "npc" || e.kind === "ped"));
      if (!threat && !markedOne) continue;
      // In the player's view only (this.view carries a margin; strip it back to the screen).
      if (e.x < v.x0 + 2 || e.x > v.x1 - 2 || e.y < v.y0 + 2 || e.y > v.y1 - 4) continue;
      out.push(this.boxOf(g, { x0: 0, y0: 0, x1: 0, y1: 0, foot: 0 }));
    }
    return out;
  }

  /** World y (tiles) of the top of what is drawn for an entity: its sprite, or its interact marker above it. */
  drawnTop(id: number): number | null {
    const g = this.gfx.get(id);
    if (!g?.e || !g.root.visible) return null;
    const t = g.sprite.texture;
    let top = (g.root.y + g.body.y - t.height * Math.abs(g.sprite.scale.y * g.body.scale.y) * g.sprite.anchor.y) / T;
    // The marker's resting top (its highest bounce), so a pin placed above it does not jitter with it.
    if (g.marker?.visible) top -= 0.25 + 0.18 + (g.marker.texture.height * g.marker.scale.y) / T;
    return top;
  }

  private drawMarker(g: EntityGfx, e: EntityView, x: number, y: number, hTiles: number): void {
    const on = interactBubble(e, this.env.spec);
    if (!on) {
      if (g.marker) g.marker.visible = false;
      return;
    }
    if (!g.marker) {
      g.marker = new Sprite(this.markerTex);
      g.marker.anchor.set(0.5, 1);
      this.overlay.addChild(g.marker);
    }
    const m = g.marker;
    m.visible = true;
    const bounce = Math.abs(Math.sin(this.time * 3.2)) * 0.18;
    // Above the drawn top of the body (its anchor, lift, bob and squash included), clear by a margin.
    const top = y + g.body.y / T - hTiles * g.sprite.anchor.y * Math.abs(g.body.scale.y);
    m.position.set(x * T, (top - 0.25 - bounce) * T);
    m.scale.set((0.55 * T) / 64);
  }

  private drawProjectile(g: EntityGfx, e: EntityView, x: number, y: number, z: number, dt: number): void {
    const env = this.env;
    const col = elementColor(e.variant, hex(env.palette.accent));
    const hostile = (e.flags & Flag.Hostile) !== 0;
    // Hostile shots lean toward the accent so they read as danger.
    const c = hostile ? mix(col, hex(env.palette.accent), 0.35) : col;
    const size = Math.max(0.3, Math.max(e.w, e.h)) * (e.scale || 1);
    if (!g.visual) {
      g.visual = env.lib.has(`proj:${e.ref}`) ? env.lib.visual(`proj:${e.ref}`, "ph:proj", () => itemArt("orb", c)) : null;
      g.visualKey = "proj";
      if (!g.visual || g.visual.placeholder) {
        g.sprite.texture = env.tex.particle.spark;
        g.sprite.anchor.set(0.6, 0.5);
        g.sprite.blendMode = "add";
      }
    }
    const real = g.visual && !g.visual.placeholder;
    if (real) {
      const f = g.visual!.frames.idle?.[0];
      if (f && g.sprite.texture !== f.tex) {
        g.sprite.texture = f.tex;
        g.sprite.anchor.set(0.5);
      }
      const k = (size * 1.3 * T) / g.sprite.texture.height;
      g.sprite.scale.set(k);
      g.sprite.rotation = e.dir;
      g.sprite.tint = 0xffffff;
    } else {
      const sp = Math.hypot(e.vx, e.vy);
      g.sprite.scale.set((size * T * (1.6 + Math.min(2, sp * 0.06))) / 64, (size * T * 1.1) / 64);
      g.sprite.rotation = Math.atan2(e.vy, e.vx) || e.dir;
      g.sprite.tint = lighten(c, 0.5);
    }
    g.flash.visible = false;
    g.body.position.set(0, -z * T - (env.view === "side" ? 0 : 0.5 * T));
    g.body.scale.set(1);
    g.body.rotation = 0;
    g.aura.visible = true;
    g.aura.tint = c;
    g.aura.alpha = 0.85;
    g.aura.scale.set((size * 2.4 * T) / 128);
    g.aura.position.copyFrom(g.body.position);
    if (env.view === "top") {
      g.shadow.visible = true;
      g.shadow.scale.set((size * T) / 128, (size * T * 0.4) / 64);
      g.shadow.alpha = 0.4;
    } else g.shadow.visible = false;
    g.trailT -= dt;
    if (g.trailT <= 0) {
      g.trailT = env.quality === "high" ? 0.016 : 0.05;
      env.fx.trail(x, y - z - (env.view === "side" ? 0 : 0.5), c, size * 0.9, 0.22, true);
    }
    env.lights.add(env.cam, x, y - z, 2.2 * size + 1, c, 0.9, 0, 0.8);
    for (const tg of e.telegraphs) env.telegraphs.draw(tg);
  }

  private drawZone(g: EntityGfx, e: EntityView, x: number, y: number): void {
    const env = this.env;
    const col = elementColor(e.variant, hex(env.palette.accent));
    const side = env.view === "side";
    if (!g.fit) {
      g.fit = new Graphics();
      g.root.addChild(g.fit);
      g.sprite.texture = env.lib.canvasTexture("pool", poolCanvas);
      g.sprite.anchor.set(0.5);
      g.flash.visible = false;
      g.shadow.visible = false;
    }
    const gr = g.fit;
    gr.clear();
    const rw = Math.max(0.5, e.w / 2) * T, rh = Math.max(0.5, e.h / 2) * T * (side ? 0.28 : 0.8);
    const t = this.time;
    g.body.scale.set(1);
    g.body.rotation = 0;
    g.body.position.set(0, side ? -rh * 0.3 : 0);
    if (/explo|blast|shock/.test(e.variant)) {
      g.sprite.visible = false;
      const k = Math.min(1, e.animT / 20);
      gr.circle(0, -rh * 0.3, rw * (0.4 + k * 0.7)).stroke({ width: 0.25 * T * (1 - k), color: lighten(col, 0.5), alpha: 1 - k });
      g.aura.visible = true;
      g.aura.tint = col;
      g.aura.alpha = 1 - k;
      g.aura.scale.set((rw * 2.2) / 128);
    } else {
      // Lingering pool: a soft puddle that breathes, a hot core, rising motes.
      g.sprite.visible = true;
      const breathe = 1 + Math.sin(t * 3 + g.phase) * 0.03;
      g.sprite.scale.set(((rw * 2.1) / 128) * breathe, ((rh * 2.1) / 128) * breathe);
      g.sprite.tint = mix(col, 0x000000, 0.15);
      g.sprite.alpha = 0.85;
      g.aura.visible = true;
      g.aura.tint = lighten(col, 0.2);
      g.aura.alpha = 0.55 + 0.1 * Math.sin(t * 5 + g.phase);
      g.aura.scale.set((rw * 1.6) / 128, (rh * 1.6) / 128);
      g.aura.position.set(0, g.body.position.y);
      if (Math.random() < 0.5) {
        const ox = (Math.random() - 0.5) * (rw / T) * 1.5, oy = (Math.random() - 0.5) * (rh / T) * 1.2;
        if (/fire|lava|burn/.test(e.variant)) env.fx.flame(x + ox, y + oy - (side ? 0.1 : 0), 0.3);
        else env.fx.trail(x + ox, y + oy, lighten(col, 0.4), 0.16, 0.6, true);
      }
    }
    env.lights.add(env.cam, x, y, Math.max(e.w, 2) * 1.2, col, 0.8, 1, 0.6);
    for (const tg of e.telegraphs) env.telegraphs.draw(tg);
  }

  private drawDeath(g: EntityGfx): void {
    const t = Math.min(1, g.dieT / 0.4);
    // Pop up, then shrink and fade.
    const s = t < 0.25 ? 1 + (t / 0.25) * 0.25 : 1.25 * (1 - (t - 0.25) / 0.75);
    g.body.scale.set(Math.sign(g.body.scale.x || 1) * Math.max(0, s) * (1 + t * 0.3), Math.max(0, s) * (1 - t * 0.2));
    g.body.alpha = 1 - t;
    g.flash.visible = true;
    g.flash.tint = 0xffffff;
    g.flash.blendMode = "add";
    // A large body's death pop stays a partial flash too (#142).
    g.flash.alpha = (t < 0.3 ? 1 : 1 - t) * (1 - 0.55 * sizeK(g.share));
    g.shadow.alpha *= 0.9;
    g.aura.alpha *= 0.85;
    if (g.bar) g.bar.c.visible = false;
    if (g.marker) g.marker.visible = false;
    if (g.weapon) g.weapon.visible = false;
    if (g.slash) g.slash.visible = false;
  }

  clear(): void {
    for (const g of this.gfx.values()) this.free(g);
    this.gfx.clear();
  }

  destroy(): void {
    this.clear();
    this.layer.destroy({ children: true });
    this.overlay.destroy({ children: true });
  }

  get playerEntity(): number {
    return this.playerId;
  }
}

function markerCanvas(accent: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(64, 80);
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(32, 76);
  g.lineTo(22, 58);
  g.lineTo(42, 58);
  g.closePath();
  g.fillStyle = "#1a1020";
  g.fill();
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fillStyle = "#1a1020";
  g.fill();
  g.beginPath();
  g.arc(32, 32, 21, 0, Math.PI * 2);
  const [r, gg, b] = [(accent >> 16) & 255, (accent >> 8) & 255, accent & 255];
  g.fillStyle = `rgb(${r},${gg},${b})`;
  g.fill();
  g.fillStyle = "#1a1020";
  g.fillRect(28, 16, 8, 20);
  g.beginPath();
  g.arc(32, 44, 4.5, 0, Math.PI * 2);
  g.fill();
  return c;
}

/** The part of an entity's view `mayCover` reads (render2d/drawn.ts). */
function drawnOf(g: EntityGfx): DrawnBody {
  return { e: g.e, seen: g.seen, dieT: g.dieT, visible: g.root.visible, z: g.root.zIndex, alpha: g.body.alpha, cx: g.cx, cy: g.cy };
}
