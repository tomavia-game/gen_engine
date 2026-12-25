import type { DrawingPartId } from "@gen/spec";
import { area, boundsOf, mapPath, type Map2 } from "./path";
import type { Limb, Pose, PoseName } from "./pose";
import type { PosedShape, Rig } from "./rig";

export type Turn = "back" | "front";

export const TURNS: ReadonlySet<PoseName> = new Set<PoseName>(["idle", "walk", "run", "jump", "fall", "land", "climb"]);

const ORDER: Record<Turn, Partial<Record<DrawingPartId, number>>> = {
  back: { held: 0, leg_back: 1, leg_front: 2, body: 3, extra: 4, arm_back: 5, arm_front: 6, head: 7 },
  front: { extra: 0, leg_back: 1, leg_front: 2, body: 3, head: 4, arm_back: 5, arm_front: 6, held: 7, glow: 8 },
};

const GIRTH = 0.72, SKULL = 5.6, SWING = 0.2;

export interface Foreshort {
  leg_front: number;
  leg_back: number;
}

export function foreshorten(pose: Pose): Foreshort {
  const tall = (q: Limb) => Math.cos(q.a) + Math.cos(q.a + q.b);
  const flat = (q: Limb): Limb => ({ a: q.a * SWING, b: q.b * SWING, c: q.c * SWING });
  const F = pose.legF, B = pose.legB;
  pose.legF = flat(F);
  pose.legB = flat(B);
  pose.body *= 0.25;
  pose.extra *= 0.22;
  return { leg_front: Math.max(0.45, tall(F) / tall(pose.legF)), leg_back: Math.max(0.45, tall(B) / tall(pose.legB)) };
}

export function turned(rig: Rig, shapes: readonly PosedShape[], turn: Turn, short: Foreshort): PosedShape[] {
  const body = rig.part.body;
  if (!body) return [...shapes];
  const bodyShapes = shapes.filter((s) => s.part === "body");
  const bb = boundsOf(...bodyShapes.map((s) => s.path));
  const mid = (bb.x0 + bb.x1) / 2, half = (bb.x1 - bb.x0) / 2;
  const near = turn === "back" ? 1 : -1;
  const rootOf = (id: DrawingPartId) => shapes.find((s) => s.part === id)?.pivot[0] ?? mid;
  const slide = (id: DrawingPartId, at: number, k: number): Map2 => {
    const root = rootOf(id);
    return (x, y) => [mid + at + (x - root) * k, y];
  };
  const stand = (s: PosedShape): Map2 => {
    const front = s.part === "leg_front", side = (front ? near : -near) * half * 0.42, k = short[front ? "leg_front" : "leg_back"];
    return (x, y) => [mid + side + (x - s.pivot[0]) * GIRTH, s.pivot[1] + (y - s.pivot[1]) * k];
  };
  const handAt = mid + near * half * 0.9;
  const maps: Partial<Record<DrawingPartId, Map2>> = {
    arm_front: slide("arm_front", near * half * 0.94, 0.46),
    arm_back: slide("arm_back", -near * half * 0.94, 0.46),
    held: (x, y) => [handAt + (x - rootOf("held")) * 0.42, y],
    body: (x, y) => [mid + (x - mid) * 1.1, y],
    head: (x, y) => [mid + (x - rootOf("head")) * 0.94, y],
    extra: (x, y) => [mid + (x - rootOf("extra")) * 1.04, y],
  };
  const unit = rig.drawing.h / 120;
  if (turn === "back") {
    const hb = boundsOf(...shapes.filter((s) => s.part === "head" && s.shape.fill === "skin").map((s) => s.path), ...shapes.filter((s) => s.part === "head").map((s) => s.path).slice(0, 1));
    const c = (hb.x0 + hb.x1) / 2 - 0.6 * unit, w = SKULL * unit;
    maps.head = (x, y) => {
      const d = x - c;
      return [mid + (Math.abs(d) > w ? Math.sign(d) * (w + (Math.abs(d) - w) * 0.45) : d), y];
    };
  }
  const whole = Math.max(...bodyShapes.map((s) => Math.abs(area(s.path))), 1);
  const skull = Math.max(...shapes.filter((s) => s.part === "head").map((s) => Math.abs(area(s.path))), 1);
  const over = (rig.part.extra?.z ?? -2) > (rig.part.leg_front?.z ?? 1);
  const order = turn === "front" && over ? { ...ORDER.front, extra: 2.5 } : ORDER[turn];
  return shapes
    .flatMap((s): PosedShape[] => {
      if (turn === "back") {
        if (s.part === "glow") return [];
        const a = Math.abs(area(s.path)), fill = s.shape.fill;
        if (s.part === "head" && a < skull * 0.12 && fill !== "metal" && fill !== "accent") return [];
        if (s.part === "body" && a < whole * 0.24 && fill !== "cloth" && fill !== "metal") return [];
        if (s.part === "head" && fill === "skin" && rig.drawing.colors.hair) s = { ...s, shape: { ...s.shape, fill: a < skull * 0.34 ? "skin" : "hair" } };
      }
      const f = s.part === "leg_front" || s.part === "leg_back" ? stand(s) : maps[s.part];
      return [{ ...s, far: false, path: f ? mapPath(s.path, f) : s.path, pivot: f ? f(s.pivot[0], s.pivot[1]) : s.pivot }];
    })
    .map((s, i) => ({ s, i }))
    .sort((a, b) => (order[a.s.part] ?? 3) - (order[b.s.part] ?? 3) || a.i - b.i)
    .map((q) => q.s);
}
