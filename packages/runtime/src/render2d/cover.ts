export interface CoverBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  foot: number;
}

export const SEE_THROUGH = 0.38;
export const COVER_MIN = 0.12;
export const COVER_RATE = 10;
const BUCKET = 2;

export function coverFraction(sprite: CoverBox, subject: CoverBox): number {
  if (sprite.foot <= subject.foot) return 0;
  const w = Math.min(sprite.x1, subject.x1) - Math.max(sprite.x0, subject.x0);
  const h = Math.min(sprite.y1, subject.y1) - Math.max(sprite.y0, subject.y0);
  if (w <= 0 || h <= 0) return 0;
  const area = (subject.x1 - subject.x0) * (subject.y1 - subject.y0);
  return area > 0 ? (w * h) / area : 0;
}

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

  candidates(subject: CoverBox): number {
    const seen = new Set<number>();
    for (let cy = Math.floor(subject.y0 / BUCKET); cy <= Math.floor(subject.y1 / BUCKET); cy++)
      for (let cx = Math.floor(subject.x0 / BUCKET); cx <= Math.floor(subject.x1 / BUCKET); cx++) for (const i of this.cells.get(key(cx, cy)) ?? []) seen.add(i);
    return seen.size;
  }
}

export function coveringSprites(boxes: readonly CoverBox[], subject: CoverBox, min = COVER_MIN): number[] {
  const out: number[] = [];
  boxes.forEach((b, i) => {
    if (coverFraction(b, subject) >= min) out.push(i);
  });
  return out;
}

const key = (cx: number, cy: number) => (cy + 4096) * 8192 + (cx + 4096);

export interface BoxSource {
  x: number;
  y: number;
  zIndex: number;
  anchor: { x: number; y: number };
  scale: { x: number; y: number };
  texture: { width: number; height: number };
}

export function spriteBox(s: BoxSource, T: number): CoverBox {
  const w = s.texture.width * Math.abs(s.scale.x), h = s.texture.height * Math.abs(s.scale.y);
  const ax = s.scale.x < 0 ? 1 - s.anchor.x : s.anchor.x;
  const x0 = s.x - w * ax, y0 = s.y - h * s.anchor.y;
  return { x0: x0 / T, y0: y0 / T, x1: (x0 + w) / T, y1: (y0 + h) / T, foot: s.zIndex / T };
}

export function ghostTone(under: number): { tint: number; dark: boolean } {
  return under > 0.28 ? { tint: 0x141024, dark: true } : { tint: 0xfff4dc, dark: false };
}

export function ghostAlpha(wall: number, faded = 0): number {
  const w = wall < 0.05 ? 0 : 0.35 + 0.35 * Math.min(1, (wall - 0.05) / 0.45);
  const f = faded < 0.05 ? 0 : 0.3;
  return Math.max(w, f);
}

export const GHOST_PLAIN = { tint: 0xe8f0ff, alpha: 0.3 } as const;

export function ghostStyle(wall: number, faded: number, under: number): { tint: number; alpha: number } {
  if (faded >= 0.05 && wall < 0.05) return { tint: ghostTone(under).tint, alpha: 0.3 };
  return { tint: GHOST_PLAIN.tint, alpha: GHOST_PLAIN.alpha };
}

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

export interface Fadable {
  alpha: number;
}

export interface CoverItem {
  sprite: Fadable;
  box: CoverBox;
  base: number;
}

export class CoverFader {
  readonly index: CoverIndex;
  private active = new Set<number>();
  private now = new Set<number>();
  private scratch: number[] = [];
  private snapNext = true;
  playerCover = 0;

  constructor(readonly items: readonly CoverItem[]) {
    this.index = new CoverIndex(items.map((i) => i.box));
  }

  snap(): void {
    this.snapNext = true;
  }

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

  get fading(): number {
    return this.active.size;
  }
}
