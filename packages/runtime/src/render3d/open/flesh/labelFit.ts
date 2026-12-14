/**
 * Keeps world-anchored text (property and job signs, speech bubbles) whole on screen in
 * every camera (overhead, chase, first person).
 *
 * A label is a camera-facing card hung from an anchor point in the world. Drawn as is, a
 * card whose anchor is near the screen edge is cut by it and the player reads half a word.
 * `fitLabels` decides, per frame and in screen units, for each label:
 * - hidden when its anchor is behind the camera or off screen;
 * - shrunk when it is wider or taller than the safe area;
 * - shifted inward when its box crosses the safe margin, so it is drawn whole;
 * - a shifted label that lands on another label is moved above or below it, or hidden
 *   when there is no room: labels clamped to the same edge do not pile up. Labels the
 *   clamp did not move keep their place (on screen, nothing changes).
 *
 * Screen units are pixels of a screen 720 tall (as `screenSize` in ./view3.ts), x right,
 * y down, so the rule needs no renderer size. Pure; `projectLabel` and `applyFit` work on
 * plain matrices and a sprite's fields, so the whole file is tested in Node.
 */

/** Height of the reference screen, in the units every function here uses. */
export const SCREEN_H = 720;

export interface LabelBox {
  /** The anchor on screen (y down) and whether it lies behind the camera. */
  ax: number;
  ay: number;
  behind: boolean;
  /** The card's size on screen. */
  width: number;
  height: number;
  /** Where the anchor sits in the card, as three's `Sprite.center`: 0..1 from the left, 0..1 from the bottom. */
  cx: number;
  cy: number;
}

export interface FitView {
  width: number;
  height: number;
  /** Safe margin kept clear on every side. */
  margin: number;
  /** Space left between two labels stacked by the clamp. */
  gap?: number;
}

export interface Fit {
  visible: boolean;
  /** Shift on screen (y down) and scale factor to apply to the card. */
  dx: number;
  dy: number;
  k: number;
}

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

const HIDDEN: Fit = { visible: false, dx: 0, dy: 0, k: 1 };

/**
 * Fit every label inside the view. `labels` is in priority order (the first keeps its spot
 * when two clamped labels meet; callers pass nearest first). Returns one fit per label.
 */
export function fitLabels(labels: readonly LabelBox[], view: FitView): Fit[] {
  const { width: W, height: H } = view;
  const m = Math.max(0, Math.min(view.margin, W / 4, H / 4));
  const gap = view.gap ?? 4;
  const out: Fit[] = labels.map(() => HIDDEN);
  const boxes: (Box | null)[] = labels.map(() => null);
  const moved: boolean[] = labels.map(() => false);

  labels.forEach((L, i) => {
    if (L.behind || !(L.ax >= 0 && L.ax <= W && L.ay >= 0 && L.ay <= H) || !(L.width > 0 && L.height > 0)) return;
    const k = Math.min(1, (W - 2 * m) / L.width, (H - 2 * m) / L.height);
    const w = L.width * k, h = L.height * k;
    const l0 = L.ax - L.cx * w, b0 = L.ay + L.cy * h;
    const l = Math.min(Math.max(l0, m), W - m - w);
    const b = Math.min(Math.max(b0, m + h), H - m);
    const dx = l - l0, dy = b - b0;
    out[i] = { visible: true, dx, dy, k };
    boxes[i] = { l, t: b - h, r: l + w, b };
    moved[i] = Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6;
  });

  // Unmoved labels are fixed; each moved one, in priority order, steps clear of what is placed.
  const placed: Box[] = [];
  boxes.forEach((bx, i) => {
    if (bx && !moved[i]) placed.push(bx);
  });
  const hits = (q: Box) => placed.find((p) => q.l < p.r + gap && q.r > p.l - gap && q.t < p.b + gap && q.b > p.t - gap);
  const inside = (q: Box) => q.l >= m - 1e-6 && q.r <= W - m + 1e-6 && q.t >= m - 1e-6 && q.b <= H - m + 1e-6;
  boxes.forEach((bx, i) => {
    if (!bx || !moved[i]) return;
    let cur = bx;
    for (let pass = 0; pass < 6; pass++) {
      const hit = hits(cur);
      if (!hit) break;
      const h = cur.b - cur.t;
      const opts: Box[] = [
        { ...cur, t: hit.t - gap - h, b: hit.t - gap },
        { ...cur, t: hit.b + gap, b: hit.b + gap + h },
      ].filter(inside);
      if (!opts.length) {
        cur = { l: NaN, t: NaN, r: NaN, b: NaN };
        break;
      }
      opts.sort((a, b) => (hits(a) ? 1 : 0) - (hits(b) ? 1 : 0) || Math.abs(a.t - cur.t) - Math.abs(b.t - cur.t));
      cur = opts[0]!;
    }
    if (Number.isNaN(cur.t) || hits(cur)) {
      out[i] = HIDDEN;
      return;
    }
    placed.push(cur);
    const f = out[i]!;
    out[i] = { ...f, dy: f.dy + (cur.b - bx.b) };
  });
  return out;
}

/** The camera matrices `projectLabel` reads (three's `Camera` has both). */
export interface CamMats {
  matrixWorldInverse: { elements: ArrayLike<number> };
  projectionMatrix: { elements: ArrayLike<number> };
}

/**
 * A camera-facing card of `sx` by `sy` world units hung at `pos` (three's axes), as seen on
 * the reference screen of `aspect` (width / height): its anchor and on-screen size. Works
 * for perspective and orthographic cameras; a card's size follows three's sprite shader
 * (scale in view space at the anchor's depth).
 */
export function projectLabel(cam: CamMats, pos: readonly [number, number, number], sx: number, sy: number, cx: number, cy: number, aspect: number): LabelBox {
  const v = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements;
  const [x, y, z] = pos;
  const vx = v[0]! * x + v[4]! * y + v[8]! * z + v[12]!;
  const vy = v[1]! * x + v[5]! * y + v[9]! * z + v[13]!;
  const vz = v[2]! * x + v[6]! * y + v[10]! * z + v[14]!;
  const vw = v[3]! * x + v[7]! * y + v[11]! * z + v[15]!;
  const X = p[0]! * vx + p[4]! * vy + p[8]! * vz + p[12]! * vw;
  const Y = p[1]! * vx + p[5]! * vy + p[9]! * vz + p[13]! * vw;
  const Wc = p[3]! * vx + p[7]! * vy + p[11]! * vz + p[15]! * vw;
  const W = SCREEN_H * aspect, H = SCREEN_H;
  if (!(Wc > 1e-6)) return { ax: 0, ay: 0, behind: true, width: 0, height: 0, cx, cy };
  return {
    ax: (X / Wc * 0.5 + 0.5) * W,
    ay: (0.5 - Y / Wc * 0.5) * H,
    behind: false,
    width: (sx * p[0]! / Wc) * W / 2,
    height: (sy * p[5]! / Wc) * H / 2,
    cx,
    cy,
  };
}

/** A camera's width / height, read from its projection (perspective or orthographic). */
export function aspectOf(cam: CamMats): number {
  const p = cam.projectionMatrix.elements;
  return Math.abs(p[0]!) > 1e-9 ? Math.abs(p[5]! / p[0]!) : 1;
}

/** The sprite fields `applyFit` sets: three's `Sprite` has them. */
export interface FitSprite {
  visible: boolean;
  scale: { x: number; y: number; set(x: number, y: number, z: number): unknown };
  center: { set(x: number, y: number): unknown };
}

/**
 * Apply a fit to a sprite whose unfitted scale is `sx, sy` and anchor fraction `cx, cy`:
 * the card is scaled by `k` and moved on screen by moving the anchor inside it, so the
 * world position (and the depth it is tested at) does not change.
 */
export function applyFit(s: FitSprite, f: Fit, box: LabelBox, sx: number, sy: number): void {
  s.visible = f.visible;
  if (!f.visible) return;
  const w = box.width * f.k, h = box.height * f.k;
  s.scale.set(sx * f.k, sy * f.k, 1);
  s.center.set(box.cx - (w > 0 ? f.dx / w : 0), box.cy + (h > 0 ? f.dy / h : 0));
}

/** True when a fit moved or shrank its label (it no longer sits exactly where the world put it). */
export function movedBy(f: Fit): boolean {
  return Math.abs(f.dx) > 1e-6 || Math.abs(f.dy) > 1e-6 || f.k < 1;
}

/** Dev switch (harness `labelfit=0`): off draws labels unfitted, as before, for before and after shots. */
export const LABEL_FIT = { on: true };

/** Safe margin on the reference screen: 16 px of 720. */
export const LABEL_MARGIN = 16;

export interface WorldLabel {
  sprite: FitSprite;
  pos: readonly [number, number, number];
  sx: number;
  sy: number;
  cx: number;
  cy: number;
}

/**
 * Project, fit and apply a layer's labels for this frame, in priority order (nearest
 * first). Call after the camera moved (`OpenExtra.finish`). Returns the fits (tests, shots).
 */
export function fitWorldLabels(cam: CamMats, labels: readonly WorldLabel[]): Fit[] {
  if (!LABEL_FIT.on) return [];
  const aspect = aspectOf(cam);
  const boxes = labels.map((l) => projectLabel(cam, l.pos, l.sx, l.sy, l.cx, l.cy, aspect));
  const fits = fitLabels(boxes, { width: SCREEN_H * aspect, height: SCREEN_H, margin: LABEL_MARGIN });
  labels.forEach((l, i) => applyFit(l.sprite, fits[i]!, boxes[i]!, l.sx, l.sy));
  return fits;
}
