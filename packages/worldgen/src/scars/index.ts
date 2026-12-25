import { SCARS, Tile, scarredArea, type Area, type BuiltWorld, type GameSpec, type ScarChange, type ScarKind } from "@gen/spec";
import { isDoorSpawn } from "../check";
import { registerWorldMechanic } from "../mechanics/systems";
import { scarDistricts } from "../open/scars";
import { Rng, hashSeed } from "../rng";
import { holders, reward, sendAway } from "./people";
import { bridge, cellar, crumble, heaps, loft, nook, puddles, vine } from "./side";
import { sideProof } from "./sideProof";
import { at, mark, protectedCells, settle, type Sketch } from "./sketch";
import { blobs, lamps, pocket, pools, shortcut, swap, type TopWork } from "./top";
import { labelsOf, sameWays, shutCells, type TopLabels } from "./topProof";

const MOOD: { readonly [K in ScarKind]: Pick<ScarChange, "lighting" | "weather"> } = {
  burned: { lighting: "eerie", weather: "embers" },
  flooded: { weather: "rain" },
  collapsed: { weather: "dust" },
  frozen: { weather: "snow" },
  overgrown: { weather: "spores" },
  emptied: { lighting: "eerie", weather: "fog" },
  rebuilt: { lighting: "day", weather: "none" },
  occupied: { lighting: "dusk", weather: "none" },
};

const INDOORS = new Set(["dark", "interior"]);

function moodOf(area: Area, kind: ScarKind): Pick<ScarChange, "lighting" | "weather"> {
  const mood = MOOD[kind];
  if (!INDOORS.has(area.lighting)) return mood;
  return { weather: mood.weather, ...(kind === "rebuilt" ? { lighting: "interior" } : {}) };
}

const PLANTS = /^prop:[^:]+:(?:tall|bush|small|hanging|water)(?::|$)/;
const LIGHTS = /^prop:[^:]+:light(?::|$)/;

function clearDecor(s: Sketch, match: RegExp, share: number): void {
  s.area.decor.forEach((d, i) => {
    if (match.test(d.key) && s.rng.chance(share)) s.hideDecor.add(i);
  });
}

function common(s: Sketch, kind: ScarKind): void {
  if (kind === "burned") clearDecor(s, PLANTS, 0.7);
  if (kind === "emptied" || kind === "occupied") sendAway(s);
  if (kind === "emptied") clearDecor(s, LIGHTS, 1);
  if (kind === "rebuilt") lamps(s, SCARS.lamps, "light", true);
  if (kind === "overgrown") lamps(s, SCARS.lamps, "bush", false);
}

function topScar(s: TopWork, kind: ScarKind, item: string): void {
  const thawed = kind === "frozen" && swap(s, Tile.Water, Tile.Empty) > 0;
  if (thawed) s.opens.push({ what: "way", ...middle(s, Tile.Water) });
  if (kind === "burned" || kind === "rebuilt") swap(s, Tile.Low, Tile.Empty);
  const closes = kind === "burned" || kind === "collapsed" || kind === "flooded" || kind === "occupied";
  const secretFirst = kind === "flooded" || kind === "overgrown" || kind === "emptied";
  const cut = () => shortcut(s, closes);
  const hole = () => pocket(s, item);
  if (secretFirst) hole() || cut();
  else cut() || hole();
  if (!s.opens.length) {
    const kept = s.taken;
    s.taken = s.loose;
    hole();
    s.taken = kept;
  }
  if (kind === "collapsed" || kind === "burned") blobs(s, SCARS.rubble, Tile.Solid, "small");
  if (kind === "flooded") pools(s, SCARS.pools);
  if (kind === "overgrown" || kind === "frozen") blobs(s, SCARS.bushes, Tile.Low, "low");
  if (kind === "occupied") blobs(s, SCARS.rubble, Tile.Low, "low");
}

function middle(s: Sketch, was: number): { x: number; y: number } {
  const list = [...s.tiles.keys()].filter((i) => s.area.tiles[i] === was);
  const i = list[Math.floor(list.length / 2)]!;
  return { x: (i % s.area.w) + 0.5, y: Math.floor(i / s.area.w) + 0.5 };
}

const SIDE_OPENS: { readonly [K in ScarKind]: readonly ("nook" | "cellar" | "vine" | "bridge" | "loft")[] } = {
  burned: ["nook", "cellar", "bridge", "vine", "loft"],
  flooded: ["bridge", "nook", "cellar", "vine", "loft"],
  collapsed: ["cellar", "nook", "bridge", "vine", "loft"],
  frozen: ["bridge", "nook", "cellar", "vine", "loft"],
  overgrown: ["vine", "nook", "cellar", "bridge", "loft"],
  emptied: ["nook", "cellar", "vine", "bridge", "loft"],
  rebuilt: ["bridge", "vine", "nook", "cellar", "loft"],
  occupied: ["cellar", "nook", "vine", "bridge", "loft"],
};

function sideScar(s: Sketch, kind: ScarKind, item: string): void {
  if (kind === "frozen") freeze(s);
  const ways = { nook: () => nook(s, item), cellar: () => cellar(s, item), vine: () => vine(s), bridge: () => bridge(s), loft: () => loft(s, item) };
  SIDE_OPENS[kind].some((w) => ways[w]());
  if (kind === "burned") crumble(s, 2);
  if (kind === "flooded") puddles(s, SCARS.pools);
  if (kind === "collapsed") (heaps(s, 3, Tile.Solid), crumble(s, 1));
  if (kind === "frozen" || kind === "occupied") heaps(s, 2, Tile.Solid);
  if (kind === "overgrown") vine(s);
}

function freeze(s: Sketch): void {
  const wet = s.area.tiles.flatMap((t, i) => (t === Tile.Water && !s.taken[i] && s.area.tiles[i - s.area.w] !== Tile.Water ? [i] : []));
  const before = new Map(s.tiles);
  for (const i of wet) s.tiles.set(i, Tile.Solid);
  if (!wet.length || !s.proof(s)) s.tiles = before;
  else s.opens.push({ what: "way", ...middle(s, Tile.Water) });
}

function contexts(area: Area, done: readonly string[]): { all: Area; rest: Area[] } {
  const real = done.filter((id) => area.scars![id]!.tiles.length);
  const rest = [...(real.length ? [[]] : []), ...(real.length > 1 ? real.map((id) => [id]) : [])];
  return { all: scarredArea(area, real), rest: rest.map((ids) => scarredArea(area, ids)) };
}

const over = (area: Area, s: Sketch): Area => {
  const tiles = area.tiles.slice();
  for (const [i, t] of s.tiles) tiles[i] = t;
  return { ...area, tiles, spawns: [...area.spawns, ...s.spawns] };
};

export function scarArea(area: Area, spec: GameSpec, seed: number): void {
  const list = (spec.scars ?? []).filter((x) => x.region === area.regionId);
  if (!list.length || area.sites?.some((x) => x.role === "finale")) return;
  area.scars = {};
  const top = area.view === "top";
  const taken = protectedCells(area);
  const loose = top ? protectedCells(area, new Set(["boss"])) : taken;
  const shut = shutCells(area, (uid) => isDoorSpawn(spec, area.spawns.find((x) => x.uid === uid)!));
  const base: TopLabels = top ? labelsOf(area, area.tiles, shut) : [];
  const lived = new Set<number>();
  if (top) for (const p of [...area.spawns, ...Object.values(area.anchors)]) for (let d = -1; d <= 1; d++) lived.add(base[0]![Math.floor(p.y) * area.w + Math.floor(p.x) + d]!);
  lived.delete(0);
  const proof = top ? null : sideProof(area, spec);
  const item = reward(spec, new Set(spec.quests.flatMap((q) => q.stages.map((x) => x.objective.ref))));
  const done: string[] = [];
  const holds = (a: Area, s: Sketch): boolean => {
    const next = over(a, s);
    return proof ? proof.same(next, s.hosts, s.spawns.map((x) => x.uid)) : sameWays(base, labelsOf(a, next.tiles, shut));
  };
  for (const scar of list) {
    const around = contexts(area, done);
    const structural = done.filter((id) => area.scars![id]!.tiles.length).length < SCARS.maxStructural;
    const s: Sketch = {
      area, spec, id: scar.id, rng: new Rng(hashSeed(seed >>> 0, "scar", area.regionId, scar.id)), tiles: new Map(), hide: new Set(), hideDecor: new Set(), spawns: [], decor: [],
      opens: [], closes: [], taken, hosts: new Map(),
      stands: (x, y) => (top ? lived.has(base[0]![y * area.w + x]!) : proof!.stands(x, y + 1) && at(s, x, y + 1) === Tile.Solid),
      proof: (me) => holds(around.all, me),
    };
    if (structural) {
      if (top) topScar(Object.assign(s, { base, lived, loose }), scar.kind, item);
      else sideScar(s, scar.kind, item);
      if (s.tiles.size && !around.rest.every((a) => holds(a, s))) Object.assign(s, { tiles: new Map(), spawns: [], opens: [], closes: [], decor: [] });
    }
    common(s, scar.kind);
    if (scar.kind === "occupied") holders(s, area);
    area.scars[scar.id] = settle(s, scar.kind, moodOf(area, scar.kind));
    for (const mask of [taken, loose]) {
      for (const i of s.tiles.keys()) mark(area, mask, i % area.w, Math.floor(i / area.w), SCARS.keepClear);
      for (const x of s.spawns) mark(area, mask, x.x, x.y, SCARS.keepClear);
    }
    done.push(scar.id);
  }
}

registerWorldMechanic({
  id: "scars",
  order: 90,
  on: (spec) => !!spec.scars?.length,
  world(built: BuiltWorld, spec: GameSpec, seed: number) {
    for (const area of Object.values(built.areas)) {
      if (area.open) scarDistricts(area, spec, seed, built.blocks ?? []);
      else if (!spec.open || area.id === area.regionId) scarArea(area, spec, seed);
    }
  },
});
