/**
 * World check for open worlds (W1, docs/OPENWORLD.md "World check").
 *
 * On the built world:
 * - a flood fill from the start with every gate closed reaches every point of
 *   interest, NPC and spawn of the districts unlocked from the start;
 * - opening the gates the flood touches, one after another, reaches the rest;
 * - with a sealed district's gates closed, none of its tiles is reachable (the
 *   seal is tight; districts joined by open crossings are sealed together);
 * - the road graph is connected and every POI door is within 3 tiles of a node;
 * - every interior door has its anchors and its way back;
 * - no spawn stands on a Solid tile; parked vehicles stand on roads (boats on water);
 * - natural blocks yield what recipes and objectives need (reported per item).
 *
 * `checkWorld` routes open worlds here and checks their other areas (interiors,
 * dungeons, arenas) with the usual progression search, entered from the open
 * area with every gate open (the progression solver in @gen/verify proves gates).
 */
import { Tile, districtAt, type Area, type BuiltWorld, type GameSpec, type Spawn } from "@gen/spec";
import { planWorld } from "../plan";
import { demandOfSpec } from "../open/demand";
import { doorCells } from "./top";
import { roomPeopleSeen } from "../open/interior";
import { hiddenIssues, progress, reachIssuesOf, staticIssuesOf, type CheckIssue, type CheckReport } from "./index";

export interface SupplyCount {
  item: string;
  supply: number;
  demand: number;
}

export interface OpenCheckReport extends CheckReport {
  /** Natural block supply against estimated demand, per raw item. */
  supply: SupplyCount[];
  /** Tiles reachable from the start with every gate closed, and with every gate opened in turn. */
  reach: { closed: number; open: number };
}

/** Districts the player can enter from the start without passing any gate. */
export function unlockedDistricts(spec: GameSpec): Set<string> {
  const ids = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  const open = new Set<string>([spec.start]);
  const q = [spec.start];
  while (q.length) {
    const id = q.shift()!;
    const r = spec.regions.find((x) => x.id === id)!;
    for (const o of spec.regions) {
      if (!ids.has(o.id) || open.has(o.id)) continue;
      const c = r.connections.find((x) => x.to === o.id);
      const back = o.connections.find((x) => x.to === id);
      if ((!c && !back) || c?.gate) continue;
      open.add(o.id);
      q.push(o.id);
    }
  }
  return open;
}

interface GateGroup { cells: number[]; uid?: string; district: string }

/** Gates of the open area: door objects (their cells) and seal-block walls (connected groups). */
function gates(spec: GameSpec, world: BuiltWorld, area: Area): GateGroup[] {
  const out: GateGroup[] = [];
  for (const s of area.spawns) {
    if (s.kind !== "object" || !s.props?.gate) continue;
    if (s.objectType !== "door" && spec.objects.find((o) => o.id === s.ref)?.type !== "door") continue;
    const cells = doorCells(s).filter(([x, y]) => x >= 0 && y >= 0 && x < area.w && y < area.h).map(([x, y]) => y * area.w + x);
    out.push({ cells, uid: s.uid, district: districtAt(area, s.x, s.y) });
  }
  const sealIds = new Set((spec.blocks ?? []).filter((b) => b.kind === "seal").map((b) => b.id));
  const blocks = world.blocks ?? [];
  const isSeal = (i: number) => { const b = area.open!.block[i]!; return b > 0 && (sealIds.has(blocks[b] ?? "") || (blocks[b] ?? "").startsWith("seal_")); };
  const seen = new Uint8Array(area.w * area.h);
  for (let i = 0; i < area.w * area.h; i++) {
    if (seen[i] || !isSeal(i)) continue;
    const cells: number[] = [];
    const st = [i];
    seen[i] = 1;
    while (st.length) {
      const c = st.pop()!;
      cells.push(c);
      const x = c % area.w;
      for (const j of [x > 0 ? c - 1 : -1, x < area.w - 1 ? c + 1 : -1, c - area.w, c + area.w]) if (j >= 0 && j < seen.length && !seen[j] && isSeal(j)) { seen[j] = 1; st.push(j); }
    }
    const x = cells[0]! % area.w, y = Math.floor(cells[0]! / area.w);
    out.push({ cells, district: districtAt(area, x + 0.5, y + 0.5) });
  }
  return out;
}

function flood(area: Area, start: number, closed: Uint8Array, openCells: Uint8Array): Uint8Array {
  const { w, h } = area;
  const seen = new Uint8Array(w * h);
  const pass = (i: number) => !closed[i] && (area.tiles[i] === Tile.Empty || openCells[i] === 1);
  if (!pass(start)) return seen;
  const q = new Int32Array(w * h);
  let tail = 0;
  seen[start] = 1;
  q[tail++] = start;
  for (let k = 0; k < tail; k++) {
    const i = q[k]!;
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && pass(j)) { seen[j] = 1; q[tail++] = j; }
  }
  return seen;
}

const touch = (area: Area, seen: Uint8Array, x: number, y: number, r = 1) => {
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < area.w && ny < area.h && seen[ny * area.w + nx]) return true; }
  return false;
};

export function checkOpenWorld(spec: GameSpec, world: BuiltWorld): OpenCheckReport {
  const area = world.areas.open!;
  const o = area.open!;
  const issues: CheckIssue[] = [];
  const add = (kind: CheckIssue["kind"], what: string) => issues.push({ area: "open", kind, what });
  const W = area.w, H = area.h;
  const st = area.anchors[world.startAnchor];
  if (world.startArea !== "open" || !st) { add("start", "start anchor missing in the open area"); return { ok: false, issues, supply: [], reach: { closed: 0, open: 0 } }; }
  const start = Math.floor(st.y) * W + Math.floor(st.x);
  const gs = gates(spec, world, area);
  const closed = new Uint8Array(W * H);
  const openCells = new Uint8Array(W * H);
  for (const gr of gs) for (const c of gr.cells) closed[c] = 1;

  const doorUids = new Set(gs.map((x) => x.uid).filter(Boolean));
  const relevant = (s: Spawn) => !doorUids.has(s.uid);
  const where = (s: Spawn) => `${s.kind} ${s.ref} (${s.uid}) at ${s.x},${s.y}`;
  const wet = (s: Spawn) => s.kind === "vehicle" && area.tiles[Math.floor(s.y) * W + Math.floor(s.x)] === Tile.Water;

  // 1. Gates closed: the unlocked districts are complete.
  const r0 = flood(area, start, closed, openCells);
  const unlocked = unlockedDistricts(spec);
  for (const s of area.spawns) if (relevant(s) && unlocked.has(districtAt(area, s.x, s.y)) && !touch(area, r0, s.x, s.y, wet(s) ? 2 : 1)) add("unreachable", `gates closed: ${where(s)}`);
  for (const p of o.pois) if (unlocked.has(p.district) && p.door && !touch(area, r0, p.door.x, p.door.y)) add("unreachable", `gates closed: poi ${p.id} door`);

  // 2. Open the gates the player reaches, one by one.
  let reach = r0;
  const opened = new Set<GateGroup>();
  for (let guard = 0; guard < gs.length + 1; guard++) {
    const next = gs.find((gr) => !opened.has(gr) && gr.cells.some((c) => { const x = c % W; return [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W].some((j) => j >= 0 && reach[j]); }));
    if (!next) break;
    opened.add(next);
    for (const c of next.cells) { closed[c] = 0; openCells[c] = 1; }
    reach = flood(area, start, closed, openCells);
  }
  for (const s of area.spawns) if (relevant(s) && !touch(area, reach, s.x, s.y, wet(s) ? 2 : 1)) add("unreachable", where(s));
  for (const p of o.pois) if (p.door && !touch(area, reach, p.door.x, p.door.y)) add("unreachable", `poi ${p.id} door`);
  for (const [name, p] of Object.entries(area.anchors)) if (!touch(area, reach, p.x, p.y)) add("unreachable", `anchor ${name}`);
  for (const e of area.exits) {
    let ok = false;
    for (let y = e.rect.y; y < e.rect.y + e.rect.h; y++) for (let x = e.rect.x; x < e.rect.x + e.rect.w; x++) if (touch(area, reach, x + 0.5, y + 0.5)) ok = true;
    if (!ok) add("unreachable", `exit to ${e.toArea}`);
  }

  // 3. Seals are tight: districts behind gates, grouped by the open gaps between them.
  const lockedIds = spec.regions.filter((r) => r.layout === "top_open" && !unlocked.has(r.id)).map((r) => r.id);
  const groups: string[][] = [];
  for (const id of lockedIds) {
    const r = spec.regions.find((x) => x.id === id)!;
    let gi = groups.findIndex((gr) => gr.some((m) => {
      const mr = spec.regions.find((x) => x.id === m)!;
      return (r.connections.some((c) => c.to === m && !c.gate) && mr.connections.every((c) => c.to !== id || !c.gate)) || (mr.connections.some((c) => c.to === id && !c.gate) && r.connections.every((c) => c.to !== m || !c.gate));
    }));
    if (gi < 0) { groups.push([]); gi = groups.length - 1; }
    groups[gi]!.push(id);
  }
  for (const grp of groups) {
    const shut = new Uint8Array(W * H);
    const oc = new Uint8Array(W * H);
    for (const gr of gs) for (const c of gr.cells) { if (grp.includes(gr.district)) shut[c] = 1; else oc[c] = 1; }
    const rr = flood(area, start, shut, oc);
    // Report where the flood gets in: a reached tile of the group beside a reached tile outside it.
    const inGrp = (i: number) => grp.includes(districtAt(area, (i % W) + 0.5, Math.floor(i / W) + 0.5));
    let leak = -1, any = -1;
    for (let i = 0; i < W * H && leak < 0; i++) {
      if (!rr[i] || !inGrp(i)) continue;
      if (any < 0) any = i;
      const x = i % W;
      if ([x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W].some((j) => j >= 0 && j < W * H && rr[j] && !inGrp(j))) leak = i;
    }
    if (leak < 0) leak = any;
    if (leak >= 0) add("seal", `${grp.join("+")} reachable with its gates closed at ${leak % W},${Math.floor(leak / W)}`);
  }

  // 4. Roads.
  const adj: number[][] = o.roads.nodes.map(() => []);
  for (const e of o.roads.edges) { adj[e.a]!.push(e.b); adj[e.b]!.push(e.a); }
  if (o.roads.nodes.length) {
    const seen = new Uint8Array(o.roads.nodes.length);
    const q = [0];
    seen[0] = 1;
    while (q.length) { const n = q.pop()!; for (const m of adj[n]!) if (!seen[m]) { seen[m] = 1; q.push(m); } }
    const lost = seen.reduce((s, v) => s + (v ? 0 : 1), 0);
    if (lost) add("road", `road graph not connected: ${lost} of ${o.roads.nodes.length} nodes apart`);
  } else add("road", "no roads");
  for (const p of o.pois) {
    if (!p.door) { add("road", `poi ${p.id} has no door`); continue; }
    if (!o.roads.nodes.some((n) => Math.abs(n.x - p.door!.x) <= 3 && Math.abs(n.y - p.door!.y) <= 3 && (n.x - p.door!.x) ** 2 + (n.y - p.door!.y) ** 2 <= 9)) add("road", `poi ${p.id} door is more than 3 tiles from a road node`);
  }

  // 5. Interiors.
  for (const p of o.pois) {
    if (!p.interior) continue;
    const inner = world.areas[p.interior];
    if (!inner) { add("door", `interior ${p.interior} of ${p.id} missing`); continue; }
    if (!area.exits.some((e) => e.toArea === p.interior && e.toAnchor === "from:open")) add("door", `no door into ${p.interior}`);
    if (!inner.anchors["from:open"]) add("door", `${p.interior} lacks from:open`);
    if (!area.anchors[`door:${p.id}`]) add("door", `open lacks door:${p.id}`);
    if (!inner.exits.some((e) => e.toArea === "open" && !!area.anchors[e.toAnchor])) add("door", `${p.interior} has no way back out`);
    if (inner.w > 30 || inner.h > 22) add("size", `${p.interior} is ${inner.w}x${inner.h}`);
  }

  // 6. Spawns stand on open ground; parked vehicles on roads, boats on water.
  for (const s of area.spawns) {
    if (doorUids.has(s.uid)) continue;
    const i = Math.floor(s.y) * W + Math.floor(s.x);
    const t = area.tiles[i];
    if (s.kind === "vehicle") {
      const key = area.materials[area.floor?.[i] ?? 0]?.key ?? "";
      if (t === Tile.Water) continue;
      if (t !== Tile.Empty || (!key.endsWith(":road") && !s.props?.owned)) add("in_solid", `vehicle ${s.ref} (${s.uid}) not on a road at ${s.x},${s.y}`);
      continue;
    }
    if (t === Tile.Solid || t === Tile.Low || t === Tile.Water || t === Tile.Pit) add("in_solid", where(s));
  }

  // 7. Supply of natural blocks.
  const supply = supplyCounts(spec, world, area, reach);
  for (const s of supply) if (s.supply < s.demand) add("supply", `${s.item}: ${s.supply} from natural blocks, recipes and objectives need ${s.demand}`);

  // Landmark anchors of every district.
  for (const r of spec.regions) if (r.layout === "top_open") for (const l of r.landmarks) if (!area.anchors[l.id]) add("missing_anchor", `landmark ${l.id}`);
  for (const e of area.exits) {
    const dest = world.areas[e.toArea];
    if (!dest) add("exit", `exit ${e.id} to missing area ${e.toArea}`);
    else if (!dest.anchors[e.toAnchor]) add("missing_anchor", `${e.toArea} lacks ${e.toAnchor}`);
  }
  let nOpen = 0, nClosed = 0;
  for (let i = 0; i < W * H; i++) { nOpen += reach[i]!; nClosed += r0[i]!; }
  return { ok: issues.length === 0, issues, supply, reach: { closed: nClosed, open: nOpen } };
}

/** Natural block drops reachable (beside a reached tile) per raw item, against the demand estimate. */
export function supplyCounts(spec: GameSpec, world: BuiltWorld, area: Area, reach: Uint8Array): SupplyCount[] {
  const defs = new Map((spec.blocks ?? []).map((b) => [b.id, b]));
  const ids = world.blocks ?? [];
  const W = area.w;
  const have = new Map<string, number>();
  const block = area.open!.block;
  for (let i = 0; i < block.length; i++) {
    const b = block[i]!;
    if (!b) continue;
    const def = defs.get(ids[b] ?? "");
    if (!def || def.kind === "seal" || def.abundance <= 0) continue;
    const x = i % W;
    if (!(reach[i] || (x > 0 && reach[i - 1]) || (x < W - 1 && reach[i + 1]) || reach[i - W] || reach[i + W])) continue;
    for (const d of def.drops) have.set(d.item, (have.get(d.item) ?? 0) + d.n);
  }
  const out: SupplyCount[] = [];
  for (const [item, demand] of [...demandOfSpec(spec)].sort((a, z) => (a[0] < z[0] ? -1 : 1))) {
    if (!(spec.blocks ?? []).some((b) => b.abundance > 0 && b.drops.some((d) => d.item === item))) continue;
    out.push({ item, supply: have.get(item) ?? 0, demand });
  }
  return out;
}

/**
 * The whole world of an open-world game: the open area by `checkOpenWorld`, the
 * other areas by the usual static checks and progression search with the open
 * area's gates open.
 */
export function checkOpenWorldAll(spec: GameSpec, world: BuiltWorld): OpenCheckReport {
  const rep = checkOpenWorld(spec, world);
  const issues = [...rep.issues];
  const plan = planWorld(spec);
  // The open area with every gate open, so progress() can enter the other areas.
  const area = world.areas.open!;
  const ids = world.blocks ?? [];
  const sealIds = new Set((spec.blocks ?? []).filter((b) => b.kind === "seal").map((b) => b.id));
  const tiles = area.tiles.slice();
  area.open!.block.forEach((b, i) => { if (b && (sealIds.has(ids[b] ?? "") || (ids[b] ?? "").startsWith("seal_"))) tiles[i] = Tile.Empty; });
  const openArea: Area = { ...area, tiles, spawns: area.spawns.map((s) => (s.props?.gate ? { ...s, props: { ...s.props, gate: undefined } } : s)), exits: area.exits.map((e) => ({ ...e, gate: undefined })) };
  const w2: BuiltWorld = { ...world, areas: { ...world.areas, open: openArea } };
  const prog = progress(spec, w2);
  for (const a of Object.values(world.areas)) {
    if (a.id === "open") continue;
    const rp = plan.regions.get(a.id);
    if (rp) issues.push(...staticIssuesOf(spec, w2, a, rp));
    issues.push(...reachIssuesOf(spec, a, prog));
    if (roomPeopleSeen(spec)) issues.push(...hiddenIssues(spec, a));
  }
  return { ...rep, ok: issues.length === 0, issues };
}
