import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { Tones } from "@gen/design";
import { isPowerShot, shotColor, shotVisual } from "../powers/shots";
import { BUILD_LOOK, Flag, GRAVITY_TUNING, type Anim, type AnimName, type EntityView, type GameSpec } from "@gen/spec";
import type { Palette } from "@gen/design";
import { elementColor, hex, lighten, mix, mul } from "../assets/color";
import { flashMemo, flashStep, ghostLook as foeGhost, hitFlash, sizeK, tintedLuma } from "../assets/hitFlash";
import { tellWave } from "../assets/tellPulse";
import { spriteLuma } from "../assets/spriteLuma";
import { interactBubble } from "../ui/labels";
import { creatureArt, itemArt, objectArt, weaponArt } from "../assets/placeholders";
import { makeCanvas, poolCanvas } from "../assets/procedural";
import type { AssetLibrary, Visual, VisualFrame } from "../assets/library";
import { objectKey, type BiomeLook } from "../assets/biomes";
import type { CastLayer } from "../drawn/shadow";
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
import { FEEL_FX } from "./feel2d";
import { drawnBody, mayCover, type DrawnBody } from "./drawn";
import { Acting } from "../drawn/acting";
import { DRAWN_DEATH_S } from "../drawn/play";
import type { DrawnRig, RigFrame } from "../drawn/frames";
import { DrawnLibrary } from "../drawn/library";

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

const FIT_TYPES = /platform|push_block|crusher|laser_gate/;

const SIDE_ORDER: Record<string, number> = { zone: 0, object: 1, npc: 2, ped: 2, creature: 2, vehicle: 2, pickup: 3, enemy: 4, boss: 5, player: 6, projectile: 7 };

export interface EntityEnv {
  spec: GameSpec;
  lib: AssetLibrary;
  tex: SharedTextures;
  palette: Palette;
  look: BiomeLook;
  biome: string;
  room: boolean;
  view: "side" | "top";
  fx: Fx;
  lights: LightLayer;
  telegraphs: TelegraphLayer;
  sight: SightLayer;
  cam: Camera;
  quality: "low" | "high";
  tones: Tones;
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


function drawnScale(f: RigFrame, rig: DrawnRig, v: Visual, e: EntityView, fit: boolean): [number, number] {
  if (fit) return [(e.w * T) / (rig.drawing.w * f.unit), (e.h * T) / (rig.drawing.h * f.unit)];
  const k = (f.tiles * v.scale * (e.scale || 1) * T) / f.tex.height;
  return [k, k];
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => t * t * (3 - 2 * t);
const HELD = 0xd8f2f8;
const IN_SCENE: ReadonlySet<string> = new Set(["span", "power_source"]);
const TURN_S = GRAVITY_TUNING.turn;

class EntityGfx {
  readonly root = new Container();
  readonly body = new Container();
  readonly sprite = new Sprite();
  readonly flash = new Sprite();
  readonly rim = new Sprite();
  readonly shadow: Sprite;
  cast: Sprite | null = null;
  readonly aura: Sprite;
  weapon: Sprite | null = null;
  slash: Sprite | null = null;
  bar: { bg: Sprite; fill: Sprite; lag: Sprite; c: Container } | null = null;
  marker: Sprite | null = null;
  ghost: Sprite | null = null;
  weaponUp = false;
  ring: Sprite | null = null;
  fit: Graphics | null = null;
  visual: Visual | null = null;
  visualKey = "";
  px = 0;
  py = 0;
  pz = 0;
  cx = 0;
  cy = 0;
  cz = 0;
  tick = -1;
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
  starT = 0;
  e: EntityView | null = null;
  act: Acting | null = null;
  rig: DrawnRig | null = null;
  armed = "";
  rigKey = "";
  deadT = 0;
  memo = flashMemo();
  luma = 0.5;
  lumaTex: Texture | null = null;
  lumaTint = -1;
  share = 0;
  turn = 0;
  heldAt = -1;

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
  readonly layer = new Container();
  readonly overlay = new Container();
  private gfx = new Map<number, EntityGfx>();
  private time = 0;
  private markerTex: Texture;
  private playerId = -1;
  private readonly tl = topLookInit();
  playerScale = 1;
  casts: CastLayer | null = null;
  view = { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 };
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

  pos(id: number, alpha: number): { x: number; y: number } | null {
    const g = this.gfx.get(id);
    if (!g) return null;
    return { x: g.px + (g.cx - g.px) * alpha, y: g.py + (g.cy - g.py) * alpha };
  }

  onAttack(id: number, weapon: string, kind: string, dir: number, combo: number): void {
    const g = this.gfx.get(id);
    if (!g) return;
    g.act?.struck(combo);
    if (g.armed !== weapon) (g.armed = weapon), (g.rig = null);
    if (!/melee/.test(kind) && kind !== "swing" && kind !== "thrust" && kind !== "spin") {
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

  private squashOf(id: number): number {
    const F = this.env.fx.feel;
    return F && id === this.playerId ? F.squash : 1;
  }

  onLand(id: number): void {
    const g = this.gfx.get(id);
    if (g) {
      g.sq = -0.28 * this.squashOf(id);
      g.sqV = 0;
    }
  }

  onJump(id: number): void {
    const g = this.gfx.get(id);
    if (g) {
      g.sq = 0.22 * this.squashOf(id);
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

  sync(entities: readonly EntityView[], tick: number, alpha: number, dt: number, playerId: number): void {
    this.time += dt;
    this.playerId = playerId;
    for (const g of this.gfx.values()) g.seen = false;
    for (const e of entities) {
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
      g.root.visible = vis && !(e.kind === "player" && e.flags & Flag.Driving);
      if (g.bar) g.bar.c.visible = vis && g.bar.c.visible;
      if (g.marker) g.marker.visible = vis && g.marker.visible;
      if (IN_SCENE.has(e.variant) && e.kind === "object") g.root.visible = false;
      else if (vis || e.telegraphs.length) this.drawHeld(g, e, alpha, dt);
      else {
        g.spawnT = 1;
      }
    }
    const pg = this.gfx.get(playerId);
    if (pg && pg.e && pg.seen && this.env.view === "top") this.drawGhost(pg, pg.root.visible ? this.occluder(pg) : null);
    for (const [id, g] of this.gfx) {
      if (g.seen) continue;
      if (g.dieT < 0) g.dieT = g.e && (g.e.kind === "projectile" || g.e.kind === "pickup") ? 0.25 : 0;
      g.dieT += dt;
      if (g.rig && g.act && g.e && walks(g.e.kind)) this.drawnDeath(g, g.rig, g.act, g.e, dt);
      else this.drawDeath(g);
      if (g.dieT > (g.rig && walks(g.e?.kind ?? "") ? DRAWN_DEATH_S : 0.45)) {
        this.free(g);
        this.gfx.delete(id);
      }
    }
  }

  private free(g: EntityGfx): void {
    g.root.destroy({ children: true });
    if (g.bar) g.bar.c.destroy({ children: true });
    if (g.cast) g.cast.destroy();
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
      case "creature":
        return lib.visual(`creature:${e.ref}`, `ph:creature:${e.ref}`, () => creatureArt("enemy", e.ref, { accent, tint }));
      case "pickup": {
        const slots = itemIconRef(spec, e.ref).slots;
        const key = slots.find((k) => lib.has(k)) ?? slots[slots.length - 1]!;
        return lib.visual(key, `ph:item:${e.ref}`, () => itemArt(e.ref, accent));
      }
      case "object": {
        const type = this.objectType(e);
        const key = objectKey(lib, this.env, e.ref, type);
        return lib.visual(key, `ph:obj:${type}:${biome}`, () => objectArt(type, look, accent));
      }
      default:
        return lib.visual(`proj:${e.ref}`, `ph:none`, () => itemArt("orb", accent));
    }
  }

  private objectType(e: EntityView): string {
    const o = this.env.spec.objects.find((x) => x.id === e.ref);
    return o?.type ?? (e.variant && !e.variant.includes(":") ? BUILD_LOOK[e.variant] ?? e.variant : e.ref);
  }

  private frameFor(g: EntityGfx, e: EntityView, v: Visual): { f: VisualFrame; procedural: boolean } {
    const names = ANIM_FRAMES[e.anim] ?? ["idle"];
    for (let i = 0; i < names.length; i++) {
      const list = v.frames[names[i]!];
      if (!list || !list.length) continue;
      let idx = 0;
      if (names[i] === "walk") idx = Math.floor(g.walk) % list.length;
      else if (list.length > 1) idx = Math.floor((e.animT / 60) * 8) % list.length;
      return { f: list[idx]!, procedural: i > 0 || names[i] === "idle" };
    }
    return { f: { tex: v.texture, ax: 0.5, ay: 1 }, procedural: true };
  }

  private drawHeld(g: EntityGfx, e: EntityView, alpha: number, dt: number): void {
    if (!(e.flags & Flag.Stopped)) {
      g.heldAt = -1;
      return this.draw(g, e, alpha, dt);
    }
    if (g.heldAt < 0) g.heldAt = this.time;
    const now = this.time;
    this.time = g.heldAt;
    this.draw(g, e, alpha, 0);
    this.time = now;
    if (e.kind === "projectile") return;
    g.rim.visible = true;
    g.rim.texture = g.sprite.texture;
    g.rim.anchor.copyFrom(g.sprite.anchor);
    g.rim.position.set(0, 0);
    g.rim.scale.set(g.sprite.scale.x * 1.05, g.sprite.scale.y * 1.03);
    g.rim.tint = HELD;
    g.rim.alpha = 0.9;
    g.rim.blendMode = "normal";
    g.sprite.tint = mul(g.sprite.tint as number, HELD);
  }

  private flipOver(g: EntityGfx, e: EntityView, dt: number): void {
    const want = e.flags & Flag.Flipped ? 1 : 0;
    if (g.turn !== want) g.turn = want > g.turn ? Math.min(1, g.turn + Math.max(dt, 1e-3) / TURN_S) : Math.max(0, g.turn - Math.max(dt, 1e-3) / TURN_S);
    if (g.turn <= 0) return;
    const a = Math.PI * easeInOut(g.turn) * (e.facing < 0 ? -1 : 1), cy = (-e.h / 2) * T, b = g.body, dx = b.x, dy = b.y - cy;
    b.position.set(dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a));
    b.rotation = a - b.rotation;
    if (g.turn > 0.5) b.scale.x *= -1;
    g.shadow.y = -e.h * T - 2;
    g.shadow.alpha *= Math.abs(g.turn - 0.5) * 2;
  }

  private draw(g: EntityGfx, e: EntityView, alpha: number, dt: number): void {
    const env = this.env;
    const top = env.view === "top";
    const x = g.px + (g.cx - g.px) * alpha;
    const y = g.py + (g.cy - g.py) * alpha;
    const tl = topLook(top ? e.flags : 0, g.pz + (g.cz - g.pz) * alpha, this.tl);
    const z = tl.z;
    g.root.position.set(x * T, y * T);
    g.root.zIndex = top ? (y + tl.sort) * T + (e.kind === "projectile" ? 4 : e.kind === "zone" ? -T * 2 : 0) : SIDE_ORDER[e.kind]! * 1000;

    if (e.kind === "projectile") return this.drawProjectile(g, e, x, y, z, dt);
    if (e.kind === "zone") return this.drawZone(g, e, x, y);

    const key = e.kind + ":" + e.ref;
    g.recheck -= dt;
    if (!g.visual || g.visualKey !== key || (g.visual.placeholder && g.recheck <= 0)) {
      g.visual = this.visualFor(e);
      g.visualKey = key;
      g.recheck = 0.25;
    }
    const v = g.visual;
    const rig = this.rigOf(g, e, v);
    if (rig && e.anim === "dead") g.deadT += dt;
    else g.deadT = 0;
    const acted = rig ? (g.act ??= new Acting(e.id)).step(e, rig, env.view, dt).frame : null;
    const { f, procedural } = acted ? { f: acted, procedural: false } : this.frameFor(g, e, v);
    if (g.sprite.texture !== f.tex) {
      g.sprite.texture = f.tex;
      g.flash.texture = f.tex;
    }
    g.sprite.anchor.set(f.ax, f.ay);
    g.flash.anchor.set(f.ax, f.ay);

    let sx: number, sy: number;
    const objType = e.kind === "object" ? this.objectType(e) : "";
    if (acted && rig) [sx, sy] = drawnScale(acted, rig, v, e, !!objType && FIT_TYPES.test(objType));
    else if (objType && FIT_TYPES.test(objType)) {
      sx = (e.w * T) / f.tex.width;
      sy = (e.h * T) / f.tex.height;
    } else {
      const h = v.tiles * v.scale * (e.scale || 1) * T;
      sx = sy = h / f.tex.height;
    }
    if (e.kind === "player" && this.playerScale !== 1) (sx *= this.playerScale), (sy *= this.playerScale);
    const flip = v.facing === "right" ? (e.facing < 0 ? -1 : 1) : 1;

    const speed = Math.hypot(e.vx, top ? e.vy : 0);
    const grounded = (e.flags & Flag.Grounded) !== 0 || top;
    const felt = e.kind === "player" ? this.env.fx.feel : null;
    if (!top && grounded && !g.wasGrounded && g.lastVy > 4) {
      g.sq = -Math.min(0.32, 0.12 + g.lastVy * 0.012) * (felt ? felt.squash : 1);
      g.sqV = 0;
    }
    g.wasGrounded = grounded;
    g.lastVy = e.vy;
    const k = 220, d = 2 * Math.sqrt(k) * 0.55;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      g.sqV += (-k * g.sq - d * g.sqV) * h;
      g.sq += g.sqV * h;
    }
    const most = felt ? FEEL_FX.squashMax : 0.45;
    g.sq = Math.max(-most, Math.min(most, g.sq));
    let stretch = g.sq + tl.squash;
    let lean = 0, bob = 0, offX = 0;
    const creature = e.kind === "player" || e.kind === "enemy" || e.kind === "boss" || e.kind === "npc";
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
          g.trailT = felt ? FEEL_FX.ghostEvery / Math.max(0.25, felt.ghost) : 0.03;
          this.ghost(g, x, y, felt ? felt.ghost : 1);
        }
      } else if (e.anim === "attack" || e.anim === "cast") {
        const t = Math.min(1, e.animT / 10);
        if (procedural) {
          offX = Math.sin(t * Math.PI) * 0.16 * (e.facing < 0 ? -1 : 1);
          stretch -= Math.sin(t * Math.PI) * 0.08;
        }
      } else if (e.anim === "tell") {
        offX = Math.sin(this.time * 60) * 0.035;
        stretch += 0.05 + Math.sin(this.time * 18) * 0.03;
      } else if (e.anim === "hurt") {
        lean = -0.15 * (e.facing < 0 ? -1 : 1);
      } else if (e.anim === "wall") {
        stretch += 0.06;
      }
    }
    if (rig && walker) {
      stretch = g.sq * 0.3 + tl.squash;
      lean = bob = 0;
      offX *= e.anim === "tell" ? 0.5 : 0;
    }
    const stunned = walker && isStunned(e);
    if (stunned && !rig) lean = Math.sin(this.time * 9) * 0.14;
    const so = objType && !rig ? objectStandIn(objType, e.anim, (n) => !!v.frames[n]?.length) : null;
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

    const hTiles = rig ? (rig.drawing.h * acted!.unit * sy) / T : (f.tex.height * sy) / T;
    const bodyW = rig ? ((rig.drawing.kind === "figure" ? rig.drawing.h * 0.46 : rig.drawing.w) * acted!.unit * Math.abs(sx)) / T : (f.tex.width * Math.abs(sx)) / T;
    if (top || (grounded && creature)) {
      g.shadow.visible = true;
      const lift = Math.min(1, z / 3);
      const w = Math.max(0.5, bodyW) * (top ? 0.7 : 0.6) * (1 - lift * 0.4);
      g.shadow.scale.set((w * T) / 128, (w * T * (top ? 0.45 : 0.3)) / 64);
      g.shadow.alpha = (e.kind === "pickup" ? 0.5 : 0.75) * (1 - lift * 0.5) * tl.shadowAlpha;
      g.shadow.position.set(tl.shadowDx * T, top ? tl.shadowDy * T : 2);
    } else g.shadow.visible = false;
    if (e.flags & Flag.Flipped || g.turn > 0) this.flipOver(g, e, dt);
    if (this.casts && rig && e.kind !== "pickup") {
      const c = (g.cast ??= this.casts.sprite());
      const lift = z * T;
      this.casts.lay(c, f.tex, f.ax, f.ay, x * T + g.body.x - lift * 0.72, y * T + lift * 0.34, flip * sxF, syF);
      c.visible = g.root.visible;
      c.alpha = g.root.alpha * g.sprite.alpha;
      g.shadow.alpha *= 0.5;
    }

    let tint = v.tint;
    if (e.flags & Flag.Burning) tint = mix(tint, 0xff8a4a, 0.35);
    if (e.flags & Flag.Chilled) tint = mix(tint, 0x9fdcff, 0.45);
    if (e.flags & Flag.Poisoned) tint = mix(tint, 0xaaff6a, 0.35);
    if (e.flags & Flag.Enraged) tint = mix(tint, 0xff5a4a, 0.2 + 0.15 * Math.sin(this.time * 10));
    if (e.anim === "tell") tint = mix(tint, hex(env.palette.accent), 0.25 + 0.2 * tellWave(this.time));
    if (so && so.dim < 1) tint = mix(tint, 0x000000, 1 - so.dim);
    g.sprite.tint = tint;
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
    if (e.anim === "dead" && !rig) a *= Math.max(0, 1 - e.animT / 30);
    g.body.alpha = a * tl.alpha;
    if (rig) this.drawnRim(g, f, sx, sy, hf.rim, hf.mode === "tint" ? hf.color : 0xffffff);
    else if (creature) {
      g.rim.visible = true;
      if (g.rim.texture !== f.tex) g.rim.texture = f.tex;
      g.rim.anchor.set(0.5);
      const grow = 1 + 0.09 / Math.max(0.6, hTiles) + 0.035 * hf.rim;
      g.rim.scale.set(sx * grow, sy * (1 + (grow - 1) * 0.7));
      g.rim.position.set((0.5 - f.ax) * f.tex.width * sx, (0.5 - f.ay) * f.tex.height * sy);
      const hostile = (e.flags & Flag.Hostile) !== 0;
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

    if (e.light > 0) env.lights.add(env.cam, x, y - hTiles * 0.6, e.light, e.kind === "player" ? 0xffe2b0 : hex(env.palette.key), 1, objType ? 1 : 0);
    else if (objType && e.anim === "on" && /torch|campfire|checkpoint/.test(objType)) env.lights.add(env.cam, x, y - hTiles * 0.7, 5, 0xffb060, 1, 1);
    else if (e.kind === "pickup") env.lights.add(env.cam, x, y - 0.4, 1.6, hex(env.palette.accent), 0.7, 0, 0.6);
    if (creature && e.kind !== "player" && env.lights.preset.level < 0.7) env.lights.add(env.cam, x, y - hTiles * 0.5, Math.max(1.6, hTiles * 1.1), e.flags & Flag.Hostile ? 0xffd0c0 : 0xffffff, 0.5, 0, 0);

    this.drawSwing(g, hTiles, dt);
    if (e.kind === "player" && env.view === "top") {
      if (!g.ring) {
        g.ring = new Sprite(env.tex.particle.ring);
        g.ring.anchor.set(0.5);
        g.root.addChildAt(g.ring, 1);
      }
      const rw = Math.max(0.9, bodyW) * 0.95;
      g.ring.scale.set((rw * T) / 64, (rw * T * 0.42) / 64);
      g.ring.tint = lighten(hex(env.palette.key), 0.3);
      g.ring.alpha = 0.32 + 0.08 * Math.sin(this.time * 3);
    }
    this.drawBar(g, e, x, y, hTiles, dt);
    this.drawMarker(g, e, x, y, hTiles);
    if (e.sight && e.anim !== "dead" && a > 0) env.sight.draw(e.sight, x, env.view === "side" ? y - e.h / 2 : y);
    for (const tg of e.telegraphs) env.telegraphs.draw(tg);
  }

  private rigOf(g: EntityGfx, e: EntityView, v: Visual): DrawnRig | null {
    if (!v.rig) return null;
    if (g.rig && g.rig.drawing.w === v.rig.drawing.w && g.visualKey === g.rigKey) return g.rig;
    g.rigKey = g.visualKey;
    const { lib, spec } = this.env;
    const other = e.kind === "player" && g.armed && g.armed !== spec.player.primary && lib instanceof DrawnLibrary ? lib.weapon(g.armed) : null;
    return (g.rig = other ? v.rig.armed(other) : v.rig);
  }

  private drawnRim(g: EntityGfx, f: VisualFrame, sx: number, sy: number, hit: number, color: number): void {
    g.rim.visible = hit > 0.05;
    if (!g.rim.visible) return;
    if (g.rim.texture !== f.tex) g.rim.texture = f.tex;
    g.rim.anchor.set(f.ax, f.ay);
    g.rim.scale.set(sx * 1.05, sy * 1.035);
    g.rim.position.set(0, 0);
    g.rim.tint = color;
    g.rim.alpha = hit;
    g.rim.blendMode = "normal";
  }

  private drawnDeath(g: EntityGfx, rig: DrawnRig, act: Acting, e: EntityView, dt: number): void {
    g.deadT += dt;
    const { frame } = act.step(e, rig, this.env.view, dt, g.deadT);
    const [sx, sy] = drawnScale(frame, rig, g.visual!, e, false);
    g.sprite.texture = frame.tex;
    g.sprite.anchor.set(frame.ax, frame.ay);
    g.sprite.scale.set(sx, sy);
    g.body.scale.set(e.facing < 0 && g.visual!.facing === "right" ? -1 : 1, 1);
    g.body.rotation = 0;
    g.body.position.set(0, -Math.max(0, g.cz * (1 - g.deadT * 3)) * T);
    g.body.alpha = Math.min(1, (DRAWN_DEATH_S - g.dieT) / 0.35);
    g.rim.visible = g.flash.visible = false;
    g.shadow.alpha *= 0.96;
    g.aura.alpha *= 0.85;
    if (g.bar) g.bar.c.visible = false;
    if (g.marker) g.marker.visible = false;
    if (g.slash) g.slash.visible = false;
  }

  private ghost(g: EntityGfx, x: number, y: number, strength = 1): void {
    const o = this.env.fx;
    o.trail(x, y - 0.7, mix(hex(this.env.palette.key), 0xffffff, 0.5), 0.9, 0.18 * Math.max(1, strength), true);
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
    const hasAttackFrames = !!g.rig || !!g.visual?.frames.attack;
    w.visible = !hasAttackFrames;
    sl.visible = true;
    const reach = (this.env.spec.weapons.find((q) => q.id === s.weapon)?.range ?? 3) * 0.25 + 0.8;
    const cy = -hTiles * 0.45 * T;
    const wl = reach * 0.85 * T;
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

  private occluder(pg: EntityGfx): number | null {
    const pb = pg.body.getBounds();
    if (pb.width <= 0) return null;
    let best: EntityGfx | null = null, area = 0;
    const p = drawnOf(pg);
    for (const g of this.gfx.values()) {
      if (g === pg || !mayCover(drawnOf(g), p)) continue;
      const b = g.body.getBounds();
      const ix = Math.min(b.maxX, pb.maxX) - Math.max(b.minX, pb.minX), iy = Math.min(b.maxY, pb.maxY) - Math.max(b.minY, pb.minY);
      if (ix <= 0 || iy <= 0 || ix * iy < pb.width * pb.height * 0.33) continue;
      if (b.width * b.height > area) (best = g), (area = b.width * b.height);
    }
    return best ? best.luma : null;
  }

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
      s.alpha = GHOST_PLAIN.alpha * g.body.alpha;
      return;
    }
    const look = ghostStyle(gc.wall, gc.faded, gc.under);
    s.tint = look.tint;
    s.alpha = look.alpha * g.body.alpha;
    s.visible = g.root.visible;
  }

  setGhostCover(c: { wall: number; faded: number; under: number } | null): void {
    this.ghostCover = c;
    const g = this.gfx.get(this.playerId);
    if (g) this.ghostLook(g);
  }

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

  coverSubjects(marked: number | undefined, out: CoverBox[] = []): CoverBox[] {
    out.length = 0;
    const v = this.view;
    const pg = this.gfx.get(this.playerId);
    if (pg?.e && pg.root.visible) out.push(this.boxOf(pg, { x0: 0, y0: 0, x1: 0, y1: 0, foot: 0 }));
    else return out;
    for (const g of this.gfx.values()) {
      const e = g.e;
      if (!e || g === pg || !g.seen || !g.root.visible) continue;
      if (!drawnBody(e, g.dieT, g.body.alpha)) continue;
      const threat = e.kind === "boss" || (e.kind === "enemy" && (e.flags & Flag.Hostile) !== 0);
      const markedOne = e.id === marked || (!!g.marker?.visible && (e.kind === "npc" || e.kind === "ped"));
      if (!threat && !markedOne) continue;
      if (e.x < v.x0 + 2 || e.x > v.x1 - 2 || e.y < v.y0 + 2 || e.y > v.y1 - 4) continue;
      out.push(this.boxOf(g, { x0: 0, y0: 0, x1: 0, y1: 0, foot: 0 }));
    }
    return out;
  }

  drawnTop(id: number): number | null {
    const g = this.gfx.get(id);
    if (!g?.e || !g.root.visible) return null;
    const t = g.sprite.texture;
    let top = (g.root.y + g.body.y - t.height * Math.abs(g.sprite.scale.y * g.body.scale.y) * g.sprite.anchor.y) / T;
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
    const top = y + g.body.y / T - hTiles * g.sprite.anchor.y * Math.abs(g.body.scale.y);
    m.position.set(x * T, (top - 0.25 - bounce) * T);
    m.scale.set((0.55 * T) / 64);
  }

  private drawProjectile(g: EntityGfx, e: EntityView, x: number, y: number, z: number, dt: number): void {
    const env = this.env;
    const own = isPowerShot(e.variant), held = (e.flags & Flag.Stopped) !== 0;
    const col = own ? hex(shotColor(e.variant, env.tones)) : elementColor(e.variant, hex(env.palette.accent));
    const hostile = (e.flags & Flag.Hostile) !== 0;
    const c = own ? col : hostile ? mix(col, hex(env.palette.accent), 0.35) : col;
    const size = Math.max(0.3, Math.max(e.w, e.h)) * (e.scale || 1);
    if (own && g.visualKey !== `shot:${held}`) {
      g.visual = shotVisual(env.lib, env.tones, e.variant, held);
      g.visualKey = `shot:${held}`;
    }
    if (!g.visual && !own) {
      g.visual = env.lib.has(`proj:${e.ref}`) ? env.lib.visual(`proj:${e.ref}`, "ph:proj", () => itemArt("orb", c)) : null;
      g.visualKey = "proj";
      if (!g.visual || g.visual.placeholder) {
        g.sprite.texture = env.tex.particle.spark;
        g.sprite.anchor.set(0.6, 0.5);
        g.sprite.blendMode = "add";
      }
    }
    const real = g.visual && (own || !g.visual.placeholder);
    const rig = g.visual?.rig;
    if (rig) {
      const f = rig.frame("idle", 0);
      g.sprite.texture = f.tex;
      g.sprite.anchor.set(0.5);
      const k = ((f.tiles * T) / f.tex.height) * Math.max(0.85, Math.min(2.6, size / 0.4));
      g.sprite.scale.set(k, Math.abs(e.dir) > Math.PI / 2 ? -k : k);
      g.sprite.rotation = e.dir;
    } else if (real) {
      const f = g.visual!.frames.idle?.[0];
      if (f && g.sprite.texture !== f.tex) {
        g.sprite.texture = f.tex;
        g.sprite.anchor.set(0.5);
      }
      const k = ((own ? Math.max(size, 0.6) : size) * 1.3 * T) / g.sprite.texture.height;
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
    g.aura.alpha = rig ? 0.45 : 0.85;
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
    const s = t < 0.25 ? 1 + (t / 0.25) * 0.25 : 1.25 * (1 - (t - 0.25) / 0.75);
    g.body.scale.set(Math.sign(g.body.scale.x || 1) * Math.max(0, s) * (1 + t * 0.3), Math.max(0, s) * (1 - t * 0.2));
    g.body.alpha = 1 - t;
    g.flash.visible = true;
    g.flash.tint = 0xffffff;
    g.flash.blendMode = "add";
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

function drawnOf(g: EntityGfx): DrawnBody {
  return { e: g.e, seen: g.seen, dieT: g.dieT, visible: g.root.visible, z: g.root.zIndex, alpha: g.body.alpha, cx: g.cx, cy: g.cy };
}
