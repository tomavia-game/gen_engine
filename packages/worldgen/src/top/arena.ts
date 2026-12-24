/**
 * top_arena: a large open arena for wave survival or a boss, with scattered
 * cover laid out with mirror symmetry so no side is a trap. A small yard to
 * the south holds the arrival and the calm beats; the arena's gate seals
 * behind the player, and the way on to the north opens when the fight ends.
 */
import { GEN_ARENA_PYLONS, Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { SIZE_MUL } from "../content";
import { placeHosts, planHosts, type HostSet } from "../hosts";
import { gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { exitGateFor } from "../side/linear";
import { roomBeat, terrainFirst } from "./beats";
import { decorateTop, landmarkTop } from "./decor";
import { TopKit, type Rect } from "./kit";
import { fillPockets } from "./rooms";

const FIGHT = new Set(["waves", "boss", "miniboss", "ambush", "combat_room", "gauntlet"]);

const RIM: readonly (readonly [number, number])[] = [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]];

export function buildTopArena(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const mul = SIZE_MUL[region.size];
  const AW = Math.round(54 * mul), AH = Math.round(40 * mul);
  const yardH = 14;
  const W = AW + 6, H = Math.min(90, AH + yardH + 10);
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new TopKit(b, spec, plan, rng.fork("kit"));
  const hostPlan = planHosts(spec, kit.content, "top");

  const arena: Rect = { x: 3, y: 5, w: AW, h: AH };
  const yard: Rect = { x: Math.round(W / 2 - 9), y: arena.y + arena.h + 3, w: 18, h: yardH - 4 };
  const acx = arena.x + arena.w / 2, acy = arena.y + arena.h / 2;
  kit.carveBlob(acx, acy, arena.w / 2 - 1, arena.h / 2 - 1);
  kit.carveBlob(yard.x + yard.w / 2, yard.y + yard.h / 2, yard.w / 2, yard.h / 2);
  // Gate passage between the yard and the arena.
  const gx = Math.floor(W / 2) - 1;
  for (let y = Math.floor(acy); y <= yard.y + 2; y++) for (let d = 0; d < 3; d++) { kit.carve(gx + d, y, y > arena.y + arena.h - 6); kit.keep.add(y * W + gx + d); }

  // Mirrored cover: generated on the west half, reflected to the east.
  const clearR = Math.min(arena.w, arena.h) * 0.16;
  const pieces = Math.round(5 * mul);
  const setMirror = (x: number, y: number, t: number) => {
    for (const mx of [x, Math.round(2 * acx - x - 1)]) for (const my of [y, Math.round(2 * acy - y - 1)])
      if (kit.isFloor(mx, my) && !kit.keep.has(my * W + mx)) b.set(mx, my, t);
  };
  // The bones of the arena: an inner ring of low walls broken at the
  // diagonals (cover you can shoot over), an outer ring of pillars, and kiting
  // lanes between them.
  const rx = arena.w / 2 - 2, ry = arena.h / 2 - 2;
  for (let a = 0; a < Math.PI / 2; a += 0.03) {
    const gap = Math.abs(a - Math.PI / 4) < 0.22 || a < 0.12 || a > Math.PI / 2 - 0.12;
    if (gap) continue;
    setMirror(Math.round(acx + Math.cos(a) * rx * 0.38), Math.round(acy + Math.sin(a) * ry * 0.38), Tile.Low);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k + 0.5) * (Math.PI / 2 / 3);
    const x = Math.round(acx + Math.cos(a) * rx * 0.72), y = Math.round(acy + Math.sin(a) * ry * 0.72);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) setMirror(x + dx!, y + dy!, Tile.Solid);
  }
  if (kit.content.difficulty >= 5) {
    // Spike patches near the rim punish lazy circling.
    const a = rng.range(0.3, 1.2);
    const x = Math.round(acx + Math.cos(a) * rx * 0.55), y = Math.round(acy + Math.sin(a) * ry * 0.55);
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) setMirror(x + dx, y + dy, Tile.Hazard);
  }
  for (let k = 0; k < pieces; k++) {
    const x = Math.round(arena.x + 3 + rng.next() * (arena.w / 2 - 6));
    const y = Math.round(arena.y + 3 + rng.next() * (arena.h - 6));
    if (Math.hypot(x - acx, y - acy) < clearR) continue;
    const kind = rng.int(0, 3);
    const cells: [number, number, number][] = [];
    if (kind === 0) { for (let d = -1; d <= 1; d++) cells.push(rng.chance(0.5) ? [x + d, y, Tile.Low] : [x, y + d, Tile.Low]); }
    else if (kind === 1) { cells.push([x, y, Tile.Solid], [x + 1, y, Tile.Solid], [x, y + 1, Tile.Solid], [x + 1, y + 1, Tile.Solid]); }
    else if (kind === 2) { cells.push([x, y, Tile.Solid]); if (rng.chance(0.6)) cells.push([x + 1, y + 1, Tile.Low]); }
    else { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) cells.push([x + dx, y + dy, Tile.Pit]); }
    for (const [cx, cy, t] of cells) for (const mx of [cx, Math.round(2 * acx - cx - 1)]) {
      if (kit.isFloor(mx, cy) && !kit.keep.has(cy * W + mx)) b.set(mx, cy, t);
    }
  }
  fillPockets(kit, { x: arena.x - 1, y: arena.y - 1, w: arena.w + 2, h: arena.h + 2 }, Math.floor(acx), Math.floor(acy));

  /* ------------------------------------------------------------- beats */
  const beats = region.beats.map((beat, index) => ({ beat, index, hosts: hostPlan.byBeat[index]! })).filter((x) => x.beat.beat !== "exit");
  for (const e of hostPlan.extras) if (e.fight === undefined) beats.push({ beat: { beat: e.kind === "npc" ? "npc" : "landmark", ref: "" }, index: e.before - 0.5, hosts: e.hosts });
  beats.sort((a, z) => a.index - z.index);
  const fight = beats.find((m) => FIGHT.has(m.beat.beat)) ?? { beat: { beat: region.boss ? "boss" : "waves", ref: "" } as BeatRef, index: beats.length, hosts: { landmarks: [], npcs: [], objects: [] } as HostSet };
  const fights = beats.filter((m) => FIGHT.has(m.beat.beat));
  const calm = beats.filter((m) => !FIGHT.has(m.beat.beat));
  const room = `arena_${fight.index}`;
  b.room(room, arena, fight.beat.beat, true, true);
  const usedKeys = new Set<string>();
  const placed: GateSpec[] = [];
  terrainFirst(calm).forEach((m, k) => {
    if (m.beat.beat === "key_door") {
      const dp = keyDoorPlan(ctx, kit.content, hostPlan, m.index, m.beat, usedKeys);
      kit.door(gx, yard.y - 2, 3, 1, dp.gate, {}, dp.doorRef);
      placed.push(dp.gate);
      if (dp.nook?.item) { const p = kit.freeNear(yard.x + 2, yard.y + 2); kit.chest(p.x, p.y, dp.nook.item); }
      if (dp.nook?.flag) { const p = kit.freeNear(yard.x + yard.w - 3, yard.y + 2); kit.object("switch", p.x, p.y, { flag: dp.nook.flag }); }
      return;
    }
    roomBeat(kit, yard, m.beat, Math.floor(m.index), m.hosts, k, calm.length, undefined, k === 0);
  });
  // The arena gate belongs to the arena so it seals once the fight starts.
  kit.door(gx, arena.y + arena.h + 1, 3, 1, undefined, { room });
  (fights.length ? fights : [fight]).forEach((m) => roomBeat(kit, arena, m.beat, Math.floor(m.index), m.hosts, 0, 1, room, false));
  if (!fights.length && !region.boss) roomBeat(kit, arena, { beat: "waves", ref: "" }, beats.length, { landmarks: [], npcs: [], objects: [] }, 0, 1, room, false);
  hostPlan.extras.filter((e) => e.fight !== undefined).forEach((e, k) => {
    const [dx, dy] = RIM[k % RIM.length]!;
    const used: { x: number; y: number }[] = [];
    const spot = (ox: number) => {
      const p = kit.freeNear(Math.round(acx + dx * (arena.w / 2 - 4)) + ox, Math.round(acy + dy * (arena.h / 2 - 4)), used);
      used.push(p);
      return { x: p.x + 0.5, y: p.y + 0.5 };
    };
    placeHosts(b, spec, e.hosts, spot(0), (i) => spot((i % 2 ? -3 : 3) * Math.ceil(i / 2)), (id, x, y) => landmarkTop(kit, id, x, y));
  });
  // A boss whose beat follows the waves arrives when the last wave is cleared (issue #68): its spawn is
  // dormant and the sim wakes it when the area's waves are done (logic/waves.ts), so its intro plays then.
  // Only when the region really runs waves (a waves setting and enemies to fill them), or it would never wake.
  const wavesAt = fights.find((m) => m.beat.beat === "waves")?.index;
  const bossAt = fights.find((m) => m.beat.beat === "boss")?.index;
  // Not in an open world: there a special region's fight is a mission stage the player (and the
  // per-mission playtest) may reach with the waves never started, and a dormant boss would never wake.
  if (!ctx.spec.open && region.boss && region.waves && region.enemies.length && wavesAt !== undefined && bossAt !== undefined && wavesAt < bossAt) {
    for (const sp of b.spawns) if (sp.kind === "boss" && sp.ref === region.boss) sp.dormant = true;
  }
  // Pylons a defend stage names stand in the arena, between its centre and the wave spawn points, where the
  // attackers reach them (issue #69). Only arenas with such a stage change, and only from generator version
  // GEN_ARENA_PYLONS: stored games with a defend stage (built before) keep their world as published.
  const defended = (spec.meta.gen ?? 1) < GEN_ARENA_PYLONS ? new Set<string>() : new Set(spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "defend").map((st) => st.objective.ref));
  const targets = spec.objects.filter((o) => o.region === region.id && o.type === "pylon" && defended.has(o.id)).map((o) => o.id);
  if (targets.length) {
    const spawnsAt = [0, 1, 2, 3].map((i) => b.anchors[`wave_spawn:${i}`]).filter((p): p is { x: number; y: number } => !!p);
    const placed: { x: number; y: number }[] = [];
    let k = 0;
    for (const sp of b.spawns) {
      if (sp.kind !== "object" || !targets.includes(sp.ref)) continue;
      const to = spawnsAt.length ? spawnsAt[k % spawnsAt.length]! : { x: acx, y: acy };
      k++;
      const p = kit.freeNear(Math.floor((acx + to.x) / 2), Math.floor((acy + to.y) / 2), placed);
      placed.push(p);
      sp.x = p.x + 0.5;
      sp.y = p.y + 0.5;
    }
  }

  /* ------------------------------------------------------------- exits */
  const arrive = { x: W / 2, y: yard.y + yard.h - 1.5 };
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  if (plan.from) b.anchor(`from:${plan.from}`, arrive.x, arrive.y);
  for (const from of plan.incoming) if ((ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, arrive.x, arrive.y);
  kit.safe.push({ x: arrive.x, y: arrive.y, r: 6 });
  plan.exits.filter((e) => e.back).forEach((e, k) => {
    const x = Math.floor(W / 2) - 1 + (k ? 4 * k : 0);
    for (let y = yard.y + yard.h - 2; y < H; y++) for (let d = 0; d < 3; d++) { kit.carve(x + d, y, true); b.set(x + d, y, Tile.Empty, 0); kit.keep.add(y * W + x + d); }
    b.exit(e.to, { x, y: H - 1, w: 3, h: 1 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, x + 1.5, H - 2.5);
  });
  const fightGate: GateSpec = region.boss && fight.beat.beat === "boss" ? { kind: "boss", ref: region.boss, n: 1 } : { kind: "clear", ref: "", n: 1 };
  plan.exits.filter((e) => !e.back).forEach((e, k) => {
    const x = Math.floor(W / 2) - 1 + (k - 0) * 5 - (k ? 0 : 0);
    for (let y = 0; y <= Math.floor(acy) - 4; y++) for (let d = 0; d < 3; d++) { kit.carve(x + d, y, true); b.set(x + d, y, Tile.Empty, 0); kit.keep.add(y * W + x + d); }
    const g = gateSpec(e.gate);
    // The way on opens with the fight's end, and with the connection's gate if it has its own.
    kit.door(x, arena.y - 1, 3, 1, g && !placed.some((p) => sameGate(p, g)) && g.kind !== "boss" ? g : fightGate, { room });
    b.exit(e.to, { x, y: 0, w: 3, h: 1 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, x + 1.5, arena.y + 1.5);
  });
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, W / 2, arena.y + 2.5);
  if (!plan.exits.some((e) => !e.back)) b.anchor("goal", acx, acy);
  b.waypoint(arrive.x, arrive.y);
  b.waypoint(W / 2, acy);
  b.waypoint(W / 2, arena.y + 1.5);
  kit.zone({ ...yard, beat: "yard", mood: "calm" });
  kit.zone({ ...arena, beat: fight.beat.beat, mood: "tense" });
  decorateTop(kit);
  return b.finish();
}
