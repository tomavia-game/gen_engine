export const SCREEN_H = 720;

export interface LabelBox {
  ax: number;
  ay: number;
  behind: boolean;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface FitView {
  width: number;
  height: number;
  margin: number;
  gap?: number;
  reserved?: readonly NormRect[];
}

export interface NormRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Fit {
  visible: boolean;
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

export interface CamMats {
  matrixWorldInverse: { elements: ArrayLike<number> };
  projectionMatrix: { elements: ArrayLike<number> };
}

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

export function aspectOf(cam: CamMats): number {
  const p = cam.projectionMatrix.elements;
  return Math.abs(p[0]!) > 1e-9 ? Math.abs(p[5]! / p[0]!) : 1;
}

export interface FitSprite {
  visible: boolean;
  scale: { x: number; y: number; set(x: number, y: number, z: number): unknown };
  center: { set(x: number, y: number): unknown };
}

export function applyFit(s: FitSprite, f: Fit, box: LabelBox, sx: number, sy: number): void {
  s.visible = f.visible;
  if (!f.visible) return;
  const w = box.width * f.k, h = box.height * f.k;
  s.scale.set(sx * f.k, sy * f.k, 1);
  s.center.set(box.cx - (w > 0 ? f.dx / w : 0), box.cy + (h > 0 ? f.dy / h : 0));
}

export function movedBy(f: Fit): boolean {
  return Math.abs(f.dx) > 1e-6 || Math.abs(f.dy) > 1e-6 || f.k < 1;
}

export const LABEL_FIT = { on: true };

export const LABEL_MARGIN = 16;

export interface WorldLabel {
  sprite: FitSprite;
  pos: readonly [number, number, number];
  sx: number;
  sy: number;
  cx: number;
  cy: number;
}

export const HUD_EM = 0.026;
export function hudReserved(aspect: number): NormRect[] {
  const ex = HUD_EM / Math.max(0.1, aspect), ey = HUD_EM;
  return [
    { x0: 0, y0: 1 - (0.9 + 22) * ey, x1: (1 + 16) * ex, y1: 1 },
    { x0: 1 - (4.2 + 21) * ex, y0: 0, x1: 1, y1: (0.9 + 12) * ey },
  ];
}

export function hudEm(w: number, h: number): number {
  return Math.max(12, Math.min(21, 0.0225 * Math.min(w, h)));
}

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

export const HUD_VIEW = { w: 0, h: 0 };
export function setHudView(w: number, h: number): void {
  HUD_VIEW.w = w;
  HUD_VIEW.h = h;
}

export function hudReservedNow(aspect: number): NormRect[] {
  return HUD_VIEW.w > 0 && HUD_VIEW.h > 0 ? hudReservedPx(HUD_VIEW.w, HUD_VIEW.h) : hudReserved(aspect);
}

export const SIGN_OVER = { on: true };

export const HUD_RESERVE = { on: true };

export const SIGN_DRAW = { read: 18, dim: 0.4, rate: 8 } as const;

export interface SignDraw {
  over: boolean;
  alpha: number;
}

export const SIGN_BODY = { on: true };

export const BODY_GROUP_ORDER = 1;
export const SIGN_DEPTH_ALPHA = 0.95;

export interface OrderNode {
  isGroup?: boolean;
  renderOrder: number;
  children: readonly OrderNode[];
}

export function orderBodies(root: OrderNode): void {
  if (root.isGroup) root.renderOrder = BODY_GROUP_ORDER;
  for (const c of root.children) if (c.isGroup || c.children.length) orderBodies(c);
}

export function signWritesDepth(alpha: number, on = SIGN_BODY.on): boolean {
  return on && alpha >= SIGN_DEPTH_ALPHA;
}

export function signDraw(mode: "overhead" | "chase" | "first", dist: number, occluded: number, moved: boolean): SignDraw {
  const occ = Math.max(0, Math.min(1, occluded));
  if (moved) return { over: true, alpha: mode === "overhead" ? 1 - (1 - SIGN_DRAW.dim) * occ : 1 - occ };
  if (dist > SIGN_DRAW.read) return { over: false, alpha: 1 };
  return { over: true, alpha: mode === "overhead" ? 1 - (1 - SIGN_DRAW.dim) * occ : 1 - occ };
}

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

export function approach(cur: number, want: number, dt: number, rate: number): number {
  return cur + (want - cur) * (1 - Math.exp(-Math.max(0, dt) * rate));
}

export function fitWorldLabels(cam: CamMats, labels: readonly WorldLabel[], reserved?: readonly NormRect[]): Fit[] {
  if (!LABEL_FIT.on) return [];
  const aspect = aspectOf(cam);
  const boxes = labels.map((l) => projectLabel(cam, l.pos, l.sx, l.sy, l.cx, l.cy, aspect));
  const res = reserved ?? (HUD_RESERVE.on ? hudReservedNow(aspect) : []);
  const fits = fitLabels(boxes, { width: SCREEN_H * aspect, height: SCREEN_H, margin: LABEL_MARGIN, reserved: res });
  labels.forEach((l, i) => applyFit(l.sprite, fits[i]!, boxes[i]!, l.sx, l.sy));
  return fits;
}
