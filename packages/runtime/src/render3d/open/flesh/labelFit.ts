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
 * - kept out of reserved screen rectangles (`FitView.reserved`, the HUD's corner panels): a
 *   label whose box overlaps one steps to the nearest side of it that keeps it whole, or is
 *   hidden when none does; such a label counts as moved.
 *
 * `signDraw` decides how a sign is drawn against the world (depth tested, or over it with a
 * fade when a building stands between it and the camera) and `occlusion` measures that.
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
  /** Screen rectangles no label may cover (the HUD's panels), normalised: 0..1 of the width and height, y down. */
  reserved?: readonly NormRect[];
}

/** A rectangle in normalised screen coordinates: x 0..1 left to right, y 0..1 top to bottom. */
export interface NormRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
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

  const rs: Box[] = (view.reserved ?? []).map((r) => ({ l: r.x0 * W, t: r.y0 * H, r: r.x1 * W, b: r.y1 * H }));
  const over = (q: Box, p: Box, g: number) => q.l < p.r + g && q.r > p.l - g && q.t < p.b + g && q.b > p.t - g;
  const inside = (q: Box) => q.l >= m - 1e-6 && q.r <= W - m + 1e-6 && q.t >= m - 1e-6 && q.b <= H - m + 1e-6;
  /** The nearest position of a box clear of every reserved rectangle and inside the margins, or null. */
  const clearOf = (bx: Box): Box | null => {
    let cur = bx;
    for (let pass = 0; pass < 4; pass++) {
      const hit = rs.find((r) => over(cur, r, 0));
      if (!hit) return cur;
      const w = cur.r - cur.l, h = cur.b - cur.t;
      const opts: Box[] = [
        { ...cur, l: hit.l - gap - w, r: hit.l - gap },
        { ...cur, l: hit.r + gap, r: hit.r + gap + w },
        { ...cur, t: hit.t - gap - h, b: hit.t - gap },
        { ...cur, t: hit.b + gap, b: hit.b + gap + h },
      ].filter(inside);
      if (!opts.length) return null;
      const blocked = (q: Box) => (rs.some((r) => over(q, r, 0)) ? 1 : 0);
      const moveOf = (q: Box) => Math.abs(q.l - bx.l) + Math.abs(q.t - bx.t);
      opts.sort((a, b) => blocked(a) - blocked(b) || moveOf(a) - moveOf(b));
      cur = opts[0]!;
    }
    return rs.some((r) => over(cur, r, 0)) ? null : cur;
  };

  labels.forEach((L, i) => {
    if (L.behind || !(L.ax >= 0 && L.ax <= W && L.ay >= 0 && L.ay <= H) || !(L.width > 0 && L.height > 0)) return;
    const k = Math.min(1, (W - 2 * m) / L.width, (H - 2 * m) / L.height);
    const w = L.width * k, h = L.height * k;
    const l0 = L.ax - L.cx * w, b0 = L.ay + L.cy * h;
    const l1 = Math.min(Math.max(l0, m), W - m - w);
    const b1 = Math.min(Math.max(b0, m + h), H - m);
    const bx = rs.length ? clearOf({ l: l1, t: b1 - h, r: l1 + w, b: b1 }) : { l: l1, t: b1 - h, r: l1 + w, b: b1 };
    if (!bx) return;
    const dx = bx.l - l0, dy = bx.b - b0;
    out[i] = { visible: true, dx, dy, k };
    boxes[i] = bx;
    moved[i] = Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6;
  });

  // Unmoved labels are fixed; each moved one, in priority order, steps clear of what is placed.
  const placed: Box[] = [...rs];
  boxes.forEach((bx, i) => {
    if (bx && !moved[i]) placed.push(bx);
  });
  const hits = (q: Box) => placed.find((p) => over(q, p, gap));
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
 * The open-world HUD's corner panels as reserved rectangles for a screen of `aspect` (the old rule,
 * used only until the renderer knows its size in CSS pixels: `hudReservedPx` replaces it).
 *
 * The 3D layer does not know where the DOM HUD drew its panels (no channel for that exists in
 * ../../../contracts.ts), so these are fixed, conservative boxes matching ui/open/styles.ts:
 * - bottom left, the minimap cluster (`.gx-ow-cluster`: the wanted panel, the minimap, the
 *   route, clock and money chips and the menu buttons): 1em from the left, 0.9em from the
 *   bottom, 16em wide and about 22em tall when the wanted panel shows its tip;
 * - top right, the mission panel (`.gx-ow-panel`): 4.2em from the right, 0.9em from the top,
 *   up to 21em wide and about 12em tall.
 * One HUD em is `clamp(12px, 2.25cqmin, 21px)` (ui/styles.ts); HUD_EM takes it as a share of
 * the screen height a little over the unclamped value at 540 px, so the boxes err large.
 */
export const HUD_EM = 0.026;
export function hudReserved(aspect: number): NormRect[] {
  const ex = HUD_EM / Math.max(0.1, aspect), ey = HUD_EM;
  return [
    { x0: 0, y0: 1 - (0.9 + 22) * ey, x1: (1 + 16) * ex, y1: 1 },
    { x0: 1 - (4.2 + 21) * ex, y0: 0, x1: 1, y1: (0.9 + 12) * ey },
  ];
}

/**
 * The HUD's em in CSS px on a play area of `w` x `h`: `clamp(12px, 2.25cqmin, 21px)` (ui/styles.ts,
 * `.gx-ui`; the HUD's container is the play area, the canvas's size).
 */
export function hudEm(w: number, h: number): number {
  return Math.max(12, Math.min(21, 0.0225 * Math.min(w, h)));
}

/**
 * #193: the open-world HUD's corner panels as reserved rectangles (normalised 0..1) on a play area of
 * `w` x `h` CSS px, from the HUD's own style values (ui/open/styles.ts, ui/styles.ts) rather than
 * fractions of the height, so they hold on a short landscape phone and in a portrait window:
 * - bottom left, the minimap cluster (`.gx-ow-cluster`): left `--gx-el` (1em), bottom `--gx-eb`
 *   (0.9em), 16em wide (15em in a container under 521 px tall); its height is the minimap (10em,
 *   8.4em short) plus the wanted panel with its tip, the place, route, clock and money chips and the
 *   menu row, about 12em;
 * - top right, the mission panel (`.gx-ow-panel`): right `--gx-er` + 3.2em, top `--gx-et` (0.9em),
 *   `min(21em, 40cqw)` wide (`min(18em, 40cqw)` short), about 12em tall.
 * The touch layout moves the cluster to the top left; the renderer does not know the input kind, so
 * the keyboard layout is reserved (a point for stream D: a contract by which the HUD reports its panels).
 */
export function hudReservedPx(w: number, h: number): NormRect[] {
  const W = Math.max(1, w), H = Math.max(1, h);
  const em = hudEm(W, H);
  const short = H <= 520;
  const cw = (short ? 15 : 16) * em, ch = ((short ? 8.4 : 10) + 12) * em;
  const pw = Math.min((short ? 18 : 21) * em, 0.4 * W), ph = 12 * em;
  const c = (v: number) => Math.max(0, Math.min(1, v));
  return [
    { x0: 0, y0: c(1 - (0.9 * em + ch) / H), x1: c((em + cw) / W), y1: 1 },
    { x0: c(1 - (4.2 * em + pw) / W), y0: 0, x1: 1, y1: c((0.9 * em + ph) / H) },
  ];
}

/** The play area's size in CSS px, set by the renderer on resize (`setHudView`); 0 until then. */
export const HUD_VIEW = { w: 0, h: 0 };
export function setHudView(w: number, h: number): void {
  HUD_VIEW.w = w;
  HUD_VIEW.h = h;
}

/** The reserved corners for the current play area: from its CSS size once known, else from the aspect. */
export function hudReservedNow(aspect: number): NormRect[] {
  return HUD_VIEW.w > 0 && HUD_VIEW.h > 0 ? hudReservedPx(HUD_VIEW.w, HUD_VIEW.h) : hudReserved(aspect);
}

/** Dev switch (harness `signover=0`): off draws signs depth tested unless the fit moved them, as before #193. */
export const SIGN_OVER = { on: true };

/** Dev switch (harness `hudreserve=0`): off lets labels cover the HUD's corners, as before, for before shots. */
export const HUD_RESERVE = { on: true };

/**
 * How a sign is drawn against the world.
 * - `read`: within this many tiles of the camera's focus a sign is drawn over the world, so a
 *   neighbouring building never cuts it in half; beyond, it is depth tested as before (a sign
 *   across the city never shows through the blocks between).
 * - `dim`: with the overhead camera, the opacity of a near sign whose sightline a building
 *   blocks entirely (partly blocked, in proportion): dimmed, not cut. From the street (chase,
 *   first person) a near sign fades out instead as it goes behind a wall, as depth testing
 *   would hide it, but whole and gradually.
 * - `rate`: how fast the opacity follows (1 / seconds), so a sightline crossing a corner fades.
 */
export const SIGN_DRAW = { read: 18, dim: 0.4, rate: 8 } as const;

export interface SignDraw {
  /** Drawn over the world (depth test off). */
  over: boolean;
  /** Target opacity. */
  alpha: number;
}

/** Dev switch (harness `signbody=0`): off draws an over-the-world sign over bodies too, as before #193's third round. */
export const SIGN_BODY = { on: true };

/**
 * #193: the draw order that keeps a sign drawn over the world behind the bodies nearer the camera.
 * Signs go in three's opaque list (blended by hand, `transparent` off) at the world's group order,
 * after the buildings; every body (the player, people, vehicles) sits in a group of a later order
 * (`BODY_GROUP_ORDER`, three sorts opaque draws by group order first). A whole sign writes its own
 * depth over the buildings it covers, so a body nearer than the sign is drawn over it and one
 * further away is hidden behind it, as if the sign were tested against bodies only. A sign dimmed
 * or fading (opacity under `SIGN_DEPTH_ALPHA`) writes no depth: what is behind it shows through.
 */
export const BODY_GROUP_ORDER = 1;
export const SIGN_DEPTH_ALPHA = 0.95;

/** A scene node as `orderBodies` sees it (three's Object3D has these fields). */
export interface OrderNode {
  isGroup?: boolean;
  renderOrder: number;
  children: readonly OrderNode[];
}

/**
 * Put a body layer's group, and every group nested in it, at BODY_GROUP_ORDER: three restarts the
 * group order at each nested group, so a vehicle's card batch or model inside the layer's group must
 * be marked too. Call after the layer adds or rebuilds its children (cheap: groups only).
 */
export function orderBodies(root: OrderNode): void {
  if (root.isGroup) root.renderOrder = BODY_GROUP_ORDER;
  for (const c of root.children) if (c.isGroup || c.children.length) orderBodies(c);
}

/** Whether a sign writes depth this frame (pure): only a near-opaque one, and only with SIGN_BODY on. */
export function signWritesDepth(alpha: number, on = SIGN_BODY.on): boolean {
  return on && alpha >= SIGN_DEPTH_ALPHA;
}

/**
 * The draw rule for one sign: `dist` tiles from the camera's focus, `occluded` the share of its
 * sightlines a building blocks (`occlusion`), `moved` whether the fit moved or shrank it.
 */
export function signDraw(mode: "overhead" | "chase" | "first", dist: number, occluded: number, moved: boolean): SignDraw {
  const occ = Math.max(0, Math.min(1, occluded));
  if (moved) return { over: true, alpha: mode === "overhead" ? 1 - (1 - SIGN_DRAW.dim) * occ : 1 - occ };
  if (dist > SIGN_DRAW.read) return { over: false, alpha: 1 };
  return { over: true, alpha: mode === "overhead" ? 1 - (1 - SIGN_DRAW.dim) * occ : 1 - occ };
}

/**
 * Share of the sightlines from `eye` to `points` (three's axes: x, height, sim y) that pass
 * through something solid, sampled every `step` tiles. The last `skip` tiles before each point
 * are not sampled: a sign hangs against its own building's front.
 */
export function occlusion(eye: readonly [number, number, number], points: readonly (readonly [number, number, number])[], solid: (x: number, h: number, y: number) => boolean, step = 0.5, skip = 1): number {
  if (!points.length) return 0;
  let n = 0;
  for (const p of points) {
    const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2];
    const len = Math.hypot(dx, dy, dz);
    for (let d = step; d < len - skip; d += step) {
      const t = d / len;
      if (solid(eye[0] + dx * t, eye[1] + dy * t, eye[2] + dz * t)) {
        n++;
        break;
      }
    }
  }
  return n / points.length;
}

/** Exponential approach of `cur` to `want` over `dt` seconds at `rate` per second. */
export function approach(cur: number, want: number, dt: number, rate: number): number {
  return cur + (want - cur) * (1 - Math.exp(-Math.max(0, dt) * rate));
}

/**
 * Project, fit and apply a layer's labels for this frame, in priority order (nearest
 * first). Call after the camera moved (`OpenExtra.finish`). Returns the fits (tests, shots).
 * The HUD's corner panels are kept clear (`hudReserved`) unless `reserved` says otherwise.
 */
export function fitWorldLabels(cam: CamMats, labels: readonly WorldLabel[], reserved?: readonly NormRect[]): Fit[] {
  if (!LABEL_FIT.on) return [];
  const aspect = aspectOf(cam);
  const boxes = labels.map((l) => projectLabel(cam, l.pos, l.sx, l.sy, l.cx, l.cy, aspect));
  const res = reserved ?? (HUD_RESERVE.on ? hudReservedNow(aspect) : []);
  const fits = fitLabels(boxes, { width: SCREEN_H * aspect, height: SCREEN_H, margin: LABEL_MARGIN, reserved: res });
  labels.forEach((l, i) => applyFit(l.sprite, fits[i]!, boxes[i]!, l.sx, l.sy));
  return fits;
}
