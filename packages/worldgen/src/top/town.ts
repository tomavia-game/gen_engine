/**
 * top_town: a safe settlement. A main street runs from the arrival edge to the
 * far edge, a cross street meets it at a square with a central set piece, and
 * buildings stand on lots along both streets as solid footprints with their
 * doors facing the road. NPCs wait at their doors, shops get stalls, the rest
 * beat is a hearth on the square. A ring of trees or walls closes the town.
 * No enemies unless the region's beats ask for a fight.
 */
import { Tile, slot, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import { ORGANIC, SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateSpec, sameGate, type LayoutCtx } from "../layout";
import { exitGateFor } from "../side/linear";
import { roomBeat } from "./beats";
import { decorateTop, landmarkTop } from "./decor";
import { TopKit, type Rect } from "./kit";

interface Lot extends Rect {
  /** Door cell on the footprint edge and the cell in front of it. */
  door: { x: number; y: number };
  front: { x: number; y: number };
  dist: number;
  used: boolean;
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
  for (let x = 5; x < W - 5; x++) for (let d = 0; d < 3; d++) kit.carve(x, crossY + d + Math.round(Math.sin(x * 0.13) * 1), true);
  kit.carveRect(sq, true);
  const streets = (x: number, y: number) => b.floor?.[y * W + x] === kit.pathMat;

  // The square's centrepiece: the first landmark without a beat of its own, or a well.
  const cx = sq.x + sq.w / 2, cy = sq.y + sq.h / 2;

  // Lots along both streets, nearest the arrival first.
  const lots: Lot[] = [];
  const taken = (r: Rect) => {
    for (let y = r.y - 1; y < r.y + r.h + 1; y++)
      for (let x = r.x - 1; x < r.x + r.w + 1; x++) {
        if (x < 4 || y < 4 || x >= W - 4 || y >= H - 4) return true;
        if (streets(x, y) || b.get(x, y) !== Tile.Empty) return true;
      }
    return false;
  };
  const tryLot = (r: Rect, door: { x: number; y: number }, front: { x: number; y: number }) => {
    if (taken(r)) return;
    lots.push({ ...r, door, front, dist: Math.hypot(front.x - W / 2, front.y - (H - 3)), used: false });
    b.fill(r.x, r.y, r.w, r.h, Tile.Solid);
  };
  for (let y = 4; y < H - 6; y += rng.int(7, 9)) {
    for (const side of [-1, 1]) {
      const w = rng.int(5, 7), h = rng.int(4, 6);
      const sx = mainX(y + 2);
      const x = side < 0 ? sx - 3 - w : sx + 3;
      const doorX = side < 0 ? x + w - 1 : x;
      const dy = y + Math.floor(h / 2);
      tryLot({ x, y, w, h }, { x: doorX, y: dy }, { x: doorX + side * -1, y: dy });
    }
  }
  for (let x = 6; x < W - 10; x += rng.int(8, 10)) {
    for (const side of [-1, 1]) {
      const w = rng.int(5, 7), h = rng.int(4, 5);
      const y = side < 0 ? crossY - 2 - h : crossY + 5;
      const doorY = side < 0 ? y + h - 1 : y;
      const dx = x + Math.floor(w / 2);
      tryLot({ x, y, w, h }, { x: dx, y: doorY }, { x: dx, y: doorY + (side < 0 ? 1 : -1) });
    }
  }
  lots.sort((a, z) => a.dist - z.dist);
  for (const l of lots) {
    // Paths from each door to the street.
    let { x, y } = l.front;
    for (let k = 0; k < 6 && !streets(x, y); k++) { kit.carve(x, y, true); kit.keep.add(y * W + x); if (l.front.x !== l.door.x) x += l.front.x - l.door.x; else y += l.front.y - l.door.y; }
    kit.keep.add(l.front.y * W + l.front.x);
    b.decoKey(slot.objectType("door", region.biome), l.door.x + 0.5, l.door.y + 0.5, "mid");
    b.deco("structure", l.x + l.w / 2, l.y + l.h - 0.2, "mid", { scale: Math.max(l.w, l.h) / 5 });
    if (rng.chance(0.6)) b.deco("light", l.front.x + 0.5 + (l.front.y === l.door.y ? 0 : 1.2), l.front.y + 0.5 + (l.front.y === l.door.y ? 1.2 : 0), "mid", { light: { r: 4, color: "#ffcf7a" }, scale: 0.8 });
    // Yards: a fence run and a garden on the far side.
    if (rng.chance(0.4)) {
      const fy = l.y + l.h + 1;
      for (let fx = l.x; fx < l.x + l.w; fx++) if (b.get(fx, fy) === Tile.Empty && !streets(fx, fy) && !kit.keep.has(fy * W + fx)) b.set(fx, fy, Tile.Low);
    }
  }

  /* --------------------------------------------------------------- beats */
  const beats = region.beats.map((beat, index) => ({ beat, index, hosts: hostPlan.byBeat[index]! })).filter((x) => x.beat.beat !== "exit");
  for (const e of hostPlan.extras) beats.push({ beat: { beat: e.kind === "npc" ? "npc" : "landmark", ref: e.ref ?? "" }, index: e.before - 0.5, hosts: e.hosts });
  beats.sort((a, z) => a.index - z.index);
  const free = () => lots.find((l) => !l.used);
  const hostAtDoor = (l: Lot, hosts: HostSet, beat: BeatRef) => {
    l.used = true;
    const npcSpot = l.front;
    // The landmark is the building itself; its anchor stands at the door.
    for (const id of hosts.landmarks) { b.decoKey(slot.landmark(id), l.x + l.w / 2, l.y + l.h - 0.2, "mid", { scale: 1.6 }); b.anchor(id, npcSpot.x + 0.5, npcSpot.y + 0.5); }
    const rest: HostSet = { landmarks: [], npcs: hosts.npcs, objects: hosts.objects };
    placeHosts(b, spec, rest, { x: npcSpot.x + 0.5, y: npcSpot.y + 0.5 }, (i) => { const p = kit.freeNear(npcSpot.x, npcSpot.y, [], i); return { x: p.x + 0.5, y: p.y + 0.5 }; }, (id, x, y) => landmarkTop(kit, id, x, y));
    if (beat.beat === "shop") {
      // A market stall in front of the shop.
      const s = kit.freeNear(npcSpot.x + 2, npcSpot.y + 1);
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
    if (BUILDING_BEATS.has(bt) || m.hosts.npcs.length) {
      const l = free();
      if (l) { hostAtDoor(l, m.hosts, m.beat); continue; }
    }
    if ((bt === "rest" || bt === "landmark") && !squareUsed) {
      squareUsed = true;
      if (bt === "rest") { kit.checkpoint(Math.floor(cx), Math.floor(cy) + 1); b.deco("light", cx - 2, cy + 1.5, "mid", { light: { r: 5, color: "#ffb35c" } }); }
      placeHosts(b, spec, m.hosts, { x: cx, y: cy - 1 }, (i) => { const p = kit.freeNear(cx + i * 2, cy); return { x: p.x + 0.5, y: p.y + 0.5 }; }, (id, x, y) => landmarkTop(kit, id, x, y));
      kit.zone({ ...sq, beat: bt, mood: "calm" });
      continue;
    }
    // Anything else gets an open corner of town.
    // Corners never overlap, so one beat cannot bury another.
    let corner: Rect = { x: 6, y: 8, w: 12, h: 10 };
    for (let t = 0; t < 12; t++) {
      corner = { x: rng.pick([6, W - 18]), y: rng.int(8, H - 18), w: 12, h: 10 };
      if (!corners.some((c) => c.x === corner.x && Math.abs(c.y - corner.y) < 11)) break;
    }
    corners.push(corner);
    kit.carveRect({ x: corner.x + 1, y: corner.y + 1, w: corner.w - 2, h: corner.h - 2 });
    kit.carvePath(corner.x + corner.w / 2, corner.y + corner.h / 2, mainX(crossY), crossY + 1, 2, 0.2);
    roomBeat(kit, corner, m.beat, Math.floor(m.index), m.hosts, 0, 1, undefined, false);
  }
  if (!squareUsed) { b.deco("structure", cx, cy, "mid", { scale: 1.2 }); b.deco("light", cx - 2.5, cy + 1, "mid", { light: { r: 5, color: "#ffcf7a" } }); b.deco("light", cx + 2.5, cy + 1, "mid", { light: { r: 5, color: "#ffcf7a" } }); }
  // Plain houses still feel lived in.
  for (const l of lots.filter((x) => !x.used)) if (rng.chance(0.5)) b.deco(rng.pick(["container", "sign", "bush"] as const), l.front.x + 0.5 + rng.pick([-1.2, 1.2]), l.front.y + 0.5, "mid", { sway: ORGANIC.has(region.biome) });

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
  decorateTop(kit);
  return b.finish();
}
