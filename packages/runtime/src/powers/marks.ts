import { Tile, type Area, type PowerId, type Site, type SubstanceId } from "@gen/spec";
import { hash01 } from "../assets/hash";
import { siteKey } from "./live";

export interface Strip {
  x0: number;
  x1: number;
  y: number;
  up: 1 | -1;
}

export interface SiteMark {
  key: string;
  site: Site;
  power: PowerId;
  substance?: SubstanceId;
  strips: Strip[];
  carved: { x: number; y: number }[];
  posts: { x: number; y: number }[];
  motes: { x: number; y: number; h: number; s: number }[];
}

const FIRM = new Set<number>([Tile.Solid, Tile.OneWay, Tile.Breakable]);
const EVERY = 5;

const POST_GAP = 1.8;

export function areaMarks(area: Area, tiles: ArrayLike<number>): SiteMark[] {
  const kept: { x: number; y: number }[] = [];
  return (area.sites ?? []).map((site) => {
    const m = siteMarks(area, tiles, site);
    m.posts = m.posts.filter((p) => kept.every((k) => Math.abs(k.x - p.x) > 1.4 || Math.abs(k.y - p.y) > POST_GAP));
    kept.push(...m.posts);
    return m;
  });
}

export function siteMarks(area: Area, tiles: ArrayLike<number>, site: Site): SiteMark {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= area.w || y >= area.h ? Tile.Solid : tiles[y * area.w + x]!);
  const out: SiteMark = { key: siteKey(area, site), site, power: site.power, ...(site.substance ? { substance: site.substance } : {}), strips: [], carved: [], posts: [], motes: [] };
  return area.view === "side" ? sideMarks(out, site, at) : topMarks(out, site, at);
}

type At = (x: number, y: number) => number;

function sideMarks(out: SiteMark, site: Site, at: At): SiteMark {
  const { x, y, w, h } = site.rect, x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.ceil(x + w), y1 = Math.ceil(y + h);
  const run = (row: number, up: 1 | -1) => {
    let from = -1;
    for (let c = x0; c <= x1; c++) {
      const on = c < x1 && (up === 1 ? FIRM.has(at(c, row)) && at(c, row - 1) === Tile.Empty : at(c, row) === Tile.Solid && at(c, row + 1) === Tile.Empty);
      if (on && from < 0) from = c;
      if (!on && from >= 0) {
        if (c - from >= 2) out.strips.push({ x0: from, x1: c, y: up === 1 ? row : row + 1, up });
        from = -1;
      }
    }
  };
  for (let r = y0; r <= y1; r++) {
    run(r, 1);
    if (site.power === "gravity_flip" && r > y0 - 1) run(r - 1, -1);
  }
  for (const s of out.strips) for (let c = s.x0 + 1; c < s.x1 - 0.5; c += EVERY) {
    const deep = s.up === 1 ? s.y + 0.72 : s.y - 0.72;
    if (at(Math.floor(c + 0.5), Math.floor(deep)) === Tile.Solid) out.carved.push({ x: c + 0.5, y: deep });
  }
  const ground = (px: number, near: number) => {
    for (let d = 0; d < 6; d++) for (const r of [near + d, near - d]) if (FIRM.has(at(px, r)) && at(px, r - 1) === Tile.Empty) return r;
    return null;
  };
  const entry = site.entry ?? site.goal;
  for (const [px, ref] of [[x0, entry], [x1 - 1, site.goal]] as const) {
    const r = ground(px, Math.round(ref.y));
    if (r !== null) out.posts.push({ x: px + 0.5, y: r });
  }
  for (const s of out.strips) if (s.up === 1) for (let c = s.x0; c < s.x1; c += 1.7) out.motes.push({ x: c + hash01(c * 7, s.y, 3), y: s.y, h: 1 + hash01(c, s.y, 5) * 4, s: hash01(c, s.y, 7) });
  return out;
}

function topMarks(out: SiteMark, site: Site, at: At): SiteMark {
  const { x, y, w, h } = site.rect, x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.ceil(x + w), y1 = Math.ceil(y + h);
  const down = h >= w;
  const open = (c: number, r: number) => at(c, r) === Tile.Empty;
  const across = (row: number) => {
    const cells: number[] = [];
    for (let c = down ? x0 : y0; c < (down ? x1 : y1); c++) if (down ? open(c, row) : open(row, c)) cells.push(c);
    return cells;
  };
  for (const [row, dir] of down ? [[y1 - 1, -1], [y0, 1]] as const : [[x1 - 1, -1], [x0, 1]] as const) {
    let r: number = row, cells = across(r);
    for (let i = 0; i < 3 && cells.length < 2; i++) cells = across((r += dir));
    if (cells.length < 2) continue;
    const a = cells[0]!, b = cells[cells.length - 1]! + 1;
    if (down) {
      out.strips.push({ x0: a, x1: b, y: r + 0.5, up: 1 });
      out.posts.push({ x: a + 0.16, y: r + 0.62 }, { x: b - 0.16, y: r + 0.62 });
      out.carved.push({ x: (a + b) / 2, y: r + 0.5 - dir * 1.2 });
    } else {
      out.posts.push({ x: r + 0.5, y: a + 0.35 }, { x: r + 0.5, y: b });
      out.carved.push({ x: r + 0.5 - dir * 1.2, y: (a + b) / 2 });
    }
  }
  for (let r = y0; r < y1; r += 1) for (let c = x0; c < x1; c++) if (open(c, r) && hash01(c, r, 3) < 0.3) out.motes.push({ x: c + hash01(c, r, 4), y: r + hash01(c, r, 5), h: 0.6 + hash01(c, r, 6) * 1.8, s: hash01(c, r, 7) });
  return out;
}

export interface MotePose {
  dx: number;
  dy: number;
  a: number;
  k: number;
}

export function motePose(power: PowerId, h: number, s: number, time: number, out: MotePose): MotePose {
  const u = (time * (0.16 + s * 0.12) + s * 7.3) % 1, fade = Math.sin(u * Math.PI);
  out.dx = 0;
  out.k = 1;
  switch (power) {
    case "gravity_flip":
      out.dy = -(s > 0.4 ? u : 1 - u) * h * 1.3;
      out.a = fade;
      break;
    case "time_stop":
      out.dy = -h * (0.35 + s * 0.6);
      out.a = 0.55 + 0.45 * Math.sin(time * 1.4 + s * 40);
      break;
    case "recall": {
      const v = u < 0.72 ? u / 0.72 : 1 - (u - 0.72) / 0.28;
      out.dx = v * 1.5 - 0.75;
      out.dy = -h * 0.55 - Math.sin(v * Math.PI) * 0.5;
      out.a = u < 0.72 ? 0.7 : 1;
      break;
    }
    case "world_swap":
      out.dx = Math.floor(time * 0.9 + s * 5) % 2 ? 0.28 : 0;
      out.dy = -h * 0.6;
      out.a = 0.85;
      break;
    case "size_shift":
      out.dy = -h * 0.6;
      out.k = 0.4 + 1.5 * (0.5 + 0.5 * Math.sin(time * 1.6 + s * 20));
      out.a = 0.8;
      break;
    default:
      out.dy = -h * (1 - u * u);
      out.a = fade;
  }
  return out;
}
