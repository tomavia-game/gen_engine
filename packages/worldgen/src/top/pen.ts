import { GEN_PUZZLE_OUTSIDE, Tile, type BuiltWorld, type GameSpec, type Item } from "@gen/spec";
import { progress } from "../check";
import { doorCells } from "../check/top";
import { neededItems } from "../single";
import type { Rect, TopKit } from "./kit";
import { picturesOf } from "./people";
import { objectType } from "./push";

const OWN_PUZZLES = new Set(["top_dungeon", "top_chambers"]);
const PEN = { w: 6, h: 4 };
const YARD = 3;
const RING = 1;
const EDGE = 5;
const ROOFS = 4;
const STEPS = 60;
const WANDER = 2;
const SPOT = { w: PEN.w + 2 * RING, h: PEN.h + YARD + RING * 2 };
const FOE_NEAR = [6, 2];
const REWARDS: Item["kind"][] = ["upgrade", "consumable", "collectible", "currency", "heal"];
const LEVERS = new Set(["switch", "pressure_plate", "torch"]);

export const PEN_SIGN = "Push the block onto the pressure plate to open the gate.";

export const wantsPen = (kit: TopKit): boolean => (kit.spec.meta.gen ?? 1) >= GEN_PUZZLE_OUTSIDE && !OWN_PUZZLES.has(kit.b.info.layout);

export interface PenWish { x: number; y: number; index: number }

export function penReward(spec: GameSpec): string | undefined {
  const needed = neededItems(spec);
  const shops = spec.npcs.flatMap((n) => n.shop.map((s) => s.item));
  const spare = shops.length > 0 && !shops.some((i) => needed.has(i));
  for (const kind of REWARDS) {
    if (kind === "currency" && !spare) continue;
    const item = spec.items.find((i) => i.kind === kind && !needed.has(i.id));
    if (item) return item.id;
  }
  return undefined;
}

export const onPlot = (plots: readonly Rect[], r: Rect): boolean =>
  plots.some((p) => r.x < p.x + p.w && p.x < r.x + r.w && r.y < p.y + p.h && p.y < r.y + r.h);

export function reservePlots(kit: TopKit, streets: (x: number, y: number) => boolean): Rect[] {
  const plots: Rect[] = [];
  if (!wantsPen(kit)) return plots;
  const free = (r: Rect) => {
    for (let y = r.y; y < r.y + SPOT.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (kit.get(x, y) !== Tile.Empty || streets(x, y)) return false;
    return !onPlot(plots, r);
  };
  kit.plan.region.beats.forEach((beat, index) => {
    if (beat.beat !== "puzzle") return;
    const open: Rect[] = [];
    for (let y = EDGE; y + SPOT.h <= kit.h - EDGE; y++) for (let x = EDGE; x + SPOT.w <= kit.w - EDGE; x++) {
      const r = { x, y, w: SPOT.w, h: SPOT.h + ROOFS };
      if (free(r)) open.push(r);
    }
    if (open.length) plots.push(kit.rng.fork("plot", index).pick(open));
  });
  return plots;
}

export function crossesPlot(plots: readonly Rect[], corner: Rect, to: { x: number; y: number }): boolean {
  const from = { x: corner.x + corner.w / 2, y: corner.y + corner.h / 2 };
  for (let k = 0; k <= STEPS; k++) {
    const x = from.x + ((to.x - from.x) * k) / STEPS, y = from.y + ((to.y - from.y) * k) / STEPS;
    if (plots.some((p) => x > p.x - WANDER && x < p.x + p.w + WANDER && y > p.y - WANDER && y < p.y + p.h + WANDER)) return true;
  }
  return false;
}

function openGround(kit: TopKit, from: { x: number; y: number }): Uint8Array {
  const { w, h } = kit;
  const seen = new Uint8Array(w * h);
  const shut = new Set<number>();
  for (const s of kit.b.spawns) if (objectType(kit.spec, s) === "door") for (const [x, y] of doorCells(s)) shut.add(y * w + x);
  const queue = [Math.floor(from.y) * w + Math.floor(from.x)];
  while (queue.length) {
    const k = queue.pop()!, x = k % w, y = (k - x) / w;
    if (seen[k] || shut.has(k) || (kit.get(x, y) !== Tile.Empty && kit.get(x, y) !== Tile.Hazard)) continue;
    seen[k] = 1;
    if (x > 0) queue.push(k - 1);
    if (x < w - 1) queue.push(k + 1);
    if (y > 0) queue.push(k - w);
    if (y < h - 1) queue.push(k + w);
  }
  return seen;
}

function findSpot(kit: TopKit, wish: PenWish, ground: Uint8Array): Rect | undefined {
  const { b, w, h } = kit;
  const blocked = new Uint8Array(w * h);
  const block = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, x1); x++) blocked[y * w + x] = 1;
  };
  const shut = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) {
    if (kit.keep.has(k)) blocked[k] = 1;
    else if (b.tiles[k] === Tile.Solid || b.tiles[k] === Tile.Low) shut[k] = 1;
    else if (!ground[k] || b.tiles[k] !== Tile.Empty || b.floor![k] === kit.pathMat) blocked[k] = 1;
  }
  for (const s of b.spawns) block(s.x, s.y, s.x, s.y);
  for (const p of [...Object.values(b.anchors), ...b.route]) block(p.x, p.y, p.x, p.y);
  for (const r of b.rooms) block(r.rect.x, r.rect.y, r.rect.x + r.rect.w - 1, r.rect.y + r.rect.h - 1);
  for (const p of picturesOf(b, kit.spec)) if (p.decor) block(p.x0, p.y0, p.x1, p.y1);
  const foes = b.spawns.filter((s) => s.kind === "enemy" || s.kind === "boss");
  const free = (x: number, y: number) => {
    for (let yy = y; yy < y + SPOT.h; yy++) for (let xx = x; xx < x + SPOT.w; xx++) {
      const inside = yy > y && yy < y + SPOT.h - 1 && xx > x && xx < x + SPOT.w - 1;
      if (blocked[yy * w + xx] || (shut[yy * w + xx] && !inside)) return false;
    }
    return true;
  };
  for (const near of FOE_NEAR) {
    let best: { r: Rect; d: number } | undefined;
    for (let y = 2; y + SPOT.h <= h - 2; y++)
      for (let x = 2; x + SPOT.w <= w - 2; x++) {
        const dx = x + SPOT.w / 2 - wish.x, dy = y + SPOT.h / 2 - wish.y;
        const d = dx * dx + dy * dy;
        if ((best && d >= best.d) || !free(x, y)) continue;
        if (foes.some((f) => f.x > x - near && f.x < x + SPOT.w + near && f.y > y - near && f.y < y + SPOT.h + near)) continue;
        best = { r: { x, y, w: SPOT.w, h: SPOT.h }, d };
      }
    if (best) return best.r;
  }
  return undefined;
}

export function buildPens(kit: TopKit, from: { x: number; y: number }): void {
  if (!kit.pens.length) return;
  const reward = penReward(kit.spec);
  if (!reward) return;
  const ground = openGround(kit, from);
  for (const wish of kit.pens) {
    const spot = findSpot(kit, wish, ground);
    if (spot) build(kit, spot, wish.index, reward);
  }
}

function build(kit: TopKit, spot: Rect, index: number, reward: string): void {
  const b = kit.b;
  const rng = kit.rng.fork("pen", index);
  const x0 = spot.x + RING, y0 = spot.y + RING, x1 = x0 + PEN.w - 1, y1 = y0 + PEN.h - 1;
  const gx = x0 + PEN.w / 2 - 1;
  for (let y = y0; y < spot.y + spot.h - RING; y++) for (let x = x0; x <= x1; x++) if (b.get(x, y) !== Tile.Empty) kit.carve(x, y);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x !== x0 && x !== x1 && y !== y0 && y !== y1) continue;
    if (y === y1 && (x === gx || x === gx + 1)) continue;
    b.set(x, y, Tile.Low);
  }
  const flag = `${kit.plan.region.id}_pen_${index}`;
  kit.door(gx, y1, 2, 1, { kind: "flag", ref: flag, n: 1 });
  const west = rng.chance(0.5);
  const col = (k: number) => (west ? x0 + k : x1 - k);
  kit.object("chest", col(1), y0 + 1, { item: reward });
  kit.object("sign", col(PEN.w - 1), y1 + 1, { text: PEN_SIGN });
  kit.object("pressure_plate", col(0), y1 + 2, { flag });
  kit.object("push_block", col(rng.int(2, 4)), y1 + 3);
  kit.object("switch", col(PEN.w - 2), y0 + 1, { flag });
  for (let y = spot.y; y < spot.y + spot.h; y++) for (let x = spot.x; x < spot.x + spot.w; x++) kit.keep.add(y * kit.w + x);
}

export function puzzlesOf(spec: GameSpec, world: BuiltWorld): Map<string, number> {
  const areas = Object.entries(world.areas);
  const gates = new Set(areas.flatMap(([, a]) => [...a.spawns.map((s) => s.props?.gate), ...a.exits.map((e) => e.gate)]).filter((g) => g?.kind === "flag").map((g) => g!.ref));
  const { flags } = progress(spec, world, { provenPlates: true });
  return new Map(areas.map(([id, a]) => [id, new Set(a.spawns
    .filter((s) => LEVERS.has(objectType(spec, s)) && !s.props?.gate)
    .map((s) => s.props?.flag ?? "")
    .filter((f) => gates.has(f) && flags.has(f))).size]));
}
