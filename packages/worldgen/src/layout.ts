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
  return spec.objects.some((o) => o.region === plan.region.id && o.item === id && o.type !== "door");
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

export function gateSpec(g: Gate | undefined): GateSpec | undefined {
  return g ? toGate(g) : undefined;
}

export const sameGate = (a?: GateSpec, b?: GateSpec) => !!a && !!b && a.kind === b.kind && a.ref === b.ref;
