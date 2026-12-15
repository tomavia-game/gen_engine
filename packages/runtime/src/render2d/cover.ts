/**
 * Scenery that covers someone the player needs to see (issue #209). In the
 * regional top view, planted boundary sprites, hedges and mid decor are sorted
 * with entities by their foot line, so a bush rooted south of the player is drawn
 * over them. This module decides, from drawn boxes and sort lines alone, which of
 * those sprites cover a subject (the player, a threat in view, a person a marker
 * points at), and eases the covering ones to a see-through alpha while they cover
 * and back after.
 *
 * Pure geometry plus a tiny fader over `{ alpha }` objects, so it is tested in
 * Node without a renderer. Drawing only: nothing here reads or changes the sim.
 *
 * Cost: sprites are bucketed once, at build, into a grid of BUCKET-tile cells by
 * their drawn box. Each frame a subject looks only at the buckets its own box
 * touches (a handful of sprites), and the fader steps only sprites that are
 * covering now or still easing back. Nothing walks the whole list per frame.
 */

/** A box in tiles with its sort line: the y (tiles) the renderer sorts it by (zIndex / T). */
export interface CoverBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  foot: number;
}

/** Alpha a covering sprite eases to. Low enough that the figure under it reads, high enough that the plant is still there. */
export const SEE_THROUGH = 0.38;
/** Fraction of the subject's drawn box a sprite must hide to count as covering it. */
export const COVER_MIN = 0.12;
/** Easing rate per second: alpha closes 1 - exp(-RATE * dt) of the gap each frame (about 70 ms half-life). */
export const COVER_RATE = 10;
/** Bucket size of the spatial index, in tiles. */
const BUCKET = 2;

/**
 * How much of `subject`'s drawn box `sprite` hides: the overlapping area over the
 * subject's area, when the sprite is drawn in front of the subject (its foot line
 * is strictly south of the subject's); 0 when it is drawn behind or does not overlap.
 */
export function coverFraction(sprite: CoverBox, subject: CoverBox): number {
  if (sprite.foot <= subject.foot) return 0;
  const w = Math.min(sprite.x1, subject.x1) - Math.max(sprite.x0, subject.x0);
  const h = Math.min(sprite.y1, subject.y1) - Math.max(sprite.y0, subject.y0);
  if (w <= 0 || h <= 0) return 0;
  const area = (subject.x1 - subject.x0) * (subject.y1 - subject.y0);
  return area > 0 ? (w * h) / area : 0;
}

/** Spatial index over a fixed list of boxes. */
export class CoverIndex {
  private cells = new Map<number, number[]>();
  private stamp: Uint32Array;
  private mark = 0;

  constructor(readonly boxes: readonly CoverBox[]) {
    this.stamp = new Uint32Array(boxes.length);
    boxes.forEach((b, i) => {
      for (let cy = Math.floor(b.y0 / BUCKET); cy <= Math.floor(b.y1 / BUCKET); cy++)
        for (let cx = Math.floor(b.x0 / BUCKET); cx <= Math.floor(b.x1 / BUCKET); cx++) {
          const k = key(cx, cy);
          const list = this.cells.get(k);
          if (list) list.push(i);
          else this.cells.set(k, [i]);
        }
    });
  }

  /** Indices of boxes that cover `subject` by at least `min` of its area, in index order. */
  covering(subject: CoverBox, min = COVER_MIN, out: number[] = []): number[] {
    out.length = 0;
    this.mark = (this.mark + 1) >>> 0 || 1;
    if (this.mark === 1) this.stamp.fill(0);
    for (let cy = Math.floor(subject.y0 / BUCKET); cy <= Math.floor(subject.y1 / BUCKET); cy++)
      for (let cx = Math.floor(subject.x0 / BUCKET); cx <= Math.floor(subject.x1 / BUCKET); cx++) {
        const list = this.cells.get(key(cx, cy));
        if (!list) continue;
        for (const i of list) {
          if (this.stamp[i] === this.mark) continue;
          this.stamp[i] = this.mark;
          if (coverFraction(this.boxes[i]!, subject) >= min) out.push(i);
        }
      }
    return out.sort((a, b) => a - b);
  }

  /** How many boxes a query of `subject` would test (for the cost note and its test). */
  candidates(subject: CoverBox): number {
    const seen = new Set<number>();
    for (let cy = Math.floor(subject.y0 / BUCKET); cy <= Math.floor(subject.y1 / BUCKET); cy++)
      for (let cx = Math.floor(subject.x0 / BUCKET); cx <= Math.floor(subject.x1 / BUCKET); cx++) for (const i of this.cells.get(key(cx, cy)) ?? []) seen.add(i);
    return seen.size;
  }
}

/** Covering indices of a list without an index (the reference the index is tested against). */
export function coveringSprites(boxes: readonly CoverBox[], subject: CoverBox, min = COVER_MIN): number[] {
  const out: number[] = [];
  boxes.forEach((b, i) => {
    if (coverFraction(b, subject) >= min) out.push(i);
  });
  return out;
}

const key = (cx: number, cy: number) => (cy + 4096) * 8192 + (cx + 4096);

/** The parts of a Pixi sprite `spriteBox` reads (duck-typed so tests need no renderer). */
export interface BoxSource {
  x: number;
  y: number;
  zIndex: number;
  anchor: { x: number; y: number };
  scale: { x: number; y: number };
  texture: { width: number; height: number };
}

/** A sprite's drawn box and sort line in tiles (`T` pixels per tile), mirrored sprites included. */
export function spriteBox(s: BoxSource, T: number): CoverBox {
  const w = s.texture.width * Math.abs(s.scale.x), h = s.texture.height * Math.abs(s.scale.y);
  const ax = s.scale.x < 0 ? 1 - s.anchor.x : s.anchor.x;
  const x0 = s.x - w * ax, y0 = s.y - h * s.anchor.y;
  return { x0: x0 / T, y0: y0 / T, x1: (x0 + w) / T, y1: (y0 + h) / T, foot: s.zIndex / T };
}

/**
 * The tone of the player's ghost (the copy drawn above scenery): dark ink over
 * bright cover, pale over dark cover. `under` is the lit brightness of what covers
 * the player, 0..1 (the biome's foliage luma times the scene's light level).
 */
export function ghostTone(under: number): { tint: number; dark: boolean } {
  return under > 0.28 ? { tint: 0x141024, dark: true } : { tint: 0xfff4dc, dark: false };
}

/**
 * Ghost alpha from how much of the player is hidden: `wall` by faced wall strips (not faded, so the
 * ghost is the only answer: up to 0.7), `faded` by sprites the fader has made see-through (the player
 * already shows through them, so the ghost only firms up the outline: 0.3). None while uncovered.
 */
export function ghostAlpha(wall: number, faded = 0): number {
  const w = wall < 0.05 ? 0 : 0.35 + 0.35 * Math.min(1, (wall - 0.05) / 0.45);
  const f = faded < 0.05 ? 0 : 0.3;
  return Math.max(w, f);
}

/** The ghost's look before #209 and wherever no faded scenery is the cover: a pale figure, always drawn. */
export const GHOST_PLAIN = { tint: 0xe8f0ff, alpha: 0.3 } as const;

/**
 * The ghost's tint and alpha (before the body's own alpha) in the regional top view, from how much of the
 * player is hidden by wall strips (`wall`), by scenery the fader has made see-through (`faded`), and the lit
 * brightness of that scenery (`under`).
 *  - Not covered by either: the old pale ghost. It is drawn above everything, so a hero standing just north of
 *    a boss, a big enemy, a person or a tall object still shows through it; taking it away there made that hero
 *    invisible (the reader's finding on ffd9417a).
 *  - Behind faded scenery: ink that contrasts with the leaves, at the same 0.3.
 *  - Behind a faced wall strip: the old pale ghost, for now. A dark ghost rising to `ghostAlpha(wall)` exists
 *    below and is not used: nobody has looked at it in a picture yet.
 */
export function ghostStyle(wall: number, faded: number, under: number): { tint: number; alpha: number } {
  if (faded >= 0.05 && wall < 0.05) return { tint: ghostTone(under).tint, alpha: 0.3 };
  return { tint: GHOST_PLAIN.tint, alpha: GHOST_PLAIN.alpha };
}

/**
 * How much of a subject's box the faced wall strips in front of it hide, 0..1. A strip of row r sorts at r + 1 and
 * is drawn from r - H (its top) to r + 1, so only the row at the foot line and the next one can be in front.
 * `stripH(x, r)` is the strip's height in tiles, 0 where there is none. Cells outside the area never count: the
 * map reads as solid out there, and no strip is drawn there (a hero on the last row got the covered look).
 */
export function stripCover(b: CoverBox, w: number, h: number, stripH: (x: number, r: number) => number): number {
  const bh = b.y1 - b.y0, bw = b.x1 - b.x0;
  if (bh <= 0 || bw <= 0) return 0;
  let best = 0;
  for (let r = Math.floor(b.foot); r <= Math.floor(b.foot) + 1; r++) {
    if (r + 1 <= b.foot || r < 0 || r >= h) continue;
    let cols = 0, H = 0;
    for (let x = Math.max(0, Math.floor(b.x0)); x < Math.min(b.x1, w); x++) {
      const sh = stripH(x, r);
      if (sh <= 0) continue;
      cols += Math.min(x + 1, b.x1) - Math.max(x, b.x0);
      H = Math.max(H, sh);
    }
    const vh = Math.min(r + 1, b.y1) - Math.max(r - H, b.y0);
    if (cols > 0 && vh > 0) best = Math.max(best, (cols / bw) * (vh / bh));
  }
  return best;
}

/** Something with an alpha to ease (a Pixi sprite, or a plain object in tests). */
export interface Fadable {
  alpha: number;
}

export interface CoverItem {
  sprite: Fadable;
  box: CoverBox;
  /** The alpha the sprite has when nothing is under it. */
  base: number;
}

/**
 * Eases covering sprites to SEE_THROUGH and back. `update` takes the subjects'
 * boxes for this frame; the first update after construction (and after `snap()`)
 * sets alphas outright, so the first frame of an area already shows the player.
 */
export class CoverFader {
  readonly index: CoverIndex;
  private active = new Set<number>();
  private now = new Set<number>();
  private scratch: number[] = [];
  private snapNext = true;
  /** Of the last update: how much of the first subject (the player) is hidden, 0..1, before fading. */
  playerCover = 0;

  constructor(readonly items: readonly CoverItem[]) {
    this.index = new CoverIndex(items.map((i) => i.box));
  }

  snap(): void {
    this.snapNext = true;
  }

  /** `enabled` false eases everything back to its base alpha (the dev switch for before shots). */
  update(dt: number, subjects: readonly CoverBox[], enabled = true): void {
    this.now.clear();
    this.playerCover = 0;
    subjects.forEach((s, si) => {
      for (const i of this.index.covering(s, COVER_MIN, this.scratch)) {
        if (si === 0) this.playerCover = Math.min(1, this.playerCover + coverFraction(this.items[i]!.box, s));
        if (!enabled) continue;
        this.now.add(i);
        this.active.add(i);
      }
    });
    const k = this.snapNext ? 1 : 1 - Math.exp(-COVER_RATE * Math.max(0, dt));
    // The snap is kept until an update has the player: the first update after an area change can come before them.
    if (subjects.length) this.snapNext = false;
    for (const i of this.active) {
      const it = this.items[i]!;
      const want = this.now.has(i) ? Math.min(it.base, SEE_THROUGH) : it.base;
      it.sprite.alpha += (want - it.sprite.alpha) * k;
      if (!this.now.has(i) && Math.abs(it.sprite.alpha - it.base) < 0.004) {
        it.sprite.alpha = it.base;
        this.active.delete(i);
      }
    }
  }

  /** Sprites being faded or easing back (for tests and the dev harness). */
  get fading(): number {
    return this.active.size;
  }
}
