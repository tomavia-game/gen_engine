import { BitmapFont, BitmapText, Container } from "pixi.js";
import type { FlatCameraFeel, SimEvent } from "@gen/spec";
import type { Palette } from "@gen/design";
import { elementColor, hex, lighten, mix } from "../assets/color";
import { rng } from "../assets/hash";
import type { BiomeLook } from "../assets/biomes";
import { T, type SharedTextures } from "./context";
import type { Particles } from "./particles";
import type { Camera } from "./camera";
import { FEEL_FX } from "./feel2d";
import { powerReaction, stuffReaction, type Strokes } from "../powers/reactions";

interface Num {
  t: BitmapText;
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  big: boolean;
}

interface TempLight {
  x: number;
  y: number;
  r: number;
  color: number;
  life: number;
  max: number;
}

let fontInstalled = false;
function installFont(): void {
  if (fontInstalled) return;
  fontInstalled = true;
  BitmapFont.install({
    name: "gen-dmg",
    chars: [["0", "9"], "+-!x.,"],
    resolution: 2,
    padding: 6,
    style: { fontFamily: "Arial Black, Arial, sans-serif", fontWeight: "900", fontSize: 44, fill: 0xffffff, stroke: { color: 0x1a0f14, width: 7, join: "round" } },
    dynamicFill: true,
  });
}

export class Fx {
  readonly numbers = new Container();
  private nums: Num[] = [];
  readonly lights: TempLight[] = [];
  private r = rng(99);
  flashColor = 0xffffff;
  flashAmt = 0;
  private flashDecay = 4;
  onBreak: ((x: number, y: number) => void) | null = null;
  claimExplosion: ((ev: Extract<SimEvent, { t: "explosion" }>) => boolean) | null = null;
  noWater: ((x: number, y: number) => boolean) | null = null;
  feel: FlatCameraFeel | null = null;
  playerId = -1;
  private streakT = 0;
  private skidT = 0;

  constructor(private ps: Particles, private tex: SharedTextures, private palette: Palette, private look: BiomeLook, private cam: Camera, private view: "side" | "top") {
    installFont();
  }

  setScene(palette: Palette, look: BiomeLook, view: "side" | "top"): void {
    this.palette = palette;
    this.look = look;
    this.view = view;
  }

  private get dustColor(): number {
    return mix(lighten(this.look.ground, 0.35), hex(this.palette.haze), 0.4);
  }

  dust(x: number, y: number, n: number, spread: number, up: number, dirX = 0, size = 0.32): void {
    const o = this.ps.reset();
    for (let i = 0; i < n; i++) {
      const a = this.r();
      o.tex = this.tex.particle.smoke;
      o.x = x + (this.r() - 0.5) * spread * 0.5;
      o.y = y - 0.05;
      o.vx = (this.r() - 0.5) * spread * 2 + dirX * (1 + this.r());
      o.vy = -up * (0.3 + this.r() * 0.7);
      o.life = 0.35 + a * 0.35;
      o.size = size * (0.6 + this.r() * 0.6);
      o.size1 = o.size * 2;
      o.color = this.dustColor;
      o.alpha = 0.75;
      o.alpha1 = 0;
      o.drag = 4;
      o.gravity = this.view === "side" ? 1.5 : 0;
      o.rot = this.r() * 6;
      o.vr = (this.r() - 0.5) * 3;
      o.add = false;
      o.stretch = 0;
      this.ps.emit(o);
    }
  }

  sparks(x: number, y: number, color: number, n: number, speed = 9, dir = -1, cone = Math.PI * 2): void {
    const o = this.ps.reset();
    for (let i = 0; i < n; i++) {
      const a = dir < -0.5 ? this.r() * Math.PI * 2 : dir + (this.r() - 0.5) * cone;
      const sp = speed * (0.4 + this.r() * 0.8);
      o.tex = this.tex.particle.spark;
      o.x = x;
      o.y = y;
      o.vx = Math.cos(a) * sp;
      o.vy = Math.sin(a) * sp;
      o.life = 0.18 + this.r() * 0.22;
      o.size = 0.16 + this.r() * 0.1;
      o.size1 = 0.05;
      o.color = i % 3 === 0 ? 0xffffff : color;
      o.alpha = 1;
      o.alpha1 = 0;
      o.add = true;
      o.drag = 5;
      o.gravity = this.view === "side" ? 10 : 0;
      o.stretch = 0.06;
      this.ps.emit(o);
    }
  }

  ring(x: number, y: number, color: number, r0: number, r1: number, life = 0.35, add = true, alpha = 0.9): void {
    const o = this.ps.reset();
    o.tex = this.tex.particle.ring;
    o.x = x;
    o.y = y;
    o.life = life;
    o.size = r0 * 2;
    o.size1 = r1 * 2;
    o.color = color;
    o.alpha = alpha;
    o.alpha1 = 0;
    o.add = add;
    this.ps.emit(o);
  }

  glow(x: number, y: number, color: number, r: number, life: number, alpha = 0.9): void {
    const o = this.ps.reset();
    o.tex = this.tex.glow;
    o.x = x;
    o.y = y;
    o.life = life;
    o.size = r * 2;
    o.size1 = r * 2.6;
    o.color = color;
    o.alpha = alpha;
    o.alpha1 = 0;
    o.add = true;
    this.ps.emit(o);
  }

  stars(x: number, y: number, color: number, n: number, spread = 0.6, up = 2): void {
    const o = this.ps.reset();
    for (let i = 0; i < n; i++) {
      o.tex = this.tex.particle.star;
      o.x = x + (this.r() - 0.5) * spread;
      o.y = y + (this.r() - 0.5) * spread;
      o.vx = (this.r() - 0.5) * 2;
      o.vy = -up * (0.4 + this.r());
      o.life = 0.45 + this.r() * 0.4;
      o.size = 0.22 + this.r() * 0.18;
      o.size1 = 0;
      o.color = i % 2 ? 0xffffff : color;
      o.alpha = 1;
      o.alpha1 = 0.2;
      o.add = true;
      o.drag = 2;
      o.vr = 3;
      this.ps.emit(o);
    }
  }

  debris(x: number, y: number, color: number, n: number): void {
    const o = this.ps.reset();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (this.r() - 0.5) * 2.4;
      const sp = 4 + this.r() * 6;
      o.tex = this.tex.particle.shard;
      o.x = x + (this.r() - 0.5) * 0.6;
      o.y = y - 0.4 + (this.r() - 0.5) * 0.6;
      o.vx = Math.cos(a) * sp;
      o.vy = Math.sin(a) * sp;
      o.life = 0.5 + this.r() * 0.4;
      o.size = 0.18 + this.r() * 0.16;
      o.size1 = 0.1;
      o.color = mix(color, i % 2 ? 0x000000 : 0xffffff, 0.2);
      o.alpha = 1;
      o.alpha1 = 0;
      o.add = false;
      o.gravity = this.view === "side" ? 22 : 0;
      o.drag = this.view === "side" ? 0.5 : 4;
      o.rot = this.r() * 6;
      o.vr = (this.r() - 0.5) * 16;
      this.ps.emit(o);
    }
  }

  droplets(x: number, y: number, color: number, n: number): void {
    const o = this.ps.reset();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (this.r() - 0.5) * 1.6;
      const sp = 3 + this.r() * 5;
      o.tex = this.tex.particle.dot;
      o.x = x;
      o.y = y;
      o.vx = Math.cos(a) * sp;
      o.vy = Math.sin(a) * sp;
      o.life = 0.5;
      o.size = 0.14;
      o.size1 = 0.06;
      o.color = color;
      o.alpha = 0.9;
      o.alpha1 = 0;
      o.gravity = 20;
      o.stretch = 0.03;
      this.ps.emit(o);
    }
  }

  trail(x: number, y: number, color: number, size: number, life = 0.25, add = true): void {
    const o = this.ps.reset();
    o.tex = this.tex.particle.dot;
    o.x = x + (this.r() - 0.5) * size * 0.3;
    o.y = y + (this.r() - 0.5) * size * 0.3;
    o.life = life;
    o.size = size;
    o.size1 = size * 0.2;
    o.color = color;
    o.alpha = 0.7;
    o.alpha1 = 0;
    o.add = add;
    this.ps.emit(o);
  }

  flame(x: number, y: number, size: number, dirY = -1): void {
    const o = this.ps.reset();
    o.tex = this.tex.particle.dot;
    o.x = x + (this.r() - 0.5) * size * 0.5;
    o.y = y;
    o.vx = (this.r() - 0.5) * 0.6;
    o.vy = dirY * (1.5 + this.r() * 1.5);
    o.life = 0.35 + this.r() * 0.25;
    o.size = size;
    o.size1 = size * 0.2;
    o.color = this.r() < 0.5 ? 0xffb040 : 0xff6a20;
    o.alpha = 0.9;
    o.alpha1 = 0;
    o.add = true;
    this.ps.emit(o);
  }

  puff(x: number, y: number, color: number, size: number, size1: number, life: number, alpha: number, vx = 0, vy = 0): void {
    const o = this.ps.reset();
    o.tex = this.tex.particle.smoke;
    o.x = x + (this.r() - 0.5) * size * 0.4;
    o.y = y + (this.r() - 0.5) * size * 0.4;
    o.vx = vx + (this.r() - 0.5) * 0.4;
    o.vy = vy;
    o.life = life * (0.8 + this.r() * 0.4);
    o.size = size;
    o.size1 = size1;
    o.color = color;
    o.alpha = alpha;
    o.alpha1 = 0;
    o.drag = 0.6;
    o.rot = this.r() * 6;
    o.vr = (this.r() - 0.5) * 1.2;
    o.add = false;
    this.ps.emit(o);
  }

  explosion(x: number, y: number, r: number, element: string): void {
    const col = element && element !== "none" ? elementColor(element) : 0xffa040;
    this.glow(x, y, lighten(col, 0.5), r * 1.3, 0.3, 1);
    this.ring(x, y, lighten(col, 0.3), r * 0.3, r * 1.15, 0.35);
    this.ring(x, y, 0xffffff, r * 0.2, r * 0.8, 0.22);
    this.sparks(x, y, col, 18 + Math.round(r * 6), 10 + r * 2);
    const o = this.ps.reset();
    for (let i = 0; i < 10; i++) {
      const a = this.r() * Math.PI * 2;
      o.tex = this.tex.particle.smoke;
      o.x = x + Math.cos(a) * r * 0.3;
      o.y = y + Math.sin(a) * r * 0.3;
      o.vx = Math.cos(a) * r * 1.6;
      o.vy = Math.sin(a) * r * 1.6 - 1;
      o.life = 0.6 + this.r() * 0.4;
      o.size = r * 0.6;
      o.size1 = r * 1.3;
      o.color = mix(0x3a3036, hex(this.palette.shadow), 0.4);
      o.alpha = 0.6;
      o.alpha1 = 0;
      o.drag = 3;
      o.vr = 1;
      this.ps.emit(o);
    }
    this.lights.push({ x, y, r: r * 3.2, color: col, life: 0, max: 0.35 });
    this.cam.addTrauma(Math.min(0.7, 0.2 + r * 0.12));
  }

  damageNumber(x: number, y: number, value: number, color: number, big: boolean): void {
    let n = this.nums.find((q) => q.life >= q.max);
    if (!n) {
      if (this.nums.length >= 28) n = this.nums[0]!;
      else {
        const t = new BitmapText({ text: "", style: { fontFamily: "gen-dmg", fontSize: 44 } });
        t.anchor.set(0.5);
        this.numbers.addChild(t);
        n = { t, x: 0, y: 0, vy: 0, life: 1, max: 1, big: false };
        this.nums.push(n);
      }
    }
    n.t.text = String(Math.max(1, Math.round(value)));
    n.t.style.fill = color;
    n.x = x + (this.r() - 0.5) * 0.4;
    n.y = y - 0.6;
    n.vy = -4.5;
    n.life = 0;
    n.max = big ? 0.9 : 0.7;
    n.big = big;
    n.t.visible = true;
  }

  private own(n: number, id: number): number {
    const F = this.feel;
    return F && id === this.playerId ? Math.max(1, Math.round(n * F.dust)) : n;
  }

  motion(dt: number, e: { x: number; y: number; vx: number; vy: number; facing: number; grounded: boolean }, top: number): void {
    const F = this.feel;
    if (!F) return;
    const side = this.view === "side";
    const vx = e.vx, vy = side ? 0 : e.vy;
    const speed = Math.hypot(vx, vy);
    this.streakT -= dt;
    if (F.streak > 0 && speed > top * FEEL_FX.streak.from && this.streakT <= 0) {
      this.streakT = FEEL_FX.streak.every;
      const o = this.ps.reset();
      const ux = vx / speed, uy = vy / speed;
      const across = (this.r() - 0.5) * FEEL_FX.streak.reach;
      o.tex = this.tex.particle.dot;
      o.x = e.x - ux * 0.5 + (side ? 0 : -uy * across);
      o.y = (side ? e.y - 0.75 + across * 0.9 : e.y - 0.3 + ux * across) - uy * 0.5;
      o.vx = -ux * speed * 0.35;
      o.vy = -uy * speed * 0.35;
      o.life = FEEL_FX.streak.life;
      o.size = FEEL_FX.streak.size;
      o.size1 = FEEL_FX.streak.size * 0.4;
      o.color = lighten(hex(this.palette.haze), 0.5);
      o.alpha = 0.55 * F.streak;
      o.alpha1 = 0;
      o.add = true;
      o.stretch = 0.09;
      this.ps.emit(o);
    }
    this.skidT -= dt;
    if (side && e.grounded && e.facing * vx < 0 && Math.abs(vx) > FEEL_FX.skid.speed && this.skidT <= 0) {
      this.skidT = FEEL_FX.skid.every;
      this.dust(e.x + Math.sign(vx) * 0.3, e.y, Math.max(1, Math.round(F.dust)), 0.3, 0.5, Math.sign(vx) * 1.5, FEEL_FX.skid.size);
    }
  }

  landed(x: number, y: number): void {
    const F = this.feel;
    if (!F) return;
    this.cam.land(1);
    if (F.ring > 0) {
      this.ring(x, y, lighten(this.dustColor, 0.3), 0.25, 0.9 * F.ring, 0.3, false, 0.55);
      this.cam.addTrauma(0.1 * F.ring);
    }
  }

  private strokes(): Strokes {
    return {
      sparks: (x, y, c, n, speed) => this.sparks(x, y, c, n, speed),
      ring: (x, y, c, a, b, life) => this.ring(x, y, c, a, b, life),
      glow: (x, y, c, r, life, a) => this.glow(x, y, c, r, life, a),
      stars: (x, y, c, n, spread) => this.stars(x, y, c, n, spread),
      debris: (x, y, c, n) => this.debris(x, y, c, n),
      droplets: (x, y, c, n) => this.droplets(x, y, c, n),
      puff: (x, y, c, size, life, a, rise) => this.puff(x, y, c, size, size * 2, life, a, 0, -rise),
      light: (x, y, r, color, life) => this.lights.push({ x, y, r, color, life: 0, max: life }),
      shake: (n) => this.cam.addTrauma(n),
    };
  }

  handle(ev: SimEvent): void {
    switch (ev.t) {
      case "power":
        return powerReaction(ev, this.strokes());
      case "stuff":
        return stuffReaction(ev, this.strokes());
      case "hit": {
        const col = elementColor(ev.element);
        const n = Math.min(16, 5 + Math.round(ev.dmg / 6));
        this.sparks(ev.x, ev.y, col, ev.crit ? n * 2 : n, ev.crit ? 12 : 9);
        this.glow(ev.x, ev.y, col, ev.crit ? 0.9 : 0.55, 0.12);
        if (ev.crit) this.ring(ev.x, ev.y, 0xffffff, 0.2, 1.1, 0.25);
        if (ev.dmg > 0) this.damageNumber(ev.x, ev.y, ev.dmg, ev.crit ? hex(this.palette.accent) : 0xffffff, ev.crit);
        this.cam.addTrauma(ev.crit ? 0.22 : 0.08);
        break;
      }
      case "player_hurt":
        this.sparks(ev.x, ev.y, 0xff4a4a, 10, 8);
        this.damageNumber(ev.x, ev.y, ev.dmg, 0xff5a5a, false);
        this.flash(0xff2a2a, 0.22, 5);
        this.cam.addTrauma(0.35);
        break;
      case "blocked":
        this.sparks(ev.x, ev.y, 0xbfe6ff, 8, 7);
        this.ring(ev.x, ev.y, 0xbfe6ff, 0.2, 0.8, 0.2);
        break;
      case "death": {
        const big = ev.kind === "boss";
        const col = big ? hex(this.palette.accent) : lighten(hex(this.palette.key), 0.2);
        this.glow(ev.x, ev.y - 0.6, col, big ? 3 : 1, big ? 0.6 : 0.25);
        this.ring(ev.x, ev.y - 0.6, col, 0.2, big ? 4 : 1.4, big ? 0.6 : 0.35);
        this.stars(ev.x, ev.y - 0.6, col, big ? 30 : 8, big ? 2 : 0.8, 3);
        this.dust(ev.x, ev.y, big ? 16 : 6, big ? 3 : 1, 1.5, 0, big ? 0.8 : 0.4);
        if (big) this.cam.addTrauma(0.8);
        break;
      }
      case "spawn":
        if (ev.kind === "enemy" || ev.kind === "boss") {
          this.ring(ev.x, ev.y - 0.5, hex(this.palette.accent), 0.2, 1.2, 0.3);
          this.dust(ev.x, ev.y, 6, 1, 1);
        }
        break;
      case "move_fx":
        switch (ev.fx) {
          case "jump":
            this.dust(ev.x, ev.y, this.own(5, ev.id), 0.8, 0.6);
            break;
          case "double_jump":
            this.ring(ev.x, ev.y, 0xffffff, 0.2, 0.9, 0.3, true, 0.7);
            this.stars(ev.x, ev.y, hex(this.palette.accent), 4, 0.4, 0.5);
            break;
          case "land":
            this.dust(ev.x, ev.y, this.own(8, ev.id), 1.6, 0.4, 0, 0.36);
            break;
          case "step":
            if (this.r() < 0.6 * (this.feel && ev.id === this.playerId ? this.feel.dust : 1)) this.dust(ev.x, ev.y, 1, 0.3, 0.3, 0, 0.22);
            break;
          case "dash":
            this.dust(ev.x, ev.y - 0.5, this.own(6, ev.id), 0.6, 0.2, 0, 0.3);
            this.ring(ev.x, ev.y - 0.6, 0xffffff, 0.3, 1.2, 0.25, true, 0.6);
            break;
          case "wall_jump":
            this.dust(ev.x, ev.y - 0.6, 6, 0.8, 0.6);
            break;
          case "ground_pound":
            this.dust(ev.x, ev.y, 16, 3, 0.8, 0, 0.5);
            this.ring(ev.x, ev.y, 0xffffff, 0.3, 2.2, 0.35, true, 0.7);
            this.cam.addTrauma(0.45);
            break;
          case "splash":
            if (this.noWater?.(ev.x, ev.y)) break;
            this.droplets(ev.x, ev.y, lighten(this.look.water, 0.4), 12);
            this.ring(ev.x, ev.y, 0xffffff, 0.2, 1, 0.4, false, 0.6);
            break;
          case "bounce":
            this.ring(ev.x, ev.y, hex(this.palette.accent), 0.2, 1, 0.3);
            this.stars(ev.x, ev.y, 0xffffff, 5);
            break;
        }
        break;
      case "shoot":
        this.glow(ev.x, ev.y, elementColor(ev.variant), 0.5, 0.1);
        break;
      case "tell":
        this.stars(ev.x, ev.y - 1, hex(this.palette.accent), 3, 0.3, 0.5);
        break;
      case "explosion":
        if (this.claimExplosion?.(ev)) break;
        this.explosion(ev.x, ev.y, ev.r, ev.element);
        break;
      case "pickup":
        this.stars(ev.x, ev.y - 0.3, hex(this.palette.accent), 8, 0.6, 2.5);
        this.ring(ev.x, ev.y - 0.3, hex(this.palette.accent), 0.15, 0.9, 0.3);
        break;
      case "object":
        if (ev.state === "break") {
          this.debris(ev.x, ev.y, this.look.wood, 12);
          this.dust(ev.x, ev.y, 8, 1, 1);
          this.onBreak?.(ev.x, ev.y);
          this.cam.addTrauma(0.15);
        } else if (ev.state === "open") this.stars(ev.x, ev.y - 0.5, hex(this.palette.accent), 10, 0.8, 2);
        else if (ev.state === "on") {
          this.glow(ev.x, ev.y - 0.6, hex(this.palette.key), 1, 0.4);
          this.stars(ev.x, ev.y - 0.6, hex(this.palette.key), 6, 0.5, 1.5);
        } else if (ev.state === "use") this.ring(ev.x, ev.y - 0.5, hex(this.palette.accent), 0.2, 1, 0.3);
        break;
      case "checkpoint":
        this.stars(ev.x, ev.y - 0.5, hex(this.palette.key), 16, 1, 3);
        this.lights.push({ x: ev.x, y: ev.y - 1, r: 6, color: hex(this.palette.key), life: 0, max: 0.8 });
        break;
      case "respawn":
        this.ring(ev.x, ev.y - 0.7, 0xffffff, 0.2, 1.6, 0.5);
        this.stars(ev.x, ev.y - 0.7, hex(this.palette.accent), 10, 1, 1);
        break;
      case "levelup":
      case "ability":
      case "upgrade":
        break;
      case "shake":
        this.cam.addTrauma(Math.min(1, 0.12 + ev.amount * 0.15));
        break;
      case "flash":
        this.flash(hex(ev.color, 0xffffff), 0.6, 4);
        break;
      case "boss":
        if (ev.state === "intro") this.cam.addTrauma(0.5);
        if (ev.state === "phase") {
          this.flash(0xffffff, 0.35, 3);
          this.cam.addTrauma(0.5);
        }
        break;
    }
  }

  flash(color: number, amt: number, decay: number): void {
    if (amt >= this.flashAmt) {
      this.flashColor = color;
      this.flashAmt = amt;
      this.flashDecay = decay;
    }
  }

  update(dt: number): void {
    this.flashAmt = Math.max(0, this.flashAmt - dt * this.flashDecay * this.flashAmt - dt * 0.2);
    for (const n of this.nums) {
      if (n.life >= n.max) continue;
      n.life += dt;
      if (n.life >= n.max) {
        n.t.visible = false;
        continue;
      }
      n.vy += 9 * dt;
      n.y += n.vy * dt;
      const k = n.life / n.max;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.7 : 1.3 - Math.min(0.3, (k - 0.15) * 1.5);
      const s = ((n.big ? 0.6 : 0.42) * pop * T) / 44;
      n.t.scale.set(s);
      n.t.position.set(n.x * T, n.y * T);
      n.t.alpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i]!;
      l.life += dt;
      if (l.life >= l.max) this.lights.splice(i, 1);
    }
  }

  clear(): void {
    for (const n of this.nums) {
      n.life = n.max;
      n.t.visible = false;
    }
    this.lights.length = 0;
    this.flashAmt = 0;
  }

  destroy(): void {
    this.numbers.destroy({ children: true });
  }
}
