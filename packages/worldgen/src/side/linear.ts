/**
 * side_linear: a left-to-right stage assembled from beat chunks.
 *
 * Order: a safe arrival run, then the region's beats in order with extra
 * pieces spliced in where the rules need them (key alcoves before key doors,
 * spots for NPCs and landmarks no beat hosts, filler traversal for larger
 * sizes), then ability gates and the exit at the far right.
 */
import { GEN_OWN_GATES, Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { flagSetSomewhere, gateReady, gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { abilitiesAt } from "../plan";
import { connector, keyNook, type ChunkCtx } from "./chunks";
import { FILLERS, SIDE_CHUNKS, pickChunk } from "./table";
import { decorateSide, finishSide, landmarkSetPiece } from "./finish";
import { fillSideEnemies } from "./fill";
import type { ExitPlan } from "../plan";
import { SideKit } from "./kit";
import { Lin } from "./lin";
import { abilityObstacle } from "./obstacles";
import { INDOOR } from "../content";

const H = 40;
const MAX_W = 266;

type Step =
  | { t: "beat"; beat: BeatRef; index: number }
  | { t: "nook"; index: number; paidIndex?: number; item?: string; flag?: string }
  | { t: "extra"; kind: "landmark" | "npc" | "door" | "objects"; hosts: HostSet; ref?: string; index: number }
  | { t: "filler"; index: number };

const TENSE = new Set(["gauntlet", "hazards", "ambush", "miniboss", "platforming", "moving_platforms", "waves", "vertical", "puzzle"]);

/**
 * Build, and if a long beat list overflows the stage width, rebuild with
 * shorter chunks and no filler until it fits.
 */
export function buildSideLinear(ctx: LayoutCtx): Area {
  let scale = 1;
  let last: { area: Area; w: number } | undefined;
  for (let attempt = 0; attempt < 8; attempt++) {
    last = buildLinearOnce(ctx, scale, attempt < 2 ? 0 : attempt < 4 ? 2 : 99, attempt);
    if (last.w <= MAX_W) return last.area;
    scale *= Math.max(0.45, (MAX_W / last.w) * 0.88);
  }
  return last!.area;
}

function buildLinearOnce(ctx: LayoutCtx, scale: number, fillerCut: number, attempt: number): { area: Area; w: number } {
  const { spec, plan } = ctx;
  const rng = attempt ? ctx.rng.fork("attempt", attempt) : ctx.rng;
  const region = plan.region;
  const b = new AreaBuilder(ctx.info, MAX_W * 2, H);
  const kit = new SideKit(b, spec, plan, rng.fork("kit"));
  kit.ceiling = INDOOR.has(region.biome);
  const hostPlan = planHosts(spec, kit.content, "side");

  /* -------------------------------------------------------------- sequence */
  const beats = region.beats.filter((x) => x.beat !== "exit");
  const steps: Step[] = [];
  const usedKeys = new Set<string>();
  const doorPlans = new Map<number, ReturnType<typeof keyDoorPlan>>();
  region.beats.forEach((beat, index) => {
    if (beat.beat === "key_door") doorPlans.set(index, keyDoorPlan(ctx, kit.content, hostPlan, index, beat, usedKeys));
  });
  region.beats.forEach((beat, index) => {
    for (const e of hostPlan.extras) if (e.before === index && e.kind !== "door") steps.push({ t: "extra", kind: e.kind, hosts: e.hosts, ref: e.ref, index });
    if (beat.beat === "exit") return;
    steps.push({ t: "beat", beat, index });
  });
  for (const e of hostPlan.extras) if (e.before >= region.beats.length && e.kind !== "door") steps.push({ t: "extra", kind: e.kind, hosts: e.hosts, ref: e.ref, index: region.beats.length });
  for (const e of hostPlan.extras) if (e.kind === "door") {
    // Gated door objects sit just before the next beat after their landmark, or before the exit.
    const pos = steps.findIndex((s) => s.t === "beat" && s.index >= e.before);
    const step: Step = { t: "extra", kind: "door", hosts: e.hosts, ref: e.ref, index: e.before };
    if (pos < 0) steps.push(step); else steps.splice(pos, 0, step);
  }
  // Key alcoves go two steps before their door, after the opening.
  for (const [index, dp] of doorPlans) if (dp.nook) {
    const di = steps.findIndex((s) => s.t === "beat" && s.index === index);
    const at = Math.max(Math.min(1, di), di - 1);
    steps.splice(at, 0, { t: "nook", index, paidIndex: steps[at]?.index, ...dp.nook });
  }
  // Traversal pieces (tunnels, tiers, islands, terraces) go between two calm
  // beats first, so the stage alternates breathing room and structure; the
  // count grows with size and shrinks when a long beat list must fit.
  const want = Math.max(0, Math.round({ S: 2, M: 3, L: 5 }[region.size] + Math.max(0, 7 - beats.length) * 0.5) - fillerCut);
  const calmStep = (s: Step | undefined) => !s || s.t !== "beat" || !TENSE.has(s.beat.beat);
  const slots: number[] = [];
  for (let i = 1; i < steps.length; i++) if (calmStep(steps[i - 1]) && calmStep(steps[i])) slots.push(i);
  for (let i = 1; i < steps.length && slots.length < want; i++) if (!slots.includes(i)) slots.push(i);
  const chosen = slots.slice(0, want).sort((a, z) => z - a);
  for (const at of chosen) steps.splice(at, 0, { t: "filler", index: steps[Math.min(at, steps.length - 1)]?.index ?? 0 });

  /* ------------------------------------------------------------------ build */
  const L = new Lin(kit, 0, 28, abilitiesAt(spec, plan, 0));
  L.scale = scale;
  L.run(2);
  const arrive = { x: 3.5, y: L.gy };
  const backs = plan.exits.filter((e) => e.back);
  for (const e of backs) {
    b.exit(e.to, { x: 0, y: L.gy - 4, w: 1, h: 4 }, gateSpec(e.gate));
    b.anchor(`to:${e.to}`, 1.5, L.gy);
  }
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  for (const from of plan.incoming) if (from === plan.from || (ctx.world.regions.get(from)?.order ?? 0) < plan.order) b.anchor(`from:${from}`, arrive.x, arrive.y);
  if (plan.from && !plan.incoming.includes(plan.from)) b.anchor(`from:${plan.from}`, arrive.x, arrive.y);
  kit.safe.push({ x: arrive.x, y: arrive.y, r: 12 });
  b.waypoint(arrive.x, arrive.y);
  L.run(4);

  const placedDoors: GateSpec[] = [];
  const ownGates = (spec.meta.gen ?? 1) >= GEN_OWN_GATES;
  const forward = plan.exits.filter((e) => !e.back);
  const exitDoors: { gate: GateSpec; ref: string }[] = [];
  const besidePath = (gate: GateSpec, ref: string | undefined, index: number, hasNook: boolean): "exit" | "room" | undefined => {
    if (!ownGates) return undefined;
    if (forward.length > 1 && forward.some((e) => sameGate(gateSpec(e.gate), gate)) && !(ref && exitDoors.some((d) => sameGate(d.gate, gate)))) return "exit";
    return hasNook || opensOnTheWay(ctx, gate, index) ? undefined : "room";
  };
  const setAside = (c: ChunkCtx, where: "exit" | "room", gate: GateSpec, ref: string | undefined) => {
    const hosted = c.hosts.landmarks.length + c.hosts.npcs.length + c.hosts.objects.length > 0;
    if (where === "exit" && ref) exitDoors.push({ gate, ref });
    if (hosted) SIDE_CHUNKS.landmark![0]!(c);
    if (where === "room") {
      const room = raisedRoom(L, gate, ref, 3);
      kit.chest(room.x + 1.5, room.y, kit.content.secretItem());
    }
  };
  let prevTense = false;
  let budgetHit = false;
  // Chunks already used in this stage are avoided while fresh ones remain.
  const used = new Set<unknown>();
  for (const s of steps) {
    if (L.x > MAX_W - 60) { budgetHit = true; if (s.t === "filler") continue; }
    if (L.x > MAX_W * 2 - 90) break;
    L.setAbilities(abilitiesAt(spec, plan, s.index, s.t === "nook" ? s.paidIndex : undefined));
    const hosts: HostSet = s.t === "beat" ? hostPlan.byBeat[s.index]! : s.t === "extra" ? s.hosts : { landmarks: [], npcs: [], objects: [] };
    const c: ChunkCtx = {
      L,
      beat: s.t === "beat" ? s.beat : { beat: s.t === "nook" ? "key_door" : s.t === "filler" ? "platforming" : s.kind === "door" ? "key_door" : s.kind === "npc" ? "npc" : "landmark", ref: "" },
      index: s.index,
      hosts,
      bossId: region.boss || undefined,
      placeHosted: (x, gy) => hostAt(kit, hosts, x, gy),
    };
    connector(L, prevTense);
    if (s.t === "beat") {
      const dp = doorPlans.get(s.index);
      const aside = dp && besidePath(dp.gate, dp.doorRef, s.index, !!dp.nook);
      if (dp && aside) { setAside(c, aside, dp.gate, dp.doorRef); prevTense = false; continue; }
      if (dp) { c.doorGate = dp.gate; c.doorRef = dp.doorRef; placedDoors.push(dp.gate); }
      const variants = SIDE_CHUNKS[s.beat.beat] ?? SIDE_CHUNKS.platforming!;
      { const v = pickChunk(variants, used, L.abilities, rng); used.add(v); if (process.env.WG_TRACE) console.log("beat", s.beat.beat, v.name, L.x); v(c); }
      prevTense = TENSE.has(s.beat.beat);
    } else if (s.t === "nook") {
      if (s.item) keyNook(c, s.item);
      else leverNook(c, s.flag!);
      prevTense = true;
    } else if (s.t === "filler") {
      if (budgetHit) continue;
      { const f = pickChunk(FILLERS, used, L.abilities, rng); used.add(f); if (process.env.WG_TRACE) console.log("filler", f.name, L.x); f(c); }
      prevTense = true;
    } else if (s.kind === "door") {
      const o = spec.objects.find((x) => x.id === s.ref);
      c.doorGate = o?.gate ? { kind: o.gate.kind, ref: o.gate.ref, n: o.gate.n } : undefined;
      c.doorRef = s.ref;
      const aside = c.doorGate && besidePath(c.doorGate, s.ref, s.index, false);
      if (c.doorGate && aside) { setAside(c, aside, c.doorGate, s.ref); prevTense = false; continue; }
      if (c.doorGate) placedDoors.push(c.doorGate);
      SIDE_CHUNKS.key_door![0]!(c);
      prevTense = false;
    } else {
      (s.kind === "npc" ? SIDE_CHUNKS.npc! : SIDE_CHUNKS.landmark!)[0]!(c);
      prevTense = false;
    }
  }

  /* ------------------------------------------------------------- the exit */
  L.setAbilities(abilitiesAt(spec, plan, region.beats.length));
  connector(L, prevTense);
  const hall = L.x - 0.5;
  const hallY = L.gy;
  const last = ownGates ? lastExits(forward) : forward;
  const takeDoor = (g: GateSpec | undefined) => {
    const k = exitDoors.findIndex((d) => sameGate(d.gate, g));
    return k < 0 ? undefined : exitDoors.splice(k, 1)[0]!.ref;
  };
  for (const e of forward.filter((x) => !last.includes(x)).sort((p, q) => Number(!!p.gate) - Number(!!q.gate))) {
    const g = gateSpec(e.gate);
    const ref = takeDoor(g);
    L.run(3);
    const foot = L.x - 0.5;
    if (g && ref) {
      const room = raisedRoom(L, g, ref, 3);
      b.exit(e.to, { x: room.x + 2, y: room.y - 3, w: 1, h: 3 }, exitGateFor(e.gate));
      b.anchor(`to:${e.to}`, room.porch, room.y);
      b.decoKey(`objtype:door:${region.biome}`, room.x + 2.5, room.y, "back");
    } else {
      const passed = placedDoors.some((p) => sameGate(p, g));
      doorwayExit(L, e, L.x + 2, passed ? exitGateFor(e.gate) : g);
      L.run(5);
    }
    if (plan.incoming.includes(e.to) && !b.anchors[`from:${e.to}`]) b.anchor(`from:${e.to}`, foot, L.gy);
  }
  for (const e of last) {
    const ref = ownGates ? takeDoor(gateSpec(e.gate)) : undefined;
    if (ref) {
      L.run(3);
      const d = L.gatehouse(2);
      kit.door(d + 0.5, L.gy, gateSpec(e.gate), {}, ref);
      placedDoors.push(gateSpec(e.gate)!);
      b.waypoint(d + 0.5, L.gy);
      L.run(3);
    } else if (e.gate?.kind === "ability") {
      L.run(3);
      if (!abilityObstacle(L, e.gate.ref, false)) {
        const d = L.gatehouse(2);
        kit.door(d + 0.5, L.gy, gateSpec(e.gate));
        placedDoors.push(gateSpec(e.gate)!);
      } else placedDoors.push(gateSpec(e.gate)!);
      L.run(3);
    } else if (e.gate && !placedDoors.some((g) => sameGate(g, gateSpec(e.gate)))) {
      L.run(3);
      const d = L.gatehouse(2);
      kit.door(d + 0.5, L.gy, gateSpec(e.gate));
      placedDoors.push(gateSpec(e.gate)!);
      b.waypoint(d + 0.5, L.gy);
    }
  }
  const x0 = L.x;
  L.run(6 + Math.max(0, last.length - 1) * 5);
  L.wp();
  // Extra forward exits are doorways on the final stretch; the main one is the right edge.
  // A doorway stands on a ledge one step above the floor, so walking past it
  // along the floor (arriving back from a later region, say) never takes it by
  // accident: the player steps up into the doorway on purpose.
  last.forEach((e, k) => {
    if (k < last.length - 1) { doorwayExit(L, e, x0 + 3 + k * 5, exitGateFor(e.gate)); return; }
    b.exit(e.to, { x: L.x - 1, y: L.gy - 4, w: 1, h: 4 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, L.x - 1.5, L.gy);
  });
  if (ownGates && last.some((e) => e.gate)) for (const from of plan.incoming) if (!b.anchors[`from:${from}`] && (forward.length > 1 || forward[0]!.to !== from)) b.anchor(`from:${from}`, hall, hallY);
  // Arrivals from later regions land at this end.
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, L.x - 3.5, L.gy);
  if (!forward.length) b.anchor("goal", L.x - 3.5, L.gy);
  b.waypoint(L.x - 1.5, L.gy);
  // Bookend walls keep the player in the stage.
  const fullW = L.x;
  const w = Math.min(L.x, MAX_W);
  b.crop(w);
  for (const x of [0, w - 1]) for (let y = 0; y < b.h; y++) if (b.get(x, y) === Tile.Empty && !(x === w - 1 && forward.length) && !(x === 0 && backs.length)) b.set(x, y, Tile.Solid);
  // A long stage with almost nobody in it plays as an empty walk: top up to the enemy floor.
  fillSideEnemies(kit, w);
  finishSide(kit);
  decorateSide(kit);
  return { area: b.finish(), w: fullW };
}

/**
 * The gate an Exit carries. Keys are consumed by the door that honours them,
 * so a key-gated exit relies on its door and carries no gate of its own.
 */
export function exitGateFor(g: Parameters<typeof gateSpec>[0]): GateSpec | undefined {
  return g && g.kind !== "key" ? gateSpec(g) : undefined;
}

function lastExits(forward: ExitPlan[]): ExitPlan[] {
  const twin = forward.find((e) => e.gate?.kind === "key" && forward.some((o) => o !== e && sameGate(gateSpec(o.gate), gateSpec(e.gate))));
  if (twin) return forward.filter((e) => sameGate(gateSpec(e.gate), gateSpec(twin.gate)));
  return forward.length ? [forward.find((e) => !e.gate) ?? forward[forward.length - 1]!] : [];
}

function doorwayExit(L: Lin, e: ExitPlan, x: number, gate: GateSpec | undefined) {
  const { kit, b } = L;
  const y = L.gy - Math.max(1, Math.min(2, L.rise));
  kit.platform(x - 1, y, 3);
  b.exit(e.to, { x, y: y - 4, w: 1, h: 4 }, gate);
  b.anchor(`to:${e.to}`, x - 0.5, y);
  b.decoKey(`objtype:door:${b.biome}`, x + 0.5, y, "back");
}

function opensOnTheWay(ctx: LayoutCtx, gate: GateSpec, index: number): boolean {
  const { spec, plan, world } = ctx;
  const beats = plan.region.beats;
  const end = beats.findIndex((x) => x.beat === "exit" || x.beat === "boss");
  const passed = (at: string) => index >= (end > 0 ? end : beats.length) || beats.some((x, i) => i < index && x.beat === "landmark" && x.ref === at);
  const earlier = (region: string) => (world.regions.get(region)?.order ?? 99) < plan.order;
  if (gate.kind === "flag") {
    const sources = spec.objects.filter((o) => o.flag === gate.ref);
    return sources.length ? sources.some((o) => earlier(o.region) || (o.region === plan.region.id && passed(o.at))) : flagSetSomewhere(spec, gate.ref);
  }
  if (gateReady(ctx, gate, index)) return true;
  return gate.kind === "key" && spec.objects.some((o) => o.region === plan.region.id && o.item === gate.ref && o.type !== "door" && passed(o.at));
}

function raisedRoom(L: Lin, gate: GateSpec, ref: string | undefined, inner: number): { x: number; y: number; porch: number } {
  const { kit } = L;
  const lift = Math.floor(L.j.H + 1.6) + 1;
  const rise = Math.min(3, L.rise);
  L.run(2);
  for (let up = rise; up < lift; up += rise) {
    kit.platform(L.x, L.gy - up, 3);
    L.run(3);
  }
  const y = L.gy - lift;
  kit.platform(L.x, y, 6);
  L.run(6);
  const d = L.x;
  kit.block(d, y, inner + 2, 1);
  kit.block(d, y - 4, inner + 2, 1);
  kit.block(d + inner + 1, y - 4, 1, 4);
  kit.door(d + 0.5, y, gate, {}, ref);
  L.run(inner + 4);
  return { x: d + 1, y, porch: d - 0.5 };
}

/** A lever on a shelf for a door with no key in the game. */
function leverNook(c: ChunkCtx, flag: string) {
  const { L } = c;
  L.run(3);
  const sx = L.x;
  L.run(6);
  const py = L.gy - L.rise;
  L.kit.platform(sx + 1, py, 4);
  L.kit.object("switch", sx + 3, py, { flag });
  L.b.waypoint(sx + 3, py);
  L.kit.enemies(L.kit.content.count(1), sx, L.x);
  L.run(2);
}

/** Landmarks at the centre, NPCs and objects spread either side on the same ground. */
function hostAt(kit: SideKit, hosts: HostSet, x: number, gy: number) {
  const offsets = [0, -3.5, 3.5, -6, 6, -8, 8];
  const own = (ox: number) => (kit.ownSpots ? kit.nearestOwn(ox, groundAround(kit, x, gy)) : undefined);
  placeHosts(kit.b, kit.spec, hosts, (!hosts.landmarks.length && own(x)) || { x, y: gy }, (i) => {
    const spot = own(x + offsets[i % offsets.length]!);
    if (spot) return spot;
    for (let k = i; k < offsets.length + i; k++) {
      const ox = x + offsets[k % offsets.length]!;
      if (kit.standable(Math.floor(ox), gy)) return { x: ox, y: gy };
    }
    return { x: x + i * 0.8, y: gy };
  }, (id, lx, ly) => landmarkSetPiece(kit, id, lx, ly));
  if (hosts.npcs.length) kit.safe.push({ x, y: gy, r: 6 });
}

function groundAround(kit: SideKit, x: number, gy: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const door = (cx: number, y: number) => kit.b.spawns.some((s) => !!s.props?.h && Math.abs(s.x - cx) < 1 && Math.abs(s.y - y) < 3);
  for (const dir of [-1, 1]) {
    let y = gy;
    for (let k = dir < 0 ? 0 : 1; k <= 14; k++) {
      const cx = Math.floor(x) + dir * k;
      const next = [0, -1, 1, -2, 2].map((d) => y + d).find((t) => kit.standable(cx, t) && kit.b.get(cx, t) === Tile.Solid);
      if (next === undefined || door(cx + 0.5, next)) break;
      y = next;
      out.push({ x: cx + 0.5, y });
    }
  }
  return out;
}
