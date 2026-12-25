import { HOLD, SHAPE_FLAG, Tile, holdOf, slot, type Area, type GameSpec, type Vec2 } from "@gen/spec";
import { registerWorldMechanic, type AreaPassContext } from "../mechanics/systems";

export const holdFrom = (i: number) => `hold_from:${i}`;

const TOP_STEPS = [4, 7.5];
const SIDE_STEPS = [3.5, 7.5, 11.5];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

function calmRoom(a: Area): { x: number; y: number; w: number; h: number } | undefined {
  const room = a.rooms.find((r) => r.beat === "waves") ?? a.rooms.find((r) => r.seal);
  if (!room) return undefined;
  a.spawns = a.spawns.filter((s) => s.kind !== "enemy" && s.kind !== "boss" && !(s.objectType === "door" && s.room === room.id && s.props?.gate?.kind !== "clear"));
  for (const s of a.spawns) {
    if (s.room !== room.id) continue;
    delete s.room;
    if (s.objectType === "door" && s.props?.gate?.kind === "clear") s.props = { ...s.props, gate: { kind: "flag", ref: SHAPE_FLAG.holdDone, n: 1 } };
  }
  room.beat = "hold";
  room.lock = false;
  room.seal = false;
  delete a.anchors.waves;
  delete a.anchors.boss;
  return room.rect;
}

function entrances(a: Area): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; a.anchors[`wave_spawn:${i}`]; i++) {
    out.push(a.anchors[`wave_spawn:${i}`]!);
    delete a.anchors[`wave_spawn:${i}`];
  }
  return out;
}

const floorAt = (a: Area, x: number, y: number) => x >= 0 && y >= 0 && x < a.w && y < a.h && a.tiles[Math.floor(y) * a.w + Math.floor(x)] === Tile.Empty;

function openGround(a: Area, x: number, y: number, r: number): boolean {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!floorAt(a, x + dx, y + dy)) return false;
  return true;
}

function spiral(a: Area, x: number, y: number, ok: (x: number, y: number) => boolean, most: number): Vec2 | undefined {
  for (let r = 0; r <= most; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(Math.floor(x) + dx, Math.floor(y) + dy)) return { x: Math.floor(x) + dx + 0.5, y: Math.floor(y) + dy + 0.5 };
  return undefined;
}

function wayBack(a: Area, heart: Vec2): (from: Vec2) => Vec2[] {
  const next = new Int32Array(a.w * a.h).fill(-1);
  const start = Math.floor(heart.y) * a.w + Math.floor(heart.x);
  next[start] = start;
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q]!;
    const x = c % a.w, y = (c - x) / a.w;
    for (const [dx, dy] of DIRS) {
      if (!floorAt(a, x + dx, y + dy) || (dx && dy && (!floorAt(a, x + dx, y) || !floorAt(a, x, y + dy)))) continue;
      const n = (y + dy) * a.w + x + dx;
      if (next[n] !== -1) continue;
      next[n] = c;
      queue.push(n);
    }
  }
  return (from) => {
    const out: Vec2[] = [];
    let c = Math.floor(from.y) * a.w + Math.floor(from.x);
    if (next[c] === -1) return out;
    for (let i = 0; i < a.w * a.h && c !== start; i++) {
      out.push({ x: (c % a.w) + 0.5, y: Math.floor(c / a.w) + 0.5 });
      c = next[c]!;
    }
    return out.reverse();
  };
}

const far = (p: Vec2, list: readonly Vec2[], r: number) => list.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= r);

function topHold(a: Area, spec: GameSpec, heartId: string): void {
  const room = calmRoom(a);
  const from = entrances(a);
  if (!room) return;
  const mid = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
  const heart = spiral(a, mid.x, mid.y, (x, y) => openGround(a, x, y, 1), 12) ?? mid;
  placeHeart(a, spec, heartId, heart);
  const back = wayBack(a, heart);
  const pads: Vec2[] = [];
  const add = (p: Vec2) => {
    if (pads.length >= HOLD.pads.max || !far(p, [...pads], HOLD.padGap) || !far(p, [heart], HOLD.padGap) || !openGround(a, p.x, p.y, 0)) return;
    if (a.spawns.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 1.2)) return;
    pads.push(p);
  };
  const lanes: Vec2[] = [];
  for (const door of from) {
    const p = spiral(a, door.x, door.y, (x, y) => openGround(a, x, y, 1), 6) ?? door;
    const path = back(p);
    if (path.length < HOLD.spawnFar / 2) continue;
    lanes.push(p);
    for (const step of TOP_STEPS) add(path.find((q) => Math.hypot(q.x - heart.x, q.y - heart.y) >= step) ?? p);
  }
  for (let k = 0; k < 16 && pads.length < HOLD.pads.min + 1; k++) {
    const t = (k * Math.PI * 5) / 8;
    const p = spiral(a, heart.x + Math.cos(t) * 4.5, heart.y + Math.sin(t) * 4.5, (x, y) => floorAt(a, x, y), 2);
    if (p) add(p);
  }
  finish(a, lanes, pads);
}

function sideHold(a: Area, spec: GameSpec, heartId: string): void {
  const room = calmRoom(a);
  entrances(a);
  if (!room) return;
  const gy = room.y + room.h;
  const x0 = room.x + 2, x1 = room.x + room.w - 2;
  for (let y = gy - 3; y < gy; y++) for (let x = x0; x < x1; x++) if (a.tiles[y * a.w + x] === Tile.Solid) (a.tiles[y * a.w + x] = Tile.Empty), (a.mat[y * a.w + x] = 0);
  const heart = { x: Math.floor((x0 + x1) / 2) + 0.5, y: gy };
  placeHeart(a, spec, heartId, heart);
  const pads: Vec2[] = [];
  for (const step of SIDE_STEPS) for (const dir of [-1, 1]) {
    const x = heart.x + dir * step;
    if (x > x0 + 6 && x < x1 - 6 && pads.length < HOLD.pads.max) pads.push({ x, y: gy });
  }
  for (const s of a.spawns) {
    if (s.kind !== "object" || s.ref === heartId || s.x < x0 || s.x > x1 || Math.abs(s.y - gy) > 1) continue;
    while (!far({ x: s.x, y: gy }, [...pads, heart], 1.4) && s.x < x1 - 1) s.x += 0.5;
  }
  finish(a, [{ x: x0 + 3.5, y: gy }, { x: x1 - 3.5, y: gy }], pads);
}

function placeHeart(a: Area, spec: GameSpec, heartId: string, at: Vec2): void {
  const s = a.spawns.find((x) => x.ref === heartId);
  const def = spec.objects.find((o) => o.id === heartId);
  const type = def?.type;
  if (s) (s.x = at.x), (s.y = at.y);
  else if (type) a.spawns.push({ uid: `hold_${heartId}`, kind: "object", ref: heartId, x: at.x, y: at.y });
  a.decor = a.decor.filter((d) => d.layer === "far" || d.layer === "back" || Math.hypot(d.x - at.x, d.y - at.y) > 2.5);
  a.anchors.hold_heart = { ...at };
  if (def?.at && a.anchors[def.at]) {
    a.anchors[def.at] = { ...at };
    a.decor = a.decor.filter((d) => d.key !== slot.landmark(def.at));
  }
}

function finish(a: Area, from: readonly Vec2[], pads: readonly Vec2[]): void {
  from.forEach((p, i) => (a.anchors[holdFrom(i)] = { ...p }));
  a.pads = pads.map((p, i) => ({ id: `pad_${i + 1}`, x: p.x, y: p.y }));
  a.decor = a.decor.filter((d) => (d.layer !== "mid" && d.layer !== "front") || pads.every((p) => Math.hypot(d.x - p.x, d.y - p.y) > 1.3));
}

function holdArea(a: Area, ctx: AreaPassContext): void {
  const h = holdOf(ctx.spec)!;
  if (ctx.plan.region.id !== h.region) return;
  if (a.view === "side") sideHold(a, ctx.spec, h.heart);
  else topHold(a, ctx.spec, h.heart);
}

registerWorldMechanic({ id: "hold", order: 50, on: (spec) => !spec.open && !!holdOf(spec), area: holdArea });
