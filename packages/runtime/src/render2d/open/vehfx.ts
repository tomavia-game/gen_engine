/**
 * Vehicle destruction effects in the 2D open-world fallback (docs/feedback/streams/b-visuals.md,
 * Design 2 to 4): the blast (flash, fireball or the `fx:explosion` flipbook, shock ring, sparks,
 * debris that flies out and stops, a smoke column, a light, shake, a scorch mark), the one-shot
 * puffs of a stage change, sparks and dust at a crash, tyre smoke and skid marks on a skid.
 *
 * `vehEvent` and `vehicleBlast` are plain code over the narrow `VehSink` (the presentation probes
 * record it); `VehFxLayer` is the sink's Pixi side: pooled decals on the ground (scorch and skid
 * marks), pooled debris pieces, flipbook sprites and the smoke columns that run on time. The
 * particle emitters are render2d/fx.ts's (Fx satisfies `VehEmitters`).
 */
import { Container, Sprite, Texture } from "pixi.js";
import type { SimEvent } from "@gen/spec";
import { VEHICLE } from "@gen/spec";
import type { AssetLibrary, VisualFrame } from "../../assets/library";
import { rng } from "../../assets/hash";
import { makeCanvas } from "../../assets/procedural";
import { T } from "../context";
import { flameWobble, loopFrame, seqFrame, smokeArtTint } from "../../render3d/open/wreckPlan";
import { BLAST2D, BlastClaims, DECALS, DecalPool, MIN_FLIP, SMOKE_DARK, SMOKE_LIGHT, crashFx, debrisAlpha, debrisAt, debrisCount, emitOnTime, flipFrame, rearWheels } from "./wreck2d";

/** The emitters of render2d/fx.ts this module uses. */
export interface VehEmitters {
  dust(x: number, y: number, n: number, spread: number, up: number, dirX?: number, size?: number): void;
  sparks(x: number, y: number, color: number, n: number, speed?: number, dir?: number, cone?: number): void;
  ring(x: number, y: number, color: number, r0: number, r1: number, life?: number, add?: boolean, alpha?: number): void;
  glow(x: number, y: number, color: number, r: number, life: number, alpha?: number): void;
  flame(x: number, y: number, size: number, dirY?: number): void;
  puff(x: number, y: number, color: number, size: number, size1: number, life: number, alpha: number, vx?: number, vy?: number): void;
  flash(color: number, amt: number, decay: number): void;
  handle(ev: SimEvent): void;
  readonly lights: { x: number; y: number; r: number; color: number; life: number; max: number }[];
}

/** Everything a vehicle effect can do: the emitters plus the layer's pooled pieces. */
export interface VehSink extends VehEmitters {
  /** Play the `fx:explosion` flipbook; false when the bundle has none (the procedural fireball draws instead). */
  flipbook(x: number, y: number, size: number): boolean;
  /** One thrown piece: out along (vx, vy) tiles, hopping `up`, `size` tiles; metal art when the bundle has it. */
  piece(x: number, y: number, vx: number, vy: number, up: number, size: number): void;
  /** A smoke column rising over the next seconds. */
  column(x: number, y: number, r: number): void;
  scorch(x: number, y: number, r: number): void;
  skid(x0: number, y0: number, x1: number, y1: number, dir: number, len: number): void;
  /**
   * One painted flame (`fx:fire`) standing this frame with its foot at (x, y), `h` tiles tall,
   * loop phase 0..1; false when the bundle has none (the procedural flames draw instead).
   */
  flameArt?(x: number, y: number, h: number, phase: number, alpha: number): boolean;
  /** One painted smoke puff (`fx:smoke`), the arguments of `puff`; false when the bundle has none. */
  puffArt?(x: number, y: number, color: number, size: number, size1: number, life: number, alpha: number, vx?: number, vy?: number): boolean;
}

/** What the vehicle layer knows about a vehicle (its own record, so a blast keeps the heading). */
export interface VehInfo {
  x: number;
  y: number;
  dir: number;
  /** Length and width, tiles. */
  len: number;
  wid: number;
  speed: number;
  /** A mount: an animal gets no smoke puff, sparks, flames or blast. */
  animal?: boolean;
}

const r = rng(4242);

/** Draw a vehicle's blast at (x, y), radius `R`, the body heading `dir`. Returns how many effect calls it made. */
export function vehicleBlast(s: VehSink, x: number, y: number, R: number, dir: number, quality: "low" | "high"): number {
  let n = 0;
  const call = (f: () => void) => {
    f();
    n++;
  };
  const q = quality === "low" ? 0.5 : 1;
  call(() => s.flash(0xffffff, BLAST2D.flash, BLAST2D.flashDecay));
  call(() => s.glow(x, y, 0xfff0c0, R * 1.2, 0.18, 1));
  if (!s.flipbook(x, y, R * BLAST2D.flipSize)) {
    // Layered fireball: a white-hot core, an orange body that rolls out, a dark edge.
    const puffs = Math.round(BLAST2D.fireballPuffs * q);
    for (let i = 0; i < puffs; i++) {
      const a = r() * Math.PI * 2, d = r() * R * 0.45, hot = i < puffs * 0.3;
      const sp = R * (0.6 + r() * 0.9);
      call(() => s.puff(x + Math.cos(a) * d, y + Math.sin(a) * d, hot ? 0xffe8a0 : i % 2 ? 0xff8a2a : 0xe4501c, R * 0.45, R * (hot ? 0.8 : 1.1), BLAST2D.fireballLife * (hot ? 0.5 : 0.9), 0.95, Math.cos(a) * sp, Math.sin(a) * sp - 0.6));
    }
    for (let i = 0; i < 6 * q; i++) call(() => s.flame(x + (r() - 0.5) * R * 0.8, y + (r() - 0.5) * R * 0.6, R * 0.55));
  }
  call(() => s.ring(x, y, 0xffd8a0, R * 0.3, R * BLAST2D.ringTo, BLAST2D.ringLife, true, 0.9));
  call(() => s.ring(x, y, 0xffffff, R * 0.2, R * 0.9, 0.22, true, 0.8));
  call(() => s.sparks(x, y, 0xffb050, Math.round(BLAST2D.sparks * q), 11 + R * 2));
  // Debris: 6 to 10 pieces thrown away from the body, more along its length.
  const pieces = debrisCount(r());
  const fx = Math.cos(dir), fy = Math.sin(dir);
  for (let i = 0; i < pieces; i++) {
    const a = (i / pieces) * Math.PI * 2 + r() * 0.6;
    const sp = R * (1.4 + r() * 1.6);
    const along = Math.cos(a) * 1.3, side = Math.sin(a);
    call(() => s.piece(x + fx * 0.3, y + fy * 0.3, (fx * along - fy * side) * sp, (fy * along + fx * side) * sp, 0.6 + r() * 0.9, 0.35 + r() * 0.25));
  }
  call(() => s.column(x, y, R));
  call(() => s.lights.push({ x, y, r: R * BLAST2D.lightR, color: 0xffa040, life: 0, max: BLAST2D.lightLife }));
  call(() => s.handle({ t: "shake", amount: (BLAST2D.shake - 0.12) / 0.15 }));
  call(() => s.scorch(x, y, R * BLAST2D.scorch));
  return n;
}

/**
 * The effects of one event for vehicles: `destruct` (a puff at dented and smoking, the blast at
 * wreck unless the explosion drew it), `explosion` from a vehicle, `crash`, a `vehicle` skid.
 * `info` is the layer's record of a vehicle by id (with no id: the burning vehicle nearest the
 * place, as an explosion without `source` from an older sim). Returns how many effect calls it
 * made, or -1 for an explosion whose blast was already drawn.
 */
export function vehEvent(s: VehSink, ev: SimEvent, info: (id: number | undefined, x?: number, y?: number) => VehInfo | null, claims: BlastClaims, quality: "low" | "high"): number {
  let n = 0;
  const call = (f: () => void) => {
    f();
    n++;
  };
  switch (ev.t) {
    case "destruct":
      // An animal is hurt, then gone: none of a machine's stage effects.
      if (info(ev.id)?.animal) {
        // The sim's one event for a mount: it is hurt and runs off. A scuff of dust where it stood, nothing else.
        if (ev.stage === "gone") call(() => s.dust(ev.x, ev.y, 6, 1.2, 0.3, 0, 0.5));
        break;
      }
      if (ev.stage === "dented") {
        call(() => s.puff(ev.x, ev.y, SMOKE_LIGHT, 0.5, 1.1, 0.9, 0.6, 0, -0.6));
        call(() => s.sparks(ev.x, ev.y, 0xffd080, 4, 4));
      } else if (ev.stage === "smoking") {
        call(() => s.puff(ev.x, ev.y, SMOKE_DARK, 0.7, 1.6, 1.4, 0.75, 0, -0.8));
        call(() => s.sparks(ev.x, ev.y, 0xffb050, 10, 5));
      } else if (ev.stage === "burning") {
        // The body catches: a burst of flame over it and a pop of light.
        for (let i = 0; i < 5; i++) call(() => s.flame(ev.x + (r() - 0.5) * 1.2, ev.y + (r() - 0.5) * 0.6, 0.9));
        call(() => s.glow(ev.x, ev.y, 0xffa040, 1.4, 0.3, 0.9));
      } else if (ev.stage === "wreck" && !claims.claimed(ev.x, ev.y, ev.id)) {
        claims.remember(ev.x, ev.y, ev.id);
        const v = info(ev.id);
        n += vehicleBlast(s, ev.x, ev.y, VEHICLE.explodeRadius, v?.dir ?? ev.dir, quality);
      } else if (ev.stage === "gone") {
        call(() => s.dust(ev.x, ev.y, 4, 1, 0.3, 0, 0.45));
      }
      break;
    case "explosion": {
      if (claims.claimed(ev.x, ev.y, ev.source)) return -1;
      const v = info(ev.source, ev.x, ev.y);
      if (!v) break;
      // An animal does not explode: nothing is drawn, the generic burst included.
      if (v.animal) return -1;
      claims.remember(ev.x, ev.y, ev.source);
      n += vehicleBlast(s, ev.x, ev.y, ev.r, v.dir, quality);
      break;
    }
    case "crash": {
      const c = crashFx(ev.speed);
      const nx = ev.nx ?? 0, ny = ev.ny ?? 0;
      const has = nx !== 0 || ny !== 0;
      // Sparks fly back off the surface hit (along the normal), dust settles at the impact.
      call(() => s.sparks(ev.x, ev.y, 0xffd890, c.sparks, c.sparkSpeed, has ? Math.atan2(ny, nx) : -1, has ? 1.8 : Math.PI * 2));
      call(() => s.dust(ev.x, ev.y, c.dust, c.spread, 0.6, nx, 0.4));
      if (c.shake > 0) call(() => s.handle({ t: "shake", amount: c.shake }));
      break;
    }
    case "vehicle":
      if (ev.state === "skid") {
        const v = info(ev.id);
        const dir = v?.dir ?? 0, len = v?.len ?? 1.9, wid = v?.wid ?? 1;
        const [x0, y0, x1, y1] = rearWheels(v?.x ?? ev.x, v?.y ?? ev.y, dir, len, wid);
        call(() => s.skid(x0, y0, x1, y1, dir, Math.min(1.6, 0.5 + (v?.speed ?? 8) * 0.06)));
        call(() => s.puff(x0, y0, 0xd8d6d2, 0.35, 0.9, 0.7, 0.55, -Math.cos(dir) * 0.6, -Math.sin(dir) * 0.6));
        call(() => s.puff(x1, y1, 0xd8d6d2, 0.35, 0.9, 0.7, 0.55, -Math.cos(dir) * 0.6, -Math.sin(dir) * 0.6));
      }
      break;
  }
  return n;
}

/* ------------------------------------------------------------ Pixi side */

interface Piece {
  s: Sprite;
  on: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  up: number;
  t: number;
  vr: number;
}

interface Book {
  s: Sprite;
  on: boolean;
  ms: number;
}

interface Puff2 {
  s: Sprite;
  on: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  size1: number;
  life: number;
  t: number;
  alpha: number;
}

/** Painted smoke puffs alive at once (oldest reused). */
const PUFF_CAP = { high: 160, low: 72 } as const;

interface Column {
  on: boolean;
  x: number;
  y: number;
  r: number;
  t: number;
  acc: number;
}

/** Debris pieces in flight or lying at once (oldest reused). */
const PIECE_CAP = { high: 40, low: 20 } as const;

/**
 * The 2D layer of vehicle effects: decals (scorch and skid marks) and resting debris on the
 * ground under the entities, flipbook fireballs over them, smoke columns that emit on time.
 * Everything is pooled: sprites are made once up to their caps and reused.
 */
export class VehFxLayer implements VehSink {
  /** On the ground, under every entity: scorch and skid marks, then debris. */
  readonly ground = new Container();
  /** Over the entities: flipbook fireballs. */
  readonly over = new Container();
  readonly claims = new BlastClaims();
  private scorches: DecalPool;
  private skids: DecalPool;
  private scorchSprites: Sprite[] = [];
  private skidSprites: Sprite[] = [];
  private decalRoot = new Container();
  private pieceRoot = new Container();
  private pieces: Piece[] = [];
  private nextPiece = 0;
  private books: Book[] = [];
  private columns: Column[] = [];
  private art: { explosion: VisualFrame[] | null; debris: VisualFrame[] | null; scorch: VisualFrame[] | null; fire: VisualFrame[] | null; smoke: VisualFrame[] | null } | null = null;
  /** Painted smoke under the flames, both over the entities. */
  private smokeRoot = new Container();
  private flameRoot = new Container();
  private puffs: Puff2[] = [];
  private nextPuff = 0;
  private flameSprites: Sprite[] = [];
  private flames: { x: number; y: number; h: number; phase: number; alpha: number }[] = [];
  private time = 0;
  private artCheck = 0;
  private scorchTex: Texture;
  private skidTex: Texture;

  constructor(private lib: AssetLibrary, private fx: VehEmitters, private shard: Texture, private quality: "low" | "high") {
    const sc = DECALS.scorch, sk = DECALS.skid;
    this.scorches = new DecalPool(sc.cap[quality], sc.hold, sc.fade);
    this.skids = new DecalPool(sk.cap[quality], sk.hold, sk.fade);
    this.scorchTex = lib.canvasTexture("ow-scorch", () => scorchCanvas(128));
    this.skidTex = lib.canvasTexture("ow-skid", () => skidCanvas());
    this.ground.addChild(this.decalRoot, this.pieceRoot);
    this.over.addChild(this.smokeRoot, this.flameRoot);
    this.over.zIndex = 1e9;
  }

  /* --- emitters: Fx's own */
  dust(x: number, y: number, n: number, spread: number, up: number, dirX?: number, size?: number): void { this.fx.dust(x, y, n, spread, up, dirX, size); }
  sparks(x: number, y: number, color: number, n: number, speed?: number, dir?: number, cone?: number): void { this.fx.sparks(x, y, color, n, speed, dir, cone); }
  ring(x: number, y: number, color: number, r0: number, r1: number, life?: number, add?: boolean, alpha?: number): void { this.fx.ring(x, y, color, r0, r1, life, add, alpha); }
  glow(x: number, y: number, color: number, rr: number, life: number, alpha?: number): void { this.fx.glow(x, y, color, rr, life, alpha); }
  flame(x: number, y: number, size: number, dirY?: number): void { this.fx.flame(x, y, size, dirY); }
  puff(x: number, y: number, color: number, size: number, size1: number, life: number, alpha: number, vx?: number, vy?: number): void { this.fx.puff(x, y, color, size, size1, life, alpha, vx, vy); }
  flash(color: number, amt: number, decay: number): void { this.fx.flash(color, amt, decay); }
  handle(ev: SimEvent): void { this.fx.handle(ev); }
  get lights() { return this.fx.lights; }

  /** The bundle's effect art, looked up until it has loaded (or for a while when the slots are absent). */
  private fxArt(dt: number): NonNullable<VehFxLayer["art"]> {
    if (this.art && this.artCheck > 0) {
      this.artCheck -= dt;
      return this.art;
    }
    const get = (name: string, min: number): VisualFrame[] | null => {
      const key = `fx:${name}`;
      if (!this.lib.has(key)) return null;
      const v = this.lib.visual(key, `ph:${key}`, () => emptyArt());
      const f = v.placeholder ? null : v.frames.idle ?? null;
      return f && f.length >= min ? f : null;
    };
    this.art = { explosion: get("explosion", MIN_FLIP), debris: get("debris_metal", 2), scorch: get("scorch", 1), fire: get("fire", MIN_FLIP), smoke: get("smoke", MIN_FLIP) };
    const pending = (["explosion", "debris_metal", "scorch", "fire", "smoke"] as const).some((k, i) => this.lib.has(`fx:${k}`) && !Object.values(this.art!)[i]);
    this.artCheck = pending ? 0.5 : Infinity;
    return this.art;
  }

  flipbook(x: number, y: number, size: number): boolean {
    const f = this.fxArt(0).explosion;
    if (!f) return false;
    let b = this.books.find((q) => !q.on);
    if (!b) {
      if (this.books.length >= 4) b = this.books[0]!;
      else {
        const s = new Sprite(f[0]!.tex);
        this.over.addChild(s);
        b = { s, on: false, ms: 0 };
        this.books.push(b);
      }
    }
    b.on = true;
    b.ms = 0;
    b.s.texture = f[0]!.tex;
    b.s.anchor.set(f[0]!.ax, f[0]!.ay);
    b.s.position.set(x * T, y * T);
    b.s.scale.set((size * T) / Math.max(1, f[0]!.tex.width));
    b.s.visible = true;
    return true;
  }

  flameArt(x: number, y: number, h: number, phase: number, alpha: number): boolean {
    if (!this.fxArt(0).fire) return false;
    this.flames.push({ x, y, h, phase, alpha });
    return true;
  }

  puffArt(x: number, y: number, color: number, size: number, size1: number, life: number, alpha: number, vx = 0, vy = 0): boolean {
    const f = this.fxArt(0).smoke;
    if (!f) return false;
    const cap = PUFF_CAP[this.quality];
    let p = this.puffs.find((q) => !q.on);
    if (!p) {
      if (this.puffs.length < cap) {
        const sp = new Sprite(f[0]!.tex);
        this.smokeRoot.addChild(sp);
        p = { s: sp, on: false, x: 0, y: 0, vx: 0, vy: 0, size: 0, size1: 0, life: 0, t: 0, alpha: 0 };
        this.puffs.push(p);
      } else {
        p = this.puffs[this.nextPuff % cap]!;
        this.nextPuff = (this.nextPuff + 1) % cap;
      }
    }
    const j = r();
    Object.assign(p, { on: true, x: x + (j - 0.5) * size * 0.4, y, vx: vx + (r() - 0.5) * 0.4, vy, size, size1, life: life * (0.85 + j * 0.3), t: 0, alpha });
    p.s.tint = smokeArtTint(color);
    p.s.scale.x = j > 0.5 ? -1 : 1;
    p.s.visible = false;
    return true;
  }

  piece(x: number, y: number, vx: number, vy: number, up: number, size: number): void {
    const cap = PIECE_CAP[this.quality];
    let p: Piece;
    if (this.pieces.length < cap) {
      const s = new Sprite(this.shard);
      s.anchor.set(0.5);
      this.pieceRoot.addChild(s);
      p = { s, on: false, x: 0, y: 0, vx: 0, vy: 0, up: 0, t: 0, vr: 0 };
      this.pieces.push(p);
    } else {
      p = this.pieces[this.nextPiece]!;
      this.nextPiece = (this.nextPiece + 1) % cap;
    }
    const art = this.fxArt(0).debris;
    const i = this.pieces.indexOf(p);
    if (art) {
      const f = art[i % art.length]!;
      p.s.texture = f.tex;
      p.s.tint = 0xffffff;
    } else {
      p.s.texture = this.shard;
      p.s.tint = i % 3 === 0 ? 0x5a4a42 : i % 3 === 1 ? 0x2c2826 : 0x77706a;
    }
    p.s.scale.set((size * T) / Math.max(1, p.s.texture.width));
    p.s.rotation = r() * 6;
    Object.assign(p, { on: true, x, y, vx, vy, up, t: 0, vr: (r() - 0.5) * 14 });
    p.s.visible = true;
  }

  column(x: number, y: number, rr: number): void {
    const c = this.columns.find((q) => !q.on) ?? (this.columns.length < 8 ? (this.columns[this.columns.length] = { on: false, x: 0, y: 0, r: 0, t: 0, acc: 0 }) : this.columns[0]!);
    Object.assign(c, { on: true, x, y, r: rr, t: 0, acc: 0 });
  }

  scorch(x: number, y: number, rr: number): void {
    const i = this.scorches.place(x, y, rr * 2, rr * 2, r() * Math.PI * 2, Math.floor(r() * 3));
    const s = this.scorchSprites[i] ?? this.decal(this.scorchSprites);
    const art = this.fxArt(0).scorch;
    const f = art ? art[i % art.length]! : null;
    s.texture = f ? f.tex : this.scorchTex;
    s.anchor.set(0.5);
    // Painted marks are drawn at their diameter; the code-made one is a little larger for its soft edge.
    const d = this.scorches.slots[i]!.len * (f ? 1 : 1.15);
    s.scale.set((d * T) / Math.max(1, s.texture.width));
    s.rotation = this.scorches.slots[i]!.rot;
    s.position.set(x * T, y * T);
  }

  skid(x0: number, y0: number, x1: number, y1: number, dir: number, len: number): void {
    for (const [x, y] of [[x0, y0], [x1, y1]] as const) {
      const i = this.skids.place(x - Math.cos(dir) * len * 0.5, y - Math.sin(dir) * len * 0.5, len, 0.16, dir, 0, 0.75);
      const s = this.skidSprites[i] ?? this.decal(this.skidSprites);
      s.texture = this.skidTex;
      s.anchor.set(0.5);
      s.scale.set((len * T) / this.skidTex.width, (0.16 * T) / this.skidTex.height);
      s.rotation = dir;
      s.position.set(this.skids.slots[i]!.x * T, this.skids.slots[i]!.y * T);
    }
  }

  private decal(list: Sprite[]): Sprite {
    const s = new Sprite(Texture.EMPTY);
    // Skid marks under scorch marks: they are added first and stay first.
    if (list === this.skidSprites) this.decalRoot.addChildAt(s, 0);
    else this.decalRoot.addChild(s);
    list.push(s);
    return s;
  }

  /** The painted flames asked for this frame (pooled sprites, hidden when unused) and the live painted puffs. */
  private paint(dt: number): void {
    this.time += dt;
    const fire = this.art?.fire;
    let n = 0;
    if (fire) {
      for (const f of this.flames) {
        const s = this.flameSprites[n] ?? this.flameSprites[this.flameSprites.push(newFlame(this.flameRoot, fire[0]!.tex)) - 1]!;
        n++;
        const fr = fire[loopFrame(fire.length, this.time, f.phase)]!;
        s.texture = fr.tex;
        s.anchor.set(fr.ax, fr.ay);
        const k = (f.h * T * flameWobble(this.time, f.phase)) / Math.max(1, fr.tex.height);
        s.scale.set(f.phase > 0.5 ? -k : k, k);
        s.position.set(f.x * T, f.y * T);
        s.alpha = f.alpha;
        s.visible = true;
      }
    }
    for (let i = n; i < this.flameSprites.length; i++) this.flameSprites[i]!.visible = false;
    this.flames.length = 0;
    const smoke = this.art?.smoke;
    for (const p of this.puffs) {
      if (!p.on) continue;
      p.t += dt;
      if (p.t >= p.life || !smoke) {
        p.on = false;
        p.s.visible = false;
        continue;
      }
      const k = Math.exp(-0.6 * dt);
      p.vx *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const u = p.t / p.life;
      const fr = smoke[seqFrame(smoke.length, p.t, p.life)]!;
      p.s.texture = fr.tex;
      p.s.anchor.set(fr.ax, fr.ay);
      const sz = p.size + (p.size1 - p.size) * u;
      const sc = (sz * T) / Math.max(1, fr.tex.width);
      p.s.scale.set(Math.sign(p.s.scale.x || 1) * sc, sc);
      p.s.position.set(p.x * T, p.y * T);
      // The painted puff is denser than the procedural one, and puffs pile up seen from above.
      p.s.alpha = 0.5 * p.alpha * Math.min(1, u * 8) * (u < 0.5 ? 1 : 1 - (u - 0.5) * 2);
      p.s.visible = true;
    }
  }

  /** Advance pooled pieces, flipbooks, columns and decal fades. */
  update(dt: number): void {
    this.fxArt(dt);
    this.paint(dt);
    this.claims.update(dt);
    this.scorches.update(dt);
    this.skids.update(dt);
    for (let i = 0; i < this.scorchSprites.length; i++) {
      const a = this.scorches.alpha(i);
      const s = this.scorchSprites[i]!;
      s.visible = a > 0.01;
      s.alpha = a * 0.92;
    }
    for (let i = 0; i < this.skidSprites.length; i++) {
      const a = this.skids.alpha(i);
      const s = this.skidSprites[i]!;
      s.visible = a > 0.01;
      s.alpha = a;
    }
    for (const p of this.pieces) {
      if (!p.on) continue;
      p.t += dt;
      const a = debrisAlpha(p.t);
      if (a <= 0) {
        p.on = false;
        p.s.visible = false;
        continue;
      }
      const [dx, dy, hop] = debrisAt(p.vx, p.vy, p.up, p.t);
      p.s.position.set((p.x + dx) * T, (p.y + dy - hop) * T);
      if (p.t < BLAST2D.debrisFly) p.s.rotation += p.vr * dt * (1 - p.t / BLAST2D.debrisFly);
      p.s.alpha = a;
    }
    const art = this.art?.explosion;
    for (const b of this.books) {
      if (!b.on) continue;
      b.ms += dt * 1000;
      const k = art ? flipFrame(BLAST2D.flipHold, b.ms) : -1;
      if (k < 0 || !art) {
        b.on = false;
        b.s.visible = false;
        continue;
      }
      const f = art[Math.min(k, art.length - 1)]!;
      b.s.texture = f.tex;
      b.s.alpha = k >= art.length - 2 ? 0.8 : 1;
    }
    const rate = (BLAST2D.smokePuffs / BLAST2D.smokeFor) * (this.quality === "low" ? 0.5 : 1);
    for (const c of this.columns) {
      if (!c.on) continue;
      c.t += dt;
      if (c.t > BLAST2D.smokeFor) {
        c.on = false;
        continue;
      }
      const e = emitOnTime(c.acc, rate, dt);
      c.acc = e.acc;
      const k = 1 - c.t / BLAST2D.smokeFor;
      for (let i = 0; i < e.n; i++) {
        this.fx.puff(c.x + (r() - 0.5) * c.r * 0.5, c.y + (r() - 0.5) * c.r * 0.4, SMOKE_DARK, c.r * 0.45, c.r * (0.9 + 0.4 * k), 2.6, 0.75 * (0.5 + 0.5 * k), (r() - 0.5) * 0.6, -1.4 - r());
      }
    }
  }

  get stats(): { scorch: number; skid: number; debris: number } {
    return { scorch: this.scorches.live, skid: this.skids.live, debris: this.pieces.filter((p) => p.on).length };
  }

  clear(): void {
    this.scorches.clear();
    this.skids.clear();
    for (const p of this.pieces) (p.on = false), (p.s.visible = false);
    for (const b of this.books) (b.on = false), (b.s.visible = false);
    for (const c of this.columns) c.on = false;
    for (const p of this.puffs) (p.on = false), (p.s.visible = false);
    for (const s of this.flameSprites) s.visible = false;
    this.flames.length = 0;
  }

  destroy(): void {
    this.ground.destroy({ children: true });
    this.over.destroy({ children: true });
  }
}

/** A pooled painted flame: bright-blended so it glows over the body. */
function newFlame(root: Container, tex: Texture): Sprite {
  const s = new Sprite(tex);
  s.blendMode = "add";
  root.addChild(s);
  return s;
}

function emptyArt() {
  const [c] = makeCanvas(2, 2);
  return { canvas: c, frames: { idle: [{ x: 0, y: 0, w: 2, h: 2, px: 1, py: 1 }] }, tiles: 1, facing: "none" as const };
}

/** A burn mark seen from above, made in code: a dark centre, a brown ragged edge, a few streaks. */
export function scorchCanvas(px: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(px, px);
  const h = px / 2;
  const rg = g.createRadialGradient(h, h, 0, h, h, h);
  rg.addColorStop(0, "rgba(14,12,11,0.95)");
  rg.addColorStop(0.35, "rgba(22,18,16,0.85)");
  rg.addColorStop(0.65, "rgba(52,36,24,0.5)");
  rg.addColorStop(1, "rgba(60,44,30,0)");
  g.fillStyle = rg;
  g.beginPath();
  // A ragged edge: radius wobbles around the circle.
  const rr = rng(77);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2, k = h * (0.8 + rr() * 0.2);
    if (i === 0) g.moveTo(h + Math.cos(a) * k, h + Math.sin(a) * k);
    else g.lineTo(h + Math.cos(a) * k, h + Math.sin(a) * k);
  }
  g.fill();
  g.strokeStyle = "rgba(18,14,12,0.55)";
  g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const a = rr() * Math.PI * 2;
    g.lineWidth = 1.5 + rr() * 2;
    g.beginPath();
    g.moveTo(h + Math.cos(a) * h * 0.45, h + Math.sin(a) * h * 0.45);
    g.lineTo(h + Math.cos(a) * h * (0.65 + rr() * 0.2), h + Math.sin(a) * h * (0.65 + rr() * 0.2));
    g.stroke();
  }
  return c;
}

/** One tyre mark: a dark strip that fades in at its start and out at its end. */
function skidCanvas(): HTMLCanvasElement {
  const [c, g] = makeCanvas(64, 8);
  const lg = g.createLinearGradient(0, 0, 64, 0);
  lg.addColorStop(0, "rgba(20,18,18,0)");
  lg.addColorStop(0.2, "rgba(20,18,18,0.8)");
  lg.addColorStop(0.8, "rgba(20,18,18,0.8)");
  lg.addColorStop(1, "rgba(20,18,18,0)");
  g.fillStyle = lg;
  g.fillRect(0, 1, 64, 6);
  return c;
}
