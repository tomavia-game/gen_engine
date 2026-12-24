/**
 * top_overworld: an open outdoor map. The region's beats become clearings
 * strung along a winding path from the arrival edge to the far edge, with
 * meadows and ponds around it and thick woods, cliffs or rock everywhere
 * else. Off-path beats (secrets, treasure) sit in side clearings reached by
 * narrow trails. A key door or gated door object becomes a cliff line across
 * the whole map with a single gate; an ability gate on the way out becomes a
 * river (swim) or a chasm (dodge roll). Exits into dungeons and interiors are
 * entrances in a building footprint; others leave by the map edge.
 */
import { Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { opensSecrets } from "../breaking";
import { INDOOR, SIZE_MUL } from "../content";
import { planHosts, type HostSet } from "../hosts";
import { gateReady, gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { exitGateFor } from "../side/linear";
import { DASH_PIT } from "../check/top";
import { roomBeat, terrainFirst } from "./beats";
import { decorateTop } from "./decor";
import { fillTopEnemies } from "./fill";
import { TopKit, type Rect } from "./kit";
import { buildPens } from "./pen";

interface Site {
  x: number;
  y: number;
  r: number;
  t: number;
  beats: { beat: BeatRef; index: number; hosts: HostSet }[];
  side: boolean;
  gate?: { gate: GateSpec; ref?: string; nook?: { item?: string; flag?: string } };
}

const SIDE_BEATS = new Set(["secret", "treasure"]);
const BIG = new Set(["waves", "boss", "landmark", "miniboss", "ambush"]);

export function buildTopOverworld(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const mul = SIZE_MUL[region.size];
  const W = Math.min(108, Math.round(84 * mul)), H = Math.min(88, Math.round(64 * mul));
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new TopKit(b, spec, plan, rng.fork("kit"));
  const hostPlan = planHosts(spec, kit.content, "top");

  // Route runs south to north; sites snake across it.
  const beats = region.beats.map((beat, index) => ({ beat, index, hosts: hostPlan.byBeat[index]! })).filter((x) => x.beat.beat !== "exit");
  // Gated doors the player cannot open yet (items or bosses from beyond this
  // region) close a fenced side clearing holding their landmark, never the road.
  const vaults = new Map<number, { gate: GateSpec; ref: string }>();
  const lateDoors = new Set<string>();
  const vaultBeats: typeof beats = [];
  for (const e of hostPlan.extras) {
    if (e.kind !== "door" || !e.ref) continue;
    const o = spec.objects.find((x) => x.id === e.ref);
    if (!o?.gate || gateReady(ctx, gateSpec(o.gate)!, e.before)) continue;
    lateDoors.add(o.id);
    let m = beats.find((x) => o.at && x.hosts.landmarks.includes(o.at));
    if (!m) { m = { beat: { beat: "landmark", ref: o.at }, index: e.before - 0.25, hosts: { ...e.hosts, landmarks: [...e.hosts.landmarks] } }; }
    else beats.splice(beats.indexOf(m), 1);
    vaults.set(m.index, { gate: gateSpec(o.gate)!, ref: o.id });
    // Only the set piece goes behind the gate: NPCs and objects at the landmark stay out on the road side,
    // since they may be what opens it.
    const out = { landmarks: [] as string[], npcs: m.hosts.npcs, objects: m.hosts.objects.filter((id) => id !== o.id) };
    m.hosts = { landmarks: m.hosts.landmarks, npcs: [], objects: [] };
    if (out.npcs.length || out.objects.length) beats.push({ beat: { beat: "landmark", ref: "" }, index: m.index + 0.1, hosts: out });
    vaultBeats.push(m);
  }
  const main = beats.filter((x) => !(SIDE_BEATS.has(x.beat.beat) && !isKey(spec, x.beat.ref)));
  const side = [...beats.filter((x) => !main.includes(x)), ...vaultBeats];
  for (const e of hostPlan.extras) if (e.kind !== "door") main.push({ beat: { beat: e.kind === "npc" ? "npc" : "landmark", ref: "" }, index: e.before - 0.5, hosts: e.hosts });
  main.sort((a, z) => a.index - z.index);
  // Group into sites: calm neighbours share a clearing.
  const sites: Site[] = [];
  // Beats a gate stands in front of: key doors, and the beat a gated door object precedes.
  const gateIdx = new Set<number>();
  for (const e of hostPlan.extras) if (e.kind === "door" && !lateDoors.has(e.ref ?? "")) gateIdx.add((main.find((m) => m.index >= e.before) ?? main[main.length - 1])?.index ?? -1);
  const gated = (m: { beat: BeatRef; index: number }) => m.beat.beat === "key_door" || gateIdx.has(m.index);
  const usable = H - 14;
  // Group calm neighbours, then fit the clearings into the map height: sites are
  // stacked south to north with clear gaps, so a cliff line between two sites
  // separates everything before it from everything after.
  for (let squeeze = 0; squeeze < 4; squeeze++) {
    sites.length = 0;
    const share = 0.35 + squeeze * 0.2;
    main.forEach((m) => {
      const prev = sites[sites.length - 1];
      if (prev && !BIG.has(m.beat.beat) && !gated(m) && !prev.beats.some((x) => BIG.has(x.beat.beat)) && prev.beats.length < 2 + squeeze && rng.chance(share)) { prev.beats.push(m); return; }
      const big = BIG.has(m.beat.beat);
      sites.push({ x: 0, y: 0, r: Math.max(3, (big ? rng.int(6, 8) : rng.int(4, 6)) - squeeze), t: 0, beats: [m], side: false });
    });
    const need = sites.reduce((s, x) => s + 2 * x.r + (x.beats.some(gated) ? 5 : 2), 0);
    if (need <= usable || squeeze === 3) break;
  }
  {
    const need = sites.reduce((s, x) => s + 2 * x.r + (x.beats.some(gated) ? 5 : 2), 0);
    const slack = Math.max(0, usable - need) / Math.max(1, sites.length);
    // Still too tall: shrink clearings (gated gaps keep their room for the cliff line).
    const shrink = need > usable ? usable / need : 1;
    if (shrink < 1) for (const s of sites) s.r = Math.max(2, Math.floor(s.r * shrink));
    let y = H - 8;
    sites.forEach((s, k) => {
      const gap = (s.beats.some(gated) ? 5 : Math.max(1, Math.floor(2 * shrink))) + slack;
      y -= k === 0 ? s.r : gap + s.r;
      s.y = Math.round(y);
      y -= s.r;
      s.t = (k + 0.5) / sites.length;
      s.x = Math.round(W / 2 + (k % 2 ? 1 : -1) * rng.range(0.12, 0.3) * W);
    });
    // Never run off the top: squash the column into the map, keeping the order.
    const top = sites[sites.length - 1]?.y ?? 10;
    const lim = 9 + (sites[sites.length - 1]?.r ?? 0);
    if (top < lim) {
      const y0 = sites[0]!.y;
      for (const s of sites) s.y = Math.round(y0 - ((y0 - s.y) * (y0 - lim)) / Math.max(1, y0 - top));
    }
  }
  // Side clearings hang off the main site nearest their beat position, farther out.
  for (const m of side) {
    const host = sites.reduce((a, s) => (Math.abs(s.beats[0]!.index - m.index) < Math.abs(a.beats[0]!.index - m.index) && s.beats[0]!.index <= m.index ? s : a), sites[0]!);
    const dir = host.x < W / 2 ? 1 : -1;
    const sx = Math.max(7, Math.min(W - 8, host.x + dir * rng.int(13, 18)));
    sites.push({ x: sx, y: Math.max(6, Math.min(H - 7, host.y + rng.int(-4, 4))), r: 3, t: host.t + 0.001, beats: [m], side: true });
  }

  /* ------------------------------------------------------------- terrain */
  const arrive = { x: Math.round(W / 2 + rng.range(-0.15, 0.15) * W), y: H - 3 };
  const mainSites = sites.filter((s) => !s.side);
  // Open country inside a ragged edge of woods and rock: the boundary is
  // organic, and the interior is ground with obstacles, not a corridor.
  const edge = noiseField(rng.fork("edge"), W, H, 9);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d > 3 + edge(x, y) * 5) kit.carve(x, y);
    }
  kit.carveBlob(arrive.x, arrive.y - 3, 5, 3);
  // The main road: landmark to landmark, in the path material.
  let px = arrive.x, py = arrive.y - 2;
  for (const s of mainSites) {
    kit.carveBlob(s.x, s.y, s.r, Math.max(3, s.r - 1));
    kit.carvePath(px, py, s.x, s.y, 3);
    px = s.x; py = s.y;
  }
  const end = { x: Math.round(W / 2 + rng.range(-0.2, 0.2) * W), y: 2 };
  kit.carvePath(px, py, end.x, end.y + 2, 3);
  // A second, wandering trail here and there between clearings.
  for (let k = 0; k + 1 < mainSites.length; k++) {
    if (!rng.chance(0.35)) continue;
    const a0 = mainSites[k]!, a1 = mainSites[k + 1]!;
    const mx = Math.round((a0.x + a1.x) / 2 + rng.pick([-1, 1]) * rng.int(10, 16));
    const my = Math.round((a0.y + a1.y) / 2);
    if (mx < 6 || mx > W - 7) continue;
    kit.carvePath(a0.x, a0.y, mx, my, 2, 0.5);
    kit.carvePath(mx, my, a1.x, a1.y, 2, 0.5);
  }
  for (const s of sites.filter((x) => x.side)) {
    kit.carveBlob(s.x, s.y, s.r + 1, s.r);
    const host = mainSites.reduce((a, m) => (Math.hypot(m.x - s.x, m.y - s.y) < Math.hypot(a.x - s.x, a.y - s.y) ? m : a), mainSites[0]!);
    kit.carvePath(host.x, host.y, s.x, s.y, 2, 0.5);
  }
  scatterObstacles(kit, sites, arrive, end, rng.fork("obstacles"));
  // Side clearings are screened: woods around them, the trail the only way in.
  for (const s of sites.filter((x) => x.side)) {
    const host = mainSites.reduce((a, m) => (Math.hypot(m.x - s.x, m.y - s.y) < Math.hypot(a.x - s.x, a.y - s.y) ? m : a), mainSites[0]!);
    ringWoods(kit, s);
    if (s.beats.some((m) => m.beat.beat === "secret")) hideTrail(kit, host, s);
  }
  for (const s of sites.filter((x) => x.side)) {
    const v = vaults.get(s.beats[0]!.index);
    if (!v) continue;
    const host = mainSites.reduce((a, m) => (Math.hypot(m.x - s.x, m.y - s.y) < Math.hypot(a.x - s.x, a.y - s.y) ? m : a), mainSites[0]!);
    fenceVault(kit, s, host, v.gate, v.ref);
  }
  sealPockets(kit, arrive.x, arrive.y - 3);

  /* --------------------------------------------------------------- gates */
  const usedKeys = new Set<string>();
  const placedDoors: GateSpec[] = [];
  const doorSites: { y: number; gate: GateSpec; ref?: string }[] = [];
  const nooks: [Site, { item?: string; flag?: string }][] = [];
  for (const s of mainSites) for (const m of s.beats) {
    if (m.beat.beat === "key_door") {
      const dp = keyDoorPlan(ctx, kit.content, hostPlan, m.index, m.beat, usedKeys);
      doorSites.push({ y: s.y + s.r + 2, gate: dp.gate, ref: dp.doorRef });
      placedDoors.push(dp.gate);
      if (dp.nook) nooks.push([s, dp.nook]);
    }
  }
  for (const e of hostPlan.extras) if (e.kind === "door") {
    const o = spec.objects.find((x) => x.id === e.ref);
    if (!o?.gate || lateDoors.has(o.id)) continue;
    const host = mainSites.find((s) => s.beats.some((m) => gateIdx.has(m.index))) ?? mainSites[mainSites.length - 1]!;
    const g = gateSpec(o.gate)!;
    doorSites.push({ y: host.y + host.r + 2, gate: g, ref: o.id });
    placedDoors.push(g);
    for (const id of e.hosts.landmarks) host.beats.push({ beat: { beat: "landmark", ref: id }, index: e.before, hosts: { landmarks: [id], npcs: [], objects: [] } });
  }
  for (const d of doorSites) cliffLine(kit, d.y, d.gate, d.ref);
  // Key nooks after the cliff lines so a line never buries them.
  for (const [s, nook] of nooks) nookBefore(kit, mainSites, s, nook);

  // Exits.
  const forward = plan.exits.filter((e) => !e.back);
  const backs = plan.exits.filter((e) => e.back);
  backs.forEach((e, k) => {
    const x = arrive.x - 1 + k * 4;
    for (let y = arrive.y - 3; y < H; y++) for (let dx = 0; dx < 3; dx++) { kit.carve(x + dx, y, true); b.set(x + dx, y, Tile.Empty, 0); kit.keep.add(y * W + x + dx); }
    b.exit(e.to, { x, y: H - 1, w: 3, h: 1 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, x + 1.5, H - 3.5);
  });
  const ar = { x: arrive.x + 0.5, y: arrive.y - 2.5 };
  if (region.id === spec.start || !plan.from) b.anchor("start", ar.x, ar.y);
  if (plan.from) b.anchor(`from:${plan.from}`, ar.x, ar.y);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, ar.x, ar.y);
  kit.safe.push({ x: ar.x, y: ar.y, r: 9 });
  const lastSite = mainSites[mainSites.length - 1]!;
  forward.forEach((e, k) => {
    const dest = spec.regions.find((r) => r.id === e.to);
    const indoor = dest && (dest.layout === "top_dungeon" || dest.layout === "top_chambers" || INDOOR.has(dest.biome));
    const g = gateSpec(e.gate);
    if (g?.kind === "ability" && (g.ref === "swim" || g.ref === "dash") && plan.abilities.includes(g.ref)) {
      barrier(kit, Math.max(4, lastSite.y - lastSite.r - 3), g.ref);
      placedDoors.push(g);
    }
    const needDoor = g && !placedDoors.some((p) => sameGate(p, g));
    if (indoor) {
      // An entrance set into a building or cave mouth beside the last clearing.
      const ex = Math.max(4, Math.min(W - 9, lastSite.x - 2 + (k - (forward.length - 1) / 2) * 7));
      const ey = Math.max(3, lastSite.y - lastSite.r - 3);
      b.fill(ex - 1, ey - 3, 6, 4, Tile.Solid);
      kit.carve(ex + 1, ey); kit.carve(ex + 2, ey); kit.carve(ex + 1, ey - 1); kit.carve(ex + 2, ey - 1);
      kit.carvePath(ex + 1, ey + 1, lastSite.x, lastSite.y, 2, 0.1);
      for (let y = ey - 1; y <= ey + 1; y++) { kit.keep.add(y * W + ex + 1); kit.keep.add(y * W + ex + 2); }
      if (needDoor) { kit.door(ex + 1, ey, 2, 1, g); placedDoors.push(g!); }
      b.exit(e.to, { x: ex + 1, y: ey - 1, w: 2, h: 1 }, exitGateFor(e.gate));
      b.anchor(`to:${e.to}`, ex + 2, ey + 1.5);
      b.decoKey(`objtype:door:${region.biome}`, ex + 2, ey - 0.5, "mid");
    } else {
      const x = Math.max(3, Math.min(W - 6, end.x - 1 + (k - (forward.length - 1) / 2) * 5));
      if (k > 0) kit.carvePath(end.x, end.y + 2, x + 1, 2, 3, 0.1);
      for (let y = 0; y < 4; y++) for (let dx = 0; dx < 3; dx++) { kit.carve(x + dx, y, true); b.set(x + dx, y, Tile.Empty, 0); kit.keep.add(y * W + x + dx); }
      if (needDoor) { kit.door(x, 3, 3, 1, g); placedDoors.push(g!); }
      b.exit(e.to, { x, y: 0, w: 3, h: 1 }, exitGateFor(e.gate));
      b.anchor(`to:${e.to}`, x + 1.5, 4.5);
    }
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, b.anchors[`to:${from}`]?.x ?? lastSite.x + 0.5, b.anchors[`to:${from}`]?.y ?? lastSite.y + 0.5);
  if (!forward.length) b.anchor("goal", lastSite.x + 0.5, lastSite.y + 0.5);

  /* ------------------------------------------------------------ contents */
  b.waypoint(ar.x, ar.y);
  for (const s of sites) {
    const rect: Rect = { x: s.x - s.r, y: s.y - s.r + 1, w: s.r * 2 + 1, h: s.r * 2 - 1 };
    const fight = s.beats.find((m) => ["ambush", "miniboss", "waves", "boss", "combat_room", "gauntlet"].includes(m.beat.beat));
    const roomId = fight ? `${fight.beat.beat}_${fight.index}` : undefined;
    if (roomId) b.room(roomId, rect, fight!.beat.beat, fight!.beat.beat === "boss" || fight!.beat.beat === "waves", false);
    terrainFirst(s.beats).forEach((m, k) => roomBeat(kit, rect, m.beat, Math.floor(m.index), m.hosts, k, s.beats.length, roomId, false));
    // Encounters in the open: the region mix along the way, scaled by difficulty.
    if (!s.side && !s.beats.some((m) => ["rest", "npc", "shop", "intro"].includes(m.beat.beat)) && !fight) kit.enemies(kit.content.count(1.6), rect);
    if (!s.side) b.waypoint(s.x + 0.5, s.y + 0.5);
    kit.zone({ ...rect, beat: s.beats[0]!.beat.beat, mood: fight ? "tense" : s.beats.some((m) => ["rest", "npc", "shop", "intro", "landmark"].includes(m.beat.beat)) ? "calm" : "tense" });
  }
  b.waypoint(end.x + 1.5, end.y + 2.5);
  // A big field with a handful of foes plays as an empty walk: top up to the enemy floor.
  fillTopEnemies(kit);
  buildPens(kit, ar);
  decorateTop(kit);
  return b.finish();
}

function isKey(spec: LayoutCtx["spec"], ref: string): boolean {
  const it = spec.items.find((i) => i.id === ref);
  return !!it && (it.kind === "key" || it.kind === "ability");
}

/** Smooth value noise in 0..1 on a grid of `cell` tiles. */
function noiseField(rng: { next(): number }, w: number, h: number, cell: number): (x: number, y: number) => number {
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
  const g = Array.from({ length: gw * gh }, () => rng.next());
  const at = (i: number, j: number) => g[Math.min(gh - 1, j) * gw + Math.min(gw - 1, i)]!;
  return (x, y) => {
    const fx = x / cell, fy = y / cell;
    const i = Math.floor(fx), j = Math.floor(fy);
    const tx = fx - i, ty = fy - j;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
    return a + (b - a) * sy;
  };
}

/**
 * Obstacles on the open ground: tree clumps, boulders, a rocky ridge or two,
 * fence runs beside clearings, ponds, and a stream with bridges where roads
 * cross. Roads, clearings and the arrival stay clear.
 */
function scatterObstacles(kit: TopKit, sites: Site[], arrive: { x: number; y: number }, end: { x: number; y: number }, rng: TopKit["rng"]) {
  const b = kit.b;
  const W = kit.w, H = kit.h;
  const guard = new Uint8Array(W * H);
  const mark = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < W && y < H) guard[y * W + x] = 1; };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (b.floor?.[y * W + x] === kit.pathMat && b.get(x, y) === Tile.Empty) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(x + dx, y + dy);
  for (const s of sites) for (let dy = -s.r - 2; dy <= s.r + 2; dy++) for (let dx = -s.r - 3; dx <= s.r + 3; dx++) if (dx * dx + dy * dy <= (s.r + 2.5) ** 2) mark(s.x + dx, s.y + dy);
  for (let dy = -6; dy <= 6; dy++) for (let dx = -7; dx <= 7; dx++) mark(arrive.x + dx, arrive.y + dy);
  for (let dy = -2; dy <= 4; dy++) for (let dx = -3; dx <= 5; dx++) mark(end.x + dx, end.y + dy);
  const open = (x: number, y: number) => b.get(x, y) === Tile.Empty && !guard[y * W + x] && x > 1 && y > 1 && x < W - 2 && y < H - 2;
  const place = (x: number, y: number, t: number) => { if (open(x, y)) { b.set(x, y, t, t === Tile.Water ? 0 : undefined); if (t === Tile.Water) b.setFloor(x, y, kit.floorMat); } };
  const wet = ["swamp", "beach", "jungle", "meadow", "forest", "farm", "underwater"].includes(b.biome);
  const area = W * H;
  // Tree clumps (or rock clumps in barren biomes): organic blobs.
  for (let k = 0; k < area / 70; k++) {
    const cx = rng.int(3, W - 4), cy = rng.int(3, H - 4);
    if (!open(cx, cy)) continue;
    const r = rng.range(1.2, 3.2);
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) if (dx * dx + dy * dy * 1.3 <= r * r * rng.range(0.7, 1.2)) place(cx + dx, cy + dy, Tile.Solid);
  }
  // Boulders.
  for (let k = 0; k < area / 160; k++) {
    const x = rng.int(3, W - 4), y = rng.int(3, H - 4);
    place(x, y, Tile.Solid);
    if (rng.chance(0.5)) place(x + 1, y, Tile.Solid);
  }
  // A rocky ridge: a bent wall of cliff two thick.
  for (let k = 0; k < Math.round(area / 2500); k++) {
    let x = rng.int(6, W - 7), y = rng.int(6, H - 7);
    const dir = rng.pick([[1, 0], [0, 1], [1, 1], [1, -1]]);
    for (let s = 0; s < rng.int(6, 12); s++) {
      place(x, y, Tile.Solid); place(x + 1, y, Tile.Solid); place(x, y + 1, Tile.Solid);
      x += dir[0]!; y += dir[1]!;
      if (rng.chance(0.3)) y += rng.sign();
    }
  }
  // Fences along the edge of some clearings: fields and yards.
  for (const s of sites) {
    if (!rng.chance(0.35)) continue;
    const fy = s.y + (rng.chance(0.5) ? s.r + 3 : -s.r - 3);
    for (let x = s.x - s.r; x <= s.x + s.r; x++) if (rng.chance(0.9)) place(x, fy, Tile.Low);
  }
  // Ponds.
  for (let k = 0; k < (wet ? 4 : 2); k++) {
    const cx = rng.int(6, W - 7), cy = rng.int(6, H - 7);
    if (!open(cx, cy)) continue;
    const rx = rng.int(2, 4), ry = rng.int(2, 3);
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx - 1; dx <= rx + 1; dx++) if ((dx / (rx + 0.5)) ** 2 + (dy / (ry + 0.5)) ** 2 <= 1) place(cx + dx, cy + dy, Tile.Water);
  }
  // A stream across the map, bridged wherever a road crosses.
  if (wet && rng.chance(0.7)) {
    let y = rng.int(Math.floor(H * 0.3), Math.floor(H * 0.7));
    for (let x = 2; x < W - 2; x++) {
      if (rng.chance(0.35)) y += rng.sign();
      y = Math.max(4, Math.min(H - 5, y));
      for (const yy of [y, y + 1]) {
        if (b.get(x, yy) !== Tile.Empty) continue;
        if (b.floor?.[yy * W + x] === kit.pathMat) { b.deco("structure", x + 0.5, yy + 0.9, "back", { scale: 0.6 }); continue; }
        const near = guard[yy * W + x];
        if (!near) { b.set(x, yy, Tile.Water, 0); b.setFloor(x, yy, kit.floorMat); }
      }
    }
  }
}

/**
 * A fenced yard around a side clearing, its one gate facing the clearing's
 * trail. The gated door object stands in the gap.
 */
function fenceVault(kit: TopKit, s: Site, host: Site, gate: GateSpec, ref: string) {
  const b = kit.b;
  const R = s.r + 2;
  const x0 = Math.max(2, s.x - R), x1 = Math.min(kit.w - 3, s.x + R), y0 = Math.max(2, s.y - R + 1), y1 = Math.min(kit.h - 3, s.y + R - 1);
  kit.carveRect({ x: x0 + 1, y: y0 + 1, w: x1 - x0 - 1, h: y1 - y0 - 1 });
  const left = host.x < s.x;
  const gx = left ? x0 : x1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x !== x0 && x !== x1 && y !== y0 && y !== y1) continue;
    if (x === gx && Math.abs(y - s.y) <= 1) continue;
    b.set(x, y, Tile.Low);
  }
  for (let y = s.y - 1; y <= s.y + 1; y++) { kit.carve(gx, y, true); kit.carve(gx + (left ? -1 : 1), y, true); }
  kit.carvePath(gx + (left ? -2 : 2), s.y, host.x, host.y, 2, 0.2);
  kit.door(gx, s.y - 1, 1, 3, gate, {}, ref);
  b.deco("light", gx + (left ? -0.6 : 1.6), s.y - 1.6, "mid", { light: { r: 4, color: "#ffcf7a" } });
}

/** Woods around a side clearing, leaving its trail as the way in. */
function ringWoods(kit: TopKit, s: Site) {
  const b = kit.b;
  for (let a = 0; a < Math.PI * 2; a += 0.12) {
    const x = Math.round(s.x + Math.cos(a) * (s.r + 2.5)), y = Math.round(s.y + Math.sin(a) * (s.r + 1.8));
    if (b.get(x, y) === Tile.Empty && b.floor?.[y * kit.w + x] !== kit.pathMat) b.set(x, y, Tile.Solid);
  }
}

/** Walkable ground the arrival cannot reach becomes woods. */
function sealPockets(kit: TopKit, x: number, y: number) {
  const seen = flood(kit, x, y, () => true);
  for (let yy = 0; yy < kit.h; yy++)
    for (let xx = 0; xx < kit.w; xx++) {
      const t = kit.get(xx, yy);
      if ((t === Tile.Empty || t === Tile.Hazard) && !seen.has(yy * kit.w + xx)) kit.b.set(xx, yy, Tile.Solid);
    }
}

/** Walkable cells reachable from (x, y) without leaving the rows `keep` allows. */
function flood(kit: TopKit, x: number, y: number, keep: (y: number) => boolean): Set<number> {
  const seen = new Set<number>();
  const q: [number, number][] = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.pop()!;
    const k = cy * kit.w + cx;
    if (seen.has(k) || !keep(cy) || cx < 0 || cy < 0 || cx >= kit.w || cy >= kit.h) continue;
    const t = kit.get(cx, cy);
    if (t === Tile.Solid || t === Tile.Low || t === Tile.Pit) continue;
    seen.add(k);
    q.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return seen;
}

/** A secret clearing's trail is screened by a hedge of breakable brush. */
function hideTrail(kit: TopKit, from: Site, s: Site) {
  // Close to the secret end of the trail, never on the main path.
  const mx = Math.round(from.x + (s.x - from.x) * 0.72), my = Math.round(from.y + (s.y - from.y) * 0.72);
  if (opensSecrets(kit.spec)) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (kit.b.get(mx + dx, my + dy) !== Tile.Empty) continue;
      kit.b.setFloor(mx + dx, my + dy, kit.floorMat);
      if ((dx + dy) % 2 === 0) kit.b.deco("bush", mx + dx + 0.5, my + dy + 0.5, "mid", { sway: true, scale: 1.2 });
    }
    return;
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (kit.b.get(mx + dx, my + dy) === Tile.Empty) kit.b.set(mx + dx, my + dy, Tile.Breakable);
  kit.b.deco("bush", mx + 0.5, my + 0.5, "mid", { sway: true, scale: 1.3 });
}

/**
 * A cliff line across the whole map at row y, with one gate where the path
 * crosses it. Everything north of it waits behind the gate.
 */
function cliffLine(kit: TopKit, y: number, gate: GateSpec, ref?: string) {
  const b = kit.b;
  y = Math.max(3, Math.min(kit.h - 4, y));
  const open: number[] = [];
  for (let x = 1; x < kit.w - 1; x++) if (b.get(x, y) !== Tile.Solid) open.push(x);
  if (!open.length) return;
  // The gate goes where the main path crosses (the widest run of path cells).
  const pathCells = open.filter((x) => kit.b.floor?.[y * kit.w + x] === kit.pathMat);
  const gx = (pathCells.length ? pathCells[Math.floor(pathCells.length / 2)]! : open[Math.floor(open.length / 2)]!) - 1;
  for (const x of open) if (x < gx || x > gx + 2) { b.set(x, y, Tile.Solid); b.set(x, y + 1, Tile.Solid); }
  for (let x = gx; x <= gx + 2; x++) { kit.carve(x, y); kit.carve(x, y + 1); kit.carve(x, y - 1, true); kit.carve(x, y + 2, true); }
  // The line can strand pockets on either side; run a trail from each back to the gate.
  for (const [sy, north] of [[y - 1, true], [y + 2, false]] as const) {
    for (let guard = 0; guard < 12; guard++) {
      const seen = flood(kit, gx + 1, sy, (yy) => (north ? yy < y : yy > y + 1));
      let orphan: { x: number; y: number } | undefined;
      for (let yy = 1; yy < kit.h - 1 && !orphan; yy++) {
        if (north ? yy >= y : yy <= y + 1) continue;
        for (let x = 1; x < kit.w - 1; x++) if (kit.isFloor(x, yy) && !seen.has(yy * kit.w + x)) { orphan = { x, y: yy }; break; }
      }
      if (!orphan) break;
      // A straight trail on this side of the line: along the orphan column to the gate row, then across.
      for (let yy = Math.min(orphan.y, sy); yy <= Math.max(orphan.y, sy); yy++) { kit.carve(orphan.x, yy, true); kit.carve(orphan.x + 1, yy, true); }
      for (let xx = Math.min(orphan.x, gx + 1); xx <= Math.max(orphan.x, gx + 1); xx++) { kit.carve(xx, sy, true); kit.carve(xx, sy + (north ? -1 : 1), true); }
      for (const x of open) if (x < gx || x > gx + 2) { b.set(x, y, Tile.Solid); b.set(x, y + 1, Tile.Solid); }
      for (let x = 0; x < kit.w; x++) if ((x < gx || x > gx + 2) && b.get(x, y) !== Tile.Solid) { b.set(x, y, Tile.Solid); b.set(x, y + 1, Tile.Solid); }
    }
  }
  kit.door(gx, y, 3, 1, gate, {}, ref);
  b.deco("structure", gx - 1.5, y + 0.5, "mid", { scale: 1.1 });
  b.deco("structure", gx + 4.5, y + 0.5, "mid", { scale: 1.1, flip: true });
}

/** River or chasm across the map: only swimmers or rollers get past. */
function barrier(kit: TopKit, y: number, ability: string) {
  const b = kit.b;
  const rows = ability === "swim" ? 3 : DASH_PIT;
  for (let x = 1; x < kit.w - 1; x++)
    for (let k = 0; k < rows; k++) {
      if (b.get(x, y + k) === Tile.Solid) continue;
      b.set(x, y + k, ability === "swim" ? Tile.Water : Tile.Pit, 0);
    }
}

/** A key waits in a small clearing off an earlier site, guarded. */
function nookBefore(kit: TopKit, sites: Site[], door: Site, nook: { item?: string; flag?: string }) {
  const before = sites.filter((s) => s.y > door.y + door.r + 3);
  const host = before[before.length - 1] ?? sites[0]!;
  const dir = host.x < kit.w / 2 ? 1 : -1;
  const nx = Math.max(6, Math.min(kit.w - 7, host.x + dir * 12));
  const ny = Math.max(door.y + door.r + 5, Math.min(kit.h - 6, host.y));
  kit.carveBlob(nx, ny, 3, 3);
  kit.carvePath(host.x, host.y, nx, ny, 2, 0.3);
  if (nook.item) kit.chest(nx, ny, nook.item);
  else kit.object("switch", nx, ny, { flag: nook.flag! });
  kit.enemies(Math.max(1, kit.content.count(1.5)), { x: nx - 3, y: ny - 3, w: 7, h: 7 });
}
