/**
 * What every layout generator receives, and the shared gate decisions
 * (which key a key_door wants, whether an exit needs its own door).
 */
import type { Area, BeatRef, GameSpec, Gate } from "@gen/spec";
import type { AreaInfo, GateSpec } from "./canvas";
import type { Content } from "./content";
import type { HostPlan } from "./hosts";
import type { RegionPlan, WorldPlan } from "./plan";
import type { Rng } from "./rng";

export interface LayoutCtx {
  spec: GameSpec;
  world: WorldPlan;
  plan: RegionPlan;
  rng: Rng;
  info: AreaInfo;
}

export type LayoutFn = (ctx: LayoutCtx) => Area;

export function areaInfo(spec: GameSpec, plan: RegionPlan): AreaInfo {
  const r = plan.region;
  return { regionId: r.id, view: spec.meta.view, layout: r.layout, biome: r.biome, palette: r.palette, lighting: r.lighting, weather: r.weather };
}

export interface KeyDoorPlan {
  gate: GateSpec;
  /** Spec object id when the beat names a door object. */
  doorRef?: string;
  /** Something must be placed earlier in the region to open it. */
  nook?: { item?: string; flag?: string };
}

const toGate = (g: Gate): GateSpec => ({ kind: g.kind, ref: g.ref, n: g.n });

/** Is item `id` obtainable before beat `i` without worldgen placing it? */
function itemAvailable(spec: GameSpec, plan: RegionPlan, id: string, i: number): boolean {
  if (plan.itemsOnEntry.has(id)) return true;
  const beats = plan.region.beats;
  for (let k = 0; k < i; k++) if (beats[k]!.beat === "treasure" && beats[k]!.ref === id) return true;
  // A container counts only when it stands at a landmark whose beat comes before the door: one placed
  // later (or wherever the generator finds room) may end up behind the very door it opens.
  return spec.objects.some((o) => {
    if (o.region !== plan.region.id || o.item !== id || o.type === "door" || !o.at) return false;
    const k = beats.findIndex((b) => b.beat === "landmark" && b.ref === o.at);
    return k >= 0 && k < i;
  });
}

export function keyDoorPlan(ctx: LayoutCtx, content: Content, hosts: HostPlan, i: number, beat: BeatRef, used: Set<string>): KeyDoorPlan {
  const { spec, plan } = ctx;
  const obj = hosts.doorOfBeat.get(i);
  let gate: GateSpec | undefined = obj?.gate ? toGate(obj.gate) : undefined;
  if (!gate && beat.ref) {
    const it = content.item(beat.ref);
    if (it && (it.kind === "key" || it.kind === "quest")) gate = { kind: "key", ref: it.id, n: 1 };
  }
  if (!gate) {
    const k = content.keyFor(i, used);
    if (k) gate = { kind: "key", ref: k.item, n: 1 };
  }
  if (!gate) {
    const flag = `${plan.region.id}_seal_${i}`;
    return { gate: { kind: "flag", ref: flag, n: 1 }, doorRef: obj?.id, nook: { flag } };
  }
  if (gate.kind === "key" || gate.kind === "items") used.add(gate.ref);
  const res: KeyDoorPlan = { gate, doorRef: obj?.id };
  if ((gate.kind === "key" || gate.kind === "items") && !itemAvailable(spec, plan, gate.ref, i)) res.nook = { item: gate.ref };
  if (gate.kind === "flag" && !flagSetSomewhere(spec, gate.ref)) res.nook = { flag: gate.ref };
  return res;
}

/** A flag some rule, dialogue, quest or object already sets. */
export function flagSetSomewhere(spec: GameSpec, flag: string): boolean {
  const acts = [
    ...spec.rules.flatMap((r) => r.do),
    ...spec.dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)])),
    ...spec.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((s) => s.then)]),
  ];
  return acts.some((a) => a.do === "set_flag" && a.ref === flag) || spec.objects.some((o) => o.flag === flag);
}

/**
 * How many of an item the player can hold before beat `beatIndex` of this
 * region: sources in regions reached earlier (treasure beats, chests and
 * pickups, boss drops), earlier treasure beats here, and grants by dialogue,
 * rules and quests (counted as available, wherever they are).
 */
export function itemCountBefore(ctx: LayoutCtx, id: string, beatIndex: number): number {
  const { spec, world, plan } = ctx;
  let n = spec.player.items.filter((i) => i.item === id).reduce((s, i) => s + i.n, 0);
  for (const rp of world.ordered) {
    const earlier = rp.order < plan.order;
    const here = rp === plan;
    if (!earlier && !here) continue;
    rp.region.beats.forEach((b, i) => { if (b.beat === "treasure" && b.ref === id && (earlier || i < beatIndex)) n++; });
    if (earlier) {
      n += spec.objects.filter((o) => o.region === rp.region.id && o.item === id && ["chest", "pickup", "breakable"].includes(o.type)).length;
      const boss = spec.bosses.find((x) => x.id === rp.region.boss);
      if (boss?.drops.some((d) => d.item === id)) n++;
    }
  }
  const acts = [
    ...spec.rules.flatMap((r) => r.do),
    ...spec.dialogues.flatMap((d) => d.nodes.flatMap((x) => [...x.do, ...x.choices.flatMap((c) => c.do)])),
    ...spec.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((s) => s.then)]),
  ];
  for (const a of acts) if (a.do === "give_item" && a.ref === id) n += Math.max(1, a.n);
  return n;
}

/** Can this gate be opened with what the player can have before beat `beatIndex`? */
export function gateReady(ctx: LayoutCtx, gate: GateSpec, beatIndex: number): boolean {
  if (gate.kind === "key") return itemCountBefore(ctx, gate.ref, beatIndex) >= 1;
  if (gate.kind === "items") return itemCountBefore(ctx, gate.ref, beatIndex) >= Math.max(1, gate.n);
  if (gate.kind === "ability") return abilitiesBefore(ctx, beatIndex).includes(gate.ref);
  if (gate.kind === "boss") {
    const rp = ctx.world.ordered.find((r) => r.region.boss === gate.ref);
    if (!rp) return true;
    if (rp.order < ctx.plan.order) return true;
    return rp === ctx.plan && rp.region.beats.findIndex((x) => x.beat === "boss") < beatIndex;
  }
  return true;
}

function abilitiesBefore(ctx: LayoutCtx, beatIndex: number): string[] {
  const set = new Set(ctx.plan.abilities);
  for (const p of ctx.plan.paid) if (p.beat < beatIndex) set.add(p.ability);
  ctx.plan.region.beats.forEach((b, i) => {
    if (i >= beatIndex || b.beat !== "treasure") return;
    const it = ctx.spec.items.find((x) => x.id === b.ref);
    if (it?.kind === "ability" && it.ref) set.add(it.ref);
  });
  return [...set];
}

export function gateSpec(g: Gate | undefined): GateSpec | undefined {
  return g ? toGate(g) : undefined;
}

export const sameGate = (a?: GateSpec, b?: GateSpec) => !!a && !!b && a.kind === b.kind && a.ref === b.ref;
