/**
 * side_hub: interconnected chambers on several floors. A random spanning tree
 * over a grid of chambers gives the main path (entry to the farthest chamber)
 * and side branches; a few extra adjacencies become loops. Main beats are laid
 * along the main path; treasure, secrets and key nooks prefer side branches.
 * Side branches entered through an ability are physically gated (a raised
 * doorway for double jump, a spike pit for dash, a bare shaft for wall jump),
 * and loops are backtracking shortcuts: a door that opens from its far side.
 *
 * Horizontal neighbours share a doorway at floor level; vertical neighbours a
 * ladder through the slab (inside a closet with a door when that edge is gated).
 */
import { GEN_OWN_GATES, GEN_OWN_SHAFT, GEN_SECRET_HOLLOW, GEN_SHUT_ROOMS, Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { INDOOR, SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateReady, gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { abilitiesAt } from "../plan";
import { canJump, fullJumper, maxGapAt, maxRise } from "../physics";
import { decorateSide, landmarkSetPiece } from "./finish";
import { SideKit } from "./kit";
import { exitGateFor } from "./linear";
import { sideReach, sideTouch } from "../check/side";

/**
 * A shortcut is opened from its far side, which must be the side the player
 * reaches first. Walk the stage from its arrival with every gated door shut,
 * opening shortcuts whose levers are in reach; a shortcut whose lever is out of
 * reach while one side of its door is reachable gets its lever moved to that
 * side. Repeat until settled. A shortcut can then never be a locked door on the
 * only way forward.
 */
function fixShortcutLevers(kit: SideKit, edges: Edge[]) {
  const b = kit.b;
  const cuts = edges.filter((e) => e.kind === "shortcut" && e.doorUid && e.switchUid);
  if (!cuts.length) return;
  const from = b.anchors.start ?? b.anchors[`from:${kit.plan.from}`] ?? Object.entries(b.anchors).find(([k]) => k.startsWith("from:"))?.[1];
  if (!from) return;
  const j = kit.jumper(kit.plan.abilities);
  const opened = new Set<string>();
  const isDoor = (s: Area["spawns"][number]) => s.kind === "object" && !!s.props?.gate && (s.objectType === "door" || kit.spec.objects.find((o) => o.id === s.ref)?.type === "door");
  for (let round = 0; round <= cuts.length; round++) {
    const closed = new Set(b.spawns.filter((s) => isDoor(s) && !opened.has(s.uid)).map((s) => s.uid));
    const area = { w: b.w, h: b.h, tiles: b.tiles, spawns: b.spawns } as unknown as Area;
    const reach = sideReach(area, j, { abilities: new Set(j.abilities), closed }, from);
    let changed = false;
    for (const e of cuts) {
      if (opened.has(e.doorUid!)) continue;
      const sw = b.spawns.find((s) => s.uid === e.switchUid)!;
      if (sideTouch(reach, sw.x, sw.y, j.H, false)) { opened.add(e.doorUid!); changed = true; continue; }
      const left = reach.stand.has(e.fl! * b.w + e.wx! - 1) || reach.stand.has(e.fl! * b.w + e.wx! - 2);
      const right = reach.stand.has(e.fl! * b.w + e.wx! + 2) || reach.stand.has(e.fl! * b.w + e.wx! + 3);
      if (!left && !right) continue;
      const to = (left ? e.wx! - 3 : e.wx! + 4) + 0.5;
      const spot = kit.ownSpots ? leverSpot(kit, sw, to, left ? e.wx! - 12 : e.wx! + 2, left ? e.wx! : e.wx! + 14, e.fl!, reach) : undefined;
      sw.x = spot?.x ?? to;
      sw.y = e.fl!;
      opened.add(e.doorUid!);
      changed = true;
    }
    if (!changed) break;
  }
}

function leverSpot(kit: SideKit, sw: Area["spawns"][number], x: number, x0: number, x1: number, fl: number, reach: ReturnType<typeof sideReach>) {
  const k = kit.b.spawns.indexOf(sw);
  kit.b.spawns.splice(k, 1);
  const spots = floorSpots(kit, x0, x1, [fl]).filter((p) => reach.stand.has(fl * kit.b.w + Math.floor(p.x)));
  const hit = kit.nearestOwn(x, spots);
  kit.b.spawns.splice(k, 0, sw);
  return hit;
}

function floorSpots(kit: SideKit, x0: number, x1: number, rows: number[]): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let x = x0; x < x1; x++) {
    const y = rows.find((r) => kit.b.get(x, r) === Tile.Solid && kit.b.get(x, r - 1) === Tile.Empty && kit.b.get(x, r - 2) === Tile.Empty);
    if (y !== undefined) out.push({ x: x + 0.5, y });
  }
  return out;
}

function ownSpot(kit: SideKit, r: Box, x: number): { x: number; y: number } {
  return (kit.ownSpots && kit.nearestOwn(x, floorSpots(kit, r.x0 + 1, r.x1 - 1, [r.floor, r.floor - 1, r.floor - 2]))) || { x, y: r.floor };
}

const CW = 22;
const CH = 13;

interface Cell {
  i: number;
  j: number;
  id: number;
  beats: { beat: BeatRef; index: number }[];
  hosts: HostSet[];
  main: boolean;
  /** Main-path order, or the order of the main cell it hangs off. */
  order: number;
  extras: ("key" | "flag" | "treasure" | "secret")[];
  nookItem?: string;
  nookFlag?: string;
}

interface Edge {
  a: number;
  b: number;
  kind: "open" | "door" | "ability" | "shortcut";
  gate?: GateSpec;
  doorRef?: string;
  ability?: string;
  /** Shortcut bookkeeping, for moving its lever to the side the player reaches first. */
  doorUid?: string;
  switchUid?: string;
  wx?: number;
  fl?: number;
  hx?: number;
}

export function buildSideHub(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const mul = SIZE_MUL[region.size];
  const nb = region.beats.filter((x) => x.beat !== "exit").length;
  const C = Math.max(3, Math.min(5, Math.round(3 * mul + nb / 6)));
  const F = Math.max(2, Math.min(3, Math.round(2 * mul + nb / 8)));
  const W = C * CW, H = F * CH + 4;
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new SideKit(b, spec, plan, rng.fork("kit"));
  kit.ceiling = true;
  const hostPlan = planHosts(spec, kit.content, "side");

  /* ------------------------------------------------------------ the graph */
  const cells: Cell[] = [];
  for (let j = 0; j < F; j++) for (let i = 0; i < C; i++) cells.push({ i, j, id: cells.length, beats: [], hosts: [], main: false, order: 0, extras: [] });
  const at = (i: number, j: number) => (i >= 0 && j >= 0 && i < C && j < F ? cells[j * C + i] : undefined);
  const nbrs = (c: Cell) => [at(c.i - 1, c.j), at(c.i + 1, c.j), at(c.i, c.j - 1), at(c.i, c.j + 1)].filter((x): x is Cell => !!x);
  // Entry: bottom row, left or right.
  const entry = at(rng.chance(0.5) ? 0 : C - 1, F - 1)!;
  const parent = new Map<number, number>([[entry.id, -1]]);
  const stack = [entry];
  const treeEdges: [number, number][] = [];
  while (stack.length) {
    const c = stack[stack.length - 1]!;
    const free = nbrs(c).filter((n) => !parent.has(n.id));
    if (!free.length) { stack.pop(); continue; }
    // Prefer horizontal moves so floors read as wide halls.
    const n = rng.weighted(free, (x) => (x.j === c.j ? 3 : 1));
    parent.set(n.id, c.id);
    treeEdges.push([c.id, n.id]);
    stack.push(n);
  }
  // Main path: entry to the deepest cell, ending on the top floor when possible.
  const depth = new Map<number, number>([[entry.id, 0]]);
  for (const [a, c] of treeEdges) depth.set(c, depth.get(a)! + 1);
  const goal = cells.reduce((best, c) => {
    const s = depth.get(c.id)! + (c.j === 0 ? 3 : 0);
    const bs = depth.get(best.id)! + (best.j === 0 ? 3 : 0);
    return s > bs ? c : best;
  }, entry);
  const path: Cell[] = [];
  for (let id = goal.id; id !== -1; id = parent.get(id)!) path.unshift(cells[id]!);
  path.forEach((c, k) => { c.main = true; c.order = k; });
  // Side cells inherit the order of the main cell they hang off.
  const orderOf = (c: Cell): number => (c.main ? c.order : orderOf(cells[parent.get(c.id)!]!));
  for (const c of cells) if (!c.main) c.order = orderOf(c) + 0.5;

  /* ------------------------------------------------------------- beats */
  const beats = region.beats;
  const mainBeats = beats.map((beat, index) => ({ beat, index })).filter((x) => x.beat.beat !== "exit");
  const side = cells.filter((c) => !c.main).sort((a, z) => a.order - z.order);
  const offPath = new Set(["secret", "treasure"]);
  // Off-path beats go to side cells whose main anchor comes no later than the beat's position.
  const mainList: { beat: BeatRef; index: number }[] = [];
  for (const m of mainBeats) {
    if (offPath.has(m.beat.beat) && !isAbilityTreasure(spec, m.beat)) {
      const pos = Math.floor((m.index / Math.max(1, beats.length)) * path.length);
      const sc = side.find((c) => !c.beats.length && c.order <= pos + 0.5);
      if (sc) { sc.beats.push(m); sc.hosts.push(hostPlan.byBeat[m.index]!); continue; }
    }
    mainList.push(m);
  }
  // Spread main beats over the path in order; the entry cell gets the first.
  mainList.forEach((m, k) => {
    const c = path[Math.min(path.length - 1, Math.floor((k * path.length) / Math.max(1, mainList.length)))]!;
    c.beats.push(m);
    c.hosts.push(hostPlan.byBeat[m.index]!);
  });
  for (const e of hostPlan.extras) {
    const c = path[Math.min(path.length - 1, Math.max(0, Math.floor((e.before / Math.max(1, beats.length)) * path.length)))]!;
    c.hosts.push(e.hosts);
    if (e.kind === "door" && e.ref) c.beats.push({ beat: { beat: "key_door", ref: e.ref }, index: e.before });
  }

  /* ------------------------------------------------------------- edges */
  const edges: Edge[] = treeEdges.map(([a, c]) => ({ a, b: c, kind: "open" as const }));
  const usedKeys = new Set<string>();
  const placedDoors: GateSpec[] = [];
  const exitDoors: { gate: GateSpec; doorRef: string }[] = [];
  const lateLeaves: { leaf: Cell; from: Cell; beat: { beat: BeatRef; index: number }; at: string }[] = [];
  // Key doors gate the main edge into the cell holding the key_door beat.
  for (const c of path) for (const m of c.beats) {
    if (m.beat.beat !== "key_door" && m.beat.beat !== "puzzle") continue;
    const e = edges.find((x) => x.b === c.id && x.kind === "open");
    if (!e) continue;
    let gate: GateSpec; let doorRef: string | undefined; let nook: { item?: string; flag?: string } | undefined;
    if (m.beat.beat === "puzzle") { const flag = `${region.id}_lever_${m.index}`; gate = { kind: "flag", ref: flag, n: 1 }; nook = { flag }; }
    else {
      const o = hostPlan.doorOfBeat.get(m.index) ?? spec.objects.find((x) => x.id === m.beat.ref && x.type === "door");
      if (o?.gate && !hostPlan.doorOfBeat.has(m.index)) { gate = { kind: o.gate.kind, ref: o.gate.ref, n: o.gate.n }; doorRef = o.id; }
      else { const dp = keyDoorPlan(ctx, kit.content, hostPlan, m.index, m.beat, usedKeys); gate = dp.gate; doorRef = dp.doorRef; nook = dp.nook; }
    }
    // A spec door with the same gate as a forward exit belongs in front of that exit: on the main path it
    // would lock the player out of the way to what opens it (for example a boss door before that boss's exit).
    if (doorRef && plan.exits.some((x) => !x.back && x.gate && sameGate(gateSpec(x.gate)!, gate))) {
      exitDoors.push({ gate, doorRef });
      continue;
    }
    // A gate the player cannot open yet (its items come from regions beyond this one)
    // must never stand on the main path: it closes a side branch holding what it guards.
    const sameRegionKey = gate.kind === "key" && spec.objects.some((o) => o.region === region.id && o.item === gate.ref && o.type !== "door");
    if (!nook && !sameRegionKey && !gateReady(ctx, gate, m.index)) {
      const leaf = cells.find((x) => !x.main && !edges.some((y) => y.a === x.id) && !x.beats.length && !x.extras.length && !lateLeaves.some((l) => l.leaf === x));
      const le = leaf ? edges.find((y) => y.b === leaf.id && y.kind === "open") : undefined;
      if (leaf && le) {
        le.kind = "door"; le.gate = gate; le.doorRef = doorRef;
        placedDoors.push(gate);
        lateLeaves.push({ leaf, from: c, beat: m, at: spec.objects.find((o) => o.id === doorRef)?.at ?? "" });
        continue;
      }
    }
    e.kind = "door"; e.gate = gate; e.doorRef = doorRef;
    placedDoors.push(gate);
    if (nook) {
      // The key waits in a side cell reachable before this door, else an earlier main cell.
      const before = cells.filter((x) => !x.main && x.order < c.order && !x.extras.length);
      const host = before.length ? rng.pick(before) : path[Math.max(0, c.order - 1)]!;
      host.extras.push(nook.item ? "key" : "flag");
      host.nookItem = nook.item; host.nookFlag = nook.flag;
    }
  }
  // Late gates: what the door guards (its landmark and the beats and objects there) moves behind it.
  for (const { leaf, from, beat, at } of lateLeaves) {
    const bi = from.beats.indexOf(beat);
    if (bi >= 0) { from.beats.splice(bi, 1); from.hosts.splice(bi, 1); }
    if (!at) continue;
    for (const c of cells) {
      const k = c.hosts.findIndex((h) => h.landmarks.includes(at));
      if (k < 0) continue;
      // Only the set piece moves behind the gate; NPCs and objects stay where they were, as they may open it.
      const h = c.hosts[k]!;
      const behind = { landmarks: h.landmarks, npcs: [] as string[], objects: [] as string[] };
      c.hosts[k] = { landmarks: [], npcs: h.npcs, objects: h.objects };
      leaf.hosts.push(behind);
      break;
    }
  }
  // Ability-gated side branches: the first edge into a side subtree.
  for (const e of edges) {
    if (e.kind !== "open") continue;
    const a = cells[e.a]!, c = cells[e.b]!;
    if (!a.main || c.main) continue;
    // Only abilities held on entry: a side gate must never depend on what lies behind it.
    const abil = plan.abilities;
    const options = ["double_jump", "dash", "wall_jump"].filter((x) => abil.includes(x) && (x !== "wall_jump" || c.j !== a.j) && (x === "wall_jump" || c.j === a.j) && (x !== "dash" || a.j === F - 1));
    if (options.length && rng.chance(0.7)) { e.kind = "ability"; e.ability = rng.pick(options); }
  }
  // Loops: extra adjacencies between cells far apart along the tree become shortcuts.
  const has = (x: number, y: number) => edges.some((e) => (e.a === x && e.b === y) || (e.a === y && e.b === x));
  const loops = Math.max(1, Math.round(C * F / 5));
  let made = 0;
  for (const c of rng.shuffle([...cells])) {
    if (made >= loops) break;
    for (const n of nbrs(c)) {
      if (has(c.id, n.id) || n.j !== c.j) continue;
      if (Math.abs(depth.get(c.id)! - depth.get(n.id)!) < 3) continue;
      const [near, far] = depth.get(c.id)! < depth.get(n.id)! ? [c, n] : [n, c];
      edges.push({ a: far.id, b: near.id, kind: "shortcut", gate: { kind: "flag", ref: `${region.id}_short_${made}`, n: 1 } });
      made++;
      break;
    }
  }

  /* -------------------------------------------------------- geometry */
  const box = (c: Cell) => ({ x0: c.i * CW + 1, x1: (c.i + 1) * CW - 1, top: c.j * CH + 1, floor: (c.j + 1) * CH });
  for (const c of cells) { const r = box(c); b.fill(r.x0, r.top, r.x1 - r.x0, r.floor - r.top, Tile.Empty, 0); }
  const keepClear: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const sideOpen = (cell: Cell, d: number) => edges.some((e) => (e.a === cell.id || e.b === cell.id) && cells[e.a === cell.id ? e.b : e.a]!.j === cell.j && cells[e.a === cell.id ? e.b : e.a]!.i === cell.i + d) || (cell === entry && (cell.i === 0 ? -1 : 1) === d) || (cell === goal && (goal.i === 0 ? -1 : goal.i === C - 1 ? 1 : 0) === d);
  const shuts = (spec.meta.gen ?? 1) >= GEN_SHUT_ROOMS;
  for (const e of edges) carveEdge(kit, cells[e.a]!, cells[e.b]!, e, box, keepClear, spec, sideOpen);
  // Some open neighbours merge into wide halls: the shared wall becomes a
  // lintel, so chamber sizes vary.
  for (const e of edges) {
    const a = cells[e.a]!, c = cells[e.b]!;
    if (e.kind !== "open" || a.j !== c.j || !rng.chance(0.35)) continue;
    if (shuts && [a, c].some((x) => x.beats.some((m) => FIGHTS.has(m.beat.beat)))) continue;
    const l = a.i < c.i ? box(a) : box(c);
    b.fill(l.x1, l.top + 2, 2, l.floor - l.top - 2, Tile.Empty, 0);
  }

  // Entry and exits.
  const eb = box(entry);
  const entrySide = entry.i === 0 ? "L" : "R";
  const ax = entrySide === "L" ? eb.x0 + 2.5 : eb.x1 - 2.5;
  if (region.id === spec.start || !plan.from) b.anchor("start", ax, eb.floor);
  if (plan.from) b.anchor(`from:${plan.from}`, ax, eb.floor);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, ax, eb.floor);
  kit.safe.push({ x: ax, y: eb.floor, r: 9 });
  keepClear.push({ x0: entrySide === "L" ? eb.x0 - 1 : eb.x1 - 7, x1: entrySide === "L" ? eb.x0 + 7 : eb.x1 + 1, y0: eb.floor - 6, y1: eb.floor });
  for (const e of plan.exits.filter((e) => e.back)) {
    const wx = entrySide === "L" ? 0 : W - 1;
    b.fill(entrySide === "L" ? 0 : eb.x1, eb.floor - 4, 1 + (entrySide === "L" ? eb.x0 - 1 : 0), 4, Tile.Empty, 0);
    b.exit(e.to, { x: wx, y: eb.floor - 4, w: 1, h: 4 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, entrySide === "L" ? eb.x0 + 0.5 : eb.x1 - 0.5, eb.floor);
  }
  const gb = box(goal);
  const forward = plan.exits.filter((e) => !e.back);
  // The way on leaves through the outer wall nearest the goal cell (or the roof).
  const goalSide: "L" | "R" | "T" = goal.i === 0 ? "L" : goal.i === C - 1 ? "R" : "T";
  const ownGates = (spec.meta.gen ?? 1) >= GEN_OWN_GATES;
  const jEnd = kit.jumper(abilitiesAt(spec, plan, beats.length));
  forward.forEach((e, k) => {
    let rect: { x: number; y: number; w: number; h: number };
    let anchor: { x: number; y: number };
    // One outer doorway per goal cell: further exits leave through their own roof shafts, so no two
    // exits share a rect (the sim takes the first exit whose rect holds the player).
    const exitSide = goalSide !== "T" && k > 0 ? "T" : goalSide;
    if (exitSide === "T") {
      const want = gb.x0 + 4 + (goalSide === "T" ? k : k - 1) * 5;
      const hx = (spec.meta.gen ?? 1) >= GEN_OWN_SHAFT ? ownShaft(kit, gb, want) : want;
      b.fill(hx, 0, 3, gb.top, Tile.Empty, 0);
      for (let y = 0; y < gb.floor; y++) b.set(hx + 1, y, Tile.Ladder);
      rect = { x: hx, y: 0, w: 3, h: 1 };
      anchor = { x: hx + 1.5, y: gb.floor };
      keepClear.push({ x0: hx - 2, x1: hx + 5, y0: ownGates ? 0 : gb.top, y1: gb.floor });
    } else {
      const ey = gb.floor - 4 - k * 0;
      const wx = goalSide === "L" ? 0 : W - 1;
      b.fill(goalSide === "L" ? 0 : gb.x1, ey, goalSide === "L" ? gb.x0 : W - gb.x1, 4, Tile.Empty, 0);
      rect = { x: wx, y: ey, w: 1, h: 4 };
      anchor = { x: goalSide === "L" ? gb.x0 + 0.5 : gb.x1 - 0.5, y: gb.floor };
      keepClear.push({ x0: goalSide === "L" ? gb.x0 - 1 : gb.x1 - 8, x1: goalSide === "L" ? gb.x0 + 8 : gb.x1 + 1, y0: gb.floor - 8, y1: gb.floor });
    }
    const g = gateSpec(e.gate);
    // A roof exit that is not the first carries its own gate (exitGateFor), so it needs a door only for a key.
    const needDoor = exitSide !== "T" || (!ownGates && (goalSide === "T" || g?.kind === "key"));
    const passed = placedDoors.some((p) => sameGate(p, g));
    const own = g ? exitDoors.find((d) => sameGate(d.gate, g)) : undefined;
    if (g && own && !placedDoors.some((p) => sameGate(p, g))) {
      // The spec's own door for this gate stands at this exit: across the top of a roof exit's shaft (a hatch
      // under the exit, so it blocks the climb and not the floor), else in the outer doorway.
      if (exitSide === "T") b.spawn("object", own.doorRef, rect.x + 1.5, rect.y + 2, { props: { w: 3, h: 1, gate: { ...g } } });
      else kit.door(goalSide === "L" ? gb.x0 - 0.5 : gb.x1 + 0.5, gb.floor, g, {}, own.doorRef);
      placedDoors.push(g);
    } else if (g && needDoor && !placedDoors.some((p) => sameGate(p, g))) {
      if (g.kind === "ability" && exitSide !== "T" && raisedSill(kit, g.ref, jEnd, goalSide === "L" ? gb.x0 : gb.x1 - 1, gb.floor)) { /* sill built */ }
      else if (exitSide !== "T") kit.door(goalSide === "L" ? gb.x0 - 0.5 : gb.x1 + 0.5, gb.floor, g);
      else kit.door(anchor.x - 2.5, gb.floor, g);
      placedDoors.push(g);
    }
    b.exit(e.to, rect, ownGates && exitSide === "T" && !passed && !own ? g : exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, anchor.x, anchor.y);
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, (gb.x0 + gb.x1) / 2, gb.floor);
  if (!forward.length) b.anchor("goal", (gb.x0 + gb.x1) / 2, gb.floor);

  const hollows = new Map<number, Hollow>();
  const hides = (spec.meta.gen ?? 1) >= GEN_SECRET_HOLLOW;
  if (hides) for (const c of cells) for (const m of c.beats) {
    if (m.beat.beat !== "secret") continue;
    const rooms = cells.filter((x) => x !== c && !x.beats.some((y) => FIGHTS.has(y.beat.beat)) && !lateLeaves.some((l) => l.leaf === x));
    for (const x of [c, ...rooms.sort((p, q) => Math.abs(p.order - c.order) - Math.abs(q.order - c.order) || p.id - q.id)]) {
      const sides = ([-1, 1] as const).filter((d) => !sideOpen(x, d) && hollowFits(kit, box(x), d));
      if (!sides.length) continue;
      hollows.set(m.index, carveHollow(kit, box(x), rng.pick(sides), keepClear));
      break;
    }
  }

  /* ----------------------------------------------------------- interiors */
  for (const c of [...path, ...side]) {
    const r = box(c);
    const j = kit.jumper(abilitiesAt(spec, plan, beatIndexAt(c, beats.length, path.length)));
    furnish(kit, c, r, keepClear, j.H);
    {
      // A coin on each upper platform: a hint that the high line is worth it.
      const pts: { x: number; y: number }[] = [];
      for (let y = r.top + 2; y < r.floor - 1; y++) for (let x = r.x0; x < r.x1; x++) if (b.get(x, y) === Tile.OneWay && b.get(x - 1, y) !== Tile.OneWay) pts.push({ x: x + 1.5, y });
      kit.trail(pts);
    }
    const gapW = Math.max(1, Math.min(3, maxGapAt(j, 0) - 2));
    c.beats.forEach((m, k) => fillBeat(kit, c, m.beat, m.index, c.hosts[k] ?? { landmarks: [], npcs: [], objects: [] }, r, k, c.beats.length, gapW, hides ? hollows.get(m.index) ?? "none" : undefined));
    for (let k = c.beats.length; k < c.hosts.length; k++) placeHostsIn(kit, c.hosts[k]!, r, k);
    if (c.extras.includes("key") && c.nookItem) { const p = ownSpot(kit, r, rng.pick([r.x0 + 3.5, r.x1 - 3.5])); kit.chest(p.x, p.y, c.nookItem); }
    if (c.extras.includes("flag") && c.nookFlag) { const p = ownSpot(kit, r, (r.x0 + r.x1) / 2); kit.object("switch", p.x, p.y, { flag: c.nookFlag }); }
    if (!c.beats.length && !c.extras.length && c !== entry) {
      // Unassigned rooms still hold something: a guard or a little loot.
      if (kit.content.enemies.length && rng.chance(0.6)) kit.enemies(Math.max(1, kit.content.count(1.5)), r.x0 + 2, r.x1 - 2, { y0: r.top + 1, y1: r.floor + 1 });
      else { const it = kit.content.secretItem(); if (it) b.spawn("pickup", it, (r.x0 + r.x1) / 2, r.floor); }
    }
    kit.zone({ x0: r.x0, x1: r.x1, y0: r.top, y1: r.floor, beat: c.beats[0]?.beat.beat ?? "room", mood: c.beats.some((m) => ["rest", "npc", "shop", "intro"].includes(m.beat.beat)) ? "calm" : "tense" });
  }
  if (shuts) shutRooms(kit, cells, edges, goal, box);
  // Route: the main path, cell by cell along the floors.
  for (const c of path) { const r = box(c); b.waypoint((r.x0 + r.x1) / 2, r.floor); }
  fixShortcutLevers(kit, edges);
  decorateSide(kit);
  return b.finish();
}

function isAbilityTreasure(spec: LayoutCtx["spec"], beat: BeatRef): boolean {
  const it = spec.items.find((i) => i.id === beat.ref);
  return !!it && (it.kind === "ability" || it.kind === "key");
}

/** The beat index whose abilities apply in a cell: proportional to its place on the path. */
function beatIndexAt(c: Cell, nBeats: number, pathLen: number): number {
  const first = c.beats[0]?.index;
  if (first !== undefined) return first;
  return Math.floor((Math.floor(c.order) / Math.max(1, pathLen)) * nBeats);
}

type Box = { x0: number; x1: number; top: number; floor: number };

function carveEdge(kit: SideKit, a: Cell, c: Cell, e: Edge, box: (c: Cell) => Box, keep: { x0: number; x1: number; y0: number; y1: number }[], spec: LayoutCtx["spec"], sideOpen: (cell: Cell, d: number) => boolean) {
  const b = kit.b;
  const ra = box(a), rc = box(c);
  if (a.j === c.j) {
    // Doorway through the shared wall at floor level.
    const [l, r] = a.i < c.i ? [ra, rc] : [rc, ra];
    const wx = l.x1; // two wall columns: l.x1 and r.x0 - 1
    const fl = l.floor;
    b.fill(wx, fl - 3, 2, 3, Tile.Empty, 0);
    keep.push({ x0: wx - 3, x1: wx + 5, y0: fl - 5, y1: fl });
    if (e.kind === "door" || e.kind === "shortcut") {
      const d = kit.door(wx + 0.5, fl, e.gate, {}, e.doorRef);
      if (e.kind === "shortcut" && e.gate) {
        // The lever goes on the far (later) side, so the door opens on the way back;
        // fixShortcutLevers moves it if that side is not the one reached first.
        const far = cells(a, c).far;
        const fr = box(far);
        const sx = fr.x0 > wx ? wx + 4 : wx - 3;
        const sw = kit.object("switch", sx + 0.5, fr.floor, { flag: e.gate.ref });
        e.doorUid = d.uid; e.switchUid = sw.uid; e.wx = wx; e.fl = fl;
      }
    } else if (e.kind === "ability" && e.ability) {
      const toward = c.i > a.i ? 1 : -1;
      abilityDoorway(kit, e.ability, a, c, wx, fl, toward, spec);
    }
  } else {
    // Ladder through the slab; a closet with a door when gated, a bare shaft for wall jump.
    const [up, down] = a.j < c.j ? [ra, rc] : [rc, ra];
    const shaft = e.kind === "ability" && e.ability === "wall_jump";
    const door = e.kind === "door" || e.kind === "shortcut";
    const lower = a.j > c.j ? a : c, upper = a.j > c.j ? c : a;
    // A door closet hugs a side wall with no doorway, in the lower cell or else the upper one.
    let host = down, hostCell = lower, dir = -1;
    if (door) {
      const opts: [Box, Cell, number][] = [[down, lower, -1], [down, lower, 1], [up, upper, -1], [up, upper, 1]];
      const ok = opts.find(([, cell, d]) => !sideOpen(cell, d));
      if (ok) [host, hostCell, dir] = ok;
    }
    void hostCell;
    const hx = door ? (dir < 0 ? host.x0 + 1 : host.x1 - 2) : Math.floor((up.x0 + up.x1) / 2) + kit.rng.int(-4, 4);
    b.fill(hx - 1, up.floor, 3, down.top - up.floor, Tile.Empty, 0);
    e.hx = hx;
    if (!shaft) for (let y = up.floor; y < down.floor; y++) b.set(hx, y, Tile.Ladder);
    keep.push({ x0: hx - 4, x1: hx + 5, y0: up.top, y1: down.floor });
    if (shaft) {
      // A free-standing chimney in the lower cell, open at the bottom on both sides.
      b.fill(hx - 2, down.top, 1, down.floor - 3 - down.top, Tile.Solid);
      b.fill(hx + 2, down.top, 1, down.floor - 3 - down.top, Tile.Solid);
    } else if (door) {
      const px = hx - 2 * dir;
      b.fill(px, host.top, 1, host.floor - 3 - host.top, Tile.Solid);
      kit.door(px + 0.5, host.floor, e.gate, {}, e.doorRef);
      kit.reserved.push({ x0: dir < 0 ? host.x0 : px, x1: dir < 0 ? px + 1 : host.x1, y0: host.top, y1: host.floor });
    }
  }
}

function cells(a: Cell, c: Cell): { near: Cell; far: Cell } {
  return a.order > c.order ? { near: c, far: a } : { near: a, far: c };
}

/** Gate a doorway so only one ability gets through: a high sill, or a spike pit before it. */
function abilityDoorway(kit: SideKit, ability: string, a: Cell, c: Cell, wx: number, fl: number, toward: number, spec: LayoutCtx["spec"]) {
  const b = kit.b;
  const abil = kit.plan.abilities.includes(ability) ? kit.plan.abilities : [...kit.plan.abilities, ability];
  const full = fullJumper(spec.player, abil.filter((x) => x !== ability));
  const j = kit.jumper(abil);
  if (ability === "double_jump") {
    const rise = maxRise(full, 1) + 1;
    if (!canJump(j, 1, rise) || rise > CH - 6) return;
    // Raise both wall columns into a sill; the doorway sits on top of it.
    b.fill(wx, fl - 4 - rise, 2, 4, Tile.Empty, 0);
    b.fill(wx, fl - rise, 2, rise, Tile.Solid);
    // The far side gets a ladder down so the way back is easy.
    const lx = toward > 0 ? wx + 2 : wx - 1;
    for (let y = fl - rise; y < fl; y++) b.set(lx, y, Tile.Ladder);
  } else if (ability === "dash") {
    const need = maxGapAt(full, 0) + 2;
    // A real pit only fits on the bottom floor, above the area's footing.
    if (!canJump(j, need, 0) || fl + 3 >= kit.H) return;
    // A tall doorway so a dash at the top of the jump fits through.
    b.fill(wx, fl - 6, 2, 6, Tile.Empty, 0);
    const start = toward > 0 ? wx - (need - 1) : wx + 2;
    for (let x = start; x < start + need - 1; x++) {
      for (let y = fl; y < fl + 3 && y < kit.H; y++) b.set(x, y, Tile.Empty);
      b.set(x, fl + 2, Tile.Hazard);
    }
  }
  void a; void c;
}

/** Ability gate on the exit doorway: a sill only double jump clears. */
function raisedSill(kit: SideKit, ability: string, j: ReturnType<SideKit["jumper"]>, wx: number, fl: number): boolean {
  if (ability !== "double_jump" || !j.has(ability)) return false;
  const full = fullJumper(kit.spec.player, j.abilities.filter((x) => x !== ability));
  const rise = maxRise(full, 1) + 1;
  if (!canJump(j, 1, rise)) return false;
  kit.b.fill(wx, fl - rise, 1, rise, Tile.Solid);
  return true;
}

interface Hollow {
  x: number;
  y: number;
}

const FIGHTS = new Set(["boss", "miniboss", "waves", "ambush", "combat_room"]);

function shutRooms(kit: SideKit, all: Cell[], edges: Edge[], goal: Cell, box: (c: Cell) => Box) {
  const b = kit.b;
  const doorway = (room: string, x: number, floor: number) => {
    if (b.spawns.some((s) => s.props?.h === 3 && Math.abs(s.x - x) < 2 && s.y === floor)) return;
    for (let y = floor - 3; y < floor; y++) if (b.get(Math.floor(x), y) !== Tile.Empty) return;
    kit.door(x, floor, undefined, { room });
  };
  const hatch = (room: string, x: number, row: number) => {
    if (b.spawns.some((s) => s.props?.w === 3 && s.props.h === 1 && Math.abs(s.x - x) < 3 && Math.abs(s.y - row - 1) < 2)) return;
    kit.object("door", x, row + 1, { w: 3, h: 1 }, { room });
  };
  for (const c of all) {
    const r = box(c);
    const room = b.rooms.find((m) => m.seal && m.rect.x === r.x0 && m.rect.y === r.top)?.id;
    if (!room) continue;
    for (const e of edges) {
      if (e.a !== c.id && e.b !== c.id) continue;
      const o = all[e.a === c.id ? e.b : e.a]!;
      if (o.j === c.j) doorway(room, o.i < c.i ? r.x0 - 0.5 : r.x1 + 0.5, r.floor);
      else hatch(room, e.hx! + 0.5, o.j > c.j ? r.floor : r.top - 1);
    }
    if (c !== goal) continue;
    for (const x of b.exits.filter((x) => kit.plan.exits.some((p) => !p.back && p.to === x.toArea))) {
      if (x.rect.y === 0 && x.rect.h === 1) hatch(room, x.rect.x + 1.5, r.top - 1);
      else doorway(room, x.rect.x === 0 ? r.x0 - 0.5 : r.x1 + 0.5, r.floor);
    }
  }
}

function ownShaft(kit: SideKit, r: Box, want: number): number {
  const b = kit.b;
  const fits = (hx: number) => {
    for (let x = hx - 1; x <= hx + 3; x++) if (b.get(x, r.floor) !== Tile.Solid || b.get(x, r.top - 1) !== Tile.Solid || kit.reserved.some((k) => x >= k.x0 && x < k.x1 && r.floor > k.y0 && r.top < k.y1)) return false;
    return true;
  };
  for (let d = 0; d < r.x1 - r.x0; d++) for (const hx of [want + d, want - d]) if (hx > r.x0 + 1 && hx + 4 < r.x1 && fits(hx)) return hx;
  return want;
}

const HOLLOW = { deep: 1, face: 1, gap: 2, step: 2 };
const HOLLOW_W = HOLLOW.deep + HOLLOW.face + HOLLOW.gap + HOLLOW.step;

function hollowFits(kit: SideKit, r: Box, dir: -1 | 1): boolean {
  const b = kit.b;
  for (let k = 0; k <= HOLLOW_W; k++) {
    const x = dir < 0 ? r.x0 + k : r.x1 - 1 - k;
    if (b.get(x, r.floor) !== Tile.Solid || b.get(x, r.top - 1) !== Tile.Solid) return false;
    for (let y = r.top; y < r.floor; y++) if (b.get(x, y) !== Tile.Empty) return false;
  }
  return true;
}

function carveHollow(kit: SideKit, r: Box, dir: -1 | 1, keep: { x0: number; x1: number; y0: number; y1: number }[]): Hollow {
  const b = kit.b;
  const col = (k: number) => (dir < 0 ? r.x0 + k : r.x1 - 1 - k);
  const face = HOLLOW.deep;
  for (let k = 0; k <= face; k++) b.fill(col(k), r.top, 1, r.floor - 2 - r.top, Tile.Solid);
  b.fill(col(face), r.floor - 2, 1, 2, Tile.Breakable);
  for (let k = face + 1 + HOLLOW.gap; k < HOLLOW_W; k++) b.set(col(k), r.floor - 1, Tile.Solid);
  keep.push({ x0: Math.min(col(0), col(HOLLOW_W)), x1: Math.max(col(0), col(HOLLOW_W)) + 1, y0: r.top, y1: r.floor });
  kit.reserved.push({ x0: Math.min(col(0), col(HOLLOW_W - 1)), x1: Math.max(col(0), col(HOLLOW_W - 1)) + 1, y0: r.top, y1: r.floor });
  const at = { x: (col(0) + col(face - 1) + 1) / 2, y: r.floor };
  kit.safe.push({ ...at, r: face + 1 + HOLLOW.gap });
  return at;
}

/** Interior structure: a few ledges and blocks that never crowd doorways or ladders. */
function furnish(kit: SideKit, c: Cell, r: Box, keep: { x0: number; x1: number; y0: number; y1: number }[], jumpH: number) {
  const b = kit.b;
  const rng = kit.rng;
  const blocked = (x0: number, x1: number, y: number) => keep.some((k) => x1 > k.x0 && x0 < k.x1 && y >= k.y0 - 1 && y <= k.y1);
  const rise = Math.max(1, Math.min(2, Math.floor(jumpH * 0.8)));
  const n = rng.int(1, 2);
  for (let k = 0; k < n; k++) {
    const w = rng.int(3, 5);
    const x = rng.int(r.x0 + 2, r.x1 - w - 2);
    const y = r.floor - rise;
    if (blocked(x - 1, x + w + 1, y)) continue;
    b.fill(x, y, w, 1, Tile.OneWay);
    // A second tier stepping off the first.
    const x2 = rng.chance(0.5) ? x + w - 1 : x - w + 1;
    const y2 = y - rise;
    if (y2 > r.top + 3 && x2 > r.x0 + 1 && x2 + w < r.x1 - 1 && !blocked(x2 - 1, x2 + w + 1, y2) && rng.chance(0.6)) b.fill(x2, y2, w, 1, Tile.OneWay);
  }
  // One architectural feature per chamber so no two rooms read the same.
  const f0 = rng.int(0, 3);
  for (const feature of [f0]) {
  if (feature === 0) {
    // A terrace: a raised shelf against one wall, one step up, with a ledge over it.
    const w = rng.int(5, 7);
    const left = rng.chance(0.5);
    const x = left ? r.x0 + 1 : r.x1 - 1 - w;
    if (!blocked(x - 1, x + w + 1, r.floor - 1)) {
      b.fill(x, r.floor - Math.min(rise, 1), w, Math.min(rise, 1), Tile.Solid);
      const ly = r.floor - 1 - rise;
      if (ly > r.top + 3 && !blocked(x, x + w, ly)) b.fill(x + 1, ly, w - 2, 1, Tile.OneWay);
    }
  } else if (feature === 1) {
    // Hanging pillars from the ceiling, leaving head room to walk under.
    for (let k = 0; k < 2; k++) {
      const x = rng.int(r.x0 + 3, r.x1 - 4);
      if (!blocked(x - 1, x + 2, r.floor - 4)) b.fill(x, r.top, 2, Math.max(1, r.floor - 4 - r.top), Tile.Solid);
    }
  } else if (feature === 2) {
    // A long bridge across the middle of the room.
    const x = r.x0 + 4, w = r.x1 - r.x0 - 8;
    const y = r.floor - 2 * rise;
    if (y > r.top + 3 && !blocked(x, x + w, y)) {
      b.fill(x, y, w, 1, Tile.OneWay);
      // Steps up to it at both ends.
      if (!blocked(x - 1, x + 2, r.floor - rise)) b.fill(x - 1, r.floor - rise, 3, 1, Tile.OneWay);
      if (!blocked(x + w - 2, x + w + 1, r.floor - rise)) b.fill(x + w - 2, r.floor - rise, 3, 1, Tile.OneWay);
    }
  } else {
    // A low block or two to vault.
    const x = rng.int(r.x0 + 3, r.x1 - 6);
    if (!blocked(x - 1, x + 4, r.floor - 1)) b.fill(x, r.floor - 1, 3, 1, Tile.Solid);
  }
  }
  void c;
}

function placeHostsIn(kit: SideKit, hosts: HostSet, r: Box, k: number) {
  const cx = (r.x0 + r.x1) / 2 + (k % 2 ? 5 : -5);
  placeHosts(kit.b, kit.spec, hosts, hosts.landmarks.length ? { x: cx, y: r.floor } : ownSpot(kit, r, cx), (i) => ownSpot(kit, r, Math.max(r.x0 + 1.5, Math.min(r.x1 - 1.5, cx + (i % 2 ? -3 : 3) * Math.ceil(i / 2)))), (id, x, y) => landmarkSetPiece(kit, id, x, y));
}

/** What a beat puts in its chamber. Several beats in one chamber spread across it. */
function fillBeat(kit: SideKit, c: Cell, beat: BeatRef, index: number, hosts: HostSet, r: Box, k: number, n: number, gapW: number, hollow?: Hollow | "none") {
  const b = kit.b;
  const content = kit.content;
  const slotX = r.x0 + ((k + 0.5) * (r.x1 - r.x0)) / n;
  const room = `${beat.beat}_${index}`;
  const yb = { y0: r.top + 1, y1: r.floor + 1 };
  switch (beat.beat) {
    case "rest": { const p = ownSpot(kit, r, slotX); kit.checkpoint(p.x, p.y); break; }
    case "treasure": case "choice": { const p = ownSpot(kit, r, slotX); kit.chest(p.x, p.y, content.treasureItem(beat)); break; }
    case "secret": {
      if (hollow) {
        const item = content.secretItem();
        const at = hollow === "none" ? ownSpot(kit, r, slotX) : hollow;
        if (item && hollow !== "none") b.spawn("pickup", item, at.x, at.y);
        else kit.object("breakable", at.x, at.y, item ? { item } : undefined);
        b.anchor(`secret:${index}`, at.x, at.y);
        break;
      }
      // A hollow in the chamber's back wall behind a breakable face.
      const left = c.i === 0 ? false : kit.rng.chance(0.5);
      const fx = left ? r.x0 : r.x1 - 1;
      const item = content.secretItem();
      b.set(fx, r.floor - 1, Tile.Breakable);
      b.set(fx, r.floor - 2, Tile.Breakable);
      if (item) b.spawn("pickup", item, slotX, r.floor - 3.5 > r.top ? r.floor : r.floor);
      b.anchor(`secret:${index}`, slotX, r.floor);
      break;
    }
    case "boss": case "miniboss": {
      b.room(room, { x: r.x0, y: r.top, w: r.x1 - r.x0, h: r.floor - r.top }, beat.beat, true, true);
      const bossId = kit.plan.region.boss;
      if (beat.beat === "boss" && bossId) { b.spawn("boss", bossId, slotX, r.floor, { room }); b.anchor("boss", slotX, r.floor); }
      else { const e = content.toughest(); if (e) { const s = kit.placeEnemy(e, r.x0 + 2, r.x1 - 2, [], { room, ...yb }); if (s) b.anchor(beat.beat === "boss" ? "boss" : "miniboss", s.x, r.floor); } }
      break;
    }
    case "waves": {
      b.room(room, { x: r.x0, y: r.top, w: r.x1 - r.x0, h: r.floor - r.top }, "waves", true, true);
      const w = kit.plan.region.waves ?? { count: 3, seconds: 30 };
      for (let i = 1; i <= Math.min(12, w.count); i++) {
        const list = kit.enemies(Math.min(6, 1 + content.count(1.5) + Math.floor(i / 3)), r.x0 + 1, r.x1 - 1, { dormant: true, room, ...yb });
        for (const s of list) s.uid = `w${i}_${s.uid}`;
      }
      b.anchor("waves", (r.x0 + r.x1) / 2, r.floor);
      b.anchor("wave_spawn:0", r.x0 + 1.5, r.floor);
      b.anchor("wave_spawn:1", r.x1 - 1.5, r.floor);
      break;
    }
    case "gauntlet": case "ambush": case "combat_room":
      if (beat.beat !== "gauntlet") b.room(room, { x: r.x0, y: r.top, w: r.x1 - r.x0, h: r.floor - r.top }, beat.beat, true, true);
      kit.enemies(Math.max(2, content.count(3)), r.x0 + 2, r.x1 - 2, { dormant: beat.beat === "ambush", room: beat.beat === "gauntlet" ? undefined : room, ...yb });
      break;
    case "hazards":
    {
      // Spikes only where solid floor runs at least three tiles either side, so they never hug a hole or ladder.
      const x0 = Math.floor(slotX) - 1;
      let sound = true;
      for (let x = x0 - 3; x < x0 + gapW + 3; x++) {
        if (b.get(x, r.floor) !== Tile.Solid) sound = false;
        // Full jump headroom over the strip.
        for (let y = r.floor - 6; y < r.floor; y++) if (b.get(x, y) === Tile.Solid || b.get(x, y) === Tile.Ladder) sound = false;
      }
      if (sound) for (let x = x0; x < x0 + gapW; x++) b.set(x, r.floor, Tile.Hazard);
    }
      break;
    case "platforming": case "vertical": case "moving_platforms": case "maze":
      kit.enemies(content.count(1), r.x0 + 2, r.x1 - 2, { pick: (e) => e.flying, ...yb });
      break;
    case "teach": case "intro": case "npc": case "shop": case "landmark": case "key_door": case "puzzle": default: {
      const hint = beat.beat === "teach" ? content.hint(beat.ref) : undefined;
      if (hint) { const p = ownSpot(kit, r, slotX - 2); kit.sign(p.x, p.y, hint); }
      break;
    }
  }
  if (hosts.landmarks.length || hosts.npcs.length || hosts.objects.length) {
    placeHosts(b, kit.spec, hosts, hosts.landmarks.length ? { x: slotX, y: r.floor } : ownSpot(kit, r, slotX), (i) => ownSpot(kit, r, Math.max(r.x0 + 1.5, Math.min(r.x1 - 1.5, slotX + (i % 2 ? -3 : 3) * Math.ceil(i / 2)))), (id, x, y) => landmarkSetPiece(kit, id, x, y));
    if (hosts.npcs.length) kit.safe.push({ x: slotX, y: r.floor, r: 6 });
  }
}
