/**
 * A hand-built open world for the 3D renderer harness, standing in for the
 * open-world generator (W1) until its first usable world lands. It follows the
 * `OpenArea` contract in packages/spec/src/world.ts closely enough to exercise
 * everything the renderer draws: districts, a street grid with sidewalks and
 * avenues, buildings with floors, parks, coast, a lake and a river, gentle
 * city elevation and rolling wild hills with cliffs, a block layer of trees,
 * rocks, ore and plants, street lamps, parked vehicles and points of interest.
 *
 * Dev only: it uses Math.sin and friends freely and is not the generator the
 * game ships with. `buildOpenWorld` (scripts/build-open3d.ts) prefers the real
 * `buildWorld` as soon as it produces an area with `open`.
 */
import { OPEN, Tile, type Area, type BuiltWorld, type Building, type Decor, type DistrictInfo, type GameSpec, type Poi, type RoadEdge, type RoadNode, type Spawn } from "@gen/spec";

const URBAN = new Set(["downtown", "residential", "industrial", "harbor", "oldtown", "village"]);

function hash(x: number, y: number, s = 0): number {
  let h = Math.imul((x | 0) ^ 0x27d4eb2d, 0x9e3779b1) ^ Math.imul((y | 0) + 0x165667b1, 0x85ebca77) ^ Math.imul(s | 0, 0xc2b2ae3d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

function vnoise(x: number, y: number, s: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const fbm = (x: number, y: number, s: number): number => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;

interface DistrictPlan {
  info: DistrictInfo;
  style: string;
  urban: boolean;
  amp: number;
  water: string;
  seed: { x: number; y: number };
}

/** Elevation amplitude in tiles by district style. */
const AMP: Record<string, number> = { downtown: 0.6, oldtown: 1.4, residential: 2.2, industrial: 0.8, harbor: 0.5, village: 1.5, wilds: 4.5, highlands: 11, wasteland: 3, park: 1.5, farmland: 1.2, shore: 1 };
const SPACING: Record<string, number> = { downtown: 20, oldtown: 16, residential: 26, industrial: 30, harbor: 24, village: 22 };
const FLOORS: Record<string, [number, number]> = { downtown: [5, 12], oldtown: [2, 4], residential: [1, 2], industrial: [1, 3], harbor: [1, 3], village: [1, 2] };
const YARD: Record<string, number> = { downtown: 0, oldtown: 0, residential: 2, industrial: 1, harbor: 1, village: 2 };

export function mockOpenWorld(spec: GameSpec, seed: number): BuiltWorld {
  const N: number = OPEN.size[spec.open?.size ?? "M"];
  const C = OPEN.districtCell;
  const cols = Math.ceil(N / C);
  const regions = spec.regions.filter((r) => r.layout === "top_open");
  const startId = spec.start && regions.some((r) => r.id === spec.start) ? spec.start : regions[0]!.id;
  const ordered = [regions.find((r) => r.id === startId)!, ...regions.filter((r) => r.id !== startId)];
  const city = spec.open?.family === "city";

  // District seeds: the start district in the middle, the others around it.
  const plans: DistrictPlan[] = ordered.map((r, i) => {
    const a = i === 0 ? 0 : ((i - 1) / Math.max(1, ordered.length - 1)) * Math.PI * 2 + 0.6;
    const rad = i === 0 ? 0 : N * 0.31;
    const sx = N / 2 + Math.cos(a) * rad, sy = N / 2 + Math.sin(a) * rad;
    const style = r.district?.style ?? (city ? "downtown" : "wilds");
    return {
      style,
      urban: URBAN.has(style),
      amp: AMP[style] ?? 2,
      water: r.district?.water ?? "none",
      seed: { x: sx, y: sy },
      info: {
        regionId: r.id, name: r.name, biome: r.biome, palette: r.palette, style,
        center: { x: sx, y: sy }, rect: { x: 0, y: 0, w: 0, h: 0 }, safe: !!r.district?.safe || i === 0 && !city,
        traffic: r.district?.traffic ?? 0, peds: r.district?.peds ?? 0,
      },
    };
  });

  // District cells by nearest seed with a wobbly border.
  const districtMap: number[] = new Array(cols * cols).fill(0);
  for (let cy = 0; cy < cols; cy++)
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * C + C / 2 + (vnoise(cx * 0.4, cy * 0.4, seed + 9) - 0.5) * 30;
      const py = cy * C + C / 2 + (vnoise(cx * 0.4, cy * 0.4, seed + 19) - 0.5) * 30;
      let best = 0, bd = Infinity;
      plans.forEach((p, i) => {
        const d = (p.seed.x - px) ** 2 + (p.seed.y - py) ** 2 - (i === 0 ? 900 : 0);
        if (d < bd) (bd = d), (best = i);
      });
      districtMap[cy * cols + cx] = best;
    }
  const dIdx = (x: number, y: number) => districtMap[Math.min(cols - 1, Math.floor(y / C)) * cols + Math.min(cols - 1, Math.floor(x / C))]!;
  for (let i = 0; i < plans.length; i++) {
    let x0 = N, y0 = N, x1 = 0, y1 = 0;
    for (let c = 0; c < districtMap.length; c++)
      if (districtMap[c] === i) {
        const x = (c % cols) * C, y = Math.floor(c / cols) * C;
        x0 = Math.min(x0, x), y0 = Math.min(y0, y), x1 = Math.max(x1, x + C), y1 = Math.max(y1, y + C);
      }
    plans[i]!.info.rect = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
  }

  const materials: Area["materials"] = [{ key: "" }];
  const matIdx = new Map<string, number>();
  const mat = (key: string): number => {
    let i = matIdx.get(key);
    if (i === undefined) {
      i = materials.length;
      materials.push({ key });
      matIdx.set(key, i);
    }
    return i;
  };
  const T = N * N;
  const tiles = new Array<number>(T).fill(Tile.Empty);
  const matArr = new Array<number>(T).fill(0);
  const floor = new Array<number>(T).fill(0);
  const elev = new Array<number>(T).fill(0);
  const block = new Array<number>(T).fill(0);
  const kind = new Uint8Array(T); // 0 open, 1 road, 2 sidewalk, 3 building, 4 water, 5 park, 6 path, 7 cliff, 8 border
  const at = (x: number, y: number) => y * N + x;

  // Elevation: amplitude blended between district seeds so borders stay smooth.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let wsum = 0, amp = 0;
      for (const p of plans) {
        const w = Math.exp(-(((p.seed.x - x) ** 2 + (p.seed.y - y) ** 2) / (2 * 48 * 48)));
        wsum += w;
        amp += w * p.amp;
      }
      amp /= Math.max(1e-6, wsum);
      let e = fbm(x / 46, y / 46, seed) * amp * 1.6;
      // High ground breaks into terraces whose edges become cliffs.
      if (amp > 6) e = Math.floor(e / 2.4) * 2.4 + (e % 2.4) * 0.12;
      elev[at(x, y)] = Math.round(e * 8) / 8;
    }

  const bdr = 4;
  const seaW = city ? 10 : 0;
  // Border: sea around a city, cliffs and dense forest around the wilds.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.min(x, y, N - 1 - x, N - 1 - y);
      const p = plans[dIdx(x, y)]!;
      const coast = p.water === "coast" ? 22 : 0;
      if (d < bdr + (city ? seaW + coast + Math.floor(vnoise(x / 9, y / 9, seed + 4) * 6) : 0)) kind[at(x, y)] = city ? 4 : 8;
    }

  // Lakes and rivers.
  for (const [i, p] of plans.entries()) {
    if (p.water === "lake") {
      const lx = p.seed.x + 14, ly = p.seed.y - 10;
      for (let y = Math.floor(ly - 16); y < ly + 16; y++)
        for (let x = Math.floor(lx - 20); x < lx + 20; x++) {
          if (x < 0 || y < 0 || x >= N || y >= N || dIdx(x, y) !== i) continue;
          const r = Math.hypot((x - lx) / 1.3, y - ly) + (vnoise(x / 5, y / 5, seed + 7) - 0.5) * 6;
          if (r < 10) kind[at(x, y)] = 4;
        }
    }
    if (p.water === "river") {
      const r0 = p.info.rect;
      for (let x = r0.x; x < r0.x + r0.w; x++) {
        const cy = p.seed.y + Math.sin(x / 13) * 6 + (vnoise(x / 20, 3, seed) - 0.5) * 8;
        for (let y = Math.floor(cy - 2); y <= cy + 2; y++) if (x >= 0 && y >= 0 && x < N && y < N && dIdx(x, y) === i) kind[at(x, y)] = 4;
      }
    }
  }

  // Street grid in urban districts.
  const nodes: RoadNode[] = [];
  const edges: RoadEdge[] = [];
  const lineW = (i: number) => (i % 3 === 0 ? OPEN.road.avenue : OPEN.road.street);
  const S = 22;
  const lines: number[] = [];
  for (let v = S / 2 + 2; v < N - 4; v += S) lines.push(Math.round(v));
  const lineAt = (v: number): number => {
    for (let i = 0; i < lines.length; i++) {
      const hw = lineW(i) / 2;
      if (v >= lines[i]! - hw && v < lines[i]! + hw) return i;
    }
    return -1;
  };
  const urbanAt = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && plans[dIdx(x, y)]!.urban && kind[at(x, y)] !== 4 && kind[at(x, y)] !== 8;
  // Residential and industrial streets skip every other line (bigger blocks).
  const lineUsed = (i: number, x: number, y: number) => {
    const st = plans[dIdx(x, y)]!.style;
    const sp = SPACING[st] ?? 22;
    return sp <= 22 || i % 2 === 0;
  };
  if (city) {
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        if (!urbanAt(x, y)) continue;
        const ix = lineAt(x), iy = lineAt(y);
        if ((ix >= 0 && lineUsed(ix, x, y)) || (iy >= 0 && lineUsed(iy, x, y))) kind[at(x, y)] = 1;
      }
    // Road graph: intersections of used lines inside urban land.
    const nodeAt = new Map<string, number>();
    const nid = (x: number, y: number) => {
      const k = `${x},${y}`;
      let i = nodeAt.get(k);
      if (i === undefined) {
        i = nodes.length;
        nodes.push({ x, y });
        nodeAt.set(k, i);
      }
      return i;
    };
    for (let j = 0; j < lines.length; j++)
      for (let i = 0; i < lines.length; i++) {
        const x = lines[i]!, y = lines[j]!;
        if (!urbanAt(x, y) || kind[at(x, y)] !== 1) continue;
        // East neighbour along this row.
        for (let i2 = i + 1; i2 < lines.length; i2++) {
          const x2 = lines[i2]!;
          if (!urbanAt(x2, y) || kind[at(x2, y)] !== 1) break;
          let ok = true;
          for (let xx = x; xx <= x2; xx++) if (kind[at(xx, y)] !== 1) ok = false;
          if (!ok) break;
          const crosses = lineUsed(i2, x2, y) && kind[at(x2, y - 3)] === 1;
          if (crosses || i2 === lines.length - 1) {
            edges.push({ a: nid(x, y), b: nid(x2, y), kind: lineW(j) > 4 ? "avenue" : "street", w: lineW(j) });
            break;
          }
        }
        for (let j2 = j + 1; j2 < lines.length; j2++) {
          const y2 = lines[j2]!;
          if (!urbanAt(x, y2) || kind[at(x, y2)] !== 1) break;
          let ok = true;
          for (let yy = y; yy <= y2; yy++) if (kind[at(x, yy)] !== 1) ok = false;
          if (!ok) break;
          const crosses = lineUsed(j2, x, y2) && kind[at(x - 3, y2)] === 1;
          if (crosses || j2 === lines.length - 1) {
            edges.push({ a: nid(x, y), b: nid(x, y2), kind: lineW(i) > 4 ? "avenue" : "street", w: lineW(i) });
            break;
          }
        }
      }
    // Sidewalks around the roads.
    for (let y = 1; y < N - 1; y++)
      for (let x = 1; x < N - 1; x++) {
        if (kind[at(x, y)] !== 0 || !urbanAt(x, y)) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (kind[at(x + dx, y + dy)] === 1) near = true;
        if (near) kind[at(x, y)] = 2;
      }
    // Roads flatten the ground a little across their width.
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (kind[at(x, y)] === 1 || kind[at(x, y)] === 2) elev[at(x, y)] = Math.round(elev[at(x, y)]! * 4) / 4;
  }

  // Buildings: lots along each block's frontage.
  const buildings: Building[] = [];
  if (city) {
    const seen = new Uint8Array(T);
    for (let sy = 0; sy < N; sy++)
      for (let sx = 0; sx < N; sx++) {
        if (seen[at(sx, sy)] || kind[at(sx, sy)] !== 0 || !urbanAt(sx, sy)) continue;
        // A block is the rectangle of open urban ground starting at its north-west tile.
        const x0 = sx, y0 = sy;
        let x1 = sx, y1 = sy;
        while (x1 + 1 < N && kind[at(x1 + 1, sy)] === 0 && urbanAt(x1 + 1, sy)) x1++;
        while (y1 + 1 < N && kind[at(sx, y1 + 1)] === 0 && urbanAt(sx, y1 + 1)) y1++;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) seen[at(x, y)] = 1;
        const p = plans[dIdx((x0 + x1) >> 1, (y0 + y1) >> 1)]!;
        const i = x0, j = y0;
        const park = hash(i, j, seed + 3) < (p.style === "downtown" ? 0.1 : 0.2);
        if (park) {
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (kind[at(x, y)] === 0) kind[at(x, y)] = 5;
          continue;
        }
        const yard = YARD[p.style] ?? 1;
        const [fmin, fmax] = FLOORS[p.style] ?? [1, 3];
        const depth = Math.max(4, Math.floor((y1 - y0 + 1) / 2));
        const maxDeep = p.style === "residential" || p.style === "village" ? 9 : p.style === "oldtown" ? 10 : 99;
        for (const row of [0, 1]) {
          const ry0 = row === 0 ? y0 : y0 + depth, ry1 = row === 0 ? y0 + depth - 1 : y1;
          let x = x0;
          let n = 0;
          while (x <= x1 - 3) {
            const lw = p.style === "industrial" ? 9 + Math.floor(hash(x, ry0, seed) * 6) : p.style === "downtown" ? 6 + Math.floor(hash(x, ry0, seed) * 5) : 5 + Math.floor(hash(x, ry0, seed) * 4);
            const w = Math.min(lw, x1 - x + 1);
            const rx = x + (yard ? 1 : 0), rw = w - (yard ? 2 : 0);
            const rh = Math.min(maxDeep, ry1 - ry0 + 1 - yard);
            // Each row's buildings front their own street: the north row from the top, the south row from the bottom.
            const ryy = row === 0 ? ry0 + yard : ry1 - yard - rh + 1;
            if (rw >= 3 && rh >= 3) {
              const fl = fmin + Math.floor(hash(x, ry0, seed + 11) * (fmax - fmin + 1));
              const b: Building = {
                rect: { x: rx, y: ryy, w: rw, h: rh },
                floors: p.style === "downtown" && n % 3 === 1 ? Math.max(fmin, fl - 3) : fl,
                facade: `terrain:${p.info.biome}:facade`,
                roof: `terrain:${p.info.biome}:roof`,
              };
              let ok = true;
              for (let yy = b.rect.y; yy < b.rect.y + b.rect.h && ok; yy++) for (let xx = b.rect.x; xx < b.rect.x + b.rect.w; xx++) if (kind[at(xx, yy)] !== 0) ok = false;
              if (ok) {
                buildings.push(b);
                for (let yy = b.rect.y; yy < b.rect.y + b.rect.h; yy++) for (let xx = b.rect.x; xx < b.rect.x + b.rect.w; xx++) kind[at(xx, yy)] = 3;
              }
            }
            x += w + (p.style === "oldtown" ? 0 : hash(x, ry1, seed + 5) < 0.3 ? 1 : 0);
            n++;
          }
        }
        // Leftover block ground is a yard or plaza.
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (kind[at(x, y)] === 0) kind[at(x, y)] = p.style === "downtown" || p.style === "oldtown" ? 2 : 5;
      }
  }

  // Survival paths between district centres, and cliffs on steep wild ground.
  if (!city) {
    const pathTo = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
      let prev = -1;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const wob = Math.sin(t * Math.PI * 3) * 5;
        const x = a.x + (b.x - a.x) * t + (-(b.y - a.y) / n) * wob, y = a.y + (b.y - a.y) * t + ((b.x - a.x) / n) * wob;
        for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
          const tx = Math.round(x) + dx, ty = Math.round(y) + dy;
          if (tx > 4 && ty > 4 && tx < N - 5 && ty < N - 5 && kind[at(tx, ty)] !== 4) kind[at(tx, ty)] = 6;
        }
        const ni = nodes.length;
        if (k % 8 === 0 || k === n) {
          nodes.push({ x: Math.round(x), y: Math.round(y) });
          if (prev >= 0) edges.push({ a: prev, b: ni, kind: "path", w: 2 });
          prev = ni;
        }
      }
    };
    for (let i = 1; i < plans.length; i++) pathTo(plans[0]!.seed, plans[i]!.seed);
    for (let y = 1; y < N - 1; y++)
      for (let x = 1; x < N - 1; x++) {
        if (kind[at(x, y)] !== 0) continue;
        const e = elev[at(x, y)]!;
        const steep = Math.max(Math.abs(e - elev[at(x + 1, y)]!), Math.abs(e - elev[at(x, y + 1)]!), Math.abs(e - elev[at(x - 1, y)]!), Math.abs(e - elev[at(x, y - 1)]!));
        if (steep > OPEN.maxStep) kind[at(x, y)] = 7;
      }
  }

  // Points of interest: one per landmark, near its district's seed.
  const pois: Poi[] = [];
  const anchors: Record<string, { x: number; y: number }> = {};
  for (const [i, p] of plans.entries()) {
    const r = ordered[i]!;
    r.landmarks.forEach((l, k) => {
      let x = Math.round(p.seed.x + Math.cos(k * 2.1 + 0.5) * (k === 0 ? 0 : 14)), y = Math.round(p.seed.y + Math.sin(k * 2.1 + 0.5) * (k === 0 ? 0 : 14));
      // In a city, the POI is the building nearest that point; its door faces the street.
      let door: { x: number; y: number } | undefined;
      if (city) {
        let best: Building | null = null, bd = Infinity;
        for (const b of buildings) {
          if (b.poi) continue;
          const d = (b.rect.x + b.rect.w / 2 - x) ** 2 + (b.rect.y + b.rect.h / 2 - y) ** 2;
          if (d < bd) (bd = d), (best = b);
        }
        if (best && bd < 40 * 40) {
          best.poi = l.id;
          if (best.floors > 3 && l.poi !== "station") best.floors = 2 + (k % 2);
          x = Math.round(best.rect.x + best.rect.w / 2);
          y = best.rect.y + best.rect.h;
          door = { x, y };
        }
      } else {
        for (let yy = y - 6; yy <= y + 6; yy++) for (let xx = x - 6; xx <= x + 6; xx++) if (xx > 4 && yy > 4 && xx < N - 5 && yy < N - 5 && Math.hypot(xx - x, yy - y) <= 6 && kind[at(xx, yy)] !== 4) kind[at(xx, yy)] = kind[at(xx, yy)] === 6 ? 6 : 9;
        door = { x, y };
      }
      pois.push({ id: l.id, kind: l.poi ?? "landmark", name: l.name, x, y, district: r.id, ...(door ? { door } : {}) });
      anchors[l.id] = door ?? { x, y };
      anchors[`door:${l.id}`] = door ?? { x, y };
    });
  }
  const home = spec.open?.home ? pois.find((p) => p.id === spec.open!.home) : undefined;
  const start = home?.door ?? home ?? plans[0]!.seed;
  // Start on the nearest open sidewalk, road or path tile to the home door.
  let sx = start.x, sy = start.y, sd = Infinity;
  for (let y = Math.max(0, start.y - 12); y < Math.min(N, start.y + 12); y++)
    for (let x = Math.max(0, start.x - 12); x < Math.min(N, start.x + 12); x++) {
      const k = kind[at(x, y)];
      if (k !== 2 && k !== 6 && k !== 9 && !(k === 0 && !city)) continue;
      const d = (x - start.x) ** 2 + (y - start.y - 1) ** 2;
      if (d < sd) (sd = d), (sx = x), (sy = y);
    }
  anchors.start = { x: sx + 0.5, y: sy + 0.5 };

  // Block layer (survival): trees, plants, rocks and ore by district and noise.
  const blockIds = ["", ...(spec.blocks ?? []).map((b) => b.id)];
  if (spec.blocks?.length) {
    for (let y = bdr; y < N - bdr; y++)
      for (let x = bdr; x < N - bdr; x++) {
        const k = kind[at(x, y)];
        if (k !== 0 && k !== 8) continue;
        const di = dIdx(x, y);
        const reg = ordered[di]!.id;
        const forest = fbm(x / 18, y / 18, seed + 31);
        if (k === 8) {
          // Dense forest edge: trees of the edge district.
          const tree = spec.blocks.find((b) => b.kind === "tree" && b.regions.includes(reg)) ?? spec.blocks.find((b) => b.kind === "tree");
          if (tree && hash(x, y, seed + 2) < 0.55) block[at(x, y)] = blockIds.indexOf(tree.id);
          continue;
        }
        if (Math.hypot(x - start.x, y - start.y) < 8) continue;
        for (const b of spec.blocks) {
          if (!b.abundance || !b.regions.includes(reg)) continue;
          let p = b.abundance * 0.006;
          if (b.kind === "tree") p *= forest > 0.5 ? 4.5 : 0.4;
          if (b.kind === "rock" || b.kind === "ore") p *= vnoise(x / 6, y / 6, seed + 41 + b.id.length) > 0.72 ? 9 : 0.1;
          if (b.kind === "plant") p *= 1.6;
          if (hash(x, y, seed + b.id.length * 13) < p) {
            block[at(x, y)] = blockIds.indexOf(b.id);
            break;
          }
        }
      }
  }

  // Tiles and materials.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = at(x, y);
      const p = plans[dIdx(x, y)]!;
      const b = p.info.biome;
      const k = kind[i]!;
      // City parks and yards are lawn whatever the district's biome.
      floor[i] = k === 5 ? mat("terrain:meadow:floor") : mat(`terrain:${b}:${k === 1 ? "road" : k === 2 ? "sidewalk" : k === 6 || k === 9 ? "path" : "floor"}`);
      if (k === 4) {
        tiles[i] = Tile.Water;
        elev[i] = Math.min(elev[i]!, 0) - 0.4;
      } else if (k === 3) {
        tiles[i] = Tile.Solid;
        matArr[i] = mat(`terrain:${b}:wall`);
      } else if (k === 7 || (k === 8 && !block[i])) {
        tiles[i] = Tile.Solid;
        matArr[i] = mat(`terrain:${b}:wall`);
        if (k === 8) elev[i] = elev[i]! + 1.5;
      }
      const bl = block[i]!;
      if (bl) {
        const def = spec.blocks!.find((q) => q.id === blockIds[bl])!;
        tiles[i] = def.solid ? Tile.Solid : Tile.Empty;
      }
    }
  // Water surfaces sit level within each body: settle to the lowest bank height around.
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (tiles[at(x, y)] === Tile.Water) elev[at(x, y)] = Math.min(elev[at(x, y)]!, -0.4);

  // A few blocks placed by the player near home (stations, walls, a torch).
  if (spec.blocks?.length && home) {
    const put = (id: string, dx: number, dy: number) => {
      const bi = blockIds.indexOf(id);
      if (bi <= 0) return;
      const i = at(home.x + dx, home.y + dy);
      block[i] = bi;
      tiles[i] = spec.blocks!.find((q) => q.id === id)!.solid ? Tile.Solid : Tile.Empty;
    };
    for (let k = -3; k <= 3; k++) put("plank_wall", k, -5);
    put("plank_wall", -3, -4), put("plank_wall", 3, -4), put("plank_wall", -3, -3), put("plank_wall", 3, -3);
    put("workbench", -1, -3), put("furnace", 1, -3), put("torch", -2, -1), put("torch", 2, -1), put("bed", 0, -4), put("cobble_wall", 4, -5);
  }

  // Decor: street lamps along roads, park trees and benches, natural scatter.
  const decor: Decor[] = [];
  const D = (key: string, x: number, y: number, extra: Partial<Decor> = {}): number => decor.push({ key, x, y, layer: "mid", scale: 1, flip: hash(x * 3, y * 7, 5) < 0.5, ...extra });
  for (let y = bdr; y < N - bdr; y++)
    for (let x = bdr; x < N - bdr; x++) {
      const i = at(x, y);
      const k = kind[i]!;
      const p = plans[dIdx(x, y)]!;
      const bio = p.urban ? "city" : p.info.biome;
      if (k === 2 && (x % 8 === 0 || y % 8 === 0) && (x + y) % 8 === 0) {
        // Lamp on a sidewalk tile next to the road.
        let road = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (kind[at(x + dx, y + dy)] === 1) road = true;
        if (road) D("prop:city:light", x + 0.5, y + 0.5, { light: { r: 7, color: "#ffd9a0" } });
      } else if (k === 5) {
        const h = hash(x, y, seed + 77);
        if (h < 0.05) D("prop:city:tall", x + 0.5, y + 0.5, { sway: true, scale: 1.2 });
        else if (h < 0.08) D(`prop:${bio}:bush`, x + 0.5, y + 0.5, { sway: true });
        else if (h < 0.09) D("prop:city:small", x + 0.5, y + 0.5);
      } else if (k === 2 && hash(x, y, seed + 5) < 0.012) D(`prop:city:${hash(x, y, 9) < 0.5 ? "container" : "sign"}`, x + 0.5, y + 0.5);
      else if (!city && k === 0 && !block[i]) {
        const h = hash(x, y, seed + 81);
        if (h < 0.025) D(`prop:${bio}:small`, x + 0.5, y + 0.5, { scale: 0.9 });
        else if (h < 0.031) D(`prop:${bio}:bush`, x + 0.5, y + 0.5, { sway: true });
        else if (h < 0.034) D(`prop:${bio}:rock`, x + 0.5, y + 0.5);
      }
    }

  // Spawns: parked vehicles along streets, the start vehicle at home.
  const spawns: Spawn[] = [];
  const parkable = (spec.vehicles ?? []).filter((v) => (v.traffic ?? 0) > 0 && v.kind !== "boat");
  if (city && parkable.length) {
    let n = 0;
    for (const e of edges) {
      const a = nodes[e.a]!, b = nodes[e.b]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (let t = 6; t < len - 6; t += 7) {
        if (hash(a.x + t, a.y, seed + 99) > 0.35) continue;
        const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        const off = e.w / 2 - 0.8;
        const v = parkable[n++ % parkable.length]!;
        spawns.push({ uid: `vehicle_${spawns.length}`, kind: "vehicle", ref: v.id, x: a.x + ux * t - uy * off + 0.5, y: a.y + uy * t + ux * off + 0.5, props: { dir: Math.atan2(uy, ux) } });
      }
    }
  }
  if (spec.open?.startVehicle) spawns.push({ uid: "vehicle_home", kind: "vehicle", ref: spec.open.startVehicle, x: start.x + 2.5, y: start.y + 2.2, props: { dir: 0, owned: true } });

  const chunk = OPEN.chunk;
  const ccols = Math.ceil(N / chunk);
  const chunkSpawns: number[][] = Array.from({ length: ccols * ccols }, () => []);
  const chunkDecor: number[][] = Array.from({ length: ccols * ccols }, () => []);
  spawns.forEach((s, i) => chunkSpawns[Math.floor(s.y / chunk) * ccols + Math.floor(s.x / chunk)]?.push(i));
  decor.forEach((d, i) => chunkDecor[Math.floor(d.y / chunk) * ccols + Math.floor(d.x / chunk)]?.push(i));

  const startPlan = plans[0]!;
  const area: Area = {
    id: "open",
    regionId: startPlan.info.regionId,
    view: "top",
    layout: "top_open",
    w: N,
    h: N,
    tiles,
    mat: matArr,
    materials,
    floor,
    rooms: [{ id: "main", rect: { x: 0, y: 0, w: N, h: N }, beat: "intro", lock: false, seal: false }],
    spawns,
    decor,
    anchors,
    exits: [],
    biome: startPlan.info.biome,
    palette: startPlan.info.palette,
    lighting: "day",
    weather: "none",
    backdrop: [],
    route: [],
    open: {
      chunk,
      districts: plans.map((p) => p.info),
      districtCell: C,
      districtMap,
      roads: { nodes, edges },
      pois,
      buildings,
      block,
      elev,
      chunkSpawns,
      chunkDecor,
      safe: home ? [{ x: home.x, y: home.y, r: 12 }] : [],
    },
  };
  return { seed, areas: { open: area }, startArea: "open", startAnchor: "start", blocks: blockIds };
}
