/**
 * The 2D fallback's layer for the fleshed-out open-world systems (docs/FLESHOUT.md): it draws
 * the plan of plan.ts (bubbles, badges, sight cones, the street event beacon, the tail marker,
 * the fishing line, crops by stage) and a crack over a block being mined, and fires the
 * one-shot effects of events.ts. Thin Pixi code over those pure modules.
 *
 * Cheap on purpose (weak devices): every shape is built once and then only moved, tinted and
 * faded; a cone is rebuilt only when its range or width changes, a crop only when its stage
 * does, a bubble only when its line does. Things on the ground sit in the sorted world layer
 * under the entities; bubbles and icons go in the overlay above the lighting so they read at night.
 */
import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { SimEvent, SimState } from "@gen/spec";
import { T, type SceneCtx } from "../../context";
import { wrapBubble } from "../../../render3d/open/flesh/lifeText";
import { COL, fleshEvent, type FleshFx } from "./events";
import { skyTest } from "../../../assets/skyFloor";
import { MAX_CONES, cropLook, emptyPlan, fanPoints, planFlesh, type BadgeKind } from "./plan";

const GROUND_Z = -1e7 + 2;
const CALM = 0xffc94a, ALARM = 0xff3b30;
/** Seconds a bubble takes to fade in and out; a crack lasts this long after the last hit. */
const BUBBLE_FADE = 0.18, CRACK_HOLD = 1.4;

function lerpColor(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return ch(16) | ch(8) | ch(0);
}

interface BubbleGfx { c: Container; bg: Graphics; text: Text; line: string; seen: boolean; a: number; w: number }
interface BadgeGfx { ring: Graphics; icon: Container; chev: Graphics; cross: Graphics; heart: Graphics }
interface ConeGfx { g: Graphics; key: string; alert: Container; q: Text; x: Text }
interface CropGfx { g: Graphics; key: string }

function chevron(): Graphics {
  const s = T * 0.34;
  return new Graphics().poly([-s, -s * 0.6, 0, s * 0.6, s, -s * 0.6, 0, -s * 0.1]).fill(COL.ally).stroke({ width: 4, color: 0x0c1a10 });
}
function cross(): Graphics {
  const a = T * 0.1, b = T * 0.3;
  return new Graphics()
    .poly([-a, -b, a, -b, a, -a, b, -a, b, a, a, a, a, b, -a, b, -a, a, -b, a, -b, -a, -a, -a])
    .fill(COL.down).stroke({ width: 4, color: 0x2a0c0a });
}
function heart(): Graphics {
  const s = T * 0.018;
  return new Graphics()
    .moveTo(0, 12 * s).bezierCurveTo(-14 * s, 2 * s, -14 * s, -10 * s, -6 * s, -10 * s).bezierCurveTo(-2 * s, -10 * s, 0, -7 * s, 0, -5 * s)
    .bezierCurveTo(0, -7 * s, 2 * s, -10 * s, 6 * s, -10 * s).bezierCurveTo(14 * s, -10 * s, 14 * s, 2 * s, 0, 12 * s)
    .fill(COL.tame).stroke({ width: 3, color: 0xffffff });
}
const RING_TINT: Record<BadgeKind, number> = { ally: COL.ally, down: COL.down, tame: COL.tame };

/** Jagged cracks from an impact point near the middle of a tile (tile-local units). */
function crackShape(): Graphics {
  const g = new Graphics();
  const c = [0.52, 0.46];
  const arms = [[[0.36, 0.3], [0.18, 0.12]], [[0.66, 0.34], [0.9, 0.16]], [[0.7, 0.55], [0.92, 0.7]], [[0.44, 0.66], [0.3, 0.9]], [[0.3, 0.52], [0.08, 0.5]]];
  const path = () => {
    for (const [m, e] of arms) g.moveTo(c[0]! * T, c[1]! * T).lineTo(m![0]! * T, m![1]! * T).lineTo(e![0]! * T, e![1]! * T);
  };
  path();
  g.stroke({ width: 7, color: 0x120e0a, alpha: 0.9, join: "miter" });
  g.circle(c[0]! * T, c[1]! * T, T * 0.09).fill({ color: 0x120e0a, alpha: 0.85 });
  path();
  g.stroke({ width: 2, color: 0xfff4d8, alpha: 0.45 });
  return g;
}

export class FleshLayer {
  private readonly plan = emptyPlan();
  private readonly ground = new Container();
  private readonly over = new Container();
  private readonly bubbles = new Map<number, BubbleGfx>();
  private readonly freeBubbles: BubbleGfx[] = [];
  private readonly badges: BadgeGfx[] = [];
  private readonly cones: ConeGfx[] = [];
  private readonly crops: CropGfx[] = [];
  private readonly beaconRing = new Graphics();
  private readonly beaconIcon = new Graphics();
  private readonly tail = new Graphics();
  private readonly line = new Sprite(Texture.WHITE);
  private readonly bobber = new Graphics();
  private readonly crack = crackShape();
  private crackT = CRACK_HOLD;
  private crackAt = -1;
  private bobberAt: { x: number; y: number } | null = null;
  private readonly pts: number[] = [];
  private t = 0;
  /** Open sky between islands: no fishing line or splash over it. */
  private readonly sky: ((x: number, y: number) => boolean) | null;

  constructor(private readonly ctx: SceneCtx, private readonly layer: Container, overlay: Container) {
    this.sky = skyTest(ctx.area);
    this.ground.zIndex = GROUND_Z;
    this.ground.sortableChildren = false;
    layer.addChild(this.ground);
    overlay.addChild(this.over);
    this.beaconRing.circle(0, 0, T).stroke({ width: 6, color: COL.event }).circle(0, 0, T * 0.55).fill({ color: COL.event, alpha: 0.18 });
    this.beaconIcon.circle(0, 0, T * 0.36).fill(COL.event).stroke({ width: 4, color: 0x0b1a24 })
      .roundRect(-T * 0.06, -T * 0.24, T * 0.12, T * 0.3, T * 0.03).fill(0x0b1a24).circle(0, T * 0.16, T * 0.065).fill(0x0b1a24);
    this.tail.poly([-T * 0.22, -T * 0.2, T * 0.22, -T * 0.2, 0, T * 0.18]).fill(0xffffff).stroke({ width: 3, color: 0x10141a });
    this.line.anchor.set(0, 0.5);
    this.line.tint = 0xf2f2f2;
    this.bobber.circle(0, 0, T * 0.11).fill(0xffffff).stroke({ width: 2, color: 0x222222 }).rect(-T * 0.11, -T * 0.02, T * 0.22, T * 0.04).fill(0x222222);
    this.crack.visible = false;
    this.ground.addChild(this.beaconRing, this.crack);
    this.over.addChild(this.line, this.bobber, this.beaconIcon, this.tail);
    this.beaconRing.visible = this.beaconIcon.visible = this.tail.visible = this.line.visible = this.bobber.visible = false;
  }

  /** Events first (effects through `fx`), then the plan of this frame's state. */
  frame(state: SimState, events: readonly SimEvent[], dt: number, fx: FleshFx | null): void {
    this.t += dt;
    if (fx) {
      const w = { state, spec: this.ctx.spec, water: this.ctx.look.water, bobber: this.bobberAt, sky: this.sky };
      for (const ev of events) {
        fleshEvent(fx, ev, w);
        if (ev.t === "block") this.onBlock(ev);
      }
    }
    planFlesh(state, this.plan, this.sky);
    this.drawBubbles(dt);
    this.drawBadges();
    this.drawCones();
    this.drawCrops();
    this.drawMarkers();
    this.drawCrack(dt);
  }

  private onBlock(ev: Extract<SimEvent, { t: "block" }>): void {
    if (ev.state === "hit") {
      this.crackAt = ev.y * this.ctx.area.w + ev.x;
      this.crack.position.set(ev.x * T, ev.y * T);
      this.crack.alpha = 0.35 + 0.65 * Math.max(0, Math.min(1, ev.progress));
      this.crackT = 0;
    } else if (ev.y * this.ctx.area.w + ev.x === this.crackAt) this.crackT = CRACK_HOLD;
  }

  private drawCrack(dt: number): void {
    this.crackT += dt;
    this.crack.visible = this.crackT < CRACK_HOLD;
    if (this.crack.visible && this.crackT > CRACK_HOLD - 0.3) this.crack.alpha = Math.min(this.crack.alpha, (CRACK_HOLD - this.crackT) / 0.3);
  }

  private bubble(id: number): BubbleGfx {
    let b = this.bubbles.get(id);
    if (b) return b;
    b = this.freeBubbles.pop();
    if (!b) {
      const c = new Container();
      const bg = new Graphics();
      const text = new Text({ text: "", resolution: 3, style: { fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", fontWeight: "600", fontSize: 22, fill: 0x14181f, lineHeight: 26, align: "center" } });
      text.anchor.set(0.5, 1);
      c.addChild(bg, text);
      b = { c, bg, text, line: "", seen: false, a: 0, w: 0 };
    }
    b.a = 0;
    b.line = "";
    b.c.visible = true;
    this.over.addChild(b.c);
    this.bubbles.set(id, b);
    return b;
  }

  private drawBubbles(dt: number): void {
    const p = this.plan;
    for (const b of this.bubbles.values()) b.seen = false;
    for (let i = 0; i < p.nBubbles; i++) {
      const pb = p.bubbles[i]!;
      const b = this.bubble(pb.id);
      b.seen = true;
      if (b.line !== pb.text) {
        // The sim's own line, as written; wrapped to at most three short lines.
        b.line = pb.text;
        b.text.text = wrapBubble(pb.text).join("\n");
        const w = b.text.width + 22, h = b.text.height + 12;
        b.bg.clear()
          .roundRect(-w / 2, -h - 10, w, h, 12).fill({ color: 0xffffff, alpha: 0.94 }).stroke({ width: 3, color: 0x141820, alpha: 0.85 })
          .poly([-8, -11, 8, -11, 0, 0]).fill({ color: 0xffffff, alpha: 0.94 });
        b.text.position.set(0, -16);
        if (b.a > 0.5) b.a = 0.5;
      }
      b.c.position.set(pb.x * T, pb.y * T);
    }
    for (const [id, b] of this.bubbles) {
      b.a = Math.max(0, Math.min(1, b.a + (b.seen ? dt : -dt) / BUBBLE_FADE));
      b.c.alpha = b.a;
      b.c.scale.set(0.85 + 0.15 * b.a);
      if (!b.seen && b.a <= 0) {
        b.c.visible = false;
        b.c.removeFromParent();
        this.bubbles.delete(id);
        this.freeBubbles.push(b);
      }
    }
  }

  private drawBadges(): void {
    const p = this.plan;
    for (let i = 0; i < p.nBadges; i++) {
      const b = p.badges[i]!;
      let g = this.badges[i];
      if (!g) {
        const ring = new Graphics().ellipse(0, 0, T * 0.5, T * 0.24).stroke({ width: 5, color: 0xffffff });
        const chev = chevron(), x = cross(), h = heart();
        const icon = new Container();
        icon.addChild(chev, x, h);
        g = { ring, icon, chev, cross: x, heart: h };
        this.badges[i] = g;
        this.ground.addChild(ring);
        this.over.addChild(icon);
      }
      g.ring.visible = g.icon.visible = true;
      g.ring.tint = RING_TINT[b.kind];
      g.ring.alpha = b.kind === "down" ? 0.6 + 0.3 * Math.sin(this.t * 8) : 0.85;
      g.ring.position.set(b.x * T, b.y * T);
      g.chev.visible = b.kind === "ally";
      g.cross.visible = b.kind === "down";
      g.heart.visible = b.kind === "tame";
      const bob = b.kind === "down" ? 0 : Math.sin(this.t * 3 + i) * 0.06;
      g.icon.position.set(b.x * T, (b.y - b.head - 0.35 + bob) * T);
    }
    for (let i = p.nBadges; i < this.badges.length; i++) this.badges[i]!.ring.visible = this.badges[i]!.icon.visible = false;
  }

  private drawCones(): void {
    const p = this.plan;
    for (let i = 0; i < Math.min(MAX_CONES, Math.max(p.nCones, this.cones.length)); i++) {
      const c = p.cones[i];
      let g = this.cones[i];
      if (i >= p.nCones || !c) {
        if (g) g.g.visible = g.alert.visible = false;
        continue;
      }
      if (!g) {
        const alert = new Container();
        const disc = new Graphics().circle(0, 0, T * 0.3).fill(0xffffff).stroke({ width: 4, color: 0x10141a });
        const style = { fontFamily: "system-ui, sans-serif", fontWeight: "900" as const, fontSize: 38, fill: 0x10141a };
        const q = new Text({ text: "?", resolution: 2, style });
        const x = new Text({ text: "!", resolution: 2, style });
        q.anchor.set(0.5);
        x.anchor.set(0.5);
        alert.addChild(disc, q, x);
        g = { g: new Graphics(), key: "", alert, q, x };
        this.cones[i] = g;
        this.ground.addChildAt(g.g, 0);
        this.over.addChild(alert);
      }
      const key = `${c.range.toFixed(1)}:${Math.round(c.cone)}`;
      if (key !== g.key) {
        g.key = key;
        const pts = fanPoints(c.range * T, c.cone, this.pts);
        g.g.clear().poly(pts).fill({ color: 0xffffff, alpha: 1 }).stroke({ width: 5, color: 0xffffff, alpha: 1 });
      }
      g.g.visible = true;
      g.g.position.set(c.x * T, c.y * T);
      g.g.rotation = c.dir;
      g.g.tint = lerpColor(CALM, ALARM, c.notice);
      g.g.alpha = 0.16 + 0.3 * c.notice;
      g.alert.visible = c.alert !== "";
      if (c.alert) {
        const spotted = c.alert === "spotted";
        g.q.visible = !spotted;
        g.x.visible = spotted;
        (g.alert.children[0] as Graphics).tint = spotted ? ALARM : CALM;
        g.alert.position.set(c.x * T, (c.y - c.head - 0.45) * T);
        g.alert.scale.set(spotted ? 1 + 0.12 * Math.abs(Math.sin(this.t * 10)) : 1);
      }
    }
  }

  private drawCrops(): void {
    const flat = this.plan.crops;
    const n = Math.floor(flat.length / 4);
    for (let i = 0; i < n; i++) {
      const x = flat[i * 4]!, y = flat[i * 4 + 1]!, stage = flat[i * 4 + 2]!, stages = flat[i * 4 + 3]!;
      let g = this.crops[i];
      if (!g) {
        g = { g: new Graphics(), key: "" };
        this.crops[i] = g;
        this.layer.addChild(g.g);
      }
      const key = `${stage}/${stages}`;
      if (g.key !== key) {
        g.key = key;
        const look = cropLook(stage, stages);
        g.g.clear();
        // Tilled soil over the cell (library crop art shows one stage only), then five stalks.
        g.g.rect(T * 0.04, -T * 0.86, T * 0.92, T * 0.92).fill(0x6a4a2c);
        for (let k = 0; k < 3; k++) g.g.rect(T * 0.08, -T * (0.74 - k * 0.3), T * 0.84, T * 0.06).fill({ color: 0x3e2a18, alpha: 0.6 });
        // Five stalks from the bottom of the cell, gold heads when ripe.
        for (let k = 0; k < 5; k++) {
          const sx = (0.14 + k * 0.18) * T, lean = (k % 2 ? 0.04 : -0.04) * T;
          const top = -look.h * (0.85 + 0.15 * (((k * 7) % 3) / 2)) * T;
          g.g.moveTo(sx, 0).lineTo(sx + lean, top);
        }
        g.g.stroke({ width: 5, color: look.ripe ? 0xb8902e : 0x4f8a2e, cap: "round" });
        if (look.heads) {
          for (let k = 0; k < 5; k++) {
            const sx = (0.14 + k * 0.18) * T + (k % 2 ? 0.04 : -0.04) * T;
            const top = -look.h * (0.85 + 0.15 * (((k * 7) % 3) / 2)) * T;
            g.g.ellipse(sx, top, T * 0.06, T * 0.11).fill(look.ripe ? 0xe2bb4a : 0x8ab84a);
          }
        }
      }
      g.g.visible = true;
      g.g.position.set(x * T, (y + 0.9) * T);
      g.g.zIndex = (y + 0.9) * T;
    }
    for (let i = n; i < this.crops.length; i++) this.crops[i]!.g.visible = false;
  }

  private drawMarkers(): void {
    const { beacon, tail, line } = this.plan;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
    this.beaconRing.visible = this.beaconIcon.visible = beacon.on;
    if (beacon.on) {
      this.beaconRing.position.set(beacon.x * T, beacon.y * T);
      this.beaconRing.scale.set(1.1 + 0.35 * pulse, (1.1 + 0.35 * pulse) * 0.6);
      this.beaconRing.alpha = 0.55 + 0.35 * (1 - pulse);
      this.beaconIcon.position.set(beacon.x * T, (beacon.y - 2.1 - 0.12 * pulse) * T);
    }
    this.tail.visible = tail.on;
    if (tail.on) {
      this.tail.position.set(tail.x * T, (tail.y + 0.08 * Math.sin(this.t * 3)) * T);
      this.tail.tint = tail.warn ? 0xffb347 : COL.ally;
    }
    this.line.visible = this.bobber.visible = line.on;
    if (line.on) {
      const dip = line.bite ? 0.08 * Math.abs(Math.sin(this.t * 14)) : 0.03 * Math.sin(this.t * 2);
      const x1 = line.x1 * T, y1 = (line.y1 + dip) * T;
      const dx = x1 - line.x0 * T, dy = y1 - line.y0 * T;
      this.line.position.set(line.x0 * T, line.y0 * T);
      this.line.width = Math.hypot(dx, dy);
      this.line.height = 2.5;
      this.line.rotation = Math.atan2(dy, dx);
      this.bobber.position.set(x1, y1);
      this.bobber.tint = line.bite ? 0xe03020 : 0xffffff;
      if (!this.bobberAt) this.bobberAt = { x: 0, y: 0 };
      this.bobberAt.x = line.x1;
      this.bobberAt.y = line.y1;
    }
  }

  /** Counts for the renderer's stats and tests. */
  get count(): number {
    return this.bubbles.size + this.plan.nBadges + this.plan.nCones;
  }

  destroy(): void {
    for (const b of [...this.bubbles.values(), ...this.freeBubbles]) b.c.destroy({ children: true });
    for (const c of this.crops) c.g.destroy();
    this.ground.destroy({ children: true });
    this.over.destroy({ children: true });
  }
}
