/**
 * side_linear: a left-to-right stage assembled from beat chunks.
 *
 * Order: a safe arrival run, then the region's beats in order with extra
 * pieces spliced in where the rules need them (key alcoves before key doors,
 * spots for NPCs and landmarks no beat hosts, filler traversal for larger
 * sizes), then ability gates and the exit at the far right.
 */
import { Tile, type Area, type BeatRef } from "@gen/spec";
import { AreaBuilder, type GateSpec } from "../canvas";
import { SIZE_MUL } from "../content";
import { planHosts, placeHosts, type HostSet } from "../hosts";
import { gateSpec, keyDoorPlan, sameGate, type LayoutCtx } from "../layout";
import { abilitiesAt } from "../plan";
import { SIDE_CHUNKS, FILLERS, connector, keyNook, type ChunkCtx } from "./chunks";
import { decorateSide, finishSide, landmarkSetPiece } from "./finish";
import { SideKit } from "./kit";
import { Lin } from "./lin";
import { abilityObstacle } from "./obstacles";
import { INDOOR } from "../content";

const H = 40;
const MAX_W = 266;

type Step =
  | { t: "beat"; beat: BeatRef; index: number }
  | { t: "nook"; index: number; item?: string; flag?: string }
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
    last = buildLinearOnce(ctx, scale, attempt === 0, attempt);
    if (process.env.LIN_DEBUG) console.log("linear attempt", attempt, scale.toFixed(2), last.w);
    if (last.w <= MAX_W) return last.area;
    scale *= Math.max(0.45, (MAX_W / last.w) * 0.88);
  }
  return last!.area;
}

function buildLinearOnce(ctx: LayoutCtx, scale: number, allowFillers: boolean, attempt: number): { area: Area; w: number } {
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
    steps.splice(at, 0, { t: "nook", index, ...dp.nook });
  }
  // Larger regions get filler traversal between the tense beats.
  const fillers = !allowFillers ? 0 : Math.round((SIZE_MUL[region.size] - 0.8) * 4 + Math.max(0, 6 - beats.length) * 0.5);
  for (let k = 0; k < fillers; k++) {
    const at = 1 + Math.floor(((k + 1) * (steps.length - 1)) / (fillers + 1));
    steps.splice(at, 0, { t: "filler", index: steps[Math.min(at, steps.length - 1)]?.index ?? 0 });
  }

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
  let prevTense = false;
  let budgetHit = false;
  for (const s of steps) {
    if (L.x > MAX_W - 60) { budgetHit = true; if (s.t === "filler") continue; }
    if (L.x > MAX_W * 2 - 90) break;
    L.setAbilities(abilitiesAt(spec, plan, s.index));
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
      if (dp) { c.doorGate = dp.gate; c.doorRef = dp.doorRef; placedDoors.push(dp.gate); }
      const variants = SIDE_CHUNKS[s.beat.beat] ?? SIDE_CHUNKS.platforming!;
      rng.pick(variants)(c);
      prevTense = TENSE.has(s.beat.beat);
    } else if (s.t === "nook") {
      if (s.item) keyNook(c, s.item);
      else leverNook(c, s.flag!);
      prevTense = true;
    } else if (s.t === "filler") {
      if (budgetHit) continue;
      rng.pick(FILLERS)(c);
      prevTense = true;
    } else if (s.kind === "door") {
      const o = spec.objects.find((x) => x.id === s.ref);
      c.doorGate = o?.gate ? { kind: o.gate.kind, ref: o.gate.ref, n: o.gate.n } : undefined;
      c.doorRef = s.ref;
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
  const forward = plan.exits.filter((e) => !e.back);
  for (const e of forward) {
    if (e.gate?.kind === "ability") {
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
  L.run(6 + Math.max(0, forward.length - 1) * 5);
  L.wp();
  // Extra forward exits are doorways on the final stretch; the main one is the right edge.
  forward.forEach((e, k) => {
    const last = k === forward.length - 1;
    const ex = last ? L.x - 1 : x0 + 3 + k * 5;
    b.exit(e.to, { x: ex, y: L.gy - 4, w: 1, h: 4 }, exitGateFor(e.gate));
    b.anchor(`to:${e.to}`, ex - 1 + 0.5, L.gy);
    if (!last) b.decoKey(`objtype:door:${region.biome}`, ex + 0.5, L.gy, "back");
  });
  // Arrivals from later regions land at this end.
  for (const from of plan.incoming) if (!b.anchors[`from:${from}`]) b.anchor(`from:${from}`, L.x - 3.5, L.gy);
  if (!forward.length) b.anchor("goal", L.x - 3.5, L.gy);
  b.waypoint(L.x - 1.5, L.gy);
  // Bookend walls keep the player in the stage.
  const fullW = L.x;
  const w = Math.min(L.x, MAX_W);
  b.crop(w);
  for (const x of [0, w - 1]) for (let y = 0; y < b.h; y++) if (b.get(x, y) === Tile.Empty && !(x === w - 1 && forward.length) && !(x === 0 && backs.length)) b.set(x, y, Tile.Solid);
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
  placeHosts(kit.b, kit.spec, hosts, { x, y: gy }, (i) => {
    for (let k = i; k < offsets.length + i; k++) {
      const ox = x + offsets[k % offsets.length]!;
      if (kit.standable(Math.floor(ox), gy)) return { x: ox, y: gy };
    }
    return { x: x + i * 0.8, y: gy };
  }, (id, lx, ly) => landmarkSetPiece(kit, id, lx, ly));
  if (hosts.npcs.length) kit.safe.push({ x, y: gy, r: 6 });
}
