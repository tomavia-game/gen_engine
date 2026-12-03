/**
 * A hand-made exploration block for the sim's tests (not part of the public API): the
 * core's test world with a cleared 40 x 26 patch holding
 *
 *   A  2 storeys, walkable roof, a ladder on its south side
 *   B  2 storeys, one street tile east of A (a jump across), a note on its roof,
 *      a zip line from its roof down to C
 *   C  1 storey, walkable roof, 10 tiles east of B
 *   E  4 storeys, walkable roof, a drainpipe on its south side (a drop from it hurts)
 *   F  an enterable building, its door on the south side, a stash inside
 *   a  low fence (vaulting), a stash and a collectible on the ground.
 *
 * Coordinates are returned so the tests do not depend on where the patch lands.
 */
import { Tile, type Area, type BuiltWorld, type GameSpec, type Secret } from "@gen/spec";
import { openSpec, openGame, plain } from "../core/test-helpers";
import { openTestWorld } from "../core/testworld";
import type { Game } from "../../game";

export interface Block {
  x0: number;
  y0: number;
  /** Building indexes. */
  A: number; B: number; C: number; E: number; F: number;
  ladderA: { x: number; y: number };
  pipeE: { x: number; y: number };
  fence: { x: number; y0: number; y1: number };
  interior: string;
  door: { x: number; y: number };
}

export const ITEMS = { gull: "x1_gull", letter: "x1_letter" };

/** The city fixture with exploration on, a collectible and a note, and no quests or rules. */
export function exploreSpec(mut?: (s: GameSpec) => void): GameSpec {
  return openSpec("open_saltmarrow", true, (s) => {
    plain(s);
    const look = s.items[0]!.look;
    s.items.push(
      { id: ITEMS.gull, name: "Brass Gull", kind: "collectible", look, desc: "A small brass bird. Find them all.", ref: "", n: 0 },
      { id: ITEMS.letter, name: "Torn Letter", kind: "note", look, desc: "Meet me at the old pier at dusk.", ref: "read_letter", n: 0 },
    );
    s.open!.explore = { interiors: 2, roofs: 2, secrets: 2, collectible: ITEMS.gull, loot: [] };
    mut?.(s);
  });
}

const W = 40, H = 26;

export function exploreWorld(spec: GameSpec, seed = 1): { world: BuiltWorld; block: Block } {
  const world = openTestWorld(spec, seed, { camps: 0 });
  const open = world.areas.open!;
  const o = open.open!;
  const N = open.w;
  const st = open.anchors.start!;
  // A patch clear of points of interest, anchors and exits, near the start.
  const inside = (x: number, y: number, x0: number, y0: number) => x >= x0 - 2 && y >= y0 - 2 && x < x0 + W + 2 && y < y0 + H + 2;
  let x0 = -1, y0 = -1;
  for (let r = 6; r < N && x0 < 0; r += 8) {
    for (const [cx, cy] of [[st.x + r, st.y - H / 2], [st.x - r - W, st.y - H / 2], [st.x - W / 2, st.y + r], [st.x - W / 2, st.y - r - H]] as const) {
      const ax = Math.floor(cx), ay = Math.floor(cy);
      if (ax < 6 || ay < 6 || ax + W > N - 6 || ay + H > N - 6) continue;
      if (Object.values(open.anchors).some((a) => inside(a.x, a.y, ax, ay))) continue;
      if (open.exits.some((e) => inside(e.rect.x, e.rect.y, ax, ay))) continue;
      x0 = ax; y0 = ay;
      break;
    }
  }
  if (x0 < 0) throw new Error("exploreWorld: no free patch");
  // Clear it.
  for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + W; x++) open.tiles[y * N + x] = Tile.Empty;
  o.buildings = o.buildings.filter((b) => b.rect.x + b.rect.w <= x0 || b.rect.x >= x0 + W || b.rect.y + b.rect.h <= y0 || b.rect.y >= y0 + H);
  open.spawns = open.spawns.filter((s) => !inside(s.x, s.y, x0, y0));
  const ccols = Math.ceil(N / o.chunk);
  o.chunkSpawns = o.chunkSpawns.map(() => []);
  open.spawns.forEach((s, i) => o.chunkSpawns[Math.floor(s.y / o.chunk) * ccols + Math.floor(s.x / o.chunk)]!.push(i));

  const add = (dx: number, dy: number, w: number, h: number, floors: number, walkRoof: boolean): number => {
    const rect = { x: x0 + dx, y: y0 + dy, w, h };
    for (let y = rect.y; y < rect.y + h; y++) for (let x = rect.x; x < rect.x + w; x++) open.tiles[y * N + x] = Tile.Solid;
    o.buildings.push({ rect, floors, facade: "terrain:city:facade", roof: "terrain:city:roof", ...(walkRoof ? { walkRoof } : {}) });
    return o.buildings.length - 1;
  };
  const A = add(2, 2, 6, 5, 2, true);
  const B = add(9, 2, 5, 5, 2, true);
  const C = add(24, 2, 5, 5, 1, true);
  const E = add(2, 14, 5, 5, 4, true);
  const F = add(31, 14, 6, 5, 1, false);
  const ladderA = { x: x0 + 4.5, y: y0 + 7.5 };
  const pipeE = { x: x0 + 4.5, y: y0 + 19.5 };
  o.climbs = [
    { kind: "ladder", x: ladderA.x, y: ladderA.y, to: { x: ladderA.x, y: ladderA.y - 1 }, building: A },
    { kind: "pipe", x: pipeE.x, y: pipeE.y, to: { x: pipeE.x, y: pipeE.y - 1 }, building: E },
    { kind: "zipline", x: x0 + 12.5, y: y0 + 4.5, to: { x: x0 + 25.5, y: y0 + 4.5 }, building: C },
  ];
  // A low fence across the street south of the roofs.
  const fence = { x: x0 + 18, y0: y0 + 12, y1: y0 + 22 };
  for (let y = fence.y0; y < fence.y1; y++) open.tiles[y * N + fence.x] = Tile.Low;
  // F: a door on the south side into a room with a stash.
  const interior = "int_bF";
  const dx = x0 + 33, dy = y0 + 18;
  open.tiles[dy * N + dx] = Tile.Empty;
  const door = { x: dx + 0.5, y: dy + 1.5 };
  open.exits.push({ id: `to_${interior}`, rect: { x: dx, y: dy, w: 1, h: 1 }, toArea: interior, toAnchor: "from:open" });
  open.anchors["door:bF"] = door;
  o.buildings[F]!.door = door;
  o.buildings[F]!.interior = interior;
  world.areas[interior] = room(interior, open.regionId, "door:bF");
  const secrets: Secret[] = [
    { id: "stash_ground", kind: "stash", area: "open", x: x0 + 24.5, y: y0 + 16.5, level: 0, item: "" },
    { id: "gull_ground", kind: "collectible", area: "open", x: x0 + 27.5, y: y0 + 22.5, level: 0, item: ITEMS.gull },
    { id: "gull_roof", kind: "collectible", area: "open", x: x0 + 26.5, y: y0 + 4.5, level: 1, item: ITEMS.gull },
    { id: "letter", kind: "note", area: "open", x: x0 + 11.5, y: y0 + 3.5, level: 1, item: ITEMS.letter },
    { id: "bF_0", kind: "stash", area: interior, x: 3.5, y: 2.5, level: 0, item: "" },
  ];
  o.secrets = secrets;
  return { world, block: { x0, y0, A, B, C, E, F, ladderA, pipeE, fence, interior, door } };
}

function room(id: string, region: string, back: string): Area {
  const w = 12, h = 9;
  const tiles: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? Tile.Solid : Tile.Empty);
  return {
    id, regionId: region, view: "top", layout: "top_interior", w, h, tiles, mat: new Array(w * h).fill(0), materials: [{ key: "" }], rooms: [], spawns: [],
    decor: [], anchors: { "from:open": { x: w / 2, y: h - 2.5 }, start: { x: w / 2, y: h - 2.5 } },
    exits: [{ id: "out", rect: { x: w / 2 - 1, y: h - 1, w: 2, h: 1 }, toArea: "open", toAnchor: back }],
    biome: "city", palette: "", lighting: "interior", weather: "none", backdrop: [], route: [], parent: "open",
  };
}

/** A game on the block, god mode off, with the given abilities. */
export function exploreGame(abilities: string[] = ["climb", "vault"], mut?: (s: GameSpec) => void, seed = 1): { g: Game; b: Block; spec: GameSpec; world: BuiltWorld } {
  const spec = exploreSpec(mut);
  const { world, block } = exploreWorld(spec, seed);
  const g = openGame(spec, {}, seed, world);
  if (abilities.length) g.inject({ abilities });
  return { g, b: block, spec, world };
}
