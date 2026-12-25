import type { Palette } from "../palettes";
import { broadleaf, puff } from "./foliage";
import { parsePath, type Path } from "./path";
import type { Op, Paint, Pic } from "./pic";
import { seeded, type Rand } from "./rand";
import { box, limb, oval, poly, smooth, type Pt } from "./shapes";
import { atLuma, blend, lift, lumaOf, sink } from "./tint";
import type { Tones } from "./tones";

export const SCENE_KINDS = ["city", "suburb", "forest", "jungle", "swamp", "factory", "harbor", "cave", "crystal", "coast", "desert", "snow", "mountain", "interior", "hall", "ruins", "castle", "village", "volcano", "void", "station", "underwater", "sewer"] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];

const BY_BIOME: Record<string, SceneKind> = {
  forest: "forest", meadow: "village", autumn_woods: "forest", jungle: "jungle", swamp: "swamp", desert: "desert", beach: "coast", snow: "snow", mountain: "mountain", cave: "cave", crystal_cave: "crystal", volcano: "volcano", ruins: "ruins", temple: "hall", castle: "hall", dungeon: "sewer", crypt: "hall", haunted: "swamp", village: "village", city: "city", downtown: "city", suburbs: "suburb", harbor: "harbor", sewer: "sewer", factory: "factory", lab: "station", space_station: "station", alien: "crystal", sky_islands: "mountain", underwater: "underwater", candyland: "void", library: "interior", farm: "village",
};

const BY_WORD: readonly (readonly [RegExp, SceneKind])[] = [
  [/space|orbit|void|star field|nebula|abstract|dream/, "void"], [/space ?ship|station|corridor|laborator|\blab\b/, "station"], [/harbou?r|dock|pier|shipyard/, "harbor"], [/rooftop|skyscraper|downtown|alley|city|street|neon/, "city"], [/suburb|estate|cul-de-sac/, "suburb"], [/factory|foundry|refinery|plant floor|warehouse|industrial/, "factory"], [/sewer|drain|tunnel|subway|metro/, "sewer"], [/office|apartment|hotel|mansion|hospital|library|museum|bank|penthouse/, "interior"], [/castle|fortress|keep\b/, "castle"], [/temple|crypt|cathedral|tomb|catacomb/, "hall"], [/ruin/, "ruins"], [/desert|dune|canyon/, "desert"], [/beach|coast|cliff|sea\b/, "coast"], [/snow|ice|frozen|glacier|arctic/, "snow"], [/jungle/, "jungle"], [/swamp|marsh|bog/, "swamp"], [/forest|wood/, "forest"], [/cave|mine\b/, "cave"], [/volcan|lava/, "volcano"], [/mountain|summit/, "mountain"], [/village|farm|field/, "village"], [/underwater|reef|abyss/, "underwater"],
];

export function sceneKind(biome: string, text = ""): SceneKind {
  const own = BY_BIOME[biome];
  const t = text.toLowerCase();
  const vague = !own || biome === "city" || biome === "lab" || biome === "candyland" || biome === "alien" || biome === "library" || biome === "castle";
  if (vague) for (const [re, k] of BY_WORD) if (re.test(t)) return k;
  return own ?? "forest";
}

export const ENCLOSED: ReadonlySet<SceneKind> = new Set(["cave", "crystal", "interior", "hall", "station", "sewer", "factory"]);

export const SCENE_W = 1600, SCENE_H = 900;

export interface SceneLayer {
  pic: Pic;
  depth: number;
}

export interface Scene {
  kind: SceneKind;
  sky: Pic;
  layers: SceneLayer[];
}

interface Pen {
  r: Rand;
  t: Tones;
  ops: Op[];
  c: string;
  haze: string;
  d: number;
  night: boolean;
  fine: boolean;
  put(d: string | Path, shade?: number, a?: number): void;
  light(d: string, color: string, a?: number): void;
  ridge(y: number, amp: number, rough: number, shade?: number): void;
}

const wrapBox = (p: Path): readonly [number, number] => {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.length; ) {
    const op = p[i]!, n = op === 2 ? 7 : op === 3 ? 1 : 3;
    for (let k = 1; k < n; k += 2) (lo = Math.min(lo, p[i + k]!)), (hi = Math.max(hi, p[i + k]!));
    i += n;
  }
  return [lo, hi];
};

function pen(r: Rand, t: Tones, c: string, haze: string, d: number, night: boolean, top: number): Pen {
  const ops: Op[] = [];
  const fog = t.family === "minimal" ? 0.55 : t.family === "ink" ? 0.3 : 0.6;
  const paint = (hex: string): Paint => ({ x0: 0, y0: top, x1: 0, y1: SCENE_H, stops: [[0, hex, 1], [0.35, hex, 1], [1, blend(hex, haze, fog * (1 - d * 0.22)), 1]] });
  const wrapped = (o: Op) => {
    const [lo, hi] = wrapBox(o.p);
    ops.push(o);
    if (lo < 0) ops.push({ ...o, dx: SCENE_W });
    if (hi > SCENE_W) ops.push({ ...o, dx: -SCENE_W });
  };
  return {
    r, t, ops, c, haze, d, night, fine: t.family !== "minimal",
    put(path, shade = 0, a = 1) {
      const hex = shade > 0 ? blend(lift(c, shade), haze, 0.1) : sink(c, -shade);
      wrapped({ p: typeof path === "string" ? parsePath(path) : path, fill: paint(hex), ...(a < 1 ? { a } : {}) });
    },
    light(path, color, a = 1) {
      wrapped({ p: parsePath(path), fill: color, a });
    },
    ridge(y, amp, rough, shade = 0) {
      const f = [r.int(1, 2), r.int(3, 4), r.int(5, 9), r.int(11, 19)], ph = f.map(() => r() * 6.28);
      const pts: Pt[] = [];
      const n = rough > 0.5 ? 64 : 40;
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * Math.PI * 2;
        const v = Math.sin(u * f[0]! + ph[0]!) * 0.55 + Math.sin(u * f[1]! + ph[1]!) * 0.3 + Math.sin(u * f[2]! + ph[2]!) * 0.15 * (1 + rough) + (rough > 0.5 ? Math.sin(u * f[3]! + ph[3]!) * 0.12 * rough : 0);
        pts.push([(i / n) * SCENE_W, y - v * amp]);
      }
      pts.push([SCENE_W, SCENE_H + 4], [0, SCENE_H + 4]);
      ops.push({ p: parsePath(rough > 0.5 ? poly(pts) : ridgeCurve(pts)), fill: paint(shade > 0 ? lift(c, shade) : sink(c, -shade)) });
    },
  };
}

function ridgeCurve(pts: Pt[]): string {
  const line = pts.slice(0, -2);
  const d = smooth(line, 0.5, false);
  return `${d}L${SCENE_W} ${SCENE_H + 4}L0 ${SCENE_H + 4}Z`;
}

const across = (r: Rand, step: number, jitter: number, f: (x: number, i: number) => void): void => {
  const n = Math.max(1, Math.round(SCENE_W / step));
  for (let i = 0; i < n; i++) f((i + 0.5 + r.between(-jitter, jitter)) * (SCENE_W / n), i);
};

type Draw = (p: Pen) => void;

const BASE = [560, 620, 690, 770] as const;

const windows = (p: Pen, x: number, y: number, w: number, h: number, sx: number, sy: number, ww: number, wh: number, lit: number): void => {
  const color = p.t.family === "ink" ? p.t.second : p.t.family === "minimal" ? p.t.light : blend(p.t.second, "#ffcf7f", 0.65);
  let dark = "", bright = "";
  for (let yy = y + sy * 0.6; yy < y + h - wh; yy += sy)
    for (let xx = x + sx * 0.5; xx < x + w - ww; xx += sx) {
      const q = p.r();
      const cell = box(xx, yy, ww, wh);
      if (q < lit) bright += cell;
      else if (p.fine && q < lit + 0.4) dark += cell;
    }
  if (dark) p.put(dark, p.night ? 0.05 : -0.2);
  if (bright) p.light(bright, blend(color, p.haze, 0.42 - p.d * 0.1), p.night ? 0.95 : 0.6);
};

function tower(p: Pen, x: number, w: number, h: number, base: number, lit: number): void {
  const r = p.r, y = base - h, k = 0.7 + p.d * 0.25;
  const style = r.int(0, 4);
  p.put(box(x, y, w, h + 400));
  if (style === 0) p.put(box(x + w * 0.2, y - h * 0.12, w * 0.6, h * 0.14));
  if (style === 1) p.put(poly([[x, y + 1], [x + w * 0.5, y - w * 0.35], [x + w, y + 1]]));
  if (style === 2 || style === 0) p.put(box(x + w * 0.48, y - h * 0.12 - 34 * k, 3 * k, 46 * k));
  if (style === 3) p.put(box(x - 4 * k, y, w + 8 * k, 9 * k), 0.05);
  if (style === 4 && p.fine) {
    p.put(box(x + w * 0.15, y - 26 * k, w * 0.3, 22 * k, 2));
    p.put(box(x + w * 0.2, y - 6 * k, 2.4 * k, 8 * k) + box(x + w * 0.38, y - 6 * k, 2.4 * k, 8 * k));
  }
  if (p.t.family !== "minimal") p.put(box(x + w * 0.76, y, w * 0.24, h + 400), -0.22);
  else p.put(box(x + w * 0.62, y, w * 0.38, h + 400), -0.1);
  const s = p.t.family === "minimal" ? 26 * k : 15 * k;
  windows(p, x + 3, y + 8 * k, w * (p.fine ? 0.74 : 0.6), Math.min(h, 420), s, s * 1.35, s * 0.42, s * (p.fine ? 0.62 : 0.42), lit);
}

const city: Draw = (p) => {
  const base = BASE[p.d]! + 60;
  const step = [58, 84, 124, 190][p.d]!, hi = [330, 360, 330, 240][p.d]!;
  if (p.d === 3 && p.fine) return rooftops(p);
  across(p.r, step, 0.22, (x) => {
    const w = step * p.r.between(0.62, 1.12), tall = p.r() ** 1.6;
    tower(p, x - w / 2, w, hi * (0.34 + tall * 0.75), base, p.night ? 0.26 : 0.1);
  });
};

function rooftops(p: Pen): void {
  across(p.r, 270, 0.12, (x) => {
    const w = p.r.between(180, 300), h = p.r.between(90, 210), y = 810 - h;
    p.put(box(x - w / 2, y, w, h + 200));
    p.put(box(x - w / 2 - 6, y - 7, w + 12, 12), 0.08);
    windows(p, x - w / 2 + 8, y + 16, w * 0.9, h, 38, 50, 18, 27, p.night ? 0.3 : 0.08);
    const q = p.r.int(0, 3);
    if (q === 0) {
      const tx = x + p.r.between(-60, 40);
      p.put(poly([[tx - 26, y - 68], [tx, y - 92], [tx + 26, y - 68]]) + box(tx - 24, y - 68, 48, 42, 2) + box(tx - 19, y - 28, 4, 24) + box(tx + 15, y - 28, 4, 24) + limb(tx - 17, y - 26, 1.4, tx + 17, y - 6, 1.4));
    } else if (q === 1) p.put(box(x - 50, y - 36, 44, 32, 2) + box(x + 6, y - 24, 30, 20, 2) + box(x + 16, y - 50, 5, 30));
    else if (q === 2) p.put(limb(x, y - 4, 2, x, y - 100, 1.2) + limb(x - 22, y - 82, 1.2, x + 22, y - 82, 1.2) + limb(x - 15, y - 68, 1.2, x + 15, y - 68, 1.2));
    else p.put(box(x - 70, y - 44, 120, 34, 2) + box(x - 58, y - 12, 4, 10) + box(x + 34, y - 12, 4, 10), 0.03);
  });
  const pts: Pt[] = [];
  for (let i = 0; i <= 20; i++) pts.push([i * 80, 560 + Math.sin((i / 20) * Math.PI * 2 * 3) * 24]);
  for (let i = 20; i >= 0; i--) pts.push([i * 80, 563 + Math.sin((i / 20) * Math.PI * 2 * 3) * 24]);
  p.put(poly(pts), 0, 0.7);
}

const conifer = (x: number, base: number, h: number, r: Rand, lean = 0): string => {
  const w = h * r.between(0.17, 0.25), n = 6;
  const L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n, y = base - h * (1 - t * 0.9);
    L.push([x + lean * (1 - t) - w * t * r.between(0.8, 1.1), y], [x + lean * (1 - t) - w * t * 0.5, y - h * 0.03]);
    R.push([x + lean * (1 - t) + w * t * r.between(0.8, 1.1), y], [x + lean * (1 - t) + w * t * 0.5, y - h * 0.03]);
  }
  return poly([[x + lean, base - h], ...R, [x + w * 0.1, base - h * 0.08], [x + w * 0.12, base + 60], [x - w * 0.12, base + 60], [x - w * 0.1, base - h * 0.08], ...L.reverse()]);
};

const bareTree = (x: number, base: number, h: number, r: Rand): string => {
  const w = h * 0.045;
  let d = smooth([[x + w * 1.2, base + 40], [x + w * 0.7, base - h * 0.5], [x + w * 0.2, base - h], [x - w * 0.2, base - h], [x - w * 0.6, base - h * 0.5], [x - w, base + 40]], 0.4);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = 0.38 + (i / n) * 0.6, s = i % 2 ? 1 : -1, len = h * r.between(0.18, 0.34) * (1.25 - t);
    const y = base - h * t, ex = x + s * len, ey = y - len * r.between(0.5, 1.1);
    d += limb(x, y, w * (1.1 - t) + 0.8, ex, ey, 0.6);
    d += limb(x + s * len * 0.5, y - (y - ey) * 0.5, w * 0.4 * (1.2 - t) + 0.5, x + s * len * r.between(0.5, 0.8), ey - len * 0.35, 0.4);
  }
  return d;
};

const crown = (x: number, y: number, rx: number, ry: number, r: Rand, plain = false): string => puff(x, y, rx, ry, r, plain, 18);

const grow = (p: Pen, x: number, base: number, h: number, spread = 1): void => {
  const t = broadleaf(x, base, h, p.r, !p.fine, spread);
  p.put(t.wood, -0.12);
  for (const m of t.masses) p.put(m.d, [-0.1, 0, 0.05, 0.13][m.tier]!);
};

const trunk = (p: Pen, x: number, w: number): void => {
  const r = p.r, lean = r.between(-40, 40), bend = r.between(-18, 18);
  p.put(smooth([[x - w * 2.4, 950], [x - w * 0.9, 850], [x - w * 0.62 + bend, 560], [x - w * 0.5 + lean, 200], [x - w * 0.62 + lean * 1.3, -30], [x + w * 0.5 + lean * 1.3, -30], [x + w * 0.42 + lean, 200], [x + w * 0.56 + bend, 560], [x + w * 0.86, 850], [x + w * 2.2, 950]], 0.4));
  const n = p.fine ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, y = r.between(80, 420), L = r.between(90, 190), bx = x + lean * 0.9;
    const ex = bx + s * L, ey = y - L * r.between(0.35, 0.8), mx = bx + s * L * 0.55, my = y - L * 0.16;
    p.put(smooth([[bx, y + 14], [mx, my + 6], [ex, ey], [mx, my - 6], [bx, y - 14]], 0.5));
    if (p.fine) p.put(smooth([[mx - s * 6, my], [mx + s * L * 0.2, my + L * 0.12], [mx + s * L * 0.42, my + L * 0.04], [mx + s * L * 0.2, my + L * 0.06]], 0.4));
  }
  if (!p.fine) return;
  p.put(smooth([[x + w * 0.9, 900], [x + w * 0.2 + bend, 560], [x + w * 0.1 + lean, 200], [x + w * 0.16 + lean * 1.3, -20], [x + w * 0.5 + lean * 1.3, -20], [x + w * 0.42 + lean, 200], [x + w * 0.56 + bend, 560], [x + w * 1.6, 920]], 0.4), -0.34);
  for (let i = 0; i < 5; i++) {
    const y = r.between(60, 780), q = r.between(-0.34, 0.1) * w + bend * 0.7;
    p.put(limb(x + q, y, 1.6, x + q + r.between(-5, 5), y + r.between(30, 90), 0.8), -0.3);
  }
};

const forest: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) return void (p.ridge(500, 90, 0.3), p.ridge(560, 50, 0.2, -0.1));
  if (p.d < 3) {
    const base = BASE[p.d]! + 10;
    if (p.d === 2 && p.t.family !== "minimal") across(r, 270, 0.4, (x) => grow(p, x, base + 60, r.between(330, 440)));
    across(r, p.d === 1 ? 30 : p.t.family === "minimal" ? 62 : 104, 0.4, (x) => p.put(conifer(x, base + r.between(-20, 40), (p.d === 1 ? 190 : 330) * r.between(0.65, 1.15), r), r.between(-0.1, 0.06)));
    p.ridge(base + 20, 22, 0.2, -0.06);
    return;
  }
  across(r, 330, 0.4, (x, i) => trunk(p, x, r.between(17, 24) * (i % 2 ? 1 : 1.5)));
  if (p.fine) across(r, 150, 0.45, (x) => p.put(puff(x, r.between(-50, -10), r.between(90, 170), r.between(60, 110), r, false, 22), r.between(-0.12, 0.05)));
  across(r, p.fine ? 74 : 260, 0.45, (x) => p.put(crown(x, 900, r.between(50, 110), r.between(50, 110), r, !p.fine), r.between(-0.14, 0.08)));
};

const jungle: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) return forest(p);
  const base = BASE[p.d]!;
  across(r, [0, 90, 150, 260][p.d]!, 0.3, (x) => {
    const h = r.between(260, 430) * (0.7 + p.d * 0.22), w = 9 + p.d * 7;
    p.put(smooth([[x - w * 1.6, base + 200], [x - w * 0.6, base], [x - w * 0.4, base - h], [x + w * 0.4, base - h], [x + w * 0.6, base], [x + w * 1.6, base + 200]], 0.4));
    for (let i = 0; i < 3; i++) p.put(crown(x + r.between(-60, 60) * (0.6 + p.d * 0.3), base - h + r.between(-30, 40), r.between(50, 90) * (0.7 + p.d * 0.25), r.between(28, 48) * (0.7 + p.d * 0.25), r, !p.fine), r.between(-0.1, 0.1));
  });
  if (p.d >= 2) across(r, 120, 0.4, (x) => p.put(smooth([[x, -10], [x + 5, -10], [x + 12, r.between(140, 260)], [x + 4, r.between(280, 420)], [x + 2, 200]], 0.5), -0.05));
  across(r, 70, 0.4, (x) => {
    for (let i = 0; i < 5; i++) p.put(poly([[x - 5, base + 130], [x + (i - 2) * 38, base + r.between(-10, 50)], [x + 5, base + 130]]), r.between(-0.1, 0.08));
  });
  p.ridge(base + 100, 18, 0.2);
};

const swamp: Draw = (p) => {
  const r = p.r, base = BASE[p.d]! + 20;
  if (p.d === 0) return void p.ridge(560, 40, 0.25);
  across(r, [0, 110, 190, 330][p.d]!, 0.36, (x) => p.put(bareTree(x, base, r.between(220, 380) * (0.6 + p.d * 0.28), r)));
  p.ridge(base + 16, 14, 0.2);
  if (p.d >= 2) across(r, 46, 0.4, (x) => p.put(poly([[x - 2, base + 80], [x + r.between(-16, 16), base - r.between(10, 60)], [x + 3, base + 80]])));
};

const factory: Draw = (p) => {
  const r = p.r, base = BASE[p.d]! + 50, k = 0.6 + p.d * 0.3;
  if (p.d === 3) {
    across(r, 420, 0.1, (x) => {
      p.put(box(x - 16, -10, 32, 930) + box(x - 24, -10, 7, 930) + box(x + 17, -10, 7, 930));
      for (let y = 20; y < 900; y += 90) p.put(poly([[x - 18, y], [x + 18, y + 80], [x + 18, y + 88], [x - 18, y + 8]]), 0.08);
    });
    p.put(box(0, 96, SCENE_W, 22) + box(0, 128, SCENE_W, 7));
    p.put(box(0, 838, SCENE_W, 70));
    across(r, 60, 0, (x) => p.put(box(x, 780, 4, 60)));
    p.put(box(0, 776, SCENE_W, 7));
    return;
  }
  across(r, [130, 200, 330][p.d]!, 0.25, (x, i) => {
    const q = (i + r.int(0, 1)) % 4, w = r.between(90, 170) * k, h = r.between(130, 260) * k;
    if (q === 0) {
      p.put(box(x - 13 * k, base - h * 1.9, 26 * k, h * 1.9 + 300) + box(x - 17 * k, base - h * 1.9, 34 * k, 10 * k));
      p.put(box(x - 13 * k, base - h * 1.6, 26 * k, 14 * k), 0.14);
    } else if (q === 1) {
      let d = "";
      for (let j = 0; j < 3; j++) d += poly([[x - w / 2 + (j * w) / 3, base - h * 0.6], [x - w / 2 + (j * w) / 3, base - h * 0.9], [x - w / 2 + ((j + 1) * w) / 3, base - h * 0.6]]);
      p.put(d + box(x - w / 2, base - h * 0.62, w, h + 300));
      windows(p, x - w / 2, base - h * 0.45, w, h * 0.4, 26 * k, 40 * k, 17 * k, 14 * k, 0.4);
    } else if (q === 2) {
      p.put(box(x - w * 0.34, base - h, w * 0.68, h + 300, 26 * k));
      p.put(box(x - w * 0.34, base - h * 0.7, w * 0.68, 4 * k) + box(x - w * 0.34, base - h * 0.3, w * 0.68, 4 * k), -0.3);
      p.put(box(x + w * 0.1, base - h, w * 0.24, h + 300, 20 * k), -0.16);
    } else {
      p.put(poly([[x - 5 * k, base + 200], [x - 26 * k, base], [x - 7 * k, base - h * 1.3], [x + 7 * k, base - h * 1.3], [x + 26 * k, base], [x + 5 * k, base + 200]]));
      p.put(box(x - w * 0.9, base - h * 0.5, w * 1.8, 11 * k) + box(x - w * 0.9, base - h * 0.5 - 16 * k, w * 1.8, 6 * k));
    }
  });
  p.put(box(0, base, SCENE_W, 400));
};

const harbor: Draw = (p) => {
  const r = p.r, k = 0.6 + p.d * 0.3, base = BASE[p.d]! + 40;
  if (p.d === 0) return city(p);
  if (p.d < 3) {
    across(r, p.d === 1 ? 380 : 540, 0.18, (x) => {
      const h = 330 * k, s = r.chance(0.5) ? 1 : -1;
      p.put(box(x - 9 * k, base - h, 18 * k, h + 200) + box(x + 40 * k * s, base - h * 0.6, 12 * k, h) + box(Math.min(x, x + 48 * k * s), base - h * 0.6, 50 * k, 9 * k));
      p.put(poly([[x - 70 * k * s, base - h - 4], [x + 230 * k * s, base - h - 62 * k], [x + 232 * k * s, base - h - 50 * k], [x - 70 * k * s, base - h + 16 * k]]));
      p.put(limb(x, base - h - 90 * k, 2 * k, x + 170 * k * s, base - h - 46 * k, 1.2 * k) + limb(x, base - h - 90 * k, 2 * k, x - 66 * k * s, base - h, 1.4 * k) + box(x - 5 * k, base - h - 92 * k, 10 * k, 100 * k));
      p.put(box(x + 188 * k * s, base - h - 52 * k, 2 * k, h * 0.55) + box(x + 188 * k * s - 22 * k, base - h * 0.62, 44 * k, 26 * k), 0.05);
      if (p.night) p.light(oval(x, base - h - 92 * k, 4 * k), p.t.accent);
    });
    across(r, 120 * k, 0.1, (x) => {
      const n = r.int(1, 4);
      for (let i = 0; i < n; i++) {
        p.put(box(x - 50 * k, base - 34 * k * (i + 1), 100 * k, 32 * k), r.between(-0.16, 0.14));
        if (p.fine && p.d === 2) for (let j = 1; j < 9; j++) p.put(box(x - 50 * k + j * 11 * k, base - 34 * k * (i + 1) + 3, 2, 26 * k), -0.2, 0.6);
      }
    });
    p.put(box(0, base - 2, SCENE_W, 400));
    return;
  }
  across(r, 180, 0.2, (x) => p.put(box(x - 13, 720, 26, 260, 5) + box(x - 17, 716, 34, 12, 4)));
  p.put(box(0, 820, SCENE_W, 100));
  across(r, 180, 0, (x) => p.put(smooth([[x - 90, 742], [x, 786], [x + 90, 742], [x + 90, 746], [x, 791], [x - 90, 746]], 0.5)));
};

const cave: Draw = (p) => {
  const r = p.r, k = 0.55 + p.d * 0.35, base = BASE[p.d]! + 20;
  const top: Pt[] = [], n = 26;
  for (let i = 0; i <= n; i++) {
    const v = i === n ? 0 : i;
    const s = seeded(`c${p.d}${v}`);
    top.push([(i / n) * SCENE_W, 60 + p.d * 14 + (i % 2 ? s.between(70, 230) * k : s.between(-20, 40))]);
  }
  if (p.d > 0) p.put(poly([[0, -10], [SCENE_W, -10], ...top.reverse()]));
  across(r, [150, 210, 320, 480][p.d]!, 0.3, (x) => {
    const w = r.between(34, 70) * k, h = r.between(120, 340) * k;
    if (r.chance(0.36) && p.d > 0) p.put(smooth([[x - w * 1.5, base + 260], [x - w * 0.55, base - 120], [x - w * 0.42, base - 330], [x - w * 1.3, -20], [x + w * 1.3, -20], [x + w * 0.45, base - 330], [x + w * 0.6, base - 120], [x + w * 1.6, base + 260]], 0.4));
    else p.put(poly([[x - w * 1.4, base + 100], [x - w * 0.5, base - h * 0.6], [x - w * 0.06, base - h], [x + w * 0.4, base - h * 0.5], [x + w * 1.3, base + 100]]));
    if (p.fine && p.d > 0) p.put(poly([[x + w * 0.2, base + 90], [x - w * 0.02, base - h * 0.86], [x + w * 0.4, base - h * 0.5], [x + w * 1.2, base + 90]]), -0.2);
  });
  p.ridge(base + 44, 34, 0.8);
};

const crystal: Draw = (p) => {
  cave(p);
  if (p.d === 3) return;
  const r = p.r, k = 0.5 + p.d * 0.4, base = BASE[p.d]! + 50;
  across(r, 250, 0.4, (x) => {
    for (let i = 0; i < 4; i++) {
      const lean = (i - 1.5) * 26 * k + r.between(-10, 10), h = r.between(80, 210) * k, w = r.between(9, 20) * k;
      const X = x + (i - 1.5) * 18 * k;
      const c = blend(i % 2 ? p.t.accent : p.t.second, p.c, 0.45);
      p.light(poly([[X - w, base], [X + lean - w * 0.9, base - h * 0.8], [X + lean, base - h], [X + lean + w * 0.8, base - h * 0.76], [X + w, base]]), c, 0.9);
      p.light(poly([[X, base], [X + lean, base - h], [X + lean + w * 0.8, base - h * 0.76], [X + w, base]]), sink(c, 0.25), 0.9);
    }
  });
};

const coast: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) {
    across(r, 700, 0.3, (x) => p.put(poly([[x - 220, 590], [x - 150, 500], [x - 60, 470], [x + 50, 486], [x + 100, 540], [x + 200, 590]])));
    p.put(box(0, 586, SCENE_W, 340), 0.06);
    return;
  }
  if (p.d === 1) {
    p.put(box(0, 610, SCENE_W, 330));
    across(r, 130, 0.5, (x) => p.light(box(x, r.between(622, 760), r.between(60, 190), 3, 1.5), blend(p.haze, p.t.light, 0.5), 0.55));
    across(r, 800, 0.2, (x) => p.put(poly([[x - 40, 612], [x + 44, 612], [x + 34, 624], [x - 30, 624]]) + poly([[x - 2, 606], [x - 2, 520], [x + 34, 604]]) + poly([[x - 6, 604], [x - 6, 536], [x - 32, 604]]), -0.3));
    return;
  }
  if (p.d === 2) return void across(r, 520, 0.24, (x) => {
    p.put(poly([[x - 240, 940], [x - 170, 740], [x - 130, 640], [x - 60, 600], [x + 20, 616], [x + 60, 700], [x + 150, 780], [x + 230, 940]]));
    if (p.fine) p.put(poly([[x + 20, 616], [x + 60, 700], [x + 150, 780], [x + 230, 940], [x + 40, 940], [x + 10, 740]]), -0.2);
  });
  across(r, 520, 0.3, (x) => {
    const lean = r.between(-90, 90);
    p.put(smooth([[x - 16, 930], [x - 6 + lean * 0.4, 700], [x + lean - 7, 470], [x + lean + 7, 470], [x + 10 + lean * 0.4, 700], [x + 18, 930]], 0.5));
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI, L = 150;
      const ex = x + lean + Math.cos(a) * L, ey = 470 + Math.sin(a) * L * 0.45 + 50;
      p.put(smooth([[x + lean, 462], [(x + lean + ex) / 2, 440 + Math.sin(a) * 40], [ex, ey], [(x + lean + ex) / 2, 456 + Math.sin(a) * 36]], 0.5));
    }
  });
  p.ridge(850, 24, 0.1);
};

const desert: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) return void across(r, 420, 0.3, (x) => {
    const w = r.between(110, 230), h = r.between(120, 230);
    p.put(poly([[x - w, 640], [x - w * 0.72, 590 - h * 0.6], [x - w * 0.6, 580 - h], [x + w * 0.5, 584 - h], [x + w * 0.66, 590 - h * 0.5], [x + w, 640], [x + w, 940], [x - w, 940]]));
    if (p.fine) for (let i = 1; i < 4; i++) p.put(box(x - w * 0.66, 584 - h + i * h * 0.22, w * 1.3, 5), -0.1);
  });
  p.ridge(BASE[p.d]! + 20, 46 + p.d * 8, 0.05);
  p.ridge(BASE[p.d]! + 74, 38, 0.05, -0.08);
  if (p.d >= 2) across(r, 360, 0.34, (x) => {
    const b = BASE[p.d]! + 60, k = p.d === 2 ? 0.8 : 1.5;
    if (r.chance(0.6)) p.put(box(x - 11 * k, b - 170 * k, 22 * k, 300 * k, 11 * k) + smooth([[x - 8 * k, b - 60 * k], [x - 40 * k, b - 64 * k], [x - 46 * k, b - 78 * k], [x - 46 * k, b - 118 * k], [x - 38 * k, b - 126 * k], [x - 30 * k, b - 118 * k], [x - 29 * k, b - 84 * k], [x - 8 * k, b - 82 * k]], 0.4) + smooth([[x + 8 * k, b - 84 * k], [x + 32 * k, b - 88 * k], [x + 38 * k, b - 100 * k], [x + 38 * k, b - 136 * k], [x + 30 * k, b - 142 * k], [x + 23 * k, b - 136 * k], [x + 22 * k, b - 106 * k], [x + 8 * k, b - 104 * k]], 0.4), -0.15);
    else p.put(poly([[x - 60 * k, b + 60], [x - 40 * k, b - 30 * k], [x, b - 50 * k], [x + 44 * k, b - 20 * k], [x + 70 * k, b + 60]]), -0.1);
  });
};

const peaks = (p: Pen, y: number, step: number, hi: number, snow: boolean): void => across(p.r, step, 0.3, (x) => {
  const w = step * p.r.between(0.8, 1.2), h = hi * p.r.between(0.6, 1.1), sx = p.r.between(-0.1, 0.1) * w;
  const top: Pt = [x + sx, y - h];
  p.put(poly([[x - w, y + 60], [x - w * 0.46, y - h * 0.42], [x - w * 0.24, y - h * 0.62], top, [x + w * 0.2, y - h * 0.7], [x + w * 0.5, y - h * 0.34], [x + w, y + 60], [x + w, 940], [x - w, 940]]));
  p.put(poly([top, [x + w * 0.2, y - h * 0.7], [x + w * 0.5, y - h * 0.34], [x + w, y + 60], [x + w * 0.16, y + 60], [x + w * 0.04, y - h * 0.4], [x + sx + w * 0.05, y - h * 0.66]]), -0.16);
  if (snow) p.light(poly([[x - w * 0.24, y - h * 0.62], top, [x + w * 0.2, y - h * 0.7], [x + w * 0.1, y - h * 0.62], [x + w * 0.04, y - h * 0.72], [x - w * 0.03, y - h * 0.56], [x - w * 0.12, y - h * 0.68]]), blend(p.t.light, p.haze, 0.3), 0.85);
});

const snow: Draw = (p) => {
  if (p.d === 0) return peaks(p, 610, 300, 300, true);
  if (p.d === 3) {
    across(p.r, 330, 0.3, (x) => p.put(conifer(x, 850, p.r.between(420, 640), p.r)));
    return p.ridge(840, 26, 0.1, 0.1);
  }
  const base = BASE[p.d]! + 10;
  across(p.r, p.d === 1 ? 46 : 100, 0.42, (x) => p.put(conifer(x, base + p.r.between(0, 40), p.r.between(120, 200) * (p.d === 1 ? 0.8 : 1.6), p.r), p.r.between(-0.1, 0.04)));
  p.ridge(base + 40, 30, 0.1, 0.22);
};

const mountain: Draw = (p) => {
  if (p.d === 0) return peaks(p, 640, 360, 390, true);
  if (p.d === 1) return peaks(p, 700, 260, 260, false);
  if (p.d === 2) {
    p.ridge(700, 60, 0.9);
    return across(p.r, 90, 0.45, (x) => p.put(conifer(x, 760, p.r.between(110, 210), p.r), -0.06));
  }
  across(p.r, 420, 0.24, (x) => p.put(poly([[x - 200, 940], [x - 150, 800], [x - 70, 740], [x + 10, 690], [x + 80, 760], [x + 160, 820], [x + 210, 940]])));
};

const interior: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) {
    p.put(box(0, -4, SCENE_W, 910), 0.05);
    across(r, 320, 0, (x) => {
      p.light(box(x - 74, 190, 148, 330), blend(p.t.second, p.haze, 0.35), p.night ? 0.8 : 1);
      p.light(box(x - 74, 190, 148, 330), p.night ? sink(p.haze, 0.3) : blend(p.t.light, p.haze, 0.3), 0.6);
      p.put(box(x - 82, 182, 164, 10) + box(x - 82, 518, 164, 12) + box(x - 82, 182, 9, 340) + box(x + 73, 182, 9, 340) + box(x - 4, 190, 8, 330) + box(x - 74, 340, 148, 7), -0.2);
    });
    p.put(box(0, 640, SCENE_W, 270), -0.12);
    return p.put(box(0, 632, SCENE_W, 9), 0.1);
  }
  if (p.d === 1) return void across(r, 320, 0, (x, i) => {
    const X = x + 160;
    if (i % 2) {
      p.put(box(X - 74, 210, 148, 560));
      for (let s = 0; s < 6; s++) {
        p.put(box(X - 66, 222 + s * 88, 132, 74), -0.3);
        let bx = X - 62;
        while (bx < X + 52) {
          const w = r.between(7, 15), h = r.between(44, 68);
          p.put(box(bx, 296 + s * 88 - h, w - 1.5, h), r.between(-0.12, 0.22));
          bx += w;
        }
      }
    } else {
      p.put(box(X - 54, 250, 108, 140), -0.1);
      p.put(box(X - 46, 258, 92, 124), 0.12);
    }
  });
  if (p.d === 2) return void across(r, 530, 0.14, (x) => {
    p.put(box(x - 1.5, -10, 3, 210) + poly([[x - 46, 236], [x - 24, 200], [x + 24, 200], [x + 46, 236]]));
    p.light(poly([[x - 44, 237], [x + 44, 237], [x + 170, 900], [x - 170, 900]]), blend(p.t.light, p.t.second, 0.3), 0.08);
    p.light(oval(x, 238, 26, 5), lift(p.t.second, 0.55));
    p.put(box(x - 130, 690, 260, 14, 2) + box(x - 118, 700, 12, 230) + box(x + 106, 700, 12, 230));
    if (r.chance(0.6)) p.put(box(x - 40, 640, 60, 44, 3) + box(x - 14, 682, 8, 10));
  });
  across(r, 800, 0, (x) => p.put(box(x - 34, -10, 68, 940) + box(x - 46, -10, 92, 60) + box(x - 46, 820, 92, 120)));
};

const hall: Draw = (p) => {
  const r = p.r, step = [220, 320, 460, 800][p.d]!, k = 0.6 + p.d * 0.34, base = BASE[p.d]! + 90;
  if (p.d === 0) p.put(box(0, -4, SCENE_W, 910), 0.04);
  if (p.d < 3) across(r, step, 0, (x) => {
    const w = step * 0.3, top = 250 - p.d * 70;
    const arch = `M${x - w} ${base}L${x - w} ${top + w * 1.2}C${x - w} ${top + w * 0.6} ${x - w * 0.45} ${top + w * 0.2} ${x} ${top}C${x + w * 0.45} ${top + w * 0.2} ${x + w} ${top + w * 0.6} ${x + w} ${top + w * 1.2}L${x + w} ${base}Z`;
    if (p.d === 0) {
      p.light(arch, blend(p.haze, p.t.light, 0.35), 0.9);
      p.put(box(x - 4, top, 8, base - top) + box(x - w, top + w * 0.9, w * 2, 6), -0.1);
    }
  });
  across(r, step, 0, (x) => {
    const X = x + step / 2, w = 20 * k;
    p.put(box(X - w, -10, w * 2, 950) + box(X - w * 1.5, 120 - p.d * 34, w * 3, 20 * k) + box(X - w * 1.5, base - 16 * k, w * 3, 300));
    if (p.fine) p.put(box(X + w * 0.3, -10, w * 0.7, 950), -0.22);
    if (p.d === 2 && r.chance(0.7)) p.put(poly([[X + 60, 60], [X + 128, 60], [X + 128, 330], [X + 94, 300], [X + 60, 330]]), 0.1);
  });
  if (p.d === 1 || p.d === 2) {
    p.put(box(0, -10, SCENE_W, 90 - p.d * 20));
  }
  if (p.d > 0) p.put(box(0, base + 20, SCENE_W, 400));
};

const ruins: Draw = (p) => {
  const r = p.r, k = 0.55 + p.d * 0.35, base = BASE[p.d]! + 30;
  if (p.d === 0) return void (p.ridge(560, 70, 0.4), p.ridge(620, 30, 0.2, -0.06));
  across(r, [0, 210, 330, 560][p.d]!, 0.26, (x) => {
    const h = r.between(200, 330) * k, w = 20 * k, q = r.int(0, 2);
    const col = (X: number, H: number) => {
      p.put(poly([[X - w, base + 200], [X - w * 0.86, base - H], [X - w * 0.2, base - H - 12 * k], [X + w * 0.4, base - H + 4], [X + w * 0.86, base - H - 6 * k], [X + w, base + 200]]) + box(X - w * 1.4, base - 14 * k, w * 2.8, 220));
      if (p.fine) p.put(box(X + w * 0.3, base - H + 6, w * 0.6, H + 200), -0.2);
    };
    if (q === 0) {
      col(x - 60 * k, h);
      col(x + 60 * k, h);
      p.put(poly([[x - 92 * k, base - h - 6], [x + 90 * k, base - h - 8], [x + 96 * k, base - h - 40 * k], [x + 20 * k, base - h - 46 * k], [x - 10 * k, base - h - 34 * k], [x - 96 * k, base - h - 38 * k]]));
    } else if (q === 1) col(x, h * r.between(0.4, 0.8));
    else {
      const W = 74 * k, H = h * 0.9;
      const xs = [-1, -0.94, -0.7, -0.3, 0.1, 0.44].map((q) => q * W);
      p.put(poly([[x - W - 24 * k, base + 200], [x - W - 24 * k, base - H * 0.5], [x - W * 0.8, base - H * 0.86], [x - W * 0.3, base - H - 14 * k], [x + W * 0.2, base - H - 12 * k], [x + W * 0.42, base - H + 6 * k], [x + W * 0.36, base - H + 26 * k], [x + xs[4]!, base - H + 20 * k], [x + xs[3]!, base - H * 0.8], [x + xs[2]!, base - H * 0.62], [x + xs[1]!, base - H * 0.4], [x + xs[0]!, base + 200]]));
      p.put(poly([[x + W, base + 200], [x + W, base - H * 0.34], [x + W + 10 * k, base - H * 0.42], [x + W + 26 * k, base - H * 0.3], [x + W + 26 * k, base + 200]]));
    }
  });
  p.ridge(base + 20, 20, 0.7);
};

const castle: Draw = (p) => {
  if (p.d === 0) return mountain(p);
  if (p.d === 3) return forest({ ...p, d: 2 });
  const r = p.r, k = p.d === 1 ? 1 : 1.5, base = BASE[p.d]! + 40;
  across(r, p.d === 1 ? 800 : 1600, 0.1, (x) => {
    const tw = (X: number, w: number, h: number, cone: boolean) => {
      p.put(box(X - w / 2, base - h, w, h + 300) + box(X - w * 0.6, base - h, w * 1.2, 16 * k));
      if (cone) p.put(poly([[X - w * 0.7, base - h + 1], [X, base - h - w * 1.7], [X + w * 0.7, base - h + 1]]), -0.1);
      else for (let i = 0; i < 4; i++) p.put(box(X - w * 0.6 + i * w * 0.34, base - h - 12 * k, w * 0.18, 14 * k));
      p.put(box(X + w * 0.18, base - h, w * 0.32, h + 300), -0.16);
      windows(p, X - w * 0.2, base - h + 24 * k, w * 0.5, h * 0.6, w * 0.5, 60 * k, 5 * k, 14 * k, 0.5);
    };
    p.put(box(x - 190 * k, base - 110 * k, 380 * k, 500));
    for (let i = 0; i < 12; i++) p.put(box(x - 190 * k + i * 32 * k, base - 122 * k, 18 * k, 14 * k));
    tw(x - 170 * k, 54 * k, 190 * k, false);
    tw(x + 170 * k, 54 * k, 210 * k, true);
    tw(x - 60 * k, 48 * k, 270 * k, true);
    tw(x + 40 * k, 66 * k, 330 * k, true);
  });
  p.ridge(base + 10, 40, 0.3);
};

const village: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) return void (p.ridge(540, 60, 0.05), p.ridge(600, 40, 0.05, -0.05));
  const base = BASE[p.d]! + 20, k = 0.6 + p.d * 0.4;
  p.ridge(base + 20, 26, 0.05);
  if (p.d === 3) {
    across(r, 44, 0.1, (x) => p.put(poly([[x - 8, 930], [x - 8, 720], [x, 706], [x + 8, 720], [x + 8, 930]])));
    p.put(box(0, 750, SCENE_W, 12) + box(0, 820, SCENE_W, 12));
    return;
  }
  across(r, 200 * k, 0.34, (x, i) => {
    if (i % 2) {
      const h = r.between(80, 130) * k;
      grow(p, x, base + 14, h * 1.9);
      return;
    }
    const w = r.between(70, 110) * k, h = r.between(50, 70) * k;
    p.put(box(x - w / 2, base - h, w, h + 80));
    p.put(poly([[x - w * 0.6, base - h + 3], [x - w * 0.36, base - h * 2], [x + w * 0.36, base - h * 2], [x + w * 0.6, base - h + 3]]), -0.18);
    p.put(box(x + w * 0.16, base - h * 2.3, 11 * k, h), -0.18);
    windows(p, x - w / 2, base - h * 0.95, w, h, 28 * k, 60 * k, 13 * k, 15 * k, 0.6);
  });
};

const suburb: Draw = (p) => (p.d === 0 ? city({ ...p, d: 0 }) : village(p));

const volcano: Draw = (p) => {
  if (p.d === 0) {
    p.put(poly([[300, 940], [560, 560], [700, 330], [740, 300], [860, 306], [910, 350], [1040, 560], [1320, 940]]));
    p.light(poly([[742, 302], [858, 306], [840, 330], [830, 420], [812, 336], [800, 520], [784, 338], [764, 330]]), blend(p.t.accent, "#ffb040", 0.4), 0.9);
    return p.ridge(690, 60, 0.9, -0.05);
  }
  const r = p.r, base = BASE[p.d]! + 20;
  across(r, 180 + p.d * 90, 0.36, (x) => {
    const h = r.between(120, 300) * (0.5 + p.d * 0.3), w = r.between(40, 90) * (0.6 + p.d * 0.2);
    p.put(poly([[x - w, base + 80], [x - w * 0.5, base - h * 0.5], [x - w * 0.1, base - h], [x + w * 0.3, base - h * 0.62], [x + w, base + 80]]));
    p.put(poly([[x - w * 0.1, base - h], [x + w * 0.3, base - h * 0.62], [x + w, base + 80], [x + w * 0.2, base + 80]]), -0.25);
  });
  p.ridge(base + 50, 30, 0.9);
  if (p.d < 3) across(r, 300, 0.4, (x) => p.light(smooth([[x - 60, base + 72], [x, base + 62], [x + 80, base + 74], [x + 10, base + 82]], 0.5), blend(p.t.accent, "#ffb040", 0.35), 0.9));
};

const voidScene: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) {
    p.light(oval(1120, 330, 190), blend(p.t.second, p.t.light, 0.15));
    p.light(`M1120 140A190 190 0 0 1 1120 520A230 230 0 0 0 1120 140Z`, blend(p.t.second, p.t.dark, 0.5));
    if (p.fine) p.light(smooth([[840, 376], [1130, 330], [1400, 268], [1412, 282], [1140, 352], [848, 394]], 0.4), blend(p.t.light, p.c, 0.35), 0.8);
    return;
  }
  across(r, [0, 260, 420, 700][p.d]!, 0.34, (x) => {
    const y = r.between(300, 780), w = r.between(40, 110) * (0.4 + p.d * 0.5), h = w * r.between(0.3, 0.6);
    p.put(poly([[x - w, y], [x - w * 0.7, y - h * 0.3], [x + w * 0.6, y - h * 0.36], [x + w, y], [x + w * 0.4, y + h], [x, y + h * 1.7], [x - w * 0.5, y + h * 0.9]]));
    p.put(poly([[x - w, y], [x - w * 0.7, y - h * 0.3], [x + w * 0.6, y - h * 0.36], [x + w, y], [x, y + h * 0.1]]), 0.2);
  });
};

const station: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) {
    across(r, 400, 0, (x) => {
      p.put(box(x - 200, -4, 400, 910), 0.03);
      p.light(box(x - 140, 170, 280, 300, 40), sink(blend(p.t.dark, p.t.ground, 0.25), 0.1));
      for (let i = 0; i < 16; i++) p.light(oval(x + r.between(-125, 125), r.between(185, 455), r.between(0.8, 2.2)), p.t.light, r.between(0.3, 0.9));
      p.put(box(x - 200, -4, 24, 910) + box(x + 176, -4, 24, 910), -0.16);
    });
    p.light(box(0, 560, SCENE_W, 7), blend(p.t.second, p.t.light, 0.3), 0.9);
    return p.put(box(0, 600, SCENE_W, 330), -0.14);
  }
  if (p.d === 1) return void across(r, 260, 0.1, (x) => {
    const w = r.between(80, 150), h = r.between(130, 280);
    p.put(box(x - w / 2, 720 - h, w, h + 200, 8));
    p.put(box(x - w / 2 + 8, 730 - h, w - 16, h * 0.34, 4), -0.35);
    p.light(box(x - w / 2 + 14, 738 - h, (w - 28) * r.between(0.3, 0.9), 4, 2) + box(x - w / 2 + 14, 750 - h, (w - 28) * r.between(0.3, 0.9), 4, 2), blend(p.t.second, p.t.light, 0.2), 0.9);
    p.light(oval(x + w * 0.3, 724 - h * 0.4, 4), p.t.accent);
  });
  if (p.d === 2) {
    p.put(box(0, 40, SCENE_W, 26) + box(0, 76, SCENE_W, 10));
    across(r, 400, 0, (x) => p.put(box(x - 16, 30, 32, 70, 4) + box(x - 8, 60, 16, 880)));
    p.put(box(0, 800, SCENE_W, 140));
    return p.light(box(0, 812, SCENE_W, 4), p.t.accent, 0.7);
  }
  across(r, 800, 0, (x) => p.put(poly([[x - 90, -10], [x + 90, -10], [x + 44, 90], [x + 40, 800], [x + 90, 930], [x - 90, 930], [x - 40, 800], [x - 44, 90]])));
};

const underwater: Draw = (p) => {
  const r = p.r, base = BASE[p.d]! + 50, k = 0.6 + p.d * 0.35;
  if (p.d === 0) {
    for (let i = 0; i < 6; i++) p.light(poly([[i * 270 + 60, -10], [i * 270 + 150, -10], [i * 270 + 20, 900], [i * 270 - 160, 900]]), p.t.light, 0.05);
    return p.ridge(620, 80, 0.5);
  }
  across(r, 150 * k, 0.4, (x) => {
    const q = r.int(0, 2);
    if (q === 0) for (let i = 0; i < 5; i++) {
      const X = x + i * 13 * k, h = r.between(140, 340) * k, s = r.between(12, 26) * k;
      p.put(smooth([[X - 5 * k, base + 60], [X + s, base - h * 0.35], [X - s, base - h * 0.7], [X + 2, base - h], [X - s + 9 * k, base - h * 0.7], [X + s + 9 * k, base - h * 0.35], [X + 6 * k, base + 60]], 0.6), r.between(-0.1, 0.1));
    }
    else if (q === 1) p.put(poly([[x - 60 * k, base + 90], [x - 40 * k, base - 50 * k], [x, base - 90 * k], [x + 40 * k, base - 40 * k], [x + 64 * k, base + 90]]));
    else p.put(limb(x, base + 50, 9 * k, x - 6 * k, base - 80 * k, 5 * k) + limb(x - 2 * k, base - 20 * k, 6 * k, x + 40 * k, base - 96 * k, 4 * k) + limb(x - 4 * k, base - 40 * k, 5 * k, x - 44 * k, base - 108 * k, 4 * k), 0.08);
  });
  p.ridge(base + 40, 26, 0.3);
};

const sewer: Draw = (p) => {
  const r = p.r;
  if (p.d === 0) {
    p.put(box(0, -4, SCENE_W, 910), 0.03);
    if (p.fine) for (let y = 0; y < 22; y++) for (let x = 0; x < 20; x++) if (r.chance(0.34)) p.put(box(x * 80 + (y % 2) * 40 + 2, y * 40 + 2, 76, 36, 2), r.between(-0.12, 0.08), 0.6);
    return void across(r, 530, 0.1, (x) => {
      p.put(oval(x, 430, 130), -0.12);
      p.put(oval(x, 430, 108), -0.45);
      for (let i = -3; i < 4; i++) p.put(box(x + i * 29 - 3, 330, 6, 200), -0.1);
    });
  }
  if (p.d === 1) {
    for (const [y, w] of [[150, 34], [210, 18], [560, 26]] as const) {
      p.put(box(0, y, SCENE_W, w));
      p.put(box(0, y + w * 0.62, SCENE_W, w * 0.38), -0.25);
      p.put(box(0, y + w * 0.12, SCENE_W, w * 0.12), 0.2);
      across(r, 260, 0.2, (x) => p.put(box(x - 7, y - 5, 14, w + 10, 2), 0.06));
    }
    across(r, 520, 0.2, (x) => p.put(box(x - 15, -10, 30, 940), -0.04));
    return;
  }
  if (p.d === 2) {
    across(r, 540, 0.06, (x) => p.put(box(x - 42, -10, 84, 940) + box(x - 54, 20, 108, 40) + box(x - 54, 790, 108, 140)));
    p.put(box(0, 830, SCENE_W, 100));
    return void across(r, 540, 0.2, (x) => p.put(smooth([[x + 80, -10], [x + 140, 90], [x + 260, 120], [x + 380, 80], [x + 440, -10], [x + 432, -10], [x + 376, 72], [x + 260, 110], [x + 146, 82], [x + 90, -10]], 0.5)));
  }
  p.put(box(0, -10, SCENE_W, 60));
  across(r, 400, 0.2, (x) => p.put(box(x, 40, 5, r.between(120, 300)) + oval(x + 2.5, 50, 9)));
};

const DRAWS: Record<SceneKind, Draw> = { city, suburb, forest, jungle, swamp, factory, harbor, cave, crystal, coast, desert, snow, mountain, interior, hall, ruins, castle, village, volcano, void: voidScene, station, underwater, sewer };

const drowned = (p: Palette): Palette => {
  const wet = (c: string, k: number) => blend(c, atLuma("#2f8088", lumaOf(c)), k);
  return { ...p, sky: [wet(p.sky[0], 0.75), wet(p.sky[1], 0.7)], haze: wet(p.haze, 0.7), far: wet(p.far, 0.6), mid: wet(p.mid, 0.6), near: wet(p.near, 0.5) };
};

export function makeScene(kind: SceneKind, t: Tones, pal: Palette, lighting: string, seed: string): Scene {
  const r = seeded(`${kind}:${seed}`);
  if (kind === "underwater") pal = drowned(pal);
  const night = lighting === "night" || lighting === "dark" || kind === "void";
  const closed = ENCLOSED.has(kind);
  const sky = skyPic(kind, t, pal, lighting, r, closed, night);
  const back = closed ? blend(pal.mid, pal.far, 0.45) : blend(pal.haze, pal.far, 0.62);
  const lifted = kind === "factory" && night ? 0.2 : 0;
  const tones = [lift(back, lifted), blend(pal.far, pal.mid, closed ? 0.62 : 0.34), blend(pal.mid, pal.near, 0.3), blend(pal.near, t.dark, 0.35)];
  const depth = [0.08, 0.17, 0.3, 0.5];
  const layers = tones.map((c, d): SceneLayer => {
    const p = pen(seeded(`${kind}:${seed}:${d}`), t, c, closed ? blend(pal.mid, pal.haze, 0.35) : pal.haze, d, night, 120 + d * 90);
    DRAWS[kind](p);
    return { pic: { w: SCENE_W, h: SCENE_H, ops: p.ops }, depth: depth[d]! };
  });
  return { kind, sky, layers };
}

function skyPic(kind: SceneKind, t: Tones, pal: Palette, lighting: string, r: Rand, closed: boolean, night: boolean): Pic {
  const ops: Op[] = [];
  const all = parsePath(box(0, 0, SCENE_W, SCENE_H));
  const deep = kind === "void";
  const top = closed ? sink(pal.mid, 0.25) : deep ? blend(pal.sky[0], t.dark, 0.86) : pal.sky[0], low = closed ? blend(pal.mid, pal.haze, 0.3) : deep ? blend(pal.sky[0], t.dark, 0.5) : pal.sky[1];
  ops.push({ p: all, fill: { x0: 0, y0: 0, x1: 0, y1: SCENE_H * 0.78, stops: t.family === "minimal" ? [[0, top, 1], [1, low, 1]] : [[0, top, 1], [0.55, blend(top, low, 0.45), 1], [1, low, 1]] } });
  if (closed) return { w: SCENE_W, h: SCENE_H, ops };
  const sx = r.between(420, 1180), sy = lighting === "dusk" ? 470 : r.between(190, 290);
  const orb = night ? blend(t.light, low, 0.12) : blend(t.key, "#ffffff", 0.35);
  if (night && kind !== "underwater") {
    let stars = "", big = "";
    for (let i = 0; i < 150; i++) {
      const y = r() ** 1.5 * 560;
      if (r.chance(0.85)) stars += box(r() * SCENE_W, y, 1.6, 1.6);
      else big += oval(r() * SCENE_W, y, 1.8);
    }
    ops.push({ p: parsePath(stars), fill: t.light, a: 0.5 }, { p: parsePath(big), fill: t.light, a: 0.8 });
  }
  if (kind !== "void" && kind !== "underwater" && lighting !== "eerie") {
    const R = t.family === "minimal" ? 104 : lighting === "dusk" ? 84 : 52;
    if (t.family !== "ink") ops.push({ p: all, fill: { x0: sx, y0: sy, x1: 0, y1: 0, r: R * 6, stops: [[0, orb, 0.5], [0.2, orb, 0.22], [1, orb, 0]] } });
    const solar = t.family === "ink" ? (lighting === "dusk" ? t.accent : t.light) : t.family === "minimal" ? blend(t.accent, t.light, night ? 0.85 : 0.35) : orb;
    ops.push({ p: parsePath(oval(sx, sy, R)), fill: solar, a: t.family === "grit" ? 0.8 : 1 });
  }
  if (kind !== "void" && kind !== "underwater") {
    const n = t.family === "minimal" ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const x = ((i + r()) / n) * SCENE_W, y = r.between(110, 440), w = r.between(130, 330), h = t.family === "minimal" ? r.between(13, 22) : r.between(10, 28);
      const c = blend(low, t.family === "ink" ? t.dark : t.light, t.family === "ink" ? 0.18 : 0.3);
      const d = t.family === "minimal" ? box(x - w / 2, y, w, h, h / 2) : smooth([[x - w, y + h * 0.3], [x - w * 0.5, y - h * 0.4], [x - w * 0.1, y - h * r.between(0.6, 1.3)], [x + w * 0.4, y - h * 0.5], [x + w, y + h * 0.2], [x + w * 0.3, y + h * 0.6], [x - w * 0.4, y + h * 0.7]], 0.6);
      const p = parsePath(d), a = t.family === "grit" ? 0.3 : t.family === "ink" ? 0.8 : 0.6;
      ops.push({ p, fill: c, a });
      if (x + w > SCENE_W) ops.push({ p, fill: c, a, dx: -SCENE_W });
      if (x - w < 0) ops.push({ p, fill: c, a, dx: SCENE_W });
    }
  }
  return { w: SCENE_W, h: SCENE_H, ops };
}
