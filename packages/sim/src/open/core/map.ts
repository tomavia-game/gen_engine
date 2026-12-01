/**
 * Map, discovery and markers (docs/OPENWORLD.md, "Map, minimap, discovery, markers").
 *
 * - Chunks within OPEN.exploreRadius of the player are explored (a bitset, base64 in
 *   state.open.explored; bit i is chunk i, row-major). `open.map: "full"` explores all.
 * - Points of interest within OPEN.discoverRadius are discovered (`discover` event and a
 *   toast); reaching a tower (a POI kind with `reveal`) explores around it.
 * - Markers are composed every sync. The core adds the active target, the waypoint,
 *   discovered POIs, the home and `mark` marks; other systems push theirs into
 *   state.open.markers from their own `sync` hook, which runs after the core's.
 */
import { MISSION, OPEN, type Area, type MapMarker } from "@gen/spec";
import type { Game } from "../../game";
import { cache, core, openArea } from "./data";
import { poiKind } from "./poi";

/* ----------------------------------------------------------- explored */

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function encodeBits(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    out += B64[a >> 2]! + B64[((a & 3) << 4) | (b >> 4)]!;
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)]! : "=";
    out += i + 2 < bytes.length ? B64[c & 63]! : "=";
  }
  return out;
}

export function decodeBits(s: string, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let j = 0;
  for (let i = 0; i < s.length && j < size; i += 4) {
    const v = (k: number) => {
      const ch = s[i + k];
      const n = ch === undefined || ch === "=" ? 0 : B64.indexOf(ch);
      return n < 0 ? 0 : n;
    };
    const n = (v(0) << 18) | (v(1) << 12) | (v(2) << 6) | v(3);
    if (j < size) out[j++] = (n >> 16) & 255;
    if (j < size) out[j++] = (n >> 8) & 255;
    if (j < size) out[j++] = n & 255;
  }
  return out;
}

function chunkGrid(a: Area): { cols: number; rows: number; ch: number } {
  const ch = a.open!.chunk;
  return { cols: Math.ceil(a.w / ch), rows: Math.ceil(a.h / ch), ch };
}

/** Load the explored bitset of the open area into the cache. */
export function loadExplored(g: Game): void {
  const a = openArea(g);
  const c = cache(g);
  if (!a) return;
  const { cols, rows } = chunkGrid(a);
  const bytes = Math.ceil((cols * rows) / 8);
  c.explored = decodeBits(core(g).explored, bytes);
  if (g.spec.open?.map === "full") {
    let changed = false;
    for (let i = 0; i < cols * rows; i++) changed = markChunk(c.explored, i) || changed;
    if (changed) c.exploredDirty = true;
  }
  flushExplored(g);
}

function markChunk(bits: Uint8Array, i: number): boolean {
  const b = 1 << (i & 7);
  const k = i >> 3;
  if (bits[k]! & b) return false;
  bits[k] = bits[k]! | b;
  return true;
}

export function isExplored(g: Game, chunk: number): boolean {
  const bits = cache(g).explored;
  return chunk >= 0 && !!(bits[chunk >> 3]! & (1 << (chunk & 7)));
}

/** Mark every chunk that touches the circle as explored. */
export function exploreAround(g: Game, x: number, y: number, r: number): void {
  const a = g.area;
  if (!a.open) return;
  const c = cache(g);
  const { cols, rows, ch } = chunkGrid(a);
  const cx0 = Math.max(0, Math.floor((x - r) / ch));
  const cx1 = Math.min(cols - 1, Math.floor((x + r) / ch));
  const cy0 = Math.max(0, Math.floor((y - r) / ch));
  const cy1 = Math.min(rows - 1, Math.floor((y + r) / ch));
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const nx = Math.max(cx * ch, Math.min(x, cx * ch + ch));
      const ny = Math.max(cy * ch, Math.min(y, cy * ch + ch));
      if ((nx - x) ** 2 + (ny - y) ** 2 > r * r) continue;
      if (markChunk(c.explored, cy * cols + cx)) c.exploredDirty = true;
    }
  }
}

/** Reveal the whole map (injection `explore`). */
export function exploreAll(g: Game): void {
  const a = openArea(g);
  if (!a) return;
  const c = cache(g);
  const { cols, rows } = chunkGrid(a);
  for (let i = 0; i < cols * rows; i++) if (markChunk(c.explored, i)) c.exploredDirty = true;
  for (const poi of a.open!.pois) if (!core(g).found.includes(poi.id)) core(g).found.push(poi.id);
  flushExplored(g);
}

export function flushExplored(g: Game): void {
  const c = cache(g);
  if (!c.exploredDirty && core(g).explored) return;
  c.exploredDirty = false;
  core(g).explored = encodeBits(c.explored);
}

/* ---------------------------------------------------------- discovery */

/** Every streaming pass in the open area: explore, discover POIs, towers. */
export function tickDiscovery(g: Game): void {
  const a = g.area;
  if (!a.open) return;
  const p = g.player;
  exploreAround(g, p.x, p.y, OPEN.exploreRadius);
  const c = core(g);
  const R2 = OPEN.discoverRadius * OPEN.discoverRadius;
  const arrive2 = MISSION.arriveRadius * MISSION.arriveRadius * 4;
  for (const poi of a.open.pois) {
    const d2 = (poi.x - p.x) ** 2 + (poi.y - p.y) ** 2;
    const dd2 = poi.door ? Math.min(d2, (poi.door.x - p.x) ** 2 + (poi.door.y - p.y) ** 2) : d2;
    if (dd2 > R2) continue;
    if (!c.found.includes(poi.id)) {
      c.found.push(poi.id);
      g.emit({ t: "discover", poi: poi.id, name: poi.name, kind: poi.kind });
      g.emit({ t: "toast", text: `Discovered ${poi.name}` });
    }
    const reveal = poiKind(poi.kind).reveal;
    if (reveal > 0 && dd2 <= arrive2) exploreAround(g, poi.x, poi.y, reveal);
  }
  flushExplored(g);
}

/* ------------------------------------------------------------- markers */

/** Compose the core's markers into `out` (cleared first). */
export function composeMarkers(g: Game, out: MapMarker[]): void {
  out.length = 0;
  const a = openArea(g);
  const c = core(g);
  const s = g.d.state;
  const target = s.guide?.target ?? s.quests.find((q) => q.state === "active" && q.target)?.target ?? null;
  if (target) {
    out.push({ id: "target", icon: "target", area: target.area, x: target.x, y: target.y, label: target.label, entity: target.entity, pin: true });
  }
  if (c.waypoint && a) out.push({ id: "waypoint", icon: "waypoint", area: a.id, x: c.waypoint.x, y: c.waypoint.y, label: "Waypoint", pin: true });
  if (!a) return;
  const home = g.spec.open?.home ?? "";
  for (const poi of a.open!.pois) {
    const isHome = poi.id === home;
    if (!isHome && !c.found.includes(poi.id)) continue;
    const at = poi.door ?? poi;
    out.push({ id: `poi:${poi.id}`, icon: isHome ? "home" : poi.kind, area: a.id, x: at.x, y: at.y, label: poi.name, pin: false });
  }
  for (const key in c.marks) {
    const m = c.marks[key]!;
    out.push({ id: `mark:${key}`, icon: "custom", area: m.area, x: m.x, y: m.y, label: m.label, pin: false });
  }
}

/** Where a landmark or object id is in the world (open area first), for marks. */
export function markPoint(g: Game, key: string): { area: string; x: number; y: number } | null {
  const a = openArea(g);
  if (a) {
    const poi = a.open!.pois.find((p) => p.id === key);
    if (poi) return { area: a.id, x: poi.door?.x ?? poi.x, y: poi.door?.y ?? poi.y };
    const an = a.anchors[key];
    if (an) return { area: a.id, x: an.x, y: an.y };
  }
  for (const id in g.world.areas) {
    const ar = g.world.areas[id]!;
    const an = ar.anchors[key];
    if (an) return { area: id, x: an.x, y: an.y };
    const sp = ar.spawns.find((x) => x.ref === key);
    if (sp) return { area: id, x: sp.x, y: sp.y };
  }
  return null;
}
