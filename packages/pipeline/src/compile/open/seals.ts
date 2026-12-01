/**
 * Code repairs for the world-shape issues V1's static checks report
 * (packages/verify/src/open/districts.ts, supply.ts), applied in compile so no
 * model round is spent on them:
 *
 * - open.seal_kind: a district gate the generator cannot build becomes a quest
 *   gate on a story mission (or a key gate for one key item); a tool gate on
 *   "hand" becomes a pick; a vehicle gate for a land vehicle is dropped.
 * - rep gates touching the start district are dropped (home is nobody's turf).
 * - open.seal_multiple: a district sealed from several neighbours keeps one
 *   crossing; the other gated connections are removed (or their gate, when
 *   removing would cut a district off).
 * - open.seal_leak: ungated connections that bypass a seal are removed when the
 *   map stays connected without them.
 * - open.supply_short: abundance is raised on the blocks that supply a short item.
 */
import { supplyEstimate } from "@gen/verify";
import type { GameSpec, Gate, Item, Quest, Region } from "@gen/spec";
import { regionOrder } from "../solver";

const SEAL_KINDS = new Set<Gate["kind"]>(["key", "flag", "quest", "boss", "rep", "tool", "vehicle"]);
const CHANNEL_VEHICLES = new Set(["boat", "hover"]);

interface Edge { from: Region; to: string; c: Region["connections"][number] }

export function fixSeals(regions: Region[], start: string, items: Item[], quests: Quest[], fix: (m: string) => void): void {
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

  // The way home is open: a gate on a connection back toward the start (later district -> earlier one
  // in breadth-first order) would read as sealing the earlier district.
  const order = regionOrder({ regions, start });
  for (const e of edges()) {
    if (e.c.gate && order.indexOf(e.from.id) > order.indexOf(e.to)) {
      delete e.c.gate;
      fix(`open world: the way back from ${e.from.id} to ${e.to} had a gate; removed`);
    }
  }

  // Gate kinds a crossing can be built for.
  for (const e of edges()) {
    const g = e.c.gate;
    if (!g) continue;
    if (g.kind === "rep" && (e.from.id === start || e.to === start)) {
      delete e.c.gate;
      fix(`open world: rep gate between the home district and ${e.from.id === start ? e.to : e.from.id} removed`);
    } else if (!SEAL_KINDS.has(g.kind)) {
      const key = g.kind === "items" && g.n <= 1 && items.find((i) => i.id === g.ref);
      // The story mission that leads into the district, else the last one before the finale.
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
    }
  }

  // One crossing per sealed district, and no bypass around it.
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

/** Raise abundance on the blocks that supply an item V1's estimate finds short (up to tier 5). */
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
