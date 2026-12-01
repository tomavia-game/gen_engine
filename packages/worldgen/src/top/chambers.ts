/**
 * top_chambers: a roguelite run. Combat beats become sealed chambers in a
 * chain; between them sit small rooms for the calm beats (rest, shop, NPCs,
 * treasure). A `choice` beat forks the chain into two side-by-side reward
 * rooms that both lead on, so the player picks one. The chain snakes across a
 * grid of slots, row by row.
 */
import { Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { SIZE_MUL } from "../content";
import { planHosts, type HostSet } from "../hosts";
import { gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { exitGateFor } from "../side/linear";
import { roomBeat, terrainFirst } from "./beats";
import { decorateTop } from "./decor";
import { corridorBetween, placeDoors, r2r, type Link, type Room } from "./dungeon";
import { TopKit } from "./kit";
import { alcoves, carveRoom, centre, fillPockets, furnishPurpose, type Shape } from "./rooms";

const COMBAT = new Set(["combat_room", "ambush", "waves", "miniboss", "boss", "gauntlet", "hazards", "maze", "puzzle"]);
const SW = 24, SH = 22;

interface Node { kind: "chamber" | "small" | "fork"; beats: { beat: BeatRef; index: number; hosts: HostSet }[] }

export function buildTopChambers(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const mul = SIZE_MUL[region.size];
  const hostProbe = new TopKit(new AreaBuilder(ctx.info, 1, 1), spec, plan, rng.fork("probe"));
  const hostPlan = planHosts(spec, hostProbe.content, "top");

  // Beats to nodes: combat beats open a chamber, calm beats gather in the room between.
  const nodes: Node[] = [];
  const beats = region.beats.map((beat, index) => ({ beat, index, hosts: hostPlan.byBeat[index]! })).filter((x) => x.beat.beat !== "exit");
  for (const e of hostPlan.extras) beats.push({ beat: { beat: e.kind === "npc" ? "npc" : e.kind === "door" ? "key_door" : "landmark", ref: e.ref ?? "" }, index: e.before - 0.5, hosts: e.hosts });
  beats.sort((a, z) => a.index - z.index);
  for (const m of beats) {
    const last = nodes[nodes.length - 1];
    if (m.beat.beat === "choice") { nodes.push({ kind: "fork", beats: [m] }); continue; }
    if (COMBAT.has(m.beat.beat)) { nodes.push({ kind: "chamber", beats: [m] }); continue; }
    if (last && last.kind === "small" && last.beats.length < 2) last.beats.push(m);
    else nodes.push({ kind: "small", beats: [m] });
  }
  // Size: larger regions add filler chambers so the run has length.
  const extraChambers = Math.max(0, Math.round((mul - 0.8) * 4));
  for (let k = 0; k < extraChambers; k++) nodes.splice(1 + Math.floor(((k + 1) * (nodes.length - 1)) / (extraChambers + 1)), 0, { kind: "chamber", beats: [{ beat: { beat: "combat_room", ref: "" }, index: -1, hosts: { landmarks: [], npcs: [], objects: [] } }] });
  if (!nodes.length || nodes[0]!.kind !== "small") nodes.unshift({ kind: "small", beats: [] });

  const cols = Math.max(2, Math.min(4, Math.ceil(Math.sqrt(nodes.length * 1.3))));
  const rowsN = Math.ceil(nodes.length / cols);
  const W = Math.min(108, cols * SW + 2), H = Math.min(88, rowsN * SH + 4);
  const fitRows = Math.floor((H - 4) / SH);
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new TopKit(b, spec, plan, rng.fork("kit"));
  const usable = Math.min(nodes.length, cols * fitRows);
  const list = nodes.slice(0, usable);
  // Overflow beats fold into the last node.
  if (list[list.length - 1]!.kind === "fork") list[list.length - 1]!.kind = "chamber";
  for (const n of nodes.slice(usable)) {
    const into = list[list.length - 1]!;
    into.beats.push(...n.beats);
    if (n.kind === "chamber") into.kind = "chamber";
  }

  // Slots snake bottom-up: left to right, then right to left.
  const slotRect = (k: number) => {
    const row = Math.floor(k / cols);
    const colRaw = k % cols;
    const col = row % 2 === 0 ? colRaw : cols - 1 - colRaw;
    return { x: 1 + col * SW, y: H - 3 - (row + 1) * SH, w: SW, h: SH };
  };
  const rooms: Room[][] = [];
  const all: Room[] = [];
  const links: Link[] = [];
  list.forEach((n, k) => {
    const s = slotRect(k);
    const mk = (x: number, y: number, w: number, h: number): Room => {
      const r: Room = { id: `c${all.length + 1}`, rect: { x, y, w, h }, cells: [], beats: [], main: true, order: k, seal: false };
      all.push(r);
      return r;
    };
    if (n.kind === "chamber") {
      const big = n.beats.some((m) => m.beat.beat === "boss" || m.beat.beat === "waves");
      const w = big ? SW - 3 : rng.int(15, SW - 5), h = big ? SH - 3 : rng.int(12, SH - 5);
      const r = mk(s.x + Math.floor((SW - w) / 2), s.y + Math.floor((SH - h) / 2), w, h);
      r.beats = n.beats;
      r.seal = n.beats.some((m) => ["combat_room", "ambush", "waves", "miniboss", "boss"].includes(m.beat.beat));
      rooms.push([r]);
    } else if (n.kind === "fork") {
      const w = 10, h = 7;
      const a = mk(s.x + Math.floor((SW - w) / 2), s.y + 2, w, h);
      const z = mk(s.x + Math.floor((SW - w) / 2), s.y + SH - h - 2, w, h);
      a.beats = [{ beat: { beat: "treasure", ref: "" }, index: n.beats[0]!.index, hosts: n.beats[0]!.hosts }];
      z.beats = [{ beat: { beat: "treasure", ref: "" }, index: n.beats[0]!.index, hosts: { landmarks: [], npcs: [], objects: [] } }];
      rooms.push([a, z]);
    } else {
      const w = rng.int(10, 13), h = rng.int(8, 10);
      const r = mk(s.x + Math.floor((SW - w) / 2), s.y + Math.floor((SH - h) / 2), w, h);
      r.beats = n.beats;
      rooms.push([r]);
    }
  });
  for (let k = 1; k < rooms.length; k++) for (const a of rooms[k - 1]!) for (const z of rooms[k]!) links.push({ a, b: z });

  // Gates: key doors on the link into their room; keys in the room before.
  const usedKeys = new Set<string>();
  const placed: GateSpec[] = [];
  for (const r of all) for (const m of r.beats) {
    if (m.beat.beat !== "key_door" || m.index < 0) continue;
    const dp = keyDoorPlan(ctx, kit.content, hostPlan, Math.ceil(m.index), m.beat, usedKeys);
    for (const l of links.filter((x) => x.b === r)) { l.gate = dp.gate; l.doorRef = dp.doorRef; }
    placed.push(dp.gate);
    if (dp.nook) { const prev = all.find((x) => x.order === r.order - 1); if (prev) prev.nook = dp.nook; }
  }
  for (const r of all) for (const m of r.beats) if (m.beat.beat === "puzzle") {
    const flag = `${region.id}_seal_${m.index}`;
    for (const l of links.filter((x) => x.a === r)) l.gate = { kind: "flag", ref: flag, n: 1 };
    r.nook = { flag };
  }

  const shapes: Shape[] = ["rect", "cut", "round", "cross", "ell"];
  for (const r of all) carveRoom(kit, r.rect, r.seal ? rng.pick(shapes) : rng.pick(["rect", "cut"] as Shape[]));
  for (const l of links) corridorBetween(kit, l, r2r(l));
  for (const r of all) {
    const bs = r.beats.map((m) => m.beat.beat);
    furnishPurpose(kit, r.rect, bs.includes("boss") ? "boss" : r.seal ? "combat" : bs.includes("hazards") ? "hazard" : bs.includes("treasure") ? "treasure" : bs.some((x) => ["rest", "npc", "shop"].includes(x)) ? "calm" : "plain");
    if (r.rect.w >= 12 && !bs.includes("boss")) alcoves(kit, r.rect);
    const c = centre(r.rect);
    fillPockets(kit, r.rect, c.x, c.y);
  }

  // Arrival in the first room, the way out from the last.
  const first = rooms[0]![0]!, last = rooms[rooms.length - 1]!;
  const fc = centre(first.rect);
  const arrive = { x: fc.x + 0.5, y: fc.y + 1.5 };
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  if (plan.from) b.anchor(`from:${plan.from}`, arrive.x, arrive.y);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, arrive.x, arrive.y);
  kit.safe.push({ x: arrive.x, y: arrive.y, r: 6 });
  plan.exits.filter((e) => e.back).forEach((e, k) => {
    const x = first.rect.x + 1 + k * 3;
    for (let y = first.rect.y + first.rect.h - 1; y < H; y++) { kit.carve(x, y); kit.carve(x + 1, y); b.set(x, y, Tile.Empty, 0); b.set(x + 1, y, Tile.Empty, 0); kit.keep.add(y * W + x); kit.keep.add(y * W + x + 1); }
    b.exit(e.to, { x, y: H - 1, w: 2, h: 1 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, x + 1, first.rect.y + first.rect.h - 1.5);
  });
  const lr = last[0]!.rect;
  plan.exits.filter((e) => !e.back).forEach((e, k) => {
    const x = Math.floor(lr.x + lr.w / 2) - 1 + k * 3;
    for (let y = 0; y <= lr.y; y++) { kit.carve(x, y); kit.carve(x + 1, y); b.set(x, y, Tile.Empty, 0); b.set(x + 1, y, Tile.Empty, 0); kit.keep.add(y * W + x); kit.keep.add(y * W + x + 1); }
    const g = gateSpec(e.gate);
    if (g && !placed.some((p) => sameGate(p, g))) { kit.door(x, lr.y - 1, 2, 1, g); placed.push(g); }
    // A run's chamber exit waits for the fight to end.
    else if (last[0]!.seal) kit.door(x, lr.y - 1, 2, 1, { kind: "clear", ref: "", n: 1 }, { room: last[0]!.id });
    b.exit(e.to, { x, y: 0, w: 2, h: 1 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, x + 1, lr.y + 1.5);
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, centre(lr).x + 0.5, centre(lr).y + 0.5);
  if (!plan.exits.some((e) => !e.back)) b.anchor("goal", centre(lr).x + 0.5, centre(lr).y + 0.5);

  for (const r of all) {
    const room = r.seal ? r.id : undefined;
    b.room(r.id, r.rect, r.beats[0]?.beat.beat ?? "room", true, r.seal);
    terrainFirst(r.beats).forEach((m, k) => roomBeat(kit, r.rect, m.beat, Math.max(0, Math.floor(m.index)), m.hosts, k, r.beats.length, room, r === first));
    if (r.nook?.item) { const p = kit.freeNear(r.rect.x + 2, r.rect.y + 2); kit.chest(p.x, p.y, r.nook.item); }
    if (r.nook?.flag) { const p = kit.freeNear(r.rect.x + r.rect.w - 3, r.rect.y + 2); kit.object("switch", p.x, p.y, { flag: r.nook.flag }); }
    kit.zone({ ...r.rect, beat: r.beats[0]?.beat.beat ?? "room", mood: r.seal ? "tense" : "calm" });
  }
  for (const l of links) placeDoors(kit, l, r2r(l));
  for (const group of rooms) { const c = centre(group[0]!.rect); b.waypoint(c.x + 0.5, c.y + 0.5); }
  decorateTop(kit);
  return b.finish();
}
