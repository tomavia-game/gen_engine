/**
 * The guide in an open world (docs/OPENWORLD.md, "What clear objectives means on screen").
 *
 * Registered into the planner's extension points (registry.ts), and inert for games
 * without `spec.open`, so regional games get exactly the answers they had before:
 *
 * - Route: a spot in another district behind a gated crossing (a seal, a lifting bridge,
 *   a water channel) is worked back through that gate, from the district graph of the
 *   spec rather than a flood over the world.
 * - Gates: `tool` (break the seal with the right tool, and how to get that tool), `rep`
 *   (the missions that raise a faction's goodwill) and `vehicle` (a vehicle that crosses).
 * - Item sources: mining a block that drops the item (with the tool it needs), crafting
 *   a recipe (with its inputs and station), and mission pay for money.
 *
 * Blocks are read from the world's block layer and the edits in state.open (contract
 * data), never from another system's internals.
 */
import { BLOCKS, districtAt, placeInSentence, type Block, type GameSpec, type Recipe } from "@gen/spec";
import type { Game } from "../game";
import { GATE_IMPLS, gateOpen, type GateSpec } from "../logic/gates";
import { registerHows } from "./how";
import { itemCount, itemName, itemOne, landmarkName } from "./names";
import type { Plan, Planner, Spot } from "./plan";
import { ITEM_SOURCES, GATE_GUIDES, ROUTE_GUIDES } from "./registry";
import { rideWords } from "./ride";
import { openReach, walked } from "./walk";
import { capitalize, definite, indefinite, inPlace, plural, sentence } from "./words";

/* ------------------------------------------------------------- blocks */

/** Block ids by 1-based index of the world's block table. */
export function blockIds(g: Game): readonly string[] {
  return g.world.blocks ?? [""];
}

export function blockDef(spec: GameSpec, id: string): Block | undefined {
  return spec.blocks?.find((b) => b.id === id);
}

/** The best tier held of a tool kind (0 = bare hands). */
export function toolTier(g: Game, kind: string): number {
  if (kind === "hand") return 5;
  let best = 0;
  const inv = g.d.state.player.inventory;
  for (const it of g.spec.items) if (it.kind === "tool" && it.ref === kind && (inv[it.id] ?? 0) > 0) best = Math.max(best, it.n);
  return best;
}

/** Can the player mine this block with what they hold? */
export function canMine(g: Game, b: Block): boolean {
  return b.tier <= 0 || toolTier(g, b.tool) >= b.tier;
}

/** The weakest tool item of a kind that reaches a tier, if the spec has one. */
export function toolItem(spec: GameSpec, kind: string, tier: number): string {
  let best = "";
  let bt = Infinity;
  for (const it of spec.items) if (it.kind === "tool" && it.ref === kind && it.n >= tier && it.n < bt) (best = it.id), (bt = it.n);
  return best;
}

/** Edits of the current area by cell: the block index there now (0 for none). */
function editsByCell(g: Game): Map<number, number> {
  const m = new Map<number, number>();
  const cells = g.d.state.open?.edits.cells ?? [];
  for (let i = 0; i + 2 < cells.length; i += 3) m.set(cells[i]!, cells[i + 2]!);
  return m;
}

/**
 * The nearest tile of the current open area holding one of these blocks, within a square
 * window around a point (after edits: mined blocks are gone, placed ones count).
 */
export function nearestBlock(g: Game, ids: ReadonlySet<string>, x: number, y: number, radius = 64, ok?: (cell: number) => boolean): { x: number; y: number; block: string } | null {
  const a = g.area;
  const layer = a.open?.block;
  if (!layer || !ids.size) return null;
  const table = blockIds(g);
  const want = new Set<number>();
  table.forEach((id, i) => i > 0 && ids.has(id) && want.add(i));
  if (!want.size) return null;
  const edits = editsByCell(g);
  let best = -1;
  let bd = Infinity;
  const x0 = Math.max(0, Math.floor(x - radius));
  const x1 = Math.min(a.w - 1, Math.floor(x + radius));
  const y0 = Math.max(0, Math.floor(y - radius));
  const y1 = Math.min(a.h - 1, Math.floor(y + radius));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const c = ty * a.w + tx;
      const b = edits.get(c) ?? layer[c]!;
      if (!b || !want.has(b)) continue;
      const d = (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2;
      if (d < bd && (!ok || ok(c))) (bd = d), (best = c);
    }
  }
  for (const [c, b] of edits) {
    if (!want.has(b)) continue;
    const tx = c % a.w;
    const ty = Math.floor(c / a.w);
    const d = (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2;
    if (d < bd && (!ok || ok(c))) (bd = d), (best = c);
  }
  if (best < 0) return null;
  return { x: (best % a.w) + 0.5, y: Math.floor(best / a.w) + 0.5, block: table[edits.get(best) ?? layer[best]!] ?? "" };
}

export function reachableBlock(g: Game, ids: ReadonlySet<string>, x: number, y: number): { x: number; y: number; block: string } | null {
  if (!openReach(g)) return nearestBlock(g, ids, x, y);
  const w = g.area.w;
  const beside = (seen: Uint8Array) => (c: number) => !!(seen[c] || seen[c - w] || seen[c + w] || (c % w > 0 && seen[c - 1]) || (c % w < w - 1 && seen[c + 1]));
  const find = (seen: Uint8Array) => nearestBlock(g, ids, x, y, 64, beside(seen)) ?? nearestBlock(g, ids, x, y, Infinity, beside(seen));
  const hit = find(walked(g));
  if (hit) return hit;
  const table = blockIds(g);
  const layer = g.area.open!.block;
  const edits = editsByCell(g);
  const soft = table.map((id) => {
    const b = blockDef(g.spec, id);
    return !!b && canMine(g, b);
  });
  const slot = table.filter((_, i) => soft[i]).join(",");
  return (slot ? find(walked(g, slot, (c) => soft[edits.get(c) ?? layer[c]!] ?? false)) : null) ?? nearestBlock(g, ids, x, y);
}

/** Original tiles of each seal wall (8-connected groups of one seal block), per area and block index. */
const WALLS = new WeakMap<object, Map<number, number[][]>>();

function sealWalls(g: Game, idx: number): number[][] {
  const a = g.area;
  const layer = a.open!.block;
  let byBlock = WALLS.get(a);
  if (!byBlock) WALLS.set(a, (byBlock = new Map()));
  let walls = byBlock.get(idx);
  if (walls) return walls;
  walls = [];
  const seen = new Uint8Array(layer.length);
  for (let c = 0; c < layer.length; c++) {
    if (layer[c] !== idx || seen[c]) continue;
    const wall: number[] = [];
    const stack = [c];
    seen[c] = 1;
    while (stack.length) {
      const k = stack.pop()!;
      wall.push(k);
      const kx = k % a.w;
      const ky = Math.floor(k / a.w);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = kx + dx;
        const ny = ky + dy;
        if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
        const n = ny * a.w + nx;
        if (!seen[n] && layer[n] === idx) (seen[n] = 1), stack.push(n);
      }
    }
    walls.push(wall);
  }
  byBlock.set(idx, walls);
  return walls;
}

/**
 * Is a seal wall of this block broken through (in the current area)? A wall several
 * blocks thick is through when the ground on its two sides is joined by mined cells,
 * not when its first block is gone: the walkable tiles touching the wall fall into two
 * or more groups in the untouched world (the sides), and the wall is through when two
 * groups meet over the live tiles, inside a window around the wall.
 */
function sealThrough(g: Game, id: string): boolean {
  const a = g.area;
  const layer = a.open?.block;
  if (!layer) return false;
  const idx = blockIds(g).indexOf(id);
  if (idx <= 0) return false;
  const edits = editsByCell(g);
  const now = (c: number) => edits.get(c) ?? layer[c]!;
  for (const wall of sealWalls(g, idx)) {
    if (!wall.some((c) => now(c) !== idx)) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of wall) {
      const x = c % a.w;
      const y = Math.floor(c / a.w);
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
    x0 = Math.max(0, x0 - 3), y0 = Math.max(0, y0 - 3), x1 = Math.min(a.w - 1, x1 + 3), y1 = Math.min(a.h - 1, y1 + 3);
    const inWin = (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const wallSet = new Set(wall);
    // Ground is open tiles and tiles of other blocks (trees, rock and plants can be cleared): only the
    // wall's own cells change between the untouched world and now, so the test is about the wall.
    const ground = (c: number) => a.tiles[c] === 0 || (layer[c] !== 0 && layer[c] !== idx);
    const before = (c: number) => !wallSet.has(c) && ground(c);
    const after = (c: number) => (wallSet.has(c) ? now(c) !== idx : ground(c));
    const label = (walk: (c: number) => boolean): Map<number, number> => {
      const out = new Map<number, number>();
      let n = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = y * a.w + x;
        if (out.has(c) || !walk(c)) continue;
        const stack = [c];
        out.set(c, n);
        while (stack.length) {
          const k = stack.pop()!;
          const kx = k % a.w;
          const ky = Math.floor(k / a.w);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = kx + dx;
            const ny = ky + dy;
            const m = ny * a.w + nx;
            if (inWin(nx, ny) && !out.has(m) && walk(m)) out.set(m, n), stack.push(m);
          }
        }
        n++;
      }
      return out;
    };
    const sides = label(before);
    // Ground touching the wall, by side.
    const touch = new Map<number, number>();
    for (const c of wall) {
      const x = c % a.w;
      const y = Math.floor(c / a.w);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const m = (y + dy) * a.w + x + dx;
        const s = sides.get(m);
        if (s !== undefined && !touch.has(s)) touch.set(s, m);
      }
    }
    if (touch.size < 2) return true;
    const live = label(after);
    const groups = new Set<number>();
    for (const m of touch.values()) groups.add(live.get(m) ?? -2 - m);
    if (groups.size < touch.size) return true;
  }
  return false;
}

/** The verb for taking a block: "Chop" a tree, "Mine" rock and ore, "Pick" a plant, "Dig" soil. */
export function mineVerb(b: Block): string {
  switch (b.kind) {
    case "tree":
      return "Chop";
    case "plant":
      return "Pick";
    case "soil":
      return "Dig";
    default:
      return "Mine";
  }
}

/** Natural blocks that drop an item: what the world grows or holds, not what the player builds. */
export function sourcesOf(spec: GameSpec, item: string): Block[] {
  return (spec.blocks ?? []).filter((b) => b.kind !== "built" && b.kind !== "station" && b.kind !== "seal" && b.kind !== "light" && b.drops.some((d) => d.item === item));
}

/** A tool as a thing to have: "a Stone Pick". */
function toolPhrase(p: Planner, kind: string, tier: number): string {
  const id = toolItem(p.g.spec, kind, tier);
  return id ? itemOne(p.k, id) : `a better ${kind}`;
}

/** Where to go for a block: the nearest one in this area, else the nearest district that grows it. */
function blockSpot(p: Planner, blocks: Block[]): Spot | null {
  const c = p.c;
  const g = p.g;
  const ids = new Set(blocks.map((b) => b.id));
  if (g.area.open) {
    const hit = reachableBlock(g, ids, c.px, c.py);
    if (hit) {
      const b = blocks.find((x) => x.id === hit.block)!;
      return { area: c.area, x: hit.x, y: hit.y, label: indefinite(b.name) };
    }
  }
  const regions = new Set(blocks.flatMap((b) => b.regions));
  let best: Spot | null = null;
  let bd = Infinity;
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    for (const d of a.open?.districts ?? []) {
      if (!regions.has(d.regionId)) continue;
      const dd = id === c.area ? (d.center.x - c.px) ** 2 + (d.center.y - c.py) ** 2 : 1e12;
      const far = openReach(g) && shutOff(g, { area: c.area, x: c.px, y: c.py }, { area: id, x: d.center.x, y: d.center.y }) ? dd + 1e13 : dd;
      if (far < bd) (bd = far), (best = { area: id, x: d.center.x, y: d.center.y, label: placeInSentence(d.name) });
    }
  }
  return best;
}

/* -------------------------------------------------------- item sources */

/** Mine a natural block that drops the item, getting the tool it needs first. */
function mineSource(p: Planner, item: string, n: number): Plan | null {
  const g = p.g;
  if (!g.spec.open) return null;
  const blocks = sourcesOf(g.spec, item);
  if (!blocks.length) return null;
  const k = p.k;
  // Instructions say where it comes from; only the guide works back through the tool.
  const ok = p.guiding ? blocks.filter((b) => canMine(g, b)) : blocks;
  if (!ok.length) {
    // Nothing that drops it can be mined yet: the easiest one says which tool to get.
    const b = blocks.reduce((a, x) => (x.tier < a.tier ? x : a));
    const tool = toolItem(g.spec, b.tool, b.tier);
    if (!p.guiding || !tool) return null;
    return p.sub(`item:${tool}`, () => `${capitalize(b.name)} needs ${toolPhrase(p, b.tool, b.tier)} to mine.`, () => p.acquire(tool, 1));
  }
  const spot = blockSpot(p, ok);
  if (!spot) return null;
  const b = ok.find((x) => indefinite(x.name) === spot.label) ?? ok[0]!;
  const need = Math.max(1, n - p.c.inv(item));
  const where = p.c.where(spot.area, spot);
  const many = need > (b.drops.find((d) => d.item === item)?.n ?? 1);
  const what = many ? plural(b.name) : indefinite(b.name);
  const plan: Plan = { text: sentence(`${mineVerb(b)} ${what} ${where} to get ${need > 1 ? itemCount(k, item, need) : itemOne(k, item)}`), reason: "", spot };
  if (n > 1) plan.progress = { n: Math.min(n, p.c.inv(item)), of: n };
  return p.go(p.withHow(plan, "step:mine", definite(b.name)));
}

/** Craft the item: inputs first, then a station, then make it. */
function craftSource(p: Planner, item: string, n: number): Plan | null {
  const g = p.g;
  if (!g.spec.open) return null;
  const r = (g.spec.recipes ?? []).find((x) => x.item === item);
  if (!r) return null;
  const crafts = Math.max(1, Math.ceil(Math.max(1, n - p.c.inv(item)) / r.n));
  return craftPlan(p, r, crafts);
}

/** "Make a Stone Pick at your Workbench.", working back through inputs and the station when guiding. */
export function craftPlan(p: Planner, r: Recipe, crafts: number, text?: string): Plan | null {
  const g = p.g;
  const k = p.k;
  const out = itemOne(k, r.item);
  if (p.guiding) {
    for (const input of r.inputs) {
      const need = input.n * crafts;
      if (p.c.inv(input.item) >= need) continue;
      const have = p.c.inv(input.item);
      const plan = p.sub(`item:${input.item}`, () => `${capitalize(out)} needs ${itemCount(k, input.item, input.n)}. You have ${have}.`, () => p.acquire(input.item, need));
      if (plan) return plan;
      // An input short and no way found to get it (on a recipe cycle the only way is this very craft: issue #280,
      // "Make 2 Planks" from Scrap while the Scrap was to be made of Planks). The craft cannot be done, so it is
      // no step: the caller tries the item's next source (a block, a drop, a shop) or says what the stage wants.
      return null;
    }
  }
  const station = r.station ? stationSpot(p, r.station) : null;
  if (r.station && !station && p.guiding) {
    const def = blockDef(g.spec, r.station);
    const placer = def?.item ?? "";
    const name = def?.name ?? r.station;
    if (placer && p.c.inv(placer) > 0) {
      // Stations belong at home, but not at the price of a long walk back from the far end of the map with
      // the station in the bag: out there it goes down where the player stands.
      const home = homeSpot(p);
      const far = !!home && home.spot.area === g.area.id && Math.hypot(home.spot.x - p.c.px, home.spot.y - p.c.py) > BLOCKS.stationWalk;
      const where = !home ? "" : far ? " here" : ` ${home.at}`;
      return p.withHow({ text: sentence(`Place ${definite(name)}${where}`), reason: `Making ${out} needs ${indefinite(name)}.`, spot: far ? null : (home?.spot ?? null) }, "step:station", definite(name));
    }
    if (placer) {
      const plan = p.sub(`item:${placer}`, () => `Making ${out} needs ${indefinite(name)}.`, () => p.acquire(placer, 1));
      if (plan) return plan;
    }
  }
  const stationName = blockDef(g.spec, r.station)?.name ?? r.station;
  const at = r.station ? ` at ${station ? `your ${stationName}` : indefinite(stationName)}` : "";
  const what = crafts * r.n > 1 ? itemCount(k, r.item, crafts * r.n) : out;
  const plan: Plan = p.withHow({ text: text ?? sentence(`Make ${what}${at}`), reason: "", spot: station }, "step:craft", out);
  return station ? p.go(plan) : plan;
}

/** The nearest placed station of a kind in the current area. */
export function stationSpot(p: Planner, station: string): Spot | null {
  const g = p.g;
  if (!g.area.open) return null;
  const hit = nearestBlock(g, new Set([station]), p.c.px, p.c.py, 96);
  if (!hit) return null;
  const name = blockDef(g.spec, station)?.name ?? station;
  return { area: g.area.id, x: hit.x, y: hit.y, label: `your ${name}` };
}

/** The home point of interest: where building counts, and where stations belong. */
export function homeSpot(p: Planner): { spot: Spot; at: string } | null {
  const g = p.g;
  const home = g.spec.open?.home;
  const lm = home ? p.k.landmarkAt.get(home) : undefined;
  if (!home || !lm) return null;
  const name = landmarkName(p.k, home);
  return { spot: { area: lm.area, x: lm.x, y: lm.y, label: name }, at: `at ${name}` };
}

/** Money: missions pay it. The next mission that pays, by its giver. */
function moneySource(p: Planner, item: string, _n: number): Plan | null {
  const g = p.g;
  if (!g.spec.open || item !== g.spec.progression.currency) return null;
  for (const q of g.spec.quests) {
    if (!q.mission || q.mission.reward <= 0) continue;
    const st = g.d.quests.find((x) => x.id === q.id)?.state;
    if (st === "done" && !q.mission.repeat) continue;
    const plan = p.sub(`quest:${q.id}`, () => `${capitalize(q.title)} pays ${itemName(p.k, item)}.`, () => p.questDone(q.id));
    if (plan) return plan;
  }
  return null;
}

/* --------------------------------------------------------------- gates */

/** A district is sealed until the player has been inside it once (or its seal is broken). */
function crossed(g: Game, region: string): boolean {
  return g.d.regionsSeen.includes(region);
}

/** The seal block a tool gate is built from (the spec's seal block of that tool and tier). */
function sealOf(spec: GameSpec, gate: GateSpec): Block | undefined {
  const seals = (spec.blocks ?? []).filter((b) => b.kind === "seal" && b.tool === gate.ref);
  return seals.find((b) => b.tier === gate.n) ?? seals.find((b) => b.tier >= gate.n);
}

/** "the Ironroot Seal at Delve Mouth", "the Ironroot Seal in Stonebarrow Hills". */
function sealPhrase(p: Planner, seal: Block, at: Spot | null, toward: string): string {
  const name = definite(seal.name);
  const g = p.g;
  if (at && g.world.areas[at.area]?.open) {
    let best = "";
    let bd = 24 * 24;
    for (const poi of g.world.areas[at.area]!.open!.pois) {
      const d = (poi.x - at.x) ** 2 + (poi.y - at.y) ** 2;
      if (d < bd) (bd = d), (best = poi.id);
    }
    if (best) return `${name} at ${landmarkName(p.k, best)}`;
    return `${name} ${p.c.where(at.area, at)}`;
  }
  // No seal tiles known: name the place it guards from the district it is entered from.
  for (const r of g.spec.regions) {
    if (!r.connections.some((cn) => cn.to === toward && cn.gate?.kind === "tool")) continue;
    const lm = r.landmarks.find((l) => l.poi === "cave") ?? r.landmarks[r.landmarks.length - 1];
    if (lm) return `${name} at ${landmarkName(p.k, lm.id)}`;
    return `${name} ${inPlace(r.name)}`;
  }
  return name;
}

function toolGate(p: Planner, gate: GateSpec, what: string): Plan | null {
  const g = p.g;
  const seal = sealOf(g.spec, gate);
  const toward = /^the way to /.test(what) ? districtNamed(g.spec, what.replace(/^the way to /, "")) : "";
  const tool = toolPhrase(p, gate.ref, gate.n);
  const hit = seal && g.area.open ? nearestBlock(g, new Set([seal.id]), p.c.px, p.c.py, 256) : null;
  const at: Spot | null = hit && seal ? { area: g.area.id, x: hit.x, y: hit.y, label: definite(seal.name) } : null;
  const phrase = seal ? sealPhrase(p, seal, at, toward) : capitalize(what);
  if (toolTier(g, gate.ref) >= gate.n) {
    return { text: sentence(`Break ${phrase} with ${tool}`), reason: `${capitalize(what)} is through ${phrase}.`, spot: at };
  }
  const item = toolItem(g.spec, gate.ref, gate.n);
  if (!item) return null;
  return p.sub(`gate:tool:${gate.ref}:${gate.n}`, () => `Break ${phrase} with ${tool}. You need ${tool}.`, () => p.acquire(item, 1));
}

function districtNamed(spec: GameSpec, name: string): string {
  const n = name.toLowerCase();
  return spec.regions.find((r) => placeInSentence(r.name).toLowerCase() === n || r.name.toLowerCase() === n)?.id ?? "";
}

function repGate(p: Planner, gate: GateSpec, what: string): Plan | null {
  const g = p.g;
  const f = g.spec.factions?.find((x) => x.id === gate.ref);
  const name = f ? definite(f.name) : "them";
  for (const q of g.spec.quests) {
    if (!q.mission?.rep.some((r) => r.faction === gate.ref && r.n > 0)) continue;
    const st = g.d.quests.find((x) => x.id === q.id)?.state;
    if (st === "done" && !q.mission.repeat) continue;
    const plan = p.sub(`gate:rep:${gate.ref}`, () => `${capitalize(what)} opens once ${name} trust you more. ${capitalize(q.title)} raises their trust.`, () => p.questDone(q.id));
    if (plan) return plan;
  }
  return null;
}

function vehicleGate(p: Planner, gate: GateSpec, what: string): Plan | null {
  const g = p.g;
  const kinds = (g.spec.vehicles ?? []).filter((v) => v.kind === gate.ref);
  const noun = gate.ref.replace(/_/g, " ");
  const reason = () => `${capitalize(what)} needs ${indefinite(noun)}.`;
  // A vehicle of that kind standing in this area.
  let best: Spot | null = null;
  let bd = Infinity;
  for (const e of g.d.state.entities) {
    if (e.kind !== "vehicle" || !kinds.some((v) => v.id === e.ref)) continue;
    const d = (e.x - p.c.px) ** 2 + (e.y - p.c.py) ** 2;
    const v = kinds.find((x) => x.id === e.ref)!;
    if (d < bd) (bd = d), (best = { area: g.area.id, x: e.x, y: e.y, entity: e.id, label: definite(v.name) });
  }
  if (best) return p.sub(`gate:vehicle:${gate.ref}`, reason, () => p.go(p.withHow({ text: sentence(`${rideWords(g, gate.ref).getIn} ${best!.label} ${p.c.where(best!.area, best!)}`), reason: "", spot: best }, "step:enter_vehicle", best!.label)));
  for (const it of g.spec.items) {
    if (it.kind !== "vehicle" || !kinds.some((v) => v.id === it.ref)) continue;
    const plan = p.sub(`gate:vehicle:${gate.ref}`, reason, () => p.acquire(it.id, 1));
    if (plan) return plan;
  }
  return null;
}

/** Is a district crossing passable now? */
function crossingOpen(g: Game, gate: GateSpec | undefined, to: string): boolean {
  if (!gate) return true;
  if (crossed(g, to)) return true;
  if (gate.kind === "tool") {
    const seal = sealOf(g.spec, gate);
    return !!seal && sealThrough(g, seal.id);
  }
  if (gate.kind === "vehicle") return false;
  if (gate.kind === "rep" && !GATE_IMPLS.rep) return (g.d.state.open?.rep[gate.ref] ?? -Infinity) >= gate.n;
  return gateOpen(g, gate);
}

/* --------------------------------------------------------------- route */

/** The district of a spot in an open world: under it in the open area, at its door from an interior or special area. */
function districtOfSpot(g: Game, area: string, x: number, y: number): string {
  const a = g.world.areas[area];
  if (!a) return "";
  if (a.open) return districtAt(a, x, y);
  const host = a.parent ? g.world.areas[a.parent] : Object.values(g.world.areas).find((h) => h.open && h.exits.some((e) => e.toArea === area));
  if (!host?.open) return "";
  const poi = host.open.pois.find((pp) => pp.interior === area);
  if (poi) return districtAt(host, poi.x, poi.y);
  const ex = host.exits.find((e) => e.toArea === area);
  return ex ? districtAt(host, ex.rect.x + ex.rect.w / 2, ex.rect.y + ex.rect.h / 2) : "";
}

interface Edge {
  to: string;
  gate?: GateSpec;
}

function districtGraph(spec: GameSpec): Map<string, Edge[]> {
  const m = new Map<string, Edge[]>();
  const open = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  const add = (a: string, b: string, gate?: GateSpec) => {
    const l = m.get(a) ?? [];
    const old = l.find((e) => e.to === b);
    if (old) old.gate ??= gate;
    else l.push({ to: b, gate });
    m.set(a, l);
  };
  for (const r of spec.regions) {
    if (!open.has(r.id)) continue;
    for (const cn of r.connections) {
      if (!open.has(cn.to)) continue;
      const gate = cn.gate ? { kind: cn.gate.kind, ref: cn.gate.ref ?? "", n: cn.gate.n ?? 1 } : undefined;
      add(r.id, cn.to, gate);
      add(cn.to, r.id, gate);
    }
  }
  return m;
}

const graphs = new WeakMap<GameSpec, Map<string, Edge[]>>();

/** Districts from one to another: the gate in the way first, null when the open way exists or none at all. */
function blockingCrossing(g: Game, from: string, to: string): { gate: GateSpec; into: string } | null {
  let graph = graphs.get(g.spec);
  if (!graph) graphs.set(g.spec, (graph = districtGraph(g.spec)));
  const path = (openOnly: boolean): { from: string; edge: Edge }[] | null => {
    const prev = new Map<string, { from: string; edge: Edge }>();
    const seen = new Set([from]);
    const queue = [from];
    while (queue.length) {
      const a = queue.shift()!;
      if (a === to) break;
      for (const e of graph!.get(a) ?? []) {
        if (seen.has(e.to)) continue;
        if (openOnly && !crossingOpen(g, e.gate, e.to)) continue;
        seen.add(e.to);
        prev.set(e.to, { from: a, edge: e });
        queue.push(e.to);
      }
    }
    if (!seen.has(to)) return null;
    const out: { from: string; edge: Edge }[] = [];
    for (let x = to; x !== from; x = prev.get(x)!.from) out.unshift(prev.get(x)!);
    return out;
  };
  if (path(true)) return null;
  const any = path(false);
  if (!any) return null;
  for (const step of any) if (!crossingOpen(g, step.edge.gate, step.edge.to)) return { gate: step.edge.gate!, into: step.edge.to };
  return null;
}

interface At {
  area: string;
  x: number;
  y: number;
}

function crossingBetween(g: Game, a: At, b: At): { gate: GateSpec; into: string } | null {
  const from = districtOfSpot(g, a.area, a.x, a.y);
  const to = districtOfSpot(g, b.area, b.x, b.y);
  return from && to && from !== to ? blockingCrossing(g, from, to) : null;
}

export const shutOff = (g: Game, a: At, b: At): boolean => !!g.spec.open && !!crossingBetween(g, a, b);

export function shutWords(p: Planner, s: Spot): string {
  const g = p.g;
  const block = crossingBetween(g, { area: p.c.area, x: p.c.px, y: p.c.py }, s);
  if (!block) return "";
  const place = placeInSentence(p.k.regionName(block.into));
  const seal = block.gate.kind === "tool" ? sealOf(g.spec, block.gate) : undefined;
  return seal ? sentence(`The way to ${place} is shut by ${definite(seal.name)}. You need ${toolPhrase(p, block.gate.ref, block.gate.n)} to break it`) : sentence(`The way to ${place} is still shut`);
}

/** Gated district crossings between the player and a spot. */
function districtRoute(p: Planner, s: Spot): Plan | null | undefined {
  const g = p.g;
  if (!g.spec.open) return undefined;
  const from = districtOfSpot(g, p.c.area, p.c.px, p.c.py);
  const to = districtOfSpot(g, s.area, s.x, s.y);
  if (!from || !to || from === to) return undefined;
  const block = blockingCrossing(g, from, to);
  if (!block) return undefined;
  const name = p.k.regionName(block.into);
  return p.need(block.gate, `the way to ${placeInSentence(name)}`);
}

let registered = false;

/** Register the open-world guide (idempotent). */
export function registerOpenGuide(): void {
  registerHows();
  if (registered) return;
  registered = true;
  ROUTE_GUIDES.push(districtRoute);
  ITEM_SOURCES.push(mineSource, craftSource, moneySource);
  GATE_GUIDES.tool = toolGate;
  GATE_GUIDES.rep = repGate;
  GATE_GUIDES.vehicle = vehicleGate;
}
