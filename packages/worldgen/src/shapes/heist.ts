import { HEIST, Tile, changedOpen, heistOf, heistOpenFlag, slot, type Area, type BuiltWorld, type Exit, type GameSpec, type HeistShape, type Vec2 } from "@gen/spec";
import { registerWorldMechanic } from "../mechanics/systems";
import { Rng, hashSeed } from "../rng";
import { openWaysOf } from "./openWays";
import { beforeSites, mouthOf, reachedFrom, waysOf, type Way } from "./ways";

export const wayAnchor = (approach: string) => `way:${approach}`;
export const outAnchor = (approach: string) => `out:${approach}`;

const TRIES = 8;

export function mainApproach(h: HeistShape): HeistShape["approaches"][number] {
  return h.approaches.find((a) => !a.item && !a.via) ?? h.approaches.find((a) => !a.item) ?? h.approaches[0]!;
}

export function frontOf(built: BuiltWorld, place: string): Area | undefined {
  const seen = new Set([built.startArea]);
  const queue = [built.startArea];
  while (queue.length) {
    const a = built.areas[queue.shift()!]!;
    for (const e of a.exits) {
      if (e.toArea === place) return a;
      if (!seen.has(e.toArea)) seen.add(e.toArea), queue.push(e.toArea);
    }
  }
  return undefined;
}

function matIndex(a: Area, key: string, cap?: string): number {
  const i = a.materials.findIndex((m) => m.key === key && m.cap === cap);
  if (i >= 0) return i;
  a.materials.push(cap ? { key, cap } : { key });
  return a.materials.length - 1;
}

function openWay(a: Area, w: Way, id: string, exit: Exit): void {
  for (const [x, y] of w.cells) {
    const i = y * a.w + x;
    a.tiles[i] = Tile.Empty;
    a.mat[i] = 0;
    if (a.floor) a.floor[i] = a.floor[Math.floor(w.at.y) * a.w + Math.floor(w.at.x)]!;
  }
  if (w.platform.length) {
    const mat = matIndex(a, slot.terrain(a.biome, "platform"), slot.cap(a.biome));
    for (const [x, y] of w.platform) (a.tiles[y * a.w + x] = Tile.OneWay), (a.mat[y * a.w + x] = mat);
  }
  const at = mouthOf(w);
  a.decor = a.decor.filter((d) => d.layer === "far" || Math.hypot(d.x - at.x, d.y - at.y) > 2);
  a.decor.push({ key: slot.prop(a.biome, "light"), x: at.x + (w.door && w.door.w > 1 ? 1.6 : 0), y: a.view === "side" ? w.rect.y + w.rect.h : at.y + (w.door && w.door.h > 1 ? 1.6 : 0), layer: "back", scale: 0.7, flip: false, light: { r: 4, color: "#ffb35c" } });
  if (w.door) a.spawns.push({ uid: `way_${id}`, kind: "object", ref: `way_${id}`, objectType: "door", x: w.door.x, y: w.door.y, props: { w: w.door.w, h: w.door.h, gate: { ...exit.gate! } } });
  a.exits.push(exit);
}

const gap = (p: Vec2, others: readonly Vec2[]) => Math.min(Infinity, ...others.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));

function pick(ways: readonly Way[], taken: readonly Vec2[], keepOff: readonly Vec2[], near: Vec2 | undefined, rng: Rng): Way | undefined {
  for (const share of [1, 0.6, 0.35]) {
    const fit = ways.filter((w) => gap(mouthOf(w), taken) >= HEIST.minWayGap * share && gap(mouthOf(w), keepOff) >= HEIST.minTargetGap * share);
    if (!fit.length) continue;
    if (near) return fit.reduce((a, b) => (gap(mouthOf(b), [near]) < gap(mouthOf(a), [near]) ? b : a));
    const drawn = Array.from({ length: 10 }, () => rng.pick(fit));
    return drawn.reduce((a, b) => (gap(mouthOf(b), taken) > gap(mouthOf(a), taken) ? b : a));
  }
  return undefined;
}

function pickLeading(ways: readonly Way[], taken: readonly Vec2[], keepOff: readonly Vec2[], near: Vec2 | undefined, rng: Rng, leads: (w: Way) => boolean): Way | undefined {
  let left = ways;
  for (let i = 0; i < TRIES; i++) {
    const w = pick(left, taken, keepOff, near, rng);
    if (!w || leads(w)) return w;
    left = left.filter((x) => gap(mouthOf(x), [mouthOf(w)]) > HEIST.minWayGap);
  }
  return undefined;
}

function targetSpots(spec: GameSpec, a: Area, target: string): Vec2[] {
  const holders = new Set(spec.objects.filter((o) => o.item === target).map((o) => o.id));
  return a.spawns.filter((s) => (s.kind === "pickup" && s.ref === target) || s.props?.item === target || holders.has(s.ref)).map((s) => ({ x: s.x, y: s.y }));
}

function sign(a: Area, spec: GameSpec, id: string, at: Vec2, title: string, text: string): void {
  const side = a.view === "side";
  const free = (x: number, y: number) => {
    const t = a.tiles[Math.floor(y) * a.w + Math.floor(x)];
    if (t !== Tile.Empty || a.spawns.some((s) => Math.hypot(s.x - x, s.y - y) < 1.2)) return false;
    return !side || a.tiles[Math.floor(y + 1) * a.w + Math.floor(x)] === Tile.Solid;
  };
  const spots = side
    ? [-1, 1, -2, 2, -3, 3].map((d) => ({ x: at.x + d, y: at.y - 0.5 }))
    : [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, 1], [2, -1], [-2, -1]].map(([dx, dy]) => ({ x: at.x + dx!, y: at.y + dy! }));
  const p = spots.find((q) => free(q.x, q.y));
  if (p) a.spawns.push({ uid: `way_sign_${id}`, kind: "object", ref: `way_sign_${id}`, objectType: "sign", x: p.x, y: side ? at.y : p.y, props: { text: `${title}. ${text}` } });
}

export function addWays(built: BuiltWorld, spec: GameSpec, seed: number): void {
  const h = heistOf(spec)!;
  const place = built.areas[h.place];
  const front = frontOf(built, h.place);
  if (!place || !front) return;
  const rng = new Rng(hashSeed(seed >>> 0, "heist", h.place));
  const first = mainApproach(h);
  const into = front.exits.find((e) => e.toArea === place.id)!;
  const back = place.exits.find((e) => e.toArea === front.id);
  const gate = (id: string) => ({ kind: "flag", ref: heistOpenFlag(id), n: 1 });
  into.gate = gate(first.id);
  into.name = first.name;
  if (back) (back.gate = gate(first.id)), (back.name = first.name);
  const arrive = place.anchors[into.toAnchor]!;
  const start = front.id === built.startArea ? front.anchors[built.startAnchor]! : front.anchors[Object.keys(front.anchors).find((k) => k.startsWith("from:")) ?? ""] ?? front.route[0]!;
  const every = front.open ? openWaysOf(spec, front, start, front.anchors[`to:${place.id}`] ?? into.rect) : waysOf(spec, front, start);
  const early = beforeSites(spec, front, start);
  const powered = every.filter((w) => !early(w.at));
  const outer = powered.length ? powered : every;
  const outTaken = [front.anchors[`to:${place.id}`] ?? { x: into.rect.x, y: into.rect.y }];
  const inTaken = [arrive];
  const loot = targetSpots(spec, place, h.target);
  const away = loot.length ? reachedFrom(spec, place, loot[0]!) : () => true;
  const inner = waysOf(spec, place, arrive).filter((w) => away(w.at));
  const leads = (w: Way) => !loot.length || reachedFrom(spec, place, w.at)(loot[0]!);
  if (away(arrive)) place.anchors[outAnchor(first.id)] = { ...arrive };
  place.anchors[wayAnchor(first.id)] = { ...arrive };
  sign(front, spec, first.id, outTaken[0]!, first.name, first.desc);
  for (const ap of h.approaches) {
    if (ap === first) continue;
    const o = pick(outer, outTaken, [], front.anchors[ap.via], rng);
    const i = pickLeading(inner, inTaken, loot, place.anchors[ap.via], rng, leads);
    if (!o || !i) continue;
    outTaken.push(mouthOf(o));
    inTaken.push(mouthOf(i));
    openWay(front, o, ap.id, { id: `way_${ap.id}`, rect: o.rect, toArea: place.id, toAnchor: wayAnchor(ap.id), gate: gate(ap.id), name: ap.name });
    openWay(place, i, ap.id, { id: `way_${ap.id}`, rect: i.rect, toArea: front.id, toAnchor: wayAnchor(ap.id), gate: gate(ap.id), name: ap.name });
    front.anchors[wayAnchor(ap.id)] = o.at;
    place.anchors[wayAnchor(ap.id)] = i.at;
    place.anchors[outAnchor(ap.id)] = i.at;
    sign(front, spec, ap.id, o.at, ap.name, ap.desc);
  }
  if (front.open) front.open = changedOpen(front, front.open, []);
}

registerWorldMechanic({ id: "heist", order: 50, on: (spec) => !!heistOf(spec), world: addWays });
