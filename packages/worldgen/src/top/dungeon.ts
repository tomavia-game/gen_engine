/**
 * top_dungeon: a room graph on a grid. A self-avoiding walk gives the main
 * path (entrance to boss); side rooms hang off it for keys, treasure and
 * secrets. Rooms take varied shapes and interiors. Doors: combat rooms seal
 * (their doors belong to the room), key doors take the key placed in a side
 * room (or an earlier room) before them, puzzle rooms open their way out by a
 * switch or plate inside, and the boss room is last, doubled in size.
 */
import { Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { opensSecrets } from "../breaking";
import { SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { exitGateFor } from "../side/linear";
import { ownStairs, stairsColumn } from "./ways";
import { decorateTop, landmarkTop } from "./decor";
import { TopKit, type Rect } from "./kit";
import { alcoves, carveRoom, centre, fillPockets, furnishPurpose, type Purpose, type Shape } from "./rooms";
import { roomBeat, terrainFirst } from "./beats";

const CW = 18;
const CH = 14;

interface Cell {
  i: number;
  j: number;
  id: number;
  room?: Room;
}
export interface Room {
  id: string;
  rect: Rect;
  cells: Cell[];
  beats: { beat: BeatRef; index: number; hosts: HostSet }[];
  main: boolean;
  order: number;
  seal: boolean;
  nook?: { item?: string; flag?: string };
}
export interface Link { a: Room; b: Room; gate?: GateSpec; doorRef?: string; secret?: boolean }

const SEALED = new Set(["combat_room", "boss", "miniboss", "ambush", "waves"]);

export function buildTopDungeon(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const mul = SIZE_MUL[region.size];
  const gx = Math.max(3, Math.min(6, Math.round(5 * mul))), gy = Math.max(3, Math.min(6, Math.round(4 * mul)));
  const W = gx * CW + 1, H = gy * CH + 1;
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new TopKit(b, spec, plan, rng.fork("kit"));
  const hostPlan = planHosts(spec, kit.content, "top");

  const cells: Cell[] = [];
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) cells.push({ i, j, id: cells.length });
  const at = (i: number, j: number) => (i >= 0 && j >= 0 && i < gx && j < gy ? cells[j * gx + i] : undefined);
  const nbrs = (c: Cell) => [at(c.i + 1, c.j), at(c.i - 1, c.j), at(c.i, c.j + 1), at(c.i, c.j - 1)].filter((x): x is Cell => !!x);

  /* --------------------------------------------------------------- path */
  const beats = region.beats.map((beat, index) => ({ beat, index })).filter((x) => x.beat.beat !== "exit");
  const offPath = (bt: BeatRef) => (bt.beat === "secret" || (bt.beat === "treasure" && !isKeyOrAbility(spec, bt.ref)));
  const mainBeats = beats.filter((x) => !offPath(x.beat));
  const want = Math.min(Math.max(3, mainBeats.length), Math.floor(gx * gy * 0.6));
  let path: Cell[] = [];
  for (let attempt = 0; attempt < 30 && path.length < want; attempt++) {
    const r = rng.fork("walk", attempt);
    const start = at(r.int(0, gx - 1), gy - 1)!;
    const p = [start];
    const seen = new Set([start.id]);
    while (p.length < want) {
      const cur = p[p.length - 1]!;
      const free = nbrs(cur).filter((n) => !seen.has(n.id) && nbrs(n).some((m) => !seen.has(m.id) || m === cur));
      if (!free.length) break;
      // Prefer moving up and sideways so the dungeon reads as a descent into depth.
      const n = r.weighted(free, (x) => (x.j < cur.j ? 2 : x.j === cur.j ? 2 : 0.6));
      p.push(n);
      seen.add(n.id);
    }
    if (p.length > path.length) path = p;
  }
  const rooms: Room[] = [];
  const links: Link[] = [];
  const mkRoom = (cs: Cell[], main: boolean, order: number): Room => {
    const i0 = Math.min(...cs.map((c) => c.i)), i1 = Math.max(...cs.map((c) => c.i));
    const j0 = Math.min(...cs.map((c) => c.j)), j1 = Math.max(...cs.map((c) => c.j));
    const big = cs.length > 1;
    const mx = big ? 2 : rng.int(2, 3), my = big ? 2 : rng.int(2, 3);
    const rw = (i1 - i0 + 1) * CW - mx - rng.int(2, big ? 2 : 4);
    const rh = (j1 - j0 + 1) * CH - my - rng.int(2, big ? 2 : 3);
    const room: Room = { id: `r${rooms.length + 1}`, rect: { x: i0 * CW + mx, y: j0 * CH + my, w: Math.max(7, rw), h: Math.max(6, rh) }, cells: cs, beats: [], main, order, seal: false };
    for (const c of cs) c.room = room;
    rooms.push(room);
    return room;
  };
  const mainRooms = path.map((c, k) => mkRoom([c], true, k));
  for (let k = 1; k < mainRooms.length; k++) links.push({ a: mainRooms[k - 1]!, b: mainRooms[k]! });
  // The final room doubles up when a neighbour is free: bosses need space.
  const last = mainRooms[mainRooms.length - 1]!;
  const lastBig = beats.some((x) => x.beat.beat === "boss" || x.beat.beat === "waves");
  if (lastBig) {
    const c = last.cells[0]!;
    const free = nbrs(c).filter((n) => !n.room);
    if (free.length) {
      const n = rng.pick(free);
      rooms.pop();
      c.room = undefined;
      const big = mkRoom([c, n], true, last.order);
      big.id = last.id;
      mainRooms[mainRooms.length - 1] = big;
      links[links.length - 1] = { a: mainRooms[mainRooms.length - 2] ?? big, b: big };
      if (mainRooms.length === 1) links.pop();
    }
  }

  /* -------------------------------------------------------------- beats */
  const sideRooms: Room[] = [];
  const addSide = (host: Room): Room | undefined => {
    const opts = host.cells.flatMap((c) => nbrs(c)).filter((n) => !n.room);
    if (!opts.length) return undefined;
    const r = mkRoom([rng.pick(opts)], false, host.order + 0.5);
    links.push({ a: host, b: r });
    sideRooms.push(r);
    return r;
  };
  mainBeats.forEach((m, k) => {
    const room = mainRooms[Math.min(mainRooms.length - 1, Math.floor((k * mainRooms.length) / Math.max(1, mainBeats.length)))]!;
    room.beats.push({ ...m, hosts: hostPlan.byBeat[m.index]! });
  });
  // Bosses and waves take the last room.
  for (const r of mainRooms) {
    const bi = r.beats.findIndex((x) => x.beat.beat === "boss");
    if (bi >= 0 && r !== mainRooms[mainRooms.length - 1]) { const [m] = r.beats.splice(bi, 1); mainRooms[mainRooms.length - 1]!.beats.push(m!); }
  }
  for (const m of beats.filter((x) => offPath(x.beat))) {
    const pos = Math.min(mainRooms.length - 1, Math.floor((m.index / Math.max(1, region.beats.length)) * mainRooms.length));
    let side: Room | undefined;
    for (let k = pos; k >= 0 && !side; k--) side = addSide(mainRooms[k]!);
    const host = side ?? mainRooms[pos]!;
    host.beats.push({ ...m, hosts: hostPlan.byBeat[m.index]! });
    if (side && m.beat.beat === "secret") links[links.length - 1]!.secret = true;
  }
  for (const e of hostPlan.extras) {
    const room = mainRooms[Math.min(mainRooms.length - 1, Math.max(0, Math.floor((e.before / Math.max(1, region.beats.length)) * mainRooms.length)))]!;
    room.beats.push({ beat: { beat: e.kind === "door" ? "key_door" : e.kind === "npc" ? "npc" : "landmark", ref: e.ref ?? "" }, index: e.before, hosts: e.hosts });
  }

  /* -------------------------------------------------------------- gates */
  const usedKeys = new Set<string>();
  const placedDoors: GateSpec[] = [];
  for (const room of mainRooms) {
    for (const m of room.beats) {
      if (m.beat.beat === "key_door") {
        const into = links.find((l) => l.b === room && l.a.main);
        if (!into) continue;
        const obj = spec.objects.find((o) => o.id === m.beat.ref && o.type === "door");
        let gate: GateSpec, nook: Room["nook"];
        if (obj?.gate && !hostPlan.doorOfBeat.has(m.index)) { gate = { kind: obj.gate.kind, ref: obj.gate.ref, n: obj.gate.n }; into.doorRef = obj.id; }
        else { const dp = keyDoorPlan(ctx, kit.content, hostPlan, m.index, m.beat, usedKeys); gate = dp.gate; into.doorRef = dp.doorRef; nook = dp.nook; }
        into.gate = gate;
        placedDoors.push(gate);
        if (nook) {
          let side: Room | undefined;
          for (let k = room.order - 1; k >= 0 && !side; k--) side = addSide(mainRooms[k]!);
          (side ?? mainRooms[Math.max(0, room.order - 1)]!).nook = nook;
        }
      }
      if (m.beat.beat === "puzzle") {
        const out = links.find((l) => l.a === room && l.b.main);
        if (!out) continue;
        const flag = `${region.id}_seal_${m.index}`;
        out.gate = { kind: "flag", ref: flag, n: 1 };
        room.nook = { flag };
      }
    }
    room.seal = room.beats.some((m) => SEALED.has(m.beat.beat));
  }

  /* ----------------------------------------------------------- geometry */
  const shapes: Shape[] = ["rect", "cut", "round", "cross", "ell"];
  // Room sizes follow purpose: calm rooms and side rooms are small chambers,
  // fights get the full hall.
  const purposeOf = (r: Room): Purpose => {
    const bs = r.beats.map((m) => m.beat.beat);
    if (bs.includes("boss")) return "boss";
    if (bs.some((x) => SEALED.has(x) || x === "gauntlet")) return "combat";
    if (bs.includes("hazards")) return "hazard";
    if (bs.includes("treasure") || bs.includes("choice") || r.nook?.item) return "treasure";
    if (r.order === 0 || bs.some((x) => ["rest", "npc", "shop", "landmark", "intro"].includes(x))) return "calm";
    return "plain";
  };
  for (const r of rooms) {
    const p = purposeOf(r);
    if (r.cells.length === 1 && (p === "treasure" || p === "calm" || !r.main) && r.order !== 0 && r.beats.length <= 1) {
      const w = Math.min(r.rect.w, rng.int(8, 10)), h = Math.min(r.rect.h, rng.int(6, 8));
      r.rect = { x: r.rect.x + Math.floor((r.rect.w - w) / 2), y: r.rect.y + Math.floor((r.rect.h - h) / 2), w, h };
    }
  }
  for (const r of rooms) {
    const shape: Shape = r.cells.length > 1 ? rng.pick(["rect", "cut"] as Shape[]) : r.order === 0 ? "rect" : rng.pick(shapes);
    carveRoom(kit, r.rect, shape);
  }
  for (const l of links) corridorBetween(kit, l, r2r(l));
  for (const r of rooms) {
    const p = purposeOf(r);
    furnishPurpose(kit, r.rect, p);
    if (p !== "boss" && r.rect.w >= 10) alcoves(kit, r.rect);
    const c = centre(r.rect);
    fillPockets(kit, r.rect, c.x, c.y);
  }

  // Arrival in the first room; back exits through its south wall.
  const first = mainRooms[0]!;
  const fc = centre(first.rect);
  const arrive = { x: fc.x + 0.5, y: first.rect.y + first.rect.h - 2 + 0.5 };
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  if (plan.from) b.anchor(`from:${plan.from}`, arrive.x, arrive.y);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, arrive.x, arrive.y);
  kit.safe.push({ x: arrive.x, y: arrive.y, r: 7 });
  const backs = plan.exits.filter((e) => e.back);
  backs.forEach((e, k) => {
    const x = fc.x - 1 + k * 3;
    for (let y = first.rect.y + first.rect.h - 1; y < H; y++) { kit.carve(x, y); kit.carve(x + 1, y); kit.keep.add(y * W + x); kit.keep.add(y * W + x + 1); }
    b.set(x, H - 1, Tile.Empty, 0); b.set(x + 1, H - 1, Tile.Empty, 0);
    b.exit(e.to, { x, y: H - 1, w: 2, h: 1 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, x + 1, H - 2.5);
  });

  // Forward exits: stairs set into the far wall of the last room.
  const lastRoom = mainRooms[mainRooms.length - 1]!;
  const forward = plan.exits.filter((e) => !e.back);
  const stairs: number[] = [];
  forward.forEach((e, k) => {
    const lr = lastRoom.rect;
    const middle = Math.floor(lr.x + lr.w / 2) - 2 + k * 3;
    const x = ownStairs(spec) ? stairsColumn((cx, cy) => b.get(cx, cy) === Tile.Empty, lr, middle, stairs) : middle;
    stairs.push(x);
    const y = lr.y;
    kit.carve(x, y - 1); kit.carve(x + 1, y - 1); kit.carve(x, y); kit.carve(x + 1, y);
    kit.keep.add((y - 1) * W + x); kit.keep.add((y - 1) * W + x + 1);
    const g = gateSpec(e.gate);
    if (g && !placedDoors.some((p) => sameGate(p, g))) { kit.door(x, y, 2, 1, g); placedDoors.push(g); }
    b.exit(e.to, { x, y: y - 1, w: 2, h: 1 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, x + 1, y + 1.5);
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, centre(lastRoom.rect).x + 0.5, lastRoom.rect.y + 1.5);
  if (!forward.length) b.anchor("goal", centre(lastRoom.rect).x + 0.5, centre(lastRoom.rect).y + 0.5);

  /* --------------------------------------------------------- contents */
  for (const r of rooms) {
    const room = r.seal ? r.id : undefined;
    b.room(r.id, r.rect, r.beats[0]?.beat.beat ?? (r.nook ? "key" : "room"), true, r.seal);
    terrainFirst(r.beats).forEach((m, k) => roomBeat(kit, r.rect, m.beat, m.index, m.hosts, k, r.beats.length, room, r.order === 0));
    if (r.nook?.item) {
      const p = kit.freeNear(r.rect.x + r.rect.w - 3, r.rect.y + 2);
      kit.chest(p.x, p.y, r.nook.item);
      if (!r.main) kit.enemies(Math.max(1, kit.content.count(1.5)), r.rect, { room });
    }
    if (r.nook?.flag) {
      const p = kit.freeNear(r.rect.x + 2, r.rect.y + 2);
      if (rng.chance(0.5)) {
        kit.object("switch", p.x, p.y, { flag: r.nook.flag });
      } else {
        // A plate with a block to push onto it. The plate needs a side a block
        // can come in from (two floor cells in a line: the block's and the
        // player's behind it); the block's cell is then checked for a way to
        // the plate when the area is finished (settlePushBlocks).
        const pp = plateSpot(kit, r.rect, p);
        kit.object("pressure_plate", pp.x, pp.y, { flag: r.nook.flag });
        const q = kit.freeNear(centre(r.rect).x + 2, centre(r.rect).y + 1, [pp]);
        kit.object("push_block", q.x, q.y);
      }
    }
    if (!r.beats.length && !r.nook) {
      const it = kit.content.secretItem();
      if (kit.content.enemies.length && rng.chance(0.5)) kit.enemies(Math.max(1, kit.content.count(2)), r.rect);
      else if (it) { const p = kit.freeNear(centre(r.rect).x, centre(r.rect).y); b.spawn("pickup", it, p.x + 0.5, p.y + 0.5); }
    }
    kit.zone({ ...r.rect, beat: r.beats[0]?.beat.beat ?? "room", mood: r.seal ? "tense" : r.beats.some((m) => ["rest", "npc", "shop", "landmark", "intro"].includes(m.beat.beat)) ? "calm" : "tense" });
  }
  // Doors last so they can take the room ids.
  for (const l of links) placeDoors(kit, l, r2r(l));
  for (const r of mainRooms) { const c = centre(r.rect); b.waypoint(c.x + 0.5, c.y + 0.5); }
  decorateTop(kit);
  void landmarkTop;
  return b.finish();
}

/**
 * The cell nearest `p` inside the room that a block can be pushed onto: some
 * side has two clear floor cells in a line, for the block and for the player
 * behind it. Falls back to `p`.
 */
function plateSpot(kit: TopKit, r: Rect, p: { x: number; y: number }): { x: number; y: number } {
  const clear = (x: number, y: number) => kit.isFloor(x, y) && !kit.b.spawns.some((s) => Math.floor(s.x) === x && Math.floor(s.y) === y);
  const fed = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => clear(x + dx!, y + dy!) && clear(x + 2 * dx!, y + 2 * dy!));
  for (let d = 0; d < Math.max(r.w, r.h); d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
        const x = p.x + dx, y = p.y + dy;
        if (x <= r.x || y <= r.y || x >= r.x + r.w - 1 || y >= r.y + r.h - 1) continue;
        if (clear(x, y) && fed(x, y)) return { x, y };
      }
  return p;
}

function isKeyOrAbility(spec: LayoutCtx["spec"], ref: string): boolean {
  const it = spec.items.find((i) => i.id === ref);
  return !!it && (it.kind === "key" || it.kind === "ability");
}

/** Corridor geometry between two rooms: which sides face, and the 2-wide path cells. */
export interface Corr {
  horiz: boolean;
  /** First room (left or top) and second room (right or bottom) of the corridor. */
  first: Room;
  second: Room;
  ax: number; ay: number; bx: number; by: number; mid: number;
}

export function r2r(l: Link): Corr {
  const A = l.a.rect, B = l.b.rect;
  const ac = { x: A.x + A.w / 2, y: A.y + A.h / 2 }, bc = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
  const horiz = Math.abs(bc.x - ac.x) * 0.8 > Math.abs(bc.y - ac.y);
  if (horiz) {
    const [first, second] = ac.x < bc.x ? [l.a, l.b] : [l.b, l.a];
    const L = first.rect, R = second.rect;
    return { horiz, first, second, ax: L.x + L.w - 2, ay: Math.floor(L.y + L.h / 2) - 1, bx: R.x + 1, by: Math.floor(R.y + R.h / 2) - 1, mid: Math.floor((L.x + L.w + R.x) / 2) };
  }
  const [first, second] = ac.y < bc.y ? [l.a, l.b] : [l.b, l.a];
  const T = first.rect, Bo = second.rect;
  return { horiz, first, second, ax: Math.floor(T.x + T.w / 2) - 1, ay: T.y + T.h - 2, bx: Math.floor(Bo.x + Bo.w / 2) - 1, by: Bo.y + 1, mid: Math.floor((T.y + T.h + Bo.y) / 2) };
}

export function corridorBetween(kit: TopKit, l: Link, c: Corr) {
  const keep = (x: number, y: number) => { kit.carve(x, y); kit.keep.add(y * kit.w + x); };
  if (c.horiz) {
    for (let x = c.ax; x <= c.mid; x++) { keep(x, c.ay); keep(x, c.ay + 1); }
    const y0 = Math.min(c.ay, c.by), y1 = Math.max(c.ay, c.by);
    for (let y = y0; y <= y1 + 1; y++) { keep(c.mid, y); keep(c.mid + 1, y); }
    for (let x = c.mid; x <= c.bx; x++) { keep(x, c.by); keep(x, c.by + 1); }
  } else {
    for (let y = c.ay; y <= c.mid; y++) { keep(c.ax, y); keep(c.ax + 1, y); }
    const x0 = Math.min(c.ax, c.bx), x1 = Math.max(c.ax, c.bx);
    for (let x = x0; x <= x1 + 1; x++) { keep(x, c.mid); keep(x, c.mid + 1); }
    for (let y = c.mid; y <= c.by; y++) { keep(c.bx, y); keep(c.bx + 1, y); }
  }
  // Torches at the bend, and a widened landing on long runs.
  const bx = c.horiz ? c.mid : Math.min(c.ax, c.bx), by = c.horiz ? Math.min(c.ay, c.by) : c.mid;
  kit.b.deco("light", bx + (c.horiz ? 2.6 : -0.6), by + (c.horiz ? -0.4 : 2.6), "back", { light: { r: 3.5, color: "#ffb35c" }, scale: 0.8 });
  const long = c.horiz ? c.bx - c.ax : c.by - c.ay;
  if (long > 9 && !l.secret) {
    for (let d = -1; d <= 2; d++) for (let e = -1; e <= 2; e++) kit.carve(c.horiz ? c.mid + d : c.ax + d, c.horiz ? c.by + e : c.mid + e);
    kit.b.deco("rock", (c.horiz ? c.mid : c.ax) - 0.4, (c.horiz ? c.by : c.mid) - 0.5, "mid", { scale: 0.8 });
  }
  // Secret side rooms hide behind a cracked wall in the corridor.
  if (l.secret && opensSecrets(kit.spec)) {
    const [x, y] = c.horiz ? [c.mid, c.by] : [c.bx, c.mid];
    for (const dx of [0.5, 1.5]) kit.b.deco("hanging", x + dx, y + 1.5, "mid", { sway: true });
  } else if (l.secret) {
    if (c.horiz) { kit.b.set(c.mid, c.by, Tile.Breakable); kit.b.set(c.mid, c.by + 1, Tile.Breakable); kit.b.set(c.mid + 1, c.by, Tile.Breakable); kit.b.set(c.mid + 1, c.by + 1, Tile.Breakable); }
    else { kit.b.set(c.bx, c.mid, Tile.Breakable); kit.b.set(c.bx + 1, c.mid, Tile.Breakable); kit.b.set(c.bx, c.mid + 1, Tile.Breakable); kit.b.set(c.bx + 1, c.mid + 1, Tile.Breakable); }
  }
}

/**
 * Doors where a corridor meets a sealed room (owned by that room), and a gated
 * door just outside the room the link leads into, one cell further out when a
 * room door already stands there.
 */
export function placeDoors(kit: TopKit, l: Link, c: Corr) {
  const outside = (r: Room, step: number) => {
    const R = r.rect;
    if (c.horiz) return r === c.second ? { x: R.x - step, y: c.by, w: 1, h: 2 } : { x: R.x + R.w - 1 + step, y: c.ay, w: 1, h: 2 };
    return r === c.second ? { x: c.bx, y: R.y - step, w: 2, h: 1 } : { x: c.ax, y: R.y + R.h - 1 + step, w: 2, h: 1 };
  };
  const ok = (d: { x: number; y: number; w: number; h: number }) => {
    for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x < d.x + d.w; x++) if (!kit.isFloor(x, y)) return false;
    return true;
  };
  for (const r of [l.a, l.b]) {
    if (!r.seal) continue;
    const d = outside(r, 1);
    if (ok(d)) kit.door(d.x, d.y, d.w, d.h, undefined, { room: r.id });
  }
  if (l.gate) {
    let d = outside(l.b, l.b.seal ? 2 : 1);
    if (!ok(d)) d = outside(l.b, l.b.seal ? 3 : 2);
    if (ok(d)) kit.door(d.x, d.y, d.w, d.h, l.gate, {}, l.doorRef);
  }
}
