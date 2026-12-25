import { buildModel, finaleSeal, idleKeys, openingDistricts, search, sealedDistricts, supplyEstimate, winDisagrees, type FinaleSeal } from "@gen/verify";
import type { GameSpec, Gate, Item, Npc, Quest, Region, Vehicle } from "@gen/spec";
import { skyChannels } from "@gen/worldgen";
import { regionOrder } from "../solver";

const SEAL_KINDS = new Set<Gate["kind"]>(["key", "flag", "quest", "boss", "rep", "tool", "vehicle"]);
const CHANNEL_VEHICLES = new Set(["boat", "hover"]);

interface Edge { from: Region; to: string; c: Region["connections"][number] }

export interface SealWorld {
  layout?: string;
  vehicles?: readonly Pick<Vehicle, "id" | "kind">[];
}

export function fixSeals(regions: Region[], start: string, items: Item[], quests: Quest[], fix: (m: string) => void, world: SealWorld = {}): void {
  const district = new Set(regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  const byId = new Map(regions.map((r) => [r.id, r]));
  const edges = (): Edge[] => regions.flatMap((r) => (district.has(r.id) ? r.connections.filter((c) => district.has(c.to) && c.to !== r.id).map((c) => ({ from: r, to: c.to, c })) : []));
  const story = quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale"));
  const connected = () => regionOrder({ regions, start }).length === regions.length;
  const removeBoth = (a: Region, b: string): boolean => {
    const ab = a.connections.find((c) => c.to === b);
    const other = byId.get(b)!;
    const ba = other.connections.find((c) => c.to === a.id);
    a.connections = a.connections.filter((c) => c !== ab);
    other.connections = other.connections.filter((c) => c !== ba);
    if (connected()) return true;
    if (ab) a.connections.push(ab);
    if (ba) other.connections.push(ba);
    return false;
  };

  const order = regionOrder({ regions, start });
  for (const e of edges()) {
    if (e.c.gate && order.indexOf(e.from.id) > order.indexOf(e.to)) {
      delete e.c.gate;
      fix(`open world: the way back from ${e.from.id} to ${e.to} had a gate; removed`);
    }
  }

  for (const e of edges()) {
    const g = e.c.gate;
    if (!g) continue;
    if (g.kind === "rep" && (e.from.id === start || e.to === start)) {
      delete e.c.gate;
      fix(`open world: rep gate between the home district and ${e.from.id === start ? e.to : e.from.id} removed`);
    } else if (!SEAL_KINDS.has(g.kind)) {
      const key = g.kind === "items" && g.n <= 1 && items.find((i) => i.id === g.ref);
      const q = story.find((x) => x.stages.some((s) => s.objective.ref === e.to || s.objective.to === e.to)) ?? story[Math.max(0, story.length - 2)];
      if (key) e.c.gate = { kind: "key", ref: key.id, n: 1 };
      else if (q) e.c.gate = { kind: "quest", ref: q.id, n: 1 };
      else delete e.c.gate;
      fix(`open world: ${g.kind} gate into ${e.to} cannot be built as a crossing; ${e.c.gate ? `now a ${e.c.gate.kind} gate on ${e.c.gate.ref}` : "removed"}`);
    } else if (g.kind === "tool" && g.ref === "hand") {
      g.ref = "pick";
      fix(`open world: tool gate into ${e.to} names hand; it needs a pick`);
    } else if (g.kind === "vehicle" && !CHANNEL_VEHICLES.has(g.ref)) {
      delete e.c.gate;
      fix(`open world: vehicle gate into ${e.to} needs a ${g.ref}, which no water channel suits; removed`);
    } else if (g.kind === "vehicle" && g.ref === "boat" && skyChannels({ open: world.layout ? { layout: world.layout } : undefined, regions })) {
      skyCrossing(e, story, world.vehicles ?? [], fix);
    }
  }

  for (const d of district) {
    const gatedIn = edges().filter((e) => e.to === d && e.c.gate);
    const neighbours = [...new Set(gatedIn.map((e) => e.from.id))];
    for (const e of gatedIn.filter((x) => x.from.id !== neighbours[0])) {
      if (removeBoth(e.from, d)) fix(`open world: ${d} was sealed from several districts; the way from ${e.from.id} was removed`);
      else (delete e.c.gate, fix(`open world: ${d} was sealed from several districts; the gate from ${e.from.id} was removed`));
    }
    if (!neighbours.length) continue;
    const allowed = new Set([neighbours[0]!]);
    const sealedFromD = new Set(edges().filter((e) => e.from.id === d && e.c.gate).map((e) => e.to));
    const leaks = edges().filter((e) => !e.c.gate && ((e.to === d && !sealedFromD.has(e.from.id) && !allowed.has(e.from.id)) || (e.from.id === d && !allowed.has(e.to) && !sealedFromD.has(e.to))));
    for (const e of leaks) {
      const [a, b] = e.from.id === d ? [e.from, e.to] : [e.from, d];
      if (removeBoth(a, b)) fix(`open world: the way between ${a.id} and ${b} bypassed the seal on ${d}; removed`);
    }
  }
}

function skyCrossing(e: Edge, story: Quest[], vehicles: readonly Pick<Vehicle, "id" | "kind">[], fix: (m: string) => void): void {
  const g = e.c.gate!;
  if (vehicles.some((v) => v.kind === "hover")) {
    g.ref = "hover";
    fix(`open world: the way into ${e.to} crossed open sky by boat; it needs a hover vehicle now`);
    return;
  }
  const boats = new Set(vehicles.filter((v) => v.kind === "boat").map((v) => v.id));
  const gives = (q: Quest) => [...q.rewards, ...q.stages.flatMap((st) => st.begin ?? [])].some((a) => a.do === "give_vehicle" && boats.has(a.ref));
  const q = story.find(gives) ?? story.find((x) => x.stages.some((st) => st.objective.ref === e.to || st.objective.to === e.to)) ?? story[Math.max(0, story.length - 2)];
  if (q) e.c.gate = { kind: "quest", ref: q.id, n: 1 };
  else delete e.c.gate;
  fix(`open world: the way into ${e.to} crossed open sky by boat and the game has no hover vehicle; it is a bridge ${q ? `shut until mission ${q.id} is done` : "open from the start"}`);
}

export function raiseSupply(spec: GameSpec, fix: (m: string) => void): void {
  for (let pass = 0; pass < 3; pass++) {
    let rows;
    try {
      rows = supplyEstimate(spec).filter((r) => r.short);
    } catch {
      return;
    }
    let changed = false;
    for (const r of rows) {
      for (const id of r.blocks) {
        const b = (spec.blocks ?? []).find((x) => x.id === id);
        if (b && b.abundance < 5) (b.abundance++, (changed = true));
      }
      if (changed) fix(`open world: ${r.item} supply short (${r.supply} for ${r.demand}); abundance raised on ${r.blocks.join(", ")}`);
    }
    if (!changed) return;
  }
}

export function sealPromised(regions: Region[], start: string, quests: Quest[], npcs: readonly Pick<Npc, "id" | "region">[], fix: (m: string) => void): void {
  const district = new Set(regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  const byId = new Map(regions.map((r) => [r.id, r]));
  const read = new Set(regions.flatMap((r) => r.connections.flatMap((c) => (c.gate?.kind === "flag" ? [c.gate.ref] : []))));
  const sealed = sealedDistricts({ regions });
  const regionOf = (id: string): string => {
    if (!id) return "";
    if (byId.has(id)) return id;
    const lm = regions.find((r) => r.landmarks.some((l) => l.id === id));
    if (lm) return lm.id;
    return npcs.find((n) => n.id === id)?.region ?? "";
  };
  const needs = (q: Quest, d: string): boolean => {
    const m = q.mission!;
    if (regionOf(m.giver) === d || regionOf(m.at) === d) return true;
    return q.stages.some((st) => [st.objective.ref, st.objective.to, ...(st.begin ?? []).map((a) => a.at)].some((x) => regionOf(x) === d));
  };
  const requires = new Map(quests.map((q) => [q.id, (q.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref)]));
  const after = (id: string, of: string, seen = new Set<string>()): boolean => {
    for (const r of requires.get(id) ?? []) {
      if (r === of) return true;
      if (seen.has(r)) continue;
      seen.add(r);
      if (after(r, of, seen)) return true;
    }
    return false;
  };
  const connectedVia = (d: string, from: string): boolean => {
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const r = queue.shift()!;
      for (const c of byId.get(r)?.connections ?? []) {
        if (c.to === d && r !== from && district.has(r)) continue;
        if (r === d && district.has(c.to) && c.to !== from) continue;
        if (!seen.has(c.to)) (seen.add(c.to), queue.push(c.to));
      }
    }
    return regions.every((r) => seen.has(r.id));
  };
  const order = regionOrder({ regions, start });
  for (const q of quests) {
    if (q.mission?.kind !== "story") continue;
    for (const a of q.rewards) {
      if (a.do !== "set_flag" || !a.ref || read.has(a.ref)) continue;
      for (const d of openingDistricts({ regions }, q.desc)) {
        if (!district.has(d) || d === start || sealed.has(d)) continue;
        if (quests.some((m) => m.mission && !after(m.id, q.id) && needs(m, d))) continue;
        const from = order.find((id) => id !== d && district.has(id) && byId.get(id)!.connections.some((c) => c.to === d));
        if (!from || !connectedVia(d, from)) continue;
        const c = byId.get(from)!.connections.find((x) => x.to === d)!;
        c.gate = { kind: "flag", ref: a.ref, n: 1 };
        read.add(a.ref);
        sealed.add(d);
        fix(`open world: mission ${q.id} says it opens ${d} and sets flag ${a.ref}, which no gate read; the way from ${from} into ${d} is now gated by it`);
        break;
      }
    }
  }
}

export function sealFinale(s: Parameters<typeof finaleSeal>[0] & Pick<GameSpec, "items">, fix: (m: string) => void, o: { plain?: boolean; prove?: boolean } = {}): void {
  let seal = finaleSeal(s, o);
  let why = "";
  if (seal && o.prove && !o.plain && seal.by !== "quest" && !provedSeal(s as GameSpec, seal)) {
    const plain = finaleSeal(s, { plain: true });
    if (plain) {
      why = ` (${seal.gate.kind} ${seal.gate.ref} could never be had before the way in)`;
      seal = plain;
    }
  }
  if (seal) {
    applySeal(s, seal);
    const what = seal.by === "key" ? `the key ${seal.gate.ref} the story hands out` : seal.by === "flag" ? `the flag ${seal.gate.ref} a story mission sets`
      : seal.by === "written" ? `${seal.gate.kind} ${seal.gate.ref}, the gate written on another way in` : `the mission before the finale (${seal.gate.ref})`;
    fix(`open world: ${seal.region}, where the story ends, was open from the start; the way in is shut behind ${what}${why}`);
  }
  for (const id of idleKeys(s)) {
    const it = s.items.find((i) => i.id === id)!;
    it.kind = "quest";
    fix(`open world: key ${id} opened nothing; it is a plain story item now`);
  }
}

function applySeal(s: Pick<GameSpec, "regions" | "objects">, seal: FinaleSeal): void {
  for (const w of seal.ways) {
    const cs = s.regions[w.from]!.connections;
    if (w.conn >= 0) cs[w.conn]!.gate = { ...seal.gate };
    else cs.push({ to: seal.region, gate: { ...seal.gate } });
  }
  for (const oi of seal.portals) s.objects[oi]!.gate = { ...seal.gate };
}

function entered(spec: GameSpec): Set<string> {
  const model = buildModel(spec);
  const r = search(model, 20_000);
  const out = new Set(r.union.regions);
  if (!r.complete && model.open) for (const id of search(model, 20_000, { paced: true }).union.regions) out.add(id);
  return out;
}

export function provedSeal(spec: GameSpec, seal: FinaleSeal): boolean {
  if (!spec.meta || !spec.win) return true;
  try {
    const sealed: GameSpec = JSON.parse(JSON.stringify(spec));
    applySeal(sealed, seal);
    return entered(sealed).has(seal.region);
  } catch {
    return true;
  }
}

export function settleFinale(s: GameSpec, o: { plain?: boolean } = {}): string[] {
  if (!s.open) return [];
  const changes: string[] = [];
  sealFinale(s, (m) => changes.push(m), { ...o, prove: true });
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  if (finale && winDisagrees(s, finale)) {
    const was = `${s.win.kind}${s.win.ref ? ` ${s.win.ref}` : ""}`;
    s.win = { ...s.win, kind: "quest", ref: finale.id, n: 0 };
    changes.push(`win: ${was} became finishing the finale ${finale.id}`);
  }
  return changes;
}
