import { DISTRICT_SCARS as SCAR, SCARS, Tile, districtAt, slot, type Area, type Building, type GameSpec, type RoadEdge, type ScarChange, type ScarKind } from "@gen/spec";
import { isDoorSpawn } from "../check";
import { isFlying } from "../content";
import { Rng, hashSeed } from "../rng";
import { needed, reward } from "../scars/people";
import { at, attempt, free, mark, protectedCells, put, settle, type Sketch } from "../scars/sketch";
import { chest, pocket, shortcut, swap, type TopWork } from "../scars/top";
import { labelsFor, sameWays, shutCells, type TopLabels } from "../scars/topProof";

const STATES = [{ swim: false, dash: false }, { swim: true, dash: false }] as const;
const CLOSES: ReadonlySet<ScarKind> = new Set(["burned", "flooded", "collapsed", "frozen", "overgrown", "occupied"]);
const FEW_KINDS = <K extends string>(t: Readonly<Record<K, number>>, k: string): number => (Object.hasOwn(t, k) ? t[k as K] : 0);

interface Work extends TopWork {
  kind: ScarKind;
  own: Uint8Array;
  cells: number[];
  shutBefore: ReadonlySet<number>;
  shut: number[];
}

function ownCells(area: Area, region: string, margin: number): Uint8Array {
  const { w, h } = area;
  const mine = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (districtAt(area, x + 0.5, y + 0.5) === region) mine[y * w + x] = 1;
  const pass = (src: Uint8Array, dx: number, dy: number) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let ok = 1;
      for (let k = -margin; k <= margin && ok; k++) {
        const nx = x + dx * k, ny = y + dy * k;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || !src[ny * w + nx]) ok = 0;
      }
      out[y * w + x] = ok;
    }
    return out;
  };
  return pass(pass(mine, 1, 0), 0, 1);
}

function along(area: Area, e: RoadEdge, r: number, hit: (i: number, t: number) => void): void {
  const { nodes } = area.open!.roads;
  const a = nodes[e.a]!, b = nodes[e.b]!;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - r)), x1 = Math.min(area.w - 1, Math.floor(Math.max(a.x, b.x) + r));
  const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - r)), y1 = Math.min(area.h - 1, Math.floor(Math.max(a.y, b.y) + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5 - a.x, py = y + 0.5 - a.y;
    const t = len2 > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0;
    const ox = px - dx * t, oy = py - dy * t;
    if (ox * ox + oy * oy <= r * r) hit(y * area.w + x, t);
  }
}

function fixedCells(area: Area, spec: GameSpec, blocks: readonly string[]): Uint8Array {
  const o = area.open!;
  const taken = protectedCells(area);
  for (const p of o.pois) {
    mark(area, taken, p.x, p.y, SCARS.keepClear);
    if (p.door) mark(area, taken, p.door.x, p.door.y, SCARS.keepClear + 1);
  }
  for (const e of o.roads.edges) along(area, e, e.w / 2 + SCAR.roadClear, (i) => (taken[i] = 1));
  for (const b of o.buildings) if (kept(b)) for (let y = b.rect.y - 1; y <= b.rect.y + b.rect.h; y++) for (let x = b.rect.x - 1; x <= b.rect.x + b.rect.w; x++) taken[y * area.w + x] = 1;
  for (const c of o.climbs ?? []) for (const p of [c, c.to]) mark(area, taken, p.x, p.y, SCARS.keepClear);
  for (const s of o.secrets ?? []) if (s.area === area.id) mark(area, taken, s.x, s.y, SCARS.keepClear);
  const seals = new Set((spec.blocks ?? []).filter((b) => b.kind === "seal").map((b) => b.id));
  o.block.forEach((b, i) => {
    if (b > 0 && (seals.has(blocks[b] ?? "") || (blocks[b] ?? "").startsWith("seal_"))) mark(area, taken, i % area.w, Math.floor(i / area.w), SCAR.margin);
  });
  return taken;
}

const kept = (b: Building): boolean => !!b.poi || !!b.door || !!b.interior || !!b.walkRoof || b.floors === 0;

function connected(area: Area, shut: ReadonlySet<number>, roads: (e: RoadEdge) => boolean): number {
  const { nodes, edges } = area.open!.roads;
  const root = nodes.map((_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]!]!;
    return i;
  };
  let parts = nodes.length;
  edges.forEach((e, i) => {
    if (shut.has(i) || !roads(e)) return;
    const a = find(e.a), b = find(e.b);
    if (a !== b) (root[a] = b), parts--;
  });
  return parts;
}

const dry = (e: RoadEdge) => e.kind !== "water";
const forCars = (e: RoadEdge) => e.kind === "street" || e.kind === "avenue";

function closeRoad(s: Work): boolean {
  const { area } = s;
  const { nodes, edges } = area.open!.roads;
  const stands = [...area.spawns, ...area.open!.pois.flatMap((p) => (p.door ? [p.door] : [])), ...Object.values(area.anchors)];
  const before = [connected(area, s.shutBefore, dry), connected(area, s.shutBefore, forCars)];
  const list = edges.map((e, i) => {
    const a = nodes[e.a]!, b = nodes[e.b]!;
    return { e, i, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, len: Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) };
  }).filter((r) => dry(r.e) && r.len >= SCAR.edgeMin && s.own[Math.floor(r.y) * area.w + Math.floor(r.x)] && !s.shutBefore.has(r.i));
  const wide = (e: RoadEdge) => (e.kind === "street" ? 0 : e.kind === "avenue" ? 1 : 2);
  const order = s.rng.shuffle(list).sort((p, q) => wide(p.e) - wide(q.e));
  for (const r of order.slice(0, SCAR.tries)) {
    if (stands.some((p) => (p.x - r.x) * (p.x - r.x) + (p.y - r.y) * (p.y - r.y) < SCAR.doorClear * SCAR.doorClear)) continue;
    const shut = new Set([...s.shutBefore, r.i]);
    if (connected(area, shut, dry) !== before[0] || connected(area, shut, forCars) !== before[1]) continue;
    const band: number[] = [];
    const half = SCAR.bandDepth / 2 / r.len;
    along(area, r.e, r.e.w / 2 + SCAR.roadClear, (i, t) => {
      if (Math.abs(t - 0.5) <= half) band.push(i);
    });
    if (!band.length || band.some((i) => !s.own[i] || at(s, i % area.w, Math.floor(i / area.w)) !== Tile.Empty)) continue;
    if (edges.some((e, i) => i !== r.i && !shut.has(i) && crosses(area, e, band))) continue;
    if (attempt(s, () => {
      for (const i of band) s.tiles.set(i, s.kind === "flooded" ? Tile.Water : Tile.Solid);
      s.closes.push({ what: "way", x: r.x, y: r.y });
      return true;
    })) {
      s.shut.push(r.i);
      return true;
    }
  }
  return false;
}

function closeGround(s: Work): boolean {
  const { w } = s.area;
  const [lo, hi] = SCAR.barrier;
  for (let t = 0; t < SCAR.tries && s.cells.length; t++) {
    const i = s.rng.pick(s.cells);
    const x = i % w, y = Math.floor(i / w);
    const long = s.rng.int(lo, hi), across = s.rng.chance(0.5);
    const cells: [number, number][] = [];
    for (let k = 0; k < long; k++) for (let d = 0; d < SCAR.bandDepth; d++) cells.push(across ? [x + k, y + d] : [x + d, y + k]);
    if (!cells.every(([cx, cy]) => free(s, cx, cy) && s.own[cy * w + cx] && at(s, cx, cy) === Tile.Empty && s.lived.has(s.base[0]![cy * w + cx]!))) continue;
    const mid = cells[Math.floor(cells.length / 2)]!;
    if (attempt(s, () => {
      for (const [cx, cy] of cells) put(s, cx, cy, s.kind === "flooded" ? Tile.Water : Tile.Solid);
      s.closes.push({ what: "way", x: mid[0] + 0.5, y: mid[1] + 0.5 });
      return true;
    })) return true;
  }
  return false;
}

function openGround(s: Work): boolean {
  const { w } = s.area;
  const [lo, hi] = SCAR.clearing;
  const filled = s.own.reduce<number[]>((out, v, i) => {
    const t = s.area.tiles[i];
    if (v && !s.taken[i] && (t === Tile.Solid || t === Tile.Low) && [i - 1, i + 1, i - w, i + w].some((k) => s.lived.has(s.base[0]![k]!))) out.push(i);
    return out;
  }, []);
  for (let t = 0; t < SCAR.tries * 2 && filled.length; t++) {
    const i = s.rng.pick(filled);
    const bw = s.rng.int(lo, hi), bh = s.rng.int(lo, hi);
    const x = (i % w) - Math.floor(bw / 2), y = Math.floor(i / w) - Math.floor(bh / 2);
    const cells = Array.from({ length: bw * bh }, (_, k): [number, number] => [x + (k % bw), y + Math.floor(k / bw)])
      .filter(([cx, cy]) => s.own[cy * w + cx] && (at(s, cx, cy) === Tile.Solid || at(s, cx, cy) === Tile.Low) && !s.taken[cy * w + cx]);
    if (cells.length < lo) continue;
    if (attempt(s, () => {
      for (const [cx, cy] of cells) put(s, cx, cy, Tile.Empty);
      s.opens.push({ what: "way", x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5 });
      return true;
    })) return true;
  }
  return false;
}

function crosses(area: Area, e: RoadEdge, band: readonly number[]): boolean {
  const cells = new Set(band);
  let hit = false;
  along(area, e, e.w / 2, (i) => (hit ||= cells.has(i)));
  return hit;
}

function wallsLeft(s: Work, b: Building): Set<number> {
  const { x, y, w, h } = b.rect;
  const out = new Set<number>();
  if (w < 4 || h < 4 || s.kind === "emptied") return out;
  const corners = [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]] as const;
  const gap = s.rng.int(0, 3);
  corners.forEach(([cx, cy, dx, dy], k) => {
    if (k === gap) return;
    out.add(cy * s.area.w + cx);
    out.add(cy * s.area.w + cx + dx);
    out.add((cy + dy) * s.area.w + cx);
  });
  return out;
}

function reached(s: Work, b: Building): boolean {
  const { x, y, w, h } = b.rect;
  const side = (cells: [number, number][]) => cells.some(([cx, cy]) => at(s, cx, cy) === Tile.Empty && s.lived.has(s.base[0]![cy * s.area.w + cx]!));
  const row = (yy: number) => side(Array.from({ length: w }, (_, k) => [x + k, yy]));
  const col = (xx: number) => side(Array.from({ length: h }, (_, k) => [xx, y + k]));
  return [row(y - 1), row(y + h), col(x - 1), col(x + w)].filter(Boolean).length >= 2;
}

function raze(s: Work, most: number, item: string): void {
  const { area } = s;
  const all = area.open!.buildings;
  const list = all.map((_, i) => i).filter((i) => {
    const b = all[i]!;
    if (kept(b) || b.floors > 5) return false;
    for (let y = b.rect.y; y < b.rect.y + b.rect.h; y++) for (let x = b.rect.x; x < b.rect.x + b.rect.w; x++) if (!s.own[y * area.w + x] || !free(s, x, y) || at(s, x, y) !== Tile.Solid) return false;
    return reached(s, b);
  });
  let done = 0;
  for (const i of s.rng.shuffle(list)) {
    if (done >= most) return;
    const { x, y, w, h } = all[i]!.rect;
    const walls = wallsLeft(s, all[i]!);
    const holds = attempt(s, () => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!walls.has(yy * area.w + xx)) put(s, xx, yy, Tile.Empty);
      const mid = { x: x + Math.floor(w / 2) + 0.5, y: y + Math.floor(h / 2) + 0.5 };
      if (!done && item) chest(s, mid.x, mid.y, item);
      s.opens.push({ what: "way", ...mid });
      return true;
    });
    if (!holds) continue;
    done++;
  }
}

function scatter(s: Work, n: number, tile: number, size: () => [number, number]): void {
  const { w } = s.area;
  let done = 0;
  for (let t = 0; t < n * 8 && done < n && s.cells.length; t++) {
    const i = s.rng.pick(s.cells);
    const x = i % w, y = Math.floor(i / w);
    const [bw, bh] = size();
    let ok = true;
    for (let yy = y - 1; yy <= y + bh && ok; yy++) for (let xx = x - 1; xx <= x + bw && ok; xx++) {
      if (!free(s, xx, yy) || !s.own[yy * w + xx] || at(s, xx, yy) !== Tile.Empty || !s.lived.has(s.base[0]![yy * w + xx]!)) ok = false;
    }
    if (!ok) continue;
    const round = tile === Tile.Water;
    for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) {
      if (round && (xx === 0 || xx === bw - 1) && (yy === 0 || yy === bh - 1)) continue;
      put(s, x + xx, y + yy, tile);
    }
    done++;
  }
}

function light(s: Work, n: number): void {
  const { w } = s.area;
  let done = 0;
  for (let t = 0; t < n * 12 && done < n && s.cells.length; t++) {
    const i = s.rng.pick(s.cells);
    if (s.taken[i] || at(s, i % w, Math.floor(i / w)) !== Tile.Empty) continue;
    const biome = s.area.open!.districts.find((d) => d.regionId === districtAt(s.area, i % w, Math.floor(i / w)))?.biome ?? s.area.biome;
    s.decor.push({ key: slot.prop(biome, "light"), x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5, layer: "mid", scale: 1, flip: s.rng.chance(0.5), light: { r: 6, color: "#ffd28a" } });
    done++;
  }
}

const PLANTS = /^prop:[^:]+:(?:tall|bush|small|hanging|water)(?::|$)/;
const LIGHTS = /^prop:[^:]+:light(?::|$)/;

function strip(s: Work, match: RegExp, share: number): void {
  s.area.decor.forEach((d, i) => {
    if (s.own[Math.floor(d.y) * s.area.w + Math.floor(d.x)] && match.test(d.key) && s.rng.chance(share)) s.hideDecor.add(i);
  });
}

function sendAway(s: Work, region: string): void {
  const wanted = needed(s.spec);
  for (const p of s.area.spawns) if (p.kind === "npc" && !wanted.has(p.ref) && districtAt(s.area, p.x, p.y) === region) s.hide.add(p.uid);
}

function holders(s: Work, region: string): void {
  const { area, spec } = s;
  const def = spec.regions.find((r) => r.id === region)!;
  const roster = def.enemies.map((e) => spec.enemies.find((x) => x.id === e.enemy)).filter((e) => e && !isFlying(e) && !e.minion);
  const any = roster.length ? roster : spec.enemies.filter((e) => !isFlying(e) && !e.minion).slice(0, 1);
  if (!any.length || def.district?.safe) return;
  const posts = [...s.closes, ...s.opens, ...area.open!.pois.filter((p) => p.district === region && p.door).map((p) => p.door!)];
  const calm = [...area.open!.safe.map((c) => ({ x: c.x, y: c.y, r: c.r + 2 })), ...area.spawns.filter((x) => x.kind === "npc").map((x) => ({ x: x.x, y: x.y, r: SCAR.holderGap })), ...Object.values(area.anchors).map((p) => ({ ...p, r: SCAR.holderGap }))];
  const near = SCAR.holderNear;
  let n = 0;
  for (let t = 0; t < SCAR.holders * SCAR.tries && n < SCAR.holders && posts.length; t++) {
    const p = posts[t % posts.length]!;
    const x = Math.floor(p.x) + s.rng.int(-near, near), y = Math.floor(p.y) + s.rng.int(-near, near);
    if (x < 1 || y < 1 || x >= area.w - 1 || y >= area.h - 1) continue;
    const i = y * area.w + x;
    if (!s.own[i] || at(s, x, y) !== Tile.Empty || !s.lived.has(s.base[0]![i]!)) continue;
    const clear = (q: { x: number; y: number }, r: number) => (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y) >= r * r;
    if (calm.some((c) => !clear(c, c.r)) || s.spawns.some((q) => !clear(q, SCAR.holderGap / 2))) continue;
    s.spawns.push({ uid: `s:${s.id}:${s.spawns.length}`, kind: "enemy", ref: s.rng.pick(any)!.id, x: x + 0.5, y: y + 0.5 });
    n++;
  }
}

function freeze(s: Work): void {
  const wet = s.area.open!.roads.edges.filter((e) => e.kind === "water");
  const keep = s.taken.slice();
  for (const e of wet) along(s.area, e, e.w / 2 + 2, (i) => (keep[i] = 1));
  const { taken } = s;
  s.taken = keep;
  if (swap(s, Tile.Water, Tile.Empty)) {
    const ice = [...s.tiles.keys()];
    const i = ice[Math.floor(ice.length / 2)]!;
    s.opens.push({ what: "way", x: (i % s.area.w) + 0.5, y: Math.floor(i / s.area.w) + 0.5 });
  }
  s.taken = taken;
}

function clearGround(s: Work): void {
  attempt(s, () => {
    s.own.forEach((v, i) => { if (v && !s.taken[i] && s.area.tiles[i] === Tile.Low) s.tiles.set(i, Tile.Empty); });
    return true;
  });
}

function rubbleMaterial(area: Area, region: string): number {
  const biome = area.open!.districts.find((d) => d.regionId === region)?.biome ?? area.biome;
  const key = slot.terrain(biome, "wall");
  const at = area.materials.findIndex((m) => m.key === key);
  if (at >= 0) return at;
  area.materials.push({ key });
  return area.materials.length - 1;
}

function change(s: Work, item: string): void {
  const { kind, rng } = s;
  if (kind === "frozen") freeze(s);
  if (kind === "rebuilt") clearGround(s);
  raze(s, SCAR.razed[kind], kind === "emptied" || kind === "flooded" ? item : "");
  if (!s.opens.length) shortcut(s, false) || pocket(s, item) || openGround(s);
  if (CLOSES.has(kind)) closeRoad(s) || closeGround(s);
  const small = (): [number, number] => rng.pick([[1, 1], [2, 1], [1, 2], [2, 2]] as const) as [number, number];
  const [lo, hi] = SCAR.poolSize;
  attempt(s, () => {
    if (kind !== "occupied" && kind !== "overgrown") scatter(s, SCAR.scatter[kind], Tile.Solid, small);
    else scatter(s, SCAR.scatter[kind], Tile.Low, () => [rng.int(1, 3), 1]);
    scatter(s, FEW_KINDS(SCAR.pools, kind), Tile.Water, () => [rng.int(lo, hi), rng.int(lo, hi)]);
    return true;
  });
  if (kind === "burned") strip(s, PLANTS, 0.8);
  if (kind === "emptied" || kind === "flooded") strip(s, LIGHTS, 1);
  light(s, FEW_KINDS(SCAR.lamps, kind));
}

const tilesOver = (area: Area, tiles: ReadonlyMap<number, number>): number[] => {
  const out = area.tiles.slice();
  for (const [i, t] of tiles) out[i] = t;
  return out;
};

export function scarDistricts(area: Area, spec: GameSpec, seed: number, blocks: readonly string[]): void {
  const districts = new Set(area.open!.districts.map((d) => d.regionId));
  const list = (spec.scars ?? []).filter((x) => districts.has(x.region));
  if (!list.length) return;
  area.scars = {};
  const taken = fixedCells(area, spec, blocks);
  const shutGates = shutCells(area, (uid) => isDoorSpawn(spec, area.spawns.find((x) => x.uid === uid)!));
  const base: TopLabels = labelsFor(area, area.tiles, shutGates, STATES);
  const lived = new Set<number>();
  for (const p of [...area.spawns, ...Object.values(area.anchors)]) lived.add(base[0]![Math.floor(p.y) * area.w + Math.floor(p.x)]!);
  lived.delete(0);
  const item = reward(spec, new Set(spec.quests.flatMap((q) => q.stages.map((x) => x.objective.ref))));
  const shutRoads = new Set<number>();
  for (const scar of list) {
    const own = ownCells(area, scar.region, SCAR.margin);
    const cells: number[] = [];
    own.forEach((v, i) => { if (v && area.tiles[i] === Tile.Empty && !taken[i]) cells.push(i); });
    const s: Work = {
      area, spec, id: scar.id, kind: scar.kind, rng: new Rng(hashSeed(seed >>> 0, "scar", scar.region, scar.id)), tiles: new Map(), hide: new Set(), hideDecor: new Set(), spawns: [], decor: [], opens: [], closes: [],
      taken: taken.map((v, i) => (v || !own[i] ? 1 : 0)), hosts: new Map(), own, cells, shut: [], shutBefore: new Set(shutRoads), base, lived, loose: taken,
      stands: (x, y) => lived.has(base[0]![y * area.w + x]!),
      proof: (me) => sameWays(base, labelsFor(area, tilesOver(area, me.tiles), shutGates, STATES)),
    };
    change(s, item);
    if (scar.kind === "emptied" || scar.kind === "occupied" || scar.kind === "flooded") sendAway(s, scar.region);
    if (scar.kind === "occupied") holders(s, scar.region);
    const made: ScarChange = settle(s, scar.kind, {});
    const touched = new Set(made.tiles.map(([i]) => i));
    const o = area.open!;
    const razed = o.buildings.flatMap((b, i) => (cut(area, b, touched) ? [i] : []));
    const rock = rubbleMaterial(area, scar.region);
    const mat = new Map(made.mat);
    for (const [i, t] of made.tiles) if (t === Tile.Solid || t === Tile.Low) mat.set(i, rock);
    for (const k of razed) for (const i of cellsOf(area, o.buildings[k]!)) if (!touched.has(i)) mat.set(i, rock);
    area.scars[scar.id] = {
      ...made,
      mat: [...mat].sort((a, b) => a[0] - b[0]),
      open: {
        district: scar.region, peds: SCAR.peds[scar.kind], traffic: SCAR.traffic[scar.kind], shut: s.shut,
        razed, cleared: [...touched].filter((i) => o.block[i]! > 0),
      },
    };
    for (const i of s.shut) shutRoads.add(i);
    for (const i of touched) mark(area, taken, i % area.w, Math.floor(i / area.w), SCARS.keepClear);
    for (const p of s.spawns) mark(area, taken, p.x, p.y, SCARS.keepClear);
  }
}

const cellsOf = (area: Area, b: Building): number[] =>
  Array.from({ length: b.rect.w * b.rect.h }, (_, k) => (b.rect.y + Math.floor(k / b.rect.w)) * area.w + b.rect.x + (k % b.rect.w));
const cut = (area: Area, b: Building, touched: ReadonlySet<number>): boolean => cellsOf(area, b).some((i) => touched.has(i));
