/**
 * top_town: a safe settlement. A main street runs from the arrival edge to the
 * far edge, a cross street meets it at a square with a central set piece, and
 * buildings stand on lots along both streets as solid footprints with their
 * doors facing the road. NPCs wait at their doors, shops get stalls, the rest
 * beat is a hearth on the square. A ring of trees or walls closes the town.
 * No enemies unless the region's beats ask for a fight.
 */
import { Tile, slot, type Area, type BeatRef, type Decor } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import { ORGANIC, SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateSpec, sameGate, type LayoutCtx } from "../layout";
import { exitGateFor } from "../side/linear";
import { roomBeat } from "./beats";
import { decorateTop, landmarkTop } from "./decor";
import { TopKit, type Rect } from "./kit";
import { buildPens, crossesPlot, onPlot, reservePlots, wantsPen } from "./pen";
import { MOST_OF_BODY, decorPicture, hiddenShare, landmarkPicture, peopleSeen, picturesOf } from "./people";

interface Lot extends Rect {
  /** Door cell on the footprint edge and the cell in front of it. */
  door: { x: number; y: number };
  front: { x: number; y: number };
  dist: number;
  used: boolean;
  house?: Decor;
}

const BUILDING_BEATS = new Set(["npc", "shop", "landmark"]);

export function buildTopTown(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const mul = SIZE_MUL[region.size];
  const W = Math.min(100, Math.round(70 * mul)), H = Math.min(80, Math.round(54 * mul));
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new TopKit(b, spec, plan, rng.fork("kit"));
  const hostPlan = planHosts(spec, kit.content, "top");

  // Open ground inside an organic ring.
  kit.carveBlob(W / 2, H / 2, W / 2 - 4, H / 2 - 4);
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) if (Math.abs(x - W / 2) < W / 2 - 7 && Math.abs(y - H / 2) < H / 2 - 6) kit.carve(x, y);

  // Streets.
  const phase = rng.range(0, 3);
  const mainX = (y: number) => Math.round(W / 2 + Math.sin(y * 0.11 + phase) * 2);
  const sq: Rect = { x: Math.round(W / 2 - 7), y: Math.round(H * 0.45 - 5), w: 14, h: 10 };
  const crossY = sq.y + Math.floor(sq.h / 2) - 1;
  for (let y = 1; y < H - 1; y++) for (let d = -1; d <= 1; d++) kit.carve(mainX(y) + d, y, true);
  for (let x = 5; x < W - 5; x++) for (let d = 0; d < 3; d++) kit.carve(x, crossY + d, true);
  // Back lanes parallel to the cross street, so houses stand in rows.
  const lanes: number[] = [];
  for (const ly of [crossY - Math.round(H * 0.24), crossY + Math.round(H * 0.26)]) {
    if (ly < 9 || ly > H - 10) continue;
    lanes.push(ly);
    for (let x = 9; x < W - 9; x++) for (let d = 0; d < 2; d++) kit.carve(x, ly + d, true);
  }
  kit.carveRect(sq, true);
  // Side roads for extra exits are laid before any house, so no building stands across them.
  for (const [list, y0] of [[plan.exits.filter((e) => !e.back), 1], [plan.exits.filter((e) => e.back), H - 2]] as const)
    list.forEach((_, k) => {
      if (list.length === 1) return;
      const x = mainX(y0) - 1 + (k - (list.length - 1) / 2) * 6;
      for (let yy = Math.min(y0, crossY); yy <= Math.max(y0, crossY); yy++) for (let d = 0; d < 3; d++) kit.carve(x + d, yy, true);
    });
  const streets = (x: number, y: number) => b.floor?.[y * W + x] === kit.pathMat;

  // The square's centrepiece: the first landmark without a beat of its own, or a well.
  const cx = sq.x + sq.w / 2, cy = sq.y + sq.h / 2;

  // Lots along every street and lane, houses shoulder to shoulder.
  const lots: Lot[] = [];
  const plots = reservePlots(kit, streets);
  const taken = (r: Rect) => {
    if (onPlot(plots, r)) return true;
    for (let y = r.y - 1; y < r.y + r.h + 1; y++)
      for (let x = r.x - 1; x < r.x + r.w + 1; x++) {
        if (x < 4 || y < 4 || x >= W - 4 || y >= H - 4) return true;
        if (streets(x, y) || b.get(x, y) !== Tile.Empty) return true;
      }
    return false;
  };
  const tryLot = (r: Rect, door: { x: number; y: number }, front: { x: number; y: number }) => {
    if (taken(r)) return false;
    lots.push({ ...r, door, front, dist: Math.hypot(front.x - W / 2, front.y - (H - 3)), used: false });
    b.fill(r.x, r.y, r.w, r.h, Tile.Solid);
    return true;
  };
  // Along the main street (vertical), both sides.
  for (const side of [-1, 1]) {
    let y = 4;
    while (y < H - 8) {
      const w = rng.int(5, 7), h = rng.int(4, 6);
      const sx = mainX(y + 2);
      const x = side < 0 ? sx - 3 - w : sx + 3;
      const doorX = side < 0 ? x + w - 1 : x;
      const dy = y + Math.floor(h / 2);
      y += tryLot({ x, y, w, h }, { x: doorX, y: dy }, { x: doorX - side, y: dy }) ? h + rng.int(1, 2) : 2;
    }
  }
  // Along the cross street and the lanes (horizontal), both sides.
  for (const [row, rows] of [[crossY, 3], ...lanes.map((l) => [l, 2] as [number, number])] as [number, number][]) {
    for (const side of [-1, 1]) {
      let x = 5;
      while (x < W - 10) {
        const w = rng.int(5, 8), h = rng.int(4, 5);
        const y = side < 0 ? row - 2 - h : row + rows + 1;
        const doorY = side < 0 ? y + h - 1 : y;
        const dx = x + Math.floor(w / 2);
        x += tryLot({ x, y, w, h }, { x: dx, y: doorY }, { x: dx, y: doorY + (side < 0 ? 1 : -1) }) ? w + rng.int(1, 3) : 2;
      }
    }
  }
  lots.sort((a, z) => a.dist - z.dist);
  for (const l of lots) {
    // Paths from each door to the street.
    let { x, y } = l.front;
    for (let k = 0; k < 6 && !streets(x, y); k++) { kit.carve(x, y, true); kit.keep.add(y * W + x); if (l.front.x !== l.door.x) x += l.front.x - l.door.x; else y += l.front.y - l.door.y; }
    kit.keep.add(l.front.y * W + l.front.x);
    b.decoKey(slot.objectType("door", region.biome), l.door.x + 0.5, l.door.y + 0.5, "mid");
    l.house = b.deco("structure", l.x + l.w / 2, l.y + l.h - 0.2, "mid", { scale: Math.max(l.w, l.h) / 5 });
    if (rng.chance(0.6)) b.deco("light", l.front.x + 0.5 + (l.front.y === l.door.y ? 0 : 1.2), l.front.y + 0.5 + (l.front.y === l.door.y ? 1.2 : 0), "mid", { light: { r: 4, color: "#ffcf7a" }, scale: 0.8 });
    // Yards: a fence run and a garden on the far side.
    if (rng.chance(0.4)) {
      const fy = l.y + l.h + 1;
      for (let fx = l.x; fx < l.x + l.w; fx++) if (b.get(fx, fy) === Tile.Empty && !streets(fx, fy) && !kit.keep.has(fy * W + fx)) b.set(fx, fy, Tile.Low);
    }
  }

  /* -------------------------------------------------------- the square */
  // A fountain in the middle, market stalls on the corners, benches.
  const fx = Math.floor(cx) + 2, fy = Math.floor(cy) - 3;
  const fountain: [number, number][] = [];
  for (let y = fy; y < fy + 2; y++) for (let x = fx; x < fx + 2; x++) fountain.push([x, y]);
  for (const [x, y] of fountain) kit.keep.add(y * W + x);
  b.deco("structure", fx + 1, fy + 1.4, "mid", { scale: 1.1 });
  b.deco("water", fx + 1, fy + 2.2, "mid", { sway: true });
  for (const [x, y] of [[sq.x + 1, sq.y + 1], [sq.x + sq.w - 3, sq.y + 1], [sq.x + 1, sq.y + sq.h - 2], [sq.x + sq.w - 3, sq.y + sq.h - 2]]) {
    if (!kit.isFloor(x!, y!) || !kit.isFloor(x! + 1, y!)) continue;
    b.set(x!, y!, Tile.Low);
    b.set(x! + 1, y!, Tile.Low);
    b.deco("structure", x! + 1, y! + 0.6, "mid", { scale: 0.6 });
    b.deco("container", x! + 2.3, y! + 0.6, "mid", { scale: 0.8 });
  }
  b.deco("furniture", sq.x + 3.5, sq.y + sq.h / 2, "mid");
  b.deco("furniture", sq.x + sq.w - 3.5, sq.y + sq.h / 2, "mid", { flip: true });
  for (const [x, y] of [[sq.x - 0.5, sq.y - 0.5], [sq.x + sq.w + 0.5, sq.y - 0.5], [sq.x - 0.5, sq.y + sq.h + 0.5], [sq.x + sq.w + 0.5, sq.y + sq.h + 0.5]])
    b.deco("light", x!, y!, "mid", { light: { r: 5, color: "#ffcf7a" } });

  /* ------------------------------------------------ gardens and trees */
  const organic = ORGANIC.has(region.biome);
  for (let k = 0; k < (W * H) / 220; k++) {
    const w = rng.int(4, 6), h = rng.int(3, 4);
    const x = rng.int(5, W - 6 - w), y = rng.int(5, H - 6 - h);
    const r: Rect = { x, y, w, h };
    if (taken(r)) continue;
    // A fenced plot with a gate gap; rows of crops or flowers inside.
    const gate = x + rng.int(1, w - 2);
    for (let xx = x; xx < x + w; xx++) { if (xx !== gate) b.set(xx, y, Tile.Low); b.set(xx, y + h - 1, Tile.Low); }
    for (let yy = y; yy < y + h; yy++) { b.set(x, yy, Tile.Low); b.set(x + w - 1, yy, Tile.Low); }
    // One planting in the plot reads as a garden; a full bed is noise.
    b.deco(rng.chance(0.5) ? "bush" : "small", x + w / 2, y + h / 2 + 0.1, "mid", { sway: organic, scale: 0.9 });
  }
  for (let k = 0; k < (W * H) / 200; k++) {
    const x = rng.int(5, W - 6), y = rng.int(5, H - 6);
    if (taken({ x, y, w: 1, h: 1 })) continue;
    b.set(x, y, Tile.Solid);
    b.deco(organic ? "tall" : "rock", x + 0.5, y + 0.9, "mid", { sway: organic, scale: rng.range(1, 1.4) });
  }
  // Anything walled off by houses or gardens becomes part of a yard.
  {
    const seen = new Uint8Array(W * H);
    const q = [[mainX(H - 3), H - 3]];
    while (q.length) {
      const [x, y] = q.pop()!;
      if (x! < 0 || y! < 0 || x! >= W || y! >= H || seen[y! * W + x!]) continue;
      const t = b.get(x!, y!);
      if (t === Tile.Solid || t === Tile.Low || t === Tile.Water) continue;
      seen[y! * W + x!] = 1;
      q.push([x! + 1, y!], [x! - 1, y!], [x!, y! + 1], [x!, y! - 1]);
    }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (b.get(x, y) === Tile.Empty && !seen[y * W + x] && !streets(x, y)) b.set(x, y, Tile.Low);
  }

  /* --------------------------------------------------------------- beats */
  const beats = region.beats.map((beat, index) => ({ beat, index, hosts: hostPlan.byBeat[index]! })).filter((x) => x.beat.beat !== "exit");
  for (const e of hostPlan.extras) beats.push({ beat: { beat: e.kind === "npc" ? "npc" : "landmark", ref: e.ref ?? "" }, index: e.before - 0.5, hosts: e.hosts });
  beats.sort((a, z) => a.index - z.index);
  const seen = peopleSeen(spec);
  const free = (hosts: HostSet) => {
    const open = lots.filter((l) => !l.used);
    if (!seen) return open[0];
    const houses = picturesOf(b, spec).filter((p) => p.decor && (p.decor.key.startsWith("landmark:") || lots.some((l) => l.house === p.decor)));
    return open.find((l) => {
      const own = hosts.landmarks.map((id) => landmarkPicture(id, l.x + l.w / 2, l.y + l.h - 0.2, 1.6));
      const others = own.length ? houses.filter((p) => p.decor !== l.house) : houses;
      return hiddenShare([...others, ...own], l.front.x + 0.5, l.front.y + 0.5) < MOST_OF_BODY;
    }) ?? open[0];
  };
  const stallSpot = (at: { x: number; y: number }, hosts: HostSet) => {
    const people = b.spawns.filter((s) => s.kind === "npc" && hosts.npcs.includes(s.ref));
    const spots = [3, -3, 4, -4].map((dx) => kit.freeNear(at.x + dx, at.y));
    return spots.find((s) => {
      const stall = decorPicture({ key: slot.prop(region.biome, "structure"), x: s.x + 0.5, y: s.y + 0.5, layer: "mid", scale: 0.7, flip: false });
      return people.every((p) => hiddenShare([stall], p.x, p.y) === 0);
    }) ?? spots[0]!;
  };
  const hostAtDoor = (l: Lot, hosts: HostSet, beat: BeatRef) => {
    l.used = true;
    const npcSpot = l.front;
    if (seen && hosts.landmarks.length && l.house) b.decor.splice(b.decor.indexOf(l.house), 1);
    // The landmark is the building itself; its anchor stands at the door.
    for (const id of hosts.landmarks) { b.decoKey(slot.landmark(id), l.x + l.w / 2, l.y + l.h - 0.2, "mid", { scale: 1.6 }); b.anchor(id, npcSpot.x + 0.5, npcSpot.y + 0.5); }
    const rest: HostSet = { landmarks: [], npcs: hosts.npcs, objects: hosts.objects };
    placeHosts(b, spec, rest, { x: npcSpot.x + 0.5, y: npcSpot.y + 0.5 }, (i) => { const p = kit.freeNear(npcSpot.x, npcSpot.y, [], i); return { x: p.x + 0.5, y: p.y + 0.5 }; }, (id, x, y) => landmarkTop(kit, id, x, y));
    if (seen ? hosts.npcs.some((id) => spec.npcs.find((n) => n.id === id)?.shop.length) : beat.beat === "shop") {
      // A market stall in front of the shop.
      const s = seen ? stallSpot(npcSpot, hosts) : kit.freeNear(npcSpot.x + 2, npcSpot.y + 1);
      b.deco("structure", s.x + 0.5, s.y + 0.5, "mid", { scale: 0.7 });
      b.deco("container", s.x + 1.5, s.y + 0.7, "mid");
      b.deco("container", s.x - 0.4, s.y + 0.8, "mid", { scale: 0.8 });
      b.deco("sign", npcSpot.x - 0.8, npcSpot.y + 0.2, "mid", { scale: 0.8 });
    }
    kit.safe.push({ x: npcSpot.x + 0.5, y: npcSpot.y + 0.5, r: 3 });
    kit.zone({ x: l.x - 1, y: l.y - 1, w: l.w + 2, h: l.h + 2, beat: beat.beat, mood: "calm" });
  };
  let squareUsed = false;
  const corners: Rect[] = [];
  for (const m of beats) {
    const bt = m.beat.beat;
    if (seen && (bt === "npc" || bt === "shop") && !m.hosts.npcs.length && !m.hosts.landmarks.length && !m.hosts.objects.length) continue;
    if (BUILDING_BEATS.has(bt) || m.hosts.npcs.length) {
      const l = free(m.hosts);
      if (l) { hostAtDoor(l, m.hosts, m.beat); continue; }
    }
    if ((bt === "rest" || bt === "landmark") && !squareUsed) {
      squareUsed = true;
      if (bt === "rest") { kit.checkpoint(Math.floor(cx), Math.floor(cy) + 1); b.deco("light", cx - 2, cy + 1.5, "mid", { light: { r: 5, color: "#ffb35c" } }); }
      placeHosts(b, spec, m.hosts, { x: cx, y: cy - 1 }, (i) => { const p = kit.freeNear(cx + i * 2, cy); return { x: p.x + 0.5, y: p.y + 0.5 }; }, (id, x, y) => landmarkTop(kit, id, x, y));
      kit.zone({ ...sq, beat: bt, mood: "calm" });
      continue;
    }
    if (bt === "puzzle" && wantsPen(kit)) {
      const plot = plots[kit.pens.length] ?? sq;
      kit.pens.push({ x: plot.x + plot.w / 2, y: plot.y + plot.h / 2, index: Math.floor(m.index) });
      continue;
    }
    // Anything else gets an open corner of town.
    // Corners never overlap, so one beat cannot bury another.
    let corner: Rect = { x: 6, y: 8, w: 12, h: 10 };
    for (let t = 0; t < (plots.length ? 60 : 12); t++) {
      corner = { x: rng.pick([6, W - 18]), y: rng.int(8, H - 18), w: 12, h: 10 };
      if (!onPlot(plots, corner) && !crossesPlot(plots, corner, { x: mainX(crossY), y: crossY + 1 }) && !corners.some((c) => c.x === corner.x && Math.abs(c.y - corner.y) < 11)) break;
    }
    corners.push(corner);
    kit.carveRect({ x: corner.x + 1, y: corner.y + 1, w: corner.w - 2, h: corner.h - 2 });
    kit.carvePath(corner.x + corner.w / 2, corner.y + corner.h / 2, mainX(crossY), crossY + 1, 2, 0.2);
    roomBeat(kit, corner, m.beat, Math.floor(m.index), m.hosts, 0, 1, undefined, false);
  }
  if (!squareUsed) { b.deco("structure", cx, cy, "mid", { scale: 1.2 }); b.deco("light", cx - 2.5, cy + 1, "mid", { light: { r: 5, color: "#ffcf7a" } }); b.deco("light", cx + 2.5, cy + 1, "mid", { light: { r: 5, color: "#ffcf7a" } }); }
  // Plain houses still feel lived in.
  for (const l of lots.filter((x) => !x.used)) if (rng.chance(0.5)) b.deco(rng.pick(["container", "sign", "bush"] as const), l.front.x + 0.5 + rng.pick([-1.2, 1.2]), l.front.y + 0.5, "mid", { sway: ORGANIC.has(region.biome) });

  // The fountain basin goes in last, after every path through the square is cut.
  for (const [x, y] of fountain) if (!b.spawns.some((s) => Math.floor(s.x) === x && Math.floor(s.y) === y)) { b.set(x, y, Tile.Water, 0); b.setFloor(x, y, kit.floorMat); }

  /* --------------------------------------------------------------- exits */
  const arrive = { x: mainX(H - 3) + 0.5, y: H - 3.5 };
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  if (plan.from) b.anchor(`from:${plan.from}`, arrive.x, arrive.y);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, arrive.x, arrive.y);
  const placed: ReturnType<typeof gateSpec>[] = [];
  const exitsAt = (list: typeof plan.exits, y: number, edgeY: number) => list.forEach((e, k) => {
    const x = mainX(y) - 1 + (k - (list.length - 1) / 2) * 6;
    if (k > 0) for (let yy = Math.min(y, crossY); yy <= Math.max(y, crossY); yy++) kit.carve(x + 1, yy, true);
    for (const yy of [y, edgeY]) for (let d = 0; d < 3; d++) { kit.carve(x + d, yy, true); b.set(x + d, yy, Tile.Empty, 0); }
    const g = gateSpec(e.gate);
    if (g && !placed.some((p) => sameGate(p, g))) { kit.door(x, y, 3, 1, g); placed.push(g); }
    b.exit(e.to, { x, y: edgeY, w: 3, h: 1 }, edgeY === 0 ? exitGateFor(e.gate) : gateSpec(e.gate));
    b.anchor(`to:${e.to}`, x + 1.5, y + (edgeY === 0 ? 2.5 : -2.5));
  });
  exitsAt(plan.exits.filter((e) => e.back), H - 2, H - 1);
  exitsAt(plan.exits.filter((e) => !e.back), 1, 0);
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, b.anchors[`to:${from}`]?.x ?? cx, b.anchors[`to:${from}`]?.y ?? cy);
  if (!plan.exits.some((e) => !e.back)) b.anchor("goal", cx, cy);

  b.waypoint(arrive.x, arrive.y);
  for (const l of lots.filter((x) => x.used).sort((a, z) => z.front.y - a.front.y)) { b.waypoint(mainX(l.front.y) + 0.5, l.front.y + 0.5); b.waypoint(l.front.x + 0.5, l.front.y + 0.5); }
  b.waypoint(cx, cy);
  b.waypoint(mainX(2) + 0.5, 2.5);
  kit.zone({ x: 4, y: 4, w: W - 8, h: H - 8, beat: "town", mood: "calm" });
  buildPens(kit, arrive);
  decorateTop(kit);
  return b.finish();
}
