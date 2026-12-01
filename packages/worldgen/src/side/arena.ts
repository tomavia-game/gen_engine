/**
 * side_arena: one contained arena for a boss or waves, with a short
 * antechamber before it (arrival, rest, NPCs, treasure) and a short stretch
 * after it (rewards, set pieces, the way on). Beats before the first combat
 * beat dress the antechamber; beats after it dress the far stretch.
 */
import { Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { INDOOR, SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { abilitiesAt } from "../plan";
import { waveSpawns, type ChunkCtx } from "./chunks";
import { COMPACT, SIDE_CHUNKS } from "./table";
import { decorateSide, finishSide, landmarkSetPiece } from "./finish";
import { SideKit } from "./kit";
import { Lin } from "./lin";
import { exitGateFor } from "./linear";
import { abilityObstacle } from "./obstacles";

const COMBAT = new Set(["boss", "waves", "miniboss", "ambush", "gauntlet", "combat_room"]);

const MAX_W = 266;

export function buildSideArena(ctx: LayoutCtx): Area {
  let scale = 1;
  let last: { area: Area; w: number } | undefined;
  for (let attempt = 0; attempt < 8; attempt++) {
    last = buildArenaOnce(ctx, scale, attempt);
    if (last.w <= MAX_W) return last.area;
    scale *= Math.max(0.45, (MAX_W / last.w) * 0.88);
  }
  return last!.area;
}

function buildArenaOnce(ctx: LayoutCtx, scale: number, attempt: number): { area: Area; w: number } {
  const { spec, plan } = ctx;
  const rng = attempt ? ctx.rng.fork("attempt", attempt) : ctx.rng;
  const region = plan.region;
  const H = 32;
  const b = new AreaBuilder(ctx.info, MAX_W * 2, H);
  const kit = new SideKit(b, spec, plan, rng.fork("kit"));
  kit.ceiling = INDOOR.has(region.biome);
  const hostPlan = planHosts(spec, kit.content, "side");
  const beats = region.beats;
  let ci = beats.findIndex((x) => COMBAT.has(x.beat));
  const fightBeat: BeatRef = ci >= 0 ? beats[ci]! : { beat: region.waves ? "waves" : "boss", ref: "" };
  if (ci < 0) ci = beats.length;

  const L = new Lin(kit, 0, 24, abilitiesAt(spec, plan, 0));
  L.scale = scale;
  L.minGy = 14;
  L.maxGy = H - 5;
  L.run(2);
  const arrive = { x: 3.5, y: L.gy };
  for (const e of plan.exits.filter((e) => e.back)) {
    b.exit(e.to, { x: 0, y: L.gy - 4, w: 1, h: 4 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, 1.5, L.gy);
  }
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  for (const from of plan.incoming) if (from === plan.from || (ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, arrive.x, arrive.y);
  if (plan.from) b.anchor(`from:${plan.from}`, arrive.x, arrive.y);
  kit.safe.push({ x: arrive.x, y: arrive.y, r: 10 });
  b.waypoint(arrive.x, arrive.y);
  L.run(3);

  const usedKeys = new Set<string>();
  const placedDoors: GateSpec[] = [];
  const hostsFor = (i: number): HostSet => hostPlan.byBeat[i] ?? { landmarks: [], npcs: [], objects: [] };
  const mkCtx = (beat: BeatRef, index: number, hosts: HostSet): ChunkCtx => ({
    L, beat, index, hosts, bossId: region.boss || undefined,
    placeHosted: (x, gy) => placeHosts(b, spec, hosts, { x, y: gy }, (k) => ({ x: x + (k % 2 ? -3.5 : 3.5) * Math.ceil(k / 2), y: gy }), (id, lx, ly) => landmarkSetPiece(kit, id, lx, ly)),
  });
  const runBeat = (beat: BeatRef, index: number) => {
    // Last resort for very long beat lists: traversal beats give way to the arena.
    if (attempt >= 6 && ["platforming", "vertical", "moving_platforms", "hazards", "maze"].includes(beat.beat)) return;
    L.setAbilities(abilitiesAt(spec, plan, index));
    const c = mkCtx(beat, index, hostsFor(index));
    if (beat.beat === "key_door") {
      const dp = keyDoorPlan(ctx, kit.content, hostPlan, index, beat, usedKeys);
      c.doorGate = dp.gate; c.doorRef = dp.doorRef; placedDoors.push(dp.gate);
      if (dp.nook) { if (dp.nook.item) kit.chest(L.x - 3, L.gy, dp.nook.item); else kit.object("switch", L.x - 3, L.gy, { flag: dp.nook.flag! }); L.run(3); }
    }
    // Around an arena the other beats stay compact: the arena is the set piece.
    const v = COMPACT[beat.beat] ?? SIDE_CHUNKS[beat.beat] ?? SIDE_CHUNKS.landmark!;
    rng.pick(v)(c);
    L.run(2);
  };
  for (const e of hostPlan.extras) if (e.before <= ci) SIDE_CHUNKS[e.kind === "npc" ? "npc" : e.kind === "door" ? "key_door" : "landmark"]![0]!({ ...mkCtx({ beat: e.kind === "npc" ? "npc" : "landmark", ref: "" }, e.before, e.hosts), doorRef: e.ref, doorGate: e.kind === "door" ? gateSpec(spec.objects.find((o) => o.id === e.ref)?.gate) : undefined });
  for (let i = 0; i < ci; i++) if (beats[i]!.beat !== "exit") runBeat(beats[i]!, i);

  /* ------------------------------------------------------------ the arena */
  L.setAbilities(abilitiesAt(spec, plan, ci));
  arena(kit, L, fightBeat, ci, hostsFor(ci), region.boss);

  for (let i = ci + 1; i < beats.length; i++) if (beats[i]!.beat !== "exit") runBeat(beats[i]!, i);
  for (const e of hostPlan.extras) if (e.before > ci) SIDE_CHUNKS[e.kind === "npc" ? "npc" : "landmark"]![0]!(mkCtx({ beat: e.kind === "npc" ? "npc" : "landmark", ref: "" }, e.before, e.hosts));

  /* -------------------------------------------------------------- the exit */
  L.setAbilities(abilitiesAt(spec, plan, beats.length));
  const forward = plan.exits.filter((e) => !e.back);
  for (const e of forward) {
    if (e.gate?.kind === "ability") {
      L.run(2);
      if (!abilityObstacle(L, e.gate.ref, false)) { const d = L.gatehouse(2); kit.door(d + 0.5, L.gy, gateSpec(e.gate)); }
    } else if (e.gate && !placedDoors.some((g) => sameGate(g, gateSpec(e.gate))) && !(e.gate.kind === "boss" && e.gate.ref === region.boss)) {
      L.run(2);
      const d = L.gatehouse(2);
      kit.door(d + 0.5, L.gy, gateSpec(e.gate));
    }
  }
  L.run(6 + Math.max(0, forward.length - 1) * 4);
  forward.forEach((e, k) => {
    const last = k === forward.length - 1;
    const ex = last ? L.x - 1 : L.x - 6 - k * 4;
    b.exit(e.to, { x: ex, y: L.gy - 4, w: 1, h: 4 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, ex - 0.5, L.gy);
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, L.x - 3.5, L.gy);
  if (!forward.length) b.anchor("goal", L.x - 3.5, L.gy);
  b.waypoint(L.x - 1.5, L.gy);
  const fullW = L.x;
  const w = Math.min(L.x, MAX_W);
  b.crop(w);
  for (const x of [0, w - 1]) for (let y = 0; y < b.h; y++) if (b.get(x, y) === Tile.Empty && !(x === w - 1 && forward.length) && !(x === 0 && plan.exits.some((e) => e.back))) b.set(x, y, Tile.Solid);
  finishSide(kit);
  decorateSide(kit);
  return { area: b.finish(), w: fullW };
}

/**
 * The arena: tall walls with sealing doors at both ends, a flat floor and one
 * of a few platform patterns so the fight has verticality, the boss across
 * from the entrance, and a roof when the biome is enclosed.
 */
function arena(kit: SideKit, L: Lin, beat: BeatRef, index: number, hosts: HostSet, bossId: string) {
  const b = kit.b;
  const rng = kit.rng;
  const isBoss = beat.beat === "boss" || (!!bossId && beat.beat !== "waves");
  const w = Math.max(24, Math.round((isBoss ? 38 : 34) * SIZE_MUL[kit.plan.region.size] * L.scale));
  const exitGate = isBoss && bossId ? { kind: "boss", ref: bossId, n: 1 } : { kind: "clear", ref: "", n: 1 };
  L.run(2);
  const room = `${beat.beat}_${index}`;
  const d1 = L.gatehouse(2);
  const rx = L.x;
  L.run(w);
  const d2 = L.gatehouse(2);
  const top = Math.max(1, L.gy - 14);
  b.room(room, { x: rx - 2, y: top, w: w + 4, h: L.gy - top }, beat.beat, true, true);
  kit.door(d1 + 0.5, L.gy, undefined, { room });
  kit.door(d2 + 0.5, L.gy, exitGate, { room });
  if (kit.ceiling) b.fill(rx, 0, w, top, Tile.Solid);

  const r = Math.max(1, Math.min(2, L.rise));
  const cx = rx + Math.floor(w / 2);
  const pattern = rng.int(0, 2);
  if (pattern === 0) {
    // Twin ledges and a high centre perch.
    // Twin ledges and a long high bridge between them, each one hop up.
    L.kit.platform(rx + 4, L.gy - r, 5);
    L.kit.platform(rx + w - 9, L.gy - r, 5);
    L.kit.platform(rx + 10, L.gy - 2 * r, w - 20);
  } else if (pattern === 1) {
    // A low central dais flanked by ledges.
    b.fill(cx - 5, L.gy - 1, 10, 1, Tile.Solid);
    L.kit.platform(rx + 3, L.gy - r, 4);
    L.kit.platform(rx + w - 7, L.gy - r, 4);
    L.kit.platform(cx - 3, L.gy - 1 - r, 6);
  } else {
    // Two stubby pillars bridged high.
    b.fill(rx + 8, L.gy - r, 2, r, Tile.Solid);
    b.fill(rx + w - 10, L.gy - r, 2, r, Tile.Solid);
    L.kit.platform(rx + 10, L.gy - 2 * r, w - 20, Tile.OneWay);
  }
  b.waypoint(d1 + 0.5, L.gy);
  const c = { L, beat, index, hosts, placeHosted: () => {} } as ChunkCtx;
  if (isBoss) {
    const bx = rx + w - 9 + 0.5;
    if (bossId) b.spawn("boss", bossId, bx, L.gy, { room }); else { const e = kit.content.toughest(); if (e) b.spawn("enemy", e.id, bx, L.gy, { room }); }
    b.anchor("boss", bx, L.gy);
  } else if (beat.beat === "waves") {
    waveSpawns(c, { x0: rx, x1: rx + w, room });
  } else {
    kit.enemies(Math.max(2, kit.content.count(5)), rx + 4, rx + w - 2, { room, dormant: beat.beat === "ambush" });
  }
  // Set pieces hosted by the fight beat stand at the back of the arena.
  placeHosts(b, kit.spec, hosts, { x: cx + 0.5, y: L.gy }, (k) => ({ x: cx + 0.5 + (k % 2 ? -4 : 4) * Math.ceil(k / 2), y: L.gy }), (id, lx, ly) => landmarkSetPiece(kit, id, lx, ly));
  b.waypoint(d2 + 0.5, L.gy);
  L.run(2);
  L.wp();
  kit.zone({ x0: rx - 2, x1: L.x, y0: top, y1: L.gy, beat: beat.beat, mood: "tense" });
}
