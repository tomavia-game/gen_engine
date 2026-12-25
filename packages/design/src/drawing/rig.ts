import type { Drawing, DrawingHold, DrawingPart, DrawingPartId, DrawingShape } from "@gen/spec";
import { beastPose, blobPose, figurePose, flyerPose, machinePose, reachTo, thingPose, type Limb, type Pose, type PoseName, type Take } from "./pose";
import { TURNS, foreshorten, turned } from "./turn";
import { boundsOf, emptyBox, grow, mapPath, parsePath, polygons, type Box, type Map2, type Path } from "./path";

export interface PosedShape {
  part: DrawingPartId;
  path: Path;
  shape: DrawingShape;
  far: boolean;
  pivot: readonly [number, number];
}

const DEFAULT_Z: Record<DrawingPartId, number> = {
  tail: -6, wing_back: -7, arm_back: -5, wheel_back: -4, leg_back: -3, extra: -2, body: 0, wheel_front: 2, leg_front: 1, head: 3, glow: 4, held: 5, arm_front: 6, wing_front: 7,
};

interface Limb0 {
  px: number;
  py: number;
  ux: number;
  uy: number;
  len: number;
  rest: number;
}

export interface Rig {
  drawing: Drawing;
  hold: DrawingHold;
  paths: Map<DrawingPart, Path[]>;
  limbs: Map<DrawingPart, Limb0>;
  part: Partial<Record<DrawingPartId, DrawingPart>>;
  foot: number;
  mid: number;
  hip: readonly [number, number];
}

const LIMBS: ReadonlySet<DrawingPartId> = new Set(["arm_back", "arm_front", "leg_back", "leg_front"]);

export function rigOf(drawing: Drawing): Rig {
  const paths = new Map<DrawingPart, Path[]>();
  const limbs = new Map<DrawingPart, Limb0>();
  const part: Rig["part"] = {};
  const all = emptyBox();
  for (const p of drawing.parts) {
    const list = p.shapes.map((s) => parsePath(s.d));
    paths.set(p, list);
    part[p.id] ??= p;
    if (p.id !== "glow" && p.id !== "held") for (const q of list) grow(all, q);
    if (LIMBS.has(p.id)) limbs.set(p, limbOf(p, list, drawing.kind === "figure"));
  }
  const body = part.body;
  const bb = body ? boundsOf(...paths.get(body)!) : all;
  const legs = part.leg_front ?? part.leg_back;
  return {
    drawing,
    hold: drawing.hold ?? holdOf(part.held, paths),
    paths,
    limbs,
    part,
    foot: Number.isFinite(all.y1) ? all.y1 : drawing.h,
    mid: (bb.x0 + bb.x1) / 2,
    hip: drawing.kind === "figure" && legs ? [body?.px ?? legs.px, body?.py ?? legs.py] : [body?.px ?? drawing.w / 2, body?.py ?? drawing.h],
  };
}

function holdOf(held: DrawingPart | undefined, paths: Map<DrawingPart, Path[]>): DrawingHold {
  if (!held) return "none";
  const b = boundsOf(...paths.get(held)!);
  const ahead = b.x1 - held.px, behind = held.px - b.x0, tall = b.y1 - b.y0;
  if (tall > (b.x1 - b.x0) * 1.2) return "lift";
  if (ahead > 34 && behind > 20) return "pole";
  if (ahead > 26 && behind > 8 && tall > 7) return "long";
  if (ahead > 24) return "blade";
  return tall > 5 ? "gun" : "blade";
}

function limbOf(p: DrawingPart, list: Path[], figure: boolean): Limb0 {
  const b = boundsOf(...list);
  const edge = b.y1 - (b.y1 - b.y0) * 0.14;
  let sx = 0, n = 0;
  for (const q of list) for (const poly of polygons(q, 3)) for (const [x, y] of poly) if (y >= edge) (sx += x), n++;
  const tx = p.id.startsWith("leg") ? p.px + ((n ? sx / n : p.px) - p.px) * 0.25 : n ? sx / n : p.px;
  const dx = tx - p.px, dy = Math.max(4, b.y1 - p.py);
  const len = Math.hypot(dx, dy);
  return { px: p.px, py: p.py, ux: dx / len, uy: dy / len, len, rest: figure ? Math.atan2(-dx, dy) : 0 };
}

const turn = (cx: number, cy: number, a: number): Map2 => {
  const c = Math.cos(a), s = Math.sin(a);
  return (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
};

const both = (f: Map2, g: Map2): Map2 => (x, y) => {
  const [a, b] = f(x, y);
  return g(a, b);
};

const step = (a: number, b: number, t: number): number => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

function bendMap(l: Limb0, q: Limb, joint: number, ankle: number): Map2 {
  const a = q.a - l.rest * 0.92;
  const top = turn(l.px, l.py, a);
  const jx = l.px + l.ux * l.len * joint, jy = l.py + l.uy * l.len * joint;
  const low = both(turn(jx, jy, q.b), top);
  const ax = l.px + l.ux * l.len * ankle, ay = l.py + l.uy * l.len * ankle;
  const end = both(turn(ax, ay, q.c), low);
  return (x, y) => {
    const t = ((x - l.px) * l.ux + (y - l.py) * l.uy) / l.len;
    const w = step(joint - 0.09, joint + 0.09, t);
    const p = w < 1 ? top(x, y) : null, r = w > 0 ? low(x, y) : null;
    let ox = p && r ? p[0] + (r[0] - p[0]) * w : (p ?? r)![0], oy = p && r ? p[1] + (r[1] - p[1]) * w : (p ?? r)![1];
    if (q.c) {
      const v = step(ankle - 0.05, ankle + 0.03, t);
      if (v > 0) {
        const e = end(x, y);
        ox += (e[0] - ox) * v;
        oy += (e[1] - oy) * v;
      }
    }
    return [ox, oy];
  };
}

const ARM_JOINT = 0.48, LEG_JOINT = 0.5, ANKLE = 0.87;

export function poseFor(rig: Rig, name: PoseName, u: number, take: Take): Pose {
  const k = rig.drawing.kind;
  if (k === "figure") return figurePose(name, u, take);
  if (k === "beast") return beastPose(name, u, take);
  if (k === "flyer") return flyerPose(name, u);
  if (k === "machine") return machinePose(name, u, take);
  if (k === "blob") return blobPose(name, u);
  return thingPose(name, u);
}

export interface Posed {
  shapes: PosedShape[];
  box: Box;
  hand: readonly [number, number] | null;
  muzzle: readonly [number, number] | null;
}

export function posed(rig: Rig, name: PoseName, u: number, over: Partial<Take> = {}): Posed {
  const d = rig.drawing;
  const take: Take = { hold: rig.hold, ...over };
  const pose = poseFor(rig, name, u, take);
  const figure = d.kind === "figure";
  const turn3 = figure && take.turn && TURNS.has(name) ? take.turn : null;
  const short = turn3 ? foreshorten(pose) : null;
  const beast = d.kind === "beast";
  const thing = d.kind === "thing" || d.kind === "place";
  const torso = turn(rig.hip[0], rig.hip[1], pose.body);
  const unit = d.h / 120;
  const wide = 1 - pose.squash * 0.6, tall = 1 + pose.squash;
  const breathe: Map2 = pose.squash ? (x, y) => [rig.mid + (x - rig.mid) * wide, rig.foot + (y - rig.foot) * tall] : (x, y) => [x, y];
  const hangs: Map2 = torso;
  const sorted = [...d.parts].map((p, i) => ({ p, z: p.z || DEFAULT_Z[p.id], i })).sort((a, b) => a.z - b.z || a.i - b.i);
  const armOf = (p: DrawingPart, q: Limb): Map2 => both(bendMap(rig.limbs.get(p)!, q, ARM_JOINT, 0.9), torso);

  const front = rig.part.arm_front, held = rig.part.held;
  let hand: readonly [number, number] | null = null;
  let grip: Map2 | null = null;
  if (front) {
    const l = rig.limbs.get(front)!;
    hand = armOf(front, pose.armF)(l.px + l.ux * l.len * 0.93, l.py + l.uy * l.len * 0.93);
  }
  if (held) {
    if (hand && figure) {
      const at = hand;
      const r = turn(held.px, held.py, pose.held);
      grip = (x, y) => {
        const [a, b] = r(x, y);
        return [a - held.px + at[0], b - held.py + at[1]];
      };
    } else grip = both(turn(held.px, held.py, pose.held), torso);
  }
  let armB = pose.armB;
  const back = rig.part.arm_back;
  if (pose.reach && back && held && grip) {
    const l = rig.limbs.get(back)!;
    const hb = boundsOf(...rig.paths.get(held)!);
    const ahead = rig.hold === "long" ? (hb.x1 - held.px) * 0.42 : rig.hold === "heavy" ? -Math.min(9, (held.px - hb.x0) * 0.8) : Math.min(16, (hb.x1 - held.px) * 0.3);
    const [gx, gy] = grip(held.px + ahead, held.py);
    const [sx, sy] = torso(l.px, l.py);
    armB = reachTo((gx - sx) / l.len / 0.93, (gy - sy) / l.len / 0.93, ARM_JOINT);
    armB = { ...armB, a: armB.a - pose.body };
  }

  let shapes: PosedShape[] = [];
  const legJoint = LEG_JOINT, ankle = figure ? ANKLE : 0.92;
  const push = (p: DrawingPart, f: Map2, far: boolean) => {
    const at = f(p.px, p.py);
    rig.paths.get(p)!.forEach((path, i) => shapes.push({ part: p.id, path: mapPath(path, f), shape: p.shapes[i]!, far, pivot: at }));
  };
  for (const { p } of sorted) {
    const l = rig.limbs.get(p);
    switch (p.id) {
      case "leg_back":
      case "leg_front": {
        const q = p.id === "leg_back" ? pose.legB : pose.legF;
        const other = p.id === "leg_back" ? pose.farB : pose.farF;
        const root = beast || d.kind === "flyer" ? torso : null;
        const wrap = (f: Map2) => (root ? both(f, (x, y) => {
          const [ax, ay] = root(l!.px, l!.py);
          return [x + ax - l!.px, y + ay - l!.py];
        }) : f);
        if (beast && other) {
          const f = wrap(bendMap(l!, other, legJoint, ankle));
          const shift = d.w * 0.045;
          const behind = both(f, (x, y) => [x + shift, y - 1]);
          shapes.unshift(...rig.paths.get(p)!.map((path, i): PosedShape => ({ part: p.id, path: mapPath(path, behind), shape: p.shapes[i]!, far: true, pivot: [p.px, p.py] })));
        }
        push(p, both(wrap(bendMap(l!, q, legJoint, ankle)), breathe), p.id === "leg_back" && figure);
        break;
      }
      case "arm_back":
        push(p, both(armOf(p, armB), breathe), figure);
        break;
      case "arm_front":
        push(p, both(armOf(p, pose.armF), breathe), false);
        break;
      case "held":
        if (grip) push(p, both(grip, breathe), false);
        break;
      case "head":
        push(p, both(both(turn(p.px, p.py, pose.head), hangs), breathe), false);
        break;
      case "wing_back":
      case "wing_front": {
        const flap = pose.wing * (p.id === "wing_back" ? 0.9 : 1);
        const k = 0.62 + 0.38 * Math.cos(flap);
        const f: Map2 = (x, y) => [p.px + (x - p.px) * (0.8 + 0.2 * k), p.py + (y - p.py) * Math.cos(flap * 1.35) - Math.abs(x - p.px) * Math.sin(flap) * 0.35];
        push(p, both(both(f, hangs), breathe), p.id === "wing_back");
        break;
      }
      case "tail":
        push(p, both(both((x, y) => {
          const far2 = Math.min(1, Math.hypot(x - p.px, y - p.py) / (d.w * 0.4));
          return turn(p.px, p.py, pose.tail * (0.4 + far2 * 0.9))(x, y);
        }, hangs), breathe), false);
        break;
      case "wheel_back":
      case "wheel_front":
        push(p, turn(p.px, p.py, pose.spin * 2), p.id === "wheel_back");
        break;
      case "extra": {
        if (thing) {
          push(p, (x, y) => [x, y], false);
          break;
        }
        const sway: Map2 = (x, y) => {
          const t = Math.max(0, Math.min(1, (y - p.py) / (46 * unit)));
          return turn(p.px, p.py, pose.extra * t * 0.9)(x, y);
        };
        push(p, both(both(sway, hangs), breathe), false);
        break;
      }
      case "glow":
        if (pose.glow > 0.02) push(p, both(hangs, breathe), false);
        break;
      default:
        push(p, both(hangs, breathe), false);
    }
  }
  if (turn3 && short) shapes = turned(rig, shapes, turn3, short);
  if (thing && rig.part.extra && pose.extra > 0) openExtra(rig, shapes, pose.extra);

  let moved: Map2 | null = null;
  if (pose.rot || pose.x || pose.y || pose.lift || pose.grounded) {
    const spun = pose.rot ? turn(rig.hip[0], rig.foot, pose.rot) : null;
    let low = -Infinity;
    if (pose.grounded && !thing)
      for (const s of shapes) {
        if (s.part === "held" || s.part === "glow" || s.part === "tail" || (!pose.rot && !/leg|wheel/.test(s.part) && (rig.part.leg_front || rig.part.wheel_front))) continue;
        const q = spun ? mapPath(s.path, spun) : s.path;
        low = Math.max(low, boundsOf(q).y1);
      }
    const dy = (Number.isFinite(low) ? rig.foot - low : 0) + (pose.y - pose.lift) * unit;
    const dx = pose.x * unit;
    moved = (x, y) => {
      const [a, b] = spun ? spun(x, y) : [x, y];
      return [a + dx, b + dy];
    };
    for (const s of shapes) {
      s.path = mapPath(s.path, moved);
      s.pivot = moved(s.pivot[0], s.pivot[1]);
    }
  }
  const box = emptyBox();
  for (const s of shapes) grow(box, s.path);
  let muzzle: readonly [number, number] | null = null;
  if (held && grip) {
    const hb = boundsOf(...rig.paths.get(held)!);
    const tip = both(grip, breathe)(hb.x1, held.py - 2);
    muzzle = moved ? moved(tip[0], tip[1]) : tip;
  }
  const at = hand && moved ? moved(hand[0], hand[1]) : hand;
  return { shapes, box, hand: at, muzzle };
}

function openExtra(rig: Rig, shapes: PosedShape[], t: number): void {
  const p = rig.part.extra!;
  const b = boundsOf(...rig.paths.get(p)!);
  const w = b.x1 - b.x0, h = b.y1 - b.y0;
  const hinge = Math.abs(p.py - b.y1) < h * 0.45 && w > h;
  const lever = h > w * 1.6 && p.py > b.y1 - h * 0.3 && h < rig.drawing.h * 0.75;
  const f: Map2 = hinge ? turn(b.x0, b.y1, -1.15 * t) : lever ? turn(p.px, p.py, 1.1 * t) : (x, y) => [x, y - (h * 0.9) * t];
  for (const s of shapes) if (s.part === "extra") s.path = mapPath(s.path, f);
}

export function wield(figure: Drawing, weapon: Drawing | null, scale = 1): Drawing {
  const arm = figure.parts.find((p) => p.id === "arm_front");
  const rest = figure.parts.filter((p) => p.id !== "held");
  const src = weapon?.parts.find((p) => p.id === "held") ?? weapon?.parts[0];
  if (!weapon || !src || !arm) return { ...figure, parts: rest, hold: "none" };
  const k = scale;
  const shrink: Map2 = (x, y) => [src.px + (x - src.px) * k, src.py + (y - src.py) * k];
  const colors = { ...figure.colors };
  for (const t of ["metal", "wood", "glow"] as const) if (weapon.colors[t]) colors[t] = weapon.colors[t];
  const shapes = weapon.parts.flatMap((p) => p.shapes).slice(0, 24);
  return {
    ...figure,
    colors,
    hold: weapon.hold ?? "blade",
    parts: [...rest, { id: "held" as const, px: src.px, py: src.py, z: 5, shapes: shapes.map((s) => ({ ...s, d: scaled(s.d, shrink) })) }],
  };
}

function scaled(d: string, f: Map2): string {
  const p = mapPath(parsePath(d), f);
  let s = "";
  const n = (v: number) => String(Math.round(v * 100) / 100);
  for (let i = 0; i < p.length; ) {
    const op = p[i]!, len = op === 2 ? 7 : op === 3 ? 1 : 3;
    s += "MLCZ"[op];
    for (let k = 1; k < len; k++) s += (k > 1 ? " " : "") + n(p[i + k]!);
    i += len;
  }
  return s;
}
