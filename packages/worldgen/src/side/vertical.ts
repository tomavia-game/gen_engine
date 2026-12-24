/**
 * side_vertical: a climb. The region's beats stack as bands from the bottom
 * up. Each band starts on the slab the previous one ended on, at the side
 * the player came up through, and ends at a one-way opening in the next slab
 * on the other side, so the route zigzags. Gates (doors, sealed rooms) sit in
 * a partition between the arrival side and the climb side of a band.
 */
import { GEN_CLEAR_WALKS, Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { INDOOR, SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { abilitiesAt } from "../plan";
import { canJump, fullJumper, maxGapAt, maxRise, type Jumper } from "../physics";
import { decorateSide, landmarkSetPiece } from "./finish";
import { SideKit } from "./kit";
import { exitGateFor } from "./linear";
import { sideReach } from "../check/side";

const W = 34;

/**
 * Give a band silhouette and a line to follow: stalactites under the slab
 * away from the opening, rock outcrops on the walls where no ledge needs the
 * air, and a coin on every other ledge (optional, pruned if unreachable).
 */
function dressBand(kit: SideKit, F: number, T: number, to: Side) {
  const b = kit.b;
  const rng = kit.rng;
  const [o0, o1] = openAt(to);
  const ledgeRows: { x: number; y: number }[] = [];
  const walks = (kit.spec.meta.gen ?? 1) >= GEN_CLEAR_WALKS;
  const wide = (l: { x: number; y: number }) => {
    let n = 1;
    while (walks && b.get(l.x + n, l.y) === Tile.OneWay) n++;
    return Math.max(4, n);
  };
  for (let y = T + 1; y < F; y++) for (let x = IN0; x < IN1; x++) if (b.get(x, y) === Tile.OneWay && b.get(x - 1, y) !== Tile.OneWay) ledgeRows.push({ x, y });
  const clearOf = (x: number, y: number, r: number) => !ledgeRows.some((l) => Math.abs(l.y - y) <= r && x >= l.x - 3 && x <= l.x + wide(l) + 2) && b.get(x, y) === Tile.Empty;
  // Stalactites.
  for (let x = IN0 + 1; x < IN1 - 1; x++) {
    if (x >= o0 - 2 && x < o1 + 2) continue;
    if (rng.chance(0.18) && clearOf(x, T + 1, 4) && clearOf(x, T + 2, 4)) {
      b.set(x, T + 1, Tile.Solid);
      if (rng.chance(0.4)) b.set(x, T + 2, Tile.Solid);
    }
  }
  // Wall outcrops.
  for (let y = T + 3; y < F - 3; y++) {
    if (!rng.chance(0.12)) continue;
    const x = rng.chance(0.5) ? IN0 : IN1 - 1;
    if (clearOf(x, y, 3) && clearOf(x, y + 1, 3)) { b.set(x, y, Tile.Solid); if (rng.chance(0.5)) b.set(x, y + 1, Tile.Solid); }
  }
  kit.trail(ledgeRows.filter((_, i) => i % 2 === 1).map((l) => ({ x: l.x + 1.5, y: l.y })));
}

/**
 * Prove the band with the reachability search; if the climb from the arrival
 * side to the opening does not hold up (a cramped hop, an awkward ledge), add a
 * ladder up through the opening. A climb is never left unfinishable.
 */
function ensureClimb(kit: SideKit, j: Jumper, F: number, T: number, from: Side, to: Side) {
  const b = kit.b;
  const probe = { w: b.w, h: b.h, tiles: b.tiles, spawns: b.spawns } as unknown as Area;
  const start = { x: from === "L" ? IN0 + 1.5 : IN1 - 1.5, y: F };
  const reach = sideReach(probe, j, { abilities: new Set(j.abilities), closed: new Set() }, start);
  const [o0, o1] = openAt(to);
  for (let x = o0; x < o1; x++) if (reach.stand.has(T * b.w + x)) return;
  const lx = to === "L" ? o0 + 1 : o1 - 2;
  for (let y = T; y < F; y++) b.set(lx, y, Tile.Ladder);
  b.waypoint(lx + 0.5, T);
}
const WALL = 2;
const IN0 = WALL; // first inner column
const IN1 = W - WALL; // one past the last inner column
const OPEN_W = 5;
const MAX_H = 190;

type Side = "L" | "R";
const other = (s: Side): Side => (s === "L" ? "R" : "L");

interface Band {
  beat: BeatRef;
  index: number;
  kind: "climb" | "landing" | "gate" | "room" | "shaft" | "lift" | "hazard";
  h: number;
  hosts: HostSet;
  gate?: GateSpec;
  doorRef?: string;
  nook?: { item?: string; flag?: string };
  paidIndex?: number;
}

export function buildSideVertical(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const kit0 = new SideKit(new AreaBuilder(ctx.info, 1, 1), spec, plan, rng.fork("probe"));
  const hostPlan = planHosts(spec, kit0.content, "side");
  const usedKeys = new Set<string>();
  const mul = SIZE_MUL[region.size];

  // Plan bands bottom to top.
  const bands: Band[] = [];
  region.beats.forEach((beat, index) => {
    for (const e of hostPlan.extras) if (e.before === index) bands.push(extraBand(e.kind, e.hosts, index, e.ref, spec));
    if (beat.beat === "exit") return;
    const hosts = hostPlan.byBeat[index]!;
    const b: Band = { beat, index, kind: "climb", h: Math.round(rng.int(13, 16) * mul), hosts };
    switch (beat.beat) {
      case "intro": case "rest": case "npc": case "shop": case "landmark": case "treasure": case "secret":
        b.kind = "landing"; b.h = rng.int(7, 9); break;
      case "key_door": case "puzzle": {
        b.kind = "gate"; b.h = 9;
        if (beat.beat === "key_door") {
          const dp = keyDoorPlan(ctx, kit0.content, hostPlan, index, beat, usedKeys);
          b.gate = dp.gate; b.doorRef = dp.doorRef; b.nook = dp.nook;
        } else { const flag = `${region.id}_lever_${index}`; b.gate = { kind: "flag", ref: flag, n: 1 }; b.nook = { flag }; }
        break;
      }
      case "miniboss": case "ambush": case "waves": case "gauntlet": case "combat_room":
        b.kind = "room"; b.h = beat.beat === "waves" ? 14 : 12; break;
      case "boss": b.kind = "room"; b.h = 16; break;
      case "moving_platforms": b.kind = "lift"; b.h = Math.round(rng.int(12, 15) * mul); break;
      case "hazards": b.kind = "hazard"; break;
      case "teach": b.kind = beat.ref === "wall_jump" ? "shaft" : "climb"; break;
      case "vertical": b.kind = rng.chance(0.4) ? "shaft" : "climb"; b.h = Math.round(rng.int(14, 17) * mul); break;
      default: break;
    }
    bands.push(b);
  });
  for (const e of hostPlan.extras) if (e.before >= region.beats.length) bands.push(extraBand(e.kind, e.hosts, region.beats.length, e.ref, spec));
  // Nooks for keys go in the band before their door; treasures already in the region need none.
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i]!;
    if (b.kind === "gate" && b.nook) {
      const k = Math.max(0, i - 1);
      bands.splice(k, 0, { beat: { beat: "treasure", ref: "" }, index: b.index, kind: "landing", h: 8, hosts: { landmarks: [], npcs: [], objects: [] }, nook: b.nook, paidIndex: bands[k]!.index });
      b.nook = undefined;
      i++;
    }
  }
  // Fit the height budget.
  const exitH = 12;
  let total = bands.reduce((s, b) => s + b.h + 1, 0) + exitH + 4;
  while (total > MAX_H) {
    const big = bands.reduce((a, b) => (b.h > a.h ? b : a));
    if (big.h <= 7) break;
    big.h--; total--;
  }

  const H = total;
  const b = new AreaBuilder(ctx.info, W, H, Tile.Empty);
  const kit = new SideKit(b, spec, plan, rng.fork("kit"));
  kit.ceiling = INDOOR.has(region.biome);
  // Outer walls and the ground floor.
  b.fill(0, 0, WALL, H, Tile.Solid);
  b.fill(IN1, 0, WALL, H, Tile.Solid);
  b.fill(0, H - 2, W, 2, Tile.Solid);

  let F = H - 2; // floor row of the current band
  let side: Side = rng.chance(0.5) ? "L" : "R";
  // Arrival at the bottom.
  const ax = side === "L" ? IN0 + 2.5 : IN1 - 2.5;
  if (region.id === spec.start || !plan.from) b.anchor("start", ax, F);
  if (plan.from) b.anchor(`from:${plan.from}`, ax, F);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, ax, F);
  for (const e of plan.exits.filter((e) => e.back)) {
    const wx = side === "L" ? 0 : W - 1;
    b.fill(Math.min(wx, wx === 0 ? 0 : W - WALL), F - 4, WALL, 4, Tile.Empty, 0);
    b.exit(e.to, { x: wx, y: F - 4, w: 1, h: 4 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, side === "L" ? IN0 + 0.5 : IN1 - 0.5, F);
  }
  kit.safe.push({ x: ax, y: F, r: 10 });
  b.waypoint(ax, F);

  const placedDoors: GateSpec[] = [];
  for (const band of bands) {
    const j = kit.jumper(abilitiesAt(spec, plan, band.index, band.paidIndex));
    const T = F - band.h - 1;
    // Cross the band only when it is tall enough for a full zigzag; otherwise climb on this side.
    const j1 = kit.jumper(j.abilities.filter((a) => a !== "double_jump"));
    const r = Math.max(1, Math.min(3, maxRise(j1, 2)));
    const g = Math.max(1, Math.min(3, maxGapAt(j1, r) - 2));
    const slotsNeeded = Math.ceil((IN1 - IN0 - 4) / (4 + g)) + 1;
    const ledgesAvail = Math.floor((F - T - 5) / r) + 1;
    const dashTeach = band.beat.beat === "teach" && band.beat.ref === "dash";
    const cross = dashTeach || band.kind !== "climb" && band.kind !== "hazard" && band.kind !== "landing" || ledgesAvail >= slotsNeeded + 1;
    const to = cross ? other(side) : side;
    buildBand(kit, band, j, F, T, side, to, placedDoors);
    dressBand(kit, F, T, to);
    ensureClimb(kit, j, F, T, side, to);
    kit.zone({ x0: 0, x1: W, y0: T, y1: F, beat: band.beat.beat, mood: band.kind === "landing" ? "calm" : band.kind === "room" ? "tense" : "tense" });
    F = T;
    side = to;
  }

  // Exit band: the top landing, with the way on through the far wall.
  const jEnd = kit.jumper(abilitiesAt(spec, plan, region.beats.length));
  const T = F - exitH;
  b.fill(IN0, 0, IN1 - IN0, T + 1, Tile.Solid);
  const forward = plan.exits.filter((e) => !e.back);
  const exitSide = other(side);
  let sill = 0;
  for (const e of forward) {
    if (e.gate?.kind === "ability" && !sill) {
      sill = topGate(kit, e.gate.ref, jEnd, F, side);
      if (sill) { placedDoors.push(gateSpec(e.gate)!); continue; }
    }
    if (e.gate && !placedDoors.some((g) => sameGate(g, gateSpec(e.gate)))) {
      const dx = exitSide === "L" ? IN0 + 3 : IN1 - 4;
      b.fill(dx, T + 1, 1, F - 3 - (T + 1), Tile.Solid);
      kit.door(dx + 0.5, F, gateSpec(e.gate));
      placedDoors.push(gateSpec(e.gate)!);
    }
  }
  forward.forEach((e, k) => {
    const ey = F - 4 - sill; // stacked exits share the wall opening, above any cliff
    const wx = exitSide === "L" ? 0 : W - WALL;
    b.fill(wx, ey, WALL, 4, Tile.Empty, 0);
    const ex = exitSide === "L" ? 0 : W - 1;
    b.exit(e.to, { x: ex, y: ey + k * 0, w: 1, h: 4 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, exitSide === "L" ? IN0 + 0.5 : IN1 - 0.5, F - sill);
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, exitSide === "L" ? IN0 + 1.5 : IN1 - 1.5, F);
  if (!forward.length) b.anchor("goal", (IN0 + IN1) / 2, F);
  b.waypoint(exitSide === "L" ? IN0 + 0.5 : IN1 - 0.5, F);
  decorateSide(kit);
  return b.finish();
}

function extraBand(kind: string, hosts: HostSet, index: number, ref: string | undefined, spec: LayoutCtx["spec"]): Band {
  if (kind === "door") {
    const o = spec.objects.find((x) => x.id === ref);
    return { beat: { beat: "key_door", ref: ref ?? "" }, index, kind: "gate", h: 9, hosts, gate: o?.gate ? { kind: o.gate.kind, ref: o.gate.ref, n: o.gate.n } : undefined, doorRef: ref };
  }
  return { beat: { beat: kind === "npc" ? "npc" : "landmark", ref: "" }, index, kind: "landing", h: 8, hosts };
}

/** x range of a side's opening. */
const openAt = (s: Side): [number, number] => (s === "L" ? [IN0, IN0 + OPEN_W] : [IN1 - OPEN_W, IN1]);

function slab(kit: SideKit, T: number, open: Side) {
  const b = kit.b;
  b.fill(IN0, T, IN1 - IN0, 1, Tile.Solid);
  const [o0, o1] = openAt(open);
  b.fill(o0, T, o1 - o0, 1, Tile.OneWay);
}

/**
 * Zigzag one-way ledges from the floor at the `from` side up to the opening
 * on the `to` side. Every hop is checked against the jump model.
 */
function ledges(kit: SideKit, j: Jumper, F: number, T: number, from: Side, to: Side, x0 = IN0, x1 = IN1): { x: number; y: number }[] {
  const b = kit.b;
  const rng = kit.rng;
  // Single-jump hops only: under a slab a double jump has no headroom, so it never carries the route.
  const j1 = kit.jumper(j.abilities.filter((a) => a !== "double_jump"));
  const r = Math.max(1, Math.min(3, maxRise(j1, 2)));
  const pw = 4;
  const g = Math.max(1, Math.min(3, maxGapAt(j1, r) - 2));
  // Ledge columns spaced so neighbours are always one hop apart.
  const span = Math.max(0, x1 - pw - x0);
  const m = span === 0 ? 1 : Math.ceil(span / (pw + g)) + 1;
  const slots: number[] = [];
  for (let i = 0; i < m; i++) slots.push(m === 1 ? x0 : x0 + Math.round((i * span) / (m - 1)));
  let start = from === "L" ? 0 : m - 1;
  const target = to === "L" ? 0 : m - 1;
  let d = Math.abs(target - start);
  // Heights from the top down: the last ledge is one hop below the slab, the
  // next one leaves headroom under it, the first is one hop above the floor.
  const ys: number[] = [];
  let y = T + r;
  ys.push(y);
  y = y + r;
  if (y < F - 1) { ys.push(y); y += r; }
  while (y < F - 1) { ys.push(y); y += rng.int(Math.max(1, r - 1), r); }
  if (F - ys[ys.length - 1]! > r) ys.push(F - r);
  // Not enough height to zigzag across: the lowest ledge becomes a walkway
  // spanning the band, and the climb goes straight up the far side.
  if (ys.length - 2 < d) {
    const low = ys[ys.length - 1]!;
    b.fill(x0, low, x1 - x0, 1, Tile.OneWay);
    start = target;
    d = 0;
  }
  // Slot per ledge, bottom first: head for the target, spending spare hops on
  // swings back across the band so the climb zigzags.
  // The top two ledges stack under the opening so the last hop is straight up.
  const n = Math.max(1, ys.length - 1);
  const seq: number[] = [start];
  let cur = start;
  let extra = n - 1 - d;
  for (let k = 1; k < n; k++) {
    const toward = Math.sign(target - cur);
    if (extra >= 2 && (toward === 0 || rng.chance(0.45))) {
      const away = toward === 0 ? (cur === 0 ? 1 : -1) : -toward;
      const nx = cur + away;
      if (nx >= 0 && nx < m) { cur = nx; extra -= 2; seq.push(cur); continue; }
    }
    if (toward !== 0 && (extra === 0 || k < n)) { cur += toward; seq.push(cur); continue; }
    // Spare hop with nowhere to go: stack straight up.
    extra--;
    seq.push(cur);
  }
  if (ys.length > 1) seq.push(target);
  seq.reverse();
  const out: { x: number; y: number }[] = [];
  for (let k = ys.length - 1; k >= 0; k--) {
    const x = slots[seq[k]!]!;
    b.fill(x, ys[k]!, pw, 1, Tile.OneWay);
    out.push({ x, y: ys[k]! });
    b.waypoint(x + pw / 2, ys[k]!);
  }
  return out;
}

function buildBand(kit: SideKit, band: Band, j: Jumper, F: number, T: number, from: Side, to: Side, placedDoors: GateSpec[]) {
  const b = kit.b;
  const rng = kit.rng;
  const c = kit.content;
  const [t0, t1] = openAt(to);
  const tx = (t0 + t1) / 2;
  const fx = from === "L" ? IN0 + 2.5 : IN1 - 2.5;
  slab(kit, T, to);
  const host = (x: number, y: number) =>
    placeHosts(b, kit.spec, band.hosts, { x, y }, (i) => ({ x: Math.max(IN0 + 1, Math.min(IN1 - 1, x + (i % 2 ? -3 : 3) * Math.ceil(i / 2))), y }), (id, lx, ly) => landmarkSetPiece(kit, id, lx, ly));

  switch (band.kind) {
    case "landing": {
      // A broad floor: something to do here, then stairs up to the opening.
      const mid = (IN0 + IN1) / 2 + (from === "L" ? -2 : 2);
      const bt = band.beat.beat;
      if (bt === "rest") kit.checkpoint(mid + 0.5, F);
      else if (bt === "treasure" || band.nook) {
        if (band.nook?.item) kit.chest(mid, F, band.nook.item);
        else if (band.nook?.flag) kit.object("switch", mid, F, { flag: band.nook.flag });
        else kit.chest(mid, F, c.treasureItem(band.beat));
        if (band.nook) kit.enemies(Math.max(1, c.count(1.5)), IN0, IN1, { y0: T + 1, y1: F + 1 });
      } else if (bt === "secret") {
        // A breakable patch in the side wall hides a nook.
        const wx = from === "L" ? 0 : W - WALL;
        b.fill(wx, F - 2, WALL, 2, Tile.Empty, 0);
        b.set(from === "L" ? WALL - 1 : W - WALL, F - 2, Tile.Breakable);
        b.set(from === "L" ? WALL - 1 : W - WALL, F - 1, Tile.Breakable);
        const px = from === "L" ? 0.5 : W - 0.5;
        const item = c.secretItem();
        if (item) b.spawn("pickup", item, px, F); else kit.object("breakable", px, F);
        b.anchor(`secret:${band.index}`, px, F);
      } else if (bt === "intro") {
        const hint = c.hint("jump") ?? c.hint("move");
        if (hint) kit.sign(fx + (from === "L" ? 3 : -3), F, hint);
      }
      host(mid + (bt === "rest" ? 4 : 0), F);
      if (band.hosts.npcs.length) kit.safe.push({ x: mid, y: F, r: 6 });
      ledges(kit, j, F, T, from, to);
      break;
    }
    case "climb": {
      if (band.beat.beat === "teach" && band.beat.ref && teachVertical(kit, band.beat.ref, j, F, T, from, to)) break;
      ledges(kit, j, F, T, from, to);
      kit.enemies(c.count(1.2), IN0, IN1, { pick: (e) => e.flying || ["turret", "shooter", "sniper", "flyer", "swarm"].includes(e.archetype), y0: T + 1, y1: F + 1 });
      break;
    }
    case "hazard": {
      // The floor between the sides is spiked; ledges carry the route.
      for (let x = IN0 + OPEN_W + 1; x < IN1 - OPEN_W - 1; x++) b.set(x, F - 1, Tile.Hazard);
      const pts = ledges(kit, j, F, T, from, to);
      for (const p of pts.slice(1, -1)) if (rng.chance(0.35)) kit.object("saw", p.x + 2, p.y - 1.5, { path: [{ x: p.x + 0.5, y: p.y - 1.5 }, { x: p.x + 3.5, y: p.y - 1.5 }], period: 2.4, w: 1, h: 1 });
      break;
    }
    case "shaft": {
      if (!j.has("wall_jump")) { ledges(kit, j, F, T, from, to); break; }
      // A three-wide shaft against the far wall, entered at floor level.
      const px = to === "L" ? IN0 + 3 : IN1 - 4;
      b.fill(px, T + 1, 1, F - 3 - (T + 1), Tile.Solid);
      b.fill(t0, T, t1 - t0, 1, Tile.Solid);
      b.fill(to === "L" ? IN0 : IN1 - 3, T, 3, 1, Tile.OneWay);
      b.waypoint(px + (to === "L" ? -1.5 : 1.5), F);
      b.waypoint(px + (to === "L" ? -1.5 : 1.5), T);
      kit.enemies(c.count(0.8), IN0, IN1, { pick: (e) => e.flying, y0: T + 1, y1: F + 1 });
      break;
    }
    case "lift": {
      // A lift rides from the floor to the opening; a turret watches from a perch.
      const lx = tx;
      kit.object("moving_platform", lx, F - 1, { path: [{ x: lx, y: F - 1 }, { x: lx, y: T }], period: Math.max(3, (F - T) / 2.5), w: 3, h: 1 });
      b.waypoint(lx, F - 1);
      b.waypoint(lx, T);
      // The perch hangs beside the lift so riders can step off onto it.
      const perch = to === "L" ? Math.floor(lx + 2) : Math.floor(lx - 6);
      b.fill(perch, T + Math.floor((F - T) / 2), 4, 1, Tile.Solid);
      kit.enemies(c.count(1), perch, perch + 4, { pick: (e) => !e.flying, y0: T + 1, y1: F + 1 });
      break;
    }
    case "gate": {
      // Partition with a door; the climb is on the far side.
      const px = Math.floor((IN0 + IN1) / 2) + (to === "L" ? -3 : 3);
      b.fill(px, T + 1, 1, F - 3 - (T + 1), Tile.Solid);
      if (band.beat.beat === "puzzle" && band.gate) {
        // The lever is on a shelf on the near side.
        const sx = from === "L" ? IN0 + 1 : IN1 - 5;
        const sy = F - Math.max(1, Math.min(2, maxRise(j, 1)));
        b.fill(sx, sy, 4, 1, Tile.OneWay);
        kit.object("switch", sx + 2, sy, { flag: band.gate.ref });
      }
      const gate = band.gate ?? { kind: "clear", ref: "", n: 1 };
      kit.door(px + 0.5, F, gate, {}, band.doorRef);
      placedDoors.push(gate);
      host(px + (from === "L" ? -3 : 3), F);
      b.waypoint(px + 0.5, F);
      ledges(kit, j, F, T, other(to), to, to === "L" ? IN0 : px + 1, to === "L" ? px : IN1);
      break;
    }
    case "room": {
      // A sealed hall: the fight is on the near side, the way up behind a door.
      const px = to === "L" ? IN0 + 6 : IN1 - 7;
      const room = `${band.beat.beat}_${band.index}`;
      b.fill(px, T + 1, 1, F - 3 - (T + 1), Tile.Solid);
      const isBoss = band.beat.beat === "boss";
      const bossId = kit.plan.region.boss;
      const gate = isBoss && bossId ? { kind: "boss", ref: bossId, n: 1 } : undefined;
      kit.door(px + 0.5, F, gate, { room });
      const ax0 = to === "L" ? px + 1 : IN0, ax1 = to === "L" ? IN1 : px;
      b.room(room, { x: ax0, y: T + 1, w: ax1 - ax0, h: F - T - 1 }, band.beat.beat, true, band.beat.beat !== "gauntlet");
      // Fighting platforms.
      const pr = Math.max(1, Math.min(2, maxRise(j, 1)));
      b.fill(ax0 + 3, F - pr - 1, 4, 1, Tile.OneWay);
      b.fill(ax1 - 7, F - pr - 1, 4, 1, Tile.OneWay);
      const bt = band.beat.beat;
      if (isBoss) {
        const bx = (ax0 + ax1) / 2;
        if (bossId) b.spawn("boss", bossId, bx, F, { room }); else { const e = c.toughest(); if (e) b.spawn("enemy", e.id, bx, F, { room }); }
        b.anchor("boss", bx, F);
      } else if (bt === "miniboss") {
        const e = c.toughest();
        if (e) { const s = kit.placeEnemy(e, ax0 + 2, ax1 - 2, [], { room, y0: T + 1, y1: F + 1 }); if (s) b.anchor("miniboss", s.x, F); }
      } else if (bt === "waves") {
        const w = kit.plan.region.waves ?? { count: 3, seconds: 30 };
        for (let i = 1; i <= Math.min(12, w.count); i++) {
          const list = kit.enemies(Math.min(8, 1 + c.count(2) + Math.floor(i / 2)), ax0 + 1, ax1 - 1, { dormant: true, room, y0: T + 1, y1: F + 1 });
          for (const s of list) s.uid = `w${i}_${s.uid}`;
        }
        b.anchor("waves", (ax0 + ax1) / 2, F);
        [ax0 + 1.5, ax1 - 1.5].forEach((x, i) => b.anchor(`wave_spawn:${i}`, x, F));
      } else kit.enemies(Math.max(2, c.count(3.5)), ax0 + 1, ax1 - 1, { dormant: bt === "ambush", room, y0: T + 1, y1: F + 1 });
      host((ax0 + ax1) / 2, F);
      b.waypoint(px + 0.5, F);
      ledges(kit, j, F, T, other(to), to, to === "L" ? IN0 : px + 1, to === "L" ? px : IN1);
      break;
    }
  }
  void fx;
}

/** Teach beats inside a climb: a ledge needing double jump, a dash gap between ledges. */
function teachVertical(kit: SideKit, ability: string, j: Jumper, F: number, T: number, from: Side, to: Side): boolean {
  if (!j.has(ability)) return false;
  const b = kit.b;
  const without = j.abilities.filter((a) => a !== ability);
  const full = fullJumper(kit.spec.player, without);
  if (ability === "double_jump") {
    // The last ledge is a walkway too far below the opening for one jump:
    // double jump straight up through it.
    const rise = maxRise(full, 1) + 1;
    if (!canJump(j, 1, rise) && !canJump(j, 0, rise)) return false;
    const startY = T + rise;
    if (F - startY < 3) return false;
    ledges(kit, j, F, startY, from, other(to));
    b.fill(IN0, startY, IN1 - IN0, 1, Tile.OneWay);
    b.waypoint((openAt(to)[0] + openAt(to)[1]) / 2, startY);
    return true;
  }
  if (ability === "dash") {
    const need = maxGapAt(full, 0) + 2;
    if (!canJump(j, need, 0) || need + 6 > IN1 - IN0) return false;
    // Low enough that a full jump with a dash at its top clears the slab above.
    const y = Math.max(Math.floor((F + T) / 2), T + Math.ceil(j.env.jumpHeight) + 3);
    if (y > F - 2) return false;
    // A short ledge by the near wall, the dash gap, then a long ledge to the far wall.
    ledges(kit, j, F, y, from, from);
    if (from === "L") { b.fill(IN0, y, 3, 1, Tile.OneWay); b.fill(IN0 + 3 + need - 1, y, IN1 - (IN0 + 3 + need - 1), 1, Tile.OneWay); }
    else { b.fill(IN1 - 3, y, 3, 1, Tile.OneWay); b.fill(IN0, y, IN1 - 3 - (need - 1) - IN0, 1, Tile.OneWay); }
    ledges(kit, j, y, T, other(from), to);
    return true;
  }
  return false;
}

/** Ability gate before the exit at the top, built into the last climb. */
function topGate(kit: SideKit, ability: string, j: Jumper, F: number, side: Side): number {
  if (!j.has(ability)) return 0;
  const b = kit.b;
  const full = fullJumper(kit.spec.player, j.abilities.filter((a) => a !== ability));
  const exitSide = other(side);
  if (ability === "double_jump") {
    // A cliff across the top floor.
    const rise = maxRise(full, 1) + 1;
    if (!canJump(j, 1, rise) && !canJump(j, 2, rise)) return 0;
    const cx = exitSide === "L" ? IN0 + 6 : IN1 - 7;
    if (exitSide === "L") b.fill(IN0, F - rise, cx - IN0 + 1, rise, Tile.Solid); else b.fill(cx, F - rise, IN1 - cx, rise, Tile.Solid);
    return rise;
  }
  return 0;
}
