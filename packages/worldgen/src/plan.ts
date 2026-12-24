/**
 * World-level planning done before any geometry: the order regions are first
 * reached in, which abilities the player holds on entry to each region, and
 * which exits and arrivals each area needs.
 *
 * Abilities accumulate along the critical path: the player's start abilities,
 * plus ability items handed out by `treasure` beats (and authored chest or
 * pickup objects) in earlier regions, plus quest rewards whose quests can be
 * finished entirely in earlier regions. Geometry inside a region also gains
 * abilities beat by beat (see `abilitiesAt`).
 */
import type { Action, GameSpec, Gate, Region } from "@gen/spec";
import { locateRef } from "./locate";
import { paidMoves, paymentId, plansPayments, regionsBefore, type Payment } from "./paid";

export { locateRef };

export interface ExitPlan {
  to: string;
  gate?: Gate;
  /** Leads back toward the start (to the region we arrived from). */
  back: boolean;
}

export interface RegionPlan {
  region: Region;
  order: number;
  /** Region first reached from, or "" for the start region. */
  from: string;
  /** Regions with a connection into this one. */
  incoming: string[];
  exits: ExitPlan[];
  /** Abilities on entry. */
  abilities: string[];
  /** Item ids the player can hold on entry (given by earlier regions, dialogue or the start kit). */
  itemsOnEntry: Set<string>;
  paid: { ability: string; beat: number }[];
}

export interface WorldPlan {
  spec: GameSpec;
  regions: Map<string, RegionPlan>;
  ordered: RegionPlan[];
  payments: Payment[];
}

const ONE_WAY = new Set(["side_linear", "side_vertical"]);

export function planWorld(spec: GameSpec, dropped: ReadonlySet<string> = new Set()): WorldPlan {
  const byId = new Map(spec.regions.map((r) => [r.id, r]));
  const order: string[] = [];
  const from = new Map<string, string>();
  const start = byId.has(spec.start) ? spec.start : spec.regions[0]!.id;
  const queue = [start];
  from.set(start, "");
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const c of byId.get(id)!.connections) {
      if (!byId.has(c.to) || from.has(c.to)) continue;
      from.set(c.to, id);
      queue.push(c.to);
    }
  }
  // Regions unreachable through connections still get built, after the rest.
  for (const r of spec.regions) if (!from.has(r.id)) { from.set(r.id, ""); order.push(r.id); }

  const incoming = new Map<string, string[]>();
  for (const r of spec.regions)
    for (const c of r.connections) if (byId.has(c.to) && c.to !== r.id) {
      const l = incoming.get(c.to) ?? [];
      if (!l.includes(r.id)) l.push(r.id);
      incoming.set(c.to, l);
    }

  const itemById = new Map(spec.items.map((i) => [i.id, i]));
  const abilityOfItem = (itemId: string) => {
    const it = itemById.get(itemId);
    return it && it.kind === "ability" && it.ref ? it.ref : "";
  };
  const orderIdx = new Map(order.map((id, i) => [id, i]));

  // Where each quest can be finished (max order index of everything it touches).
  const questDoneAt = new Map<string, number>();
  for (const q of spec.quests) {
    let at = -1;
    let known = true;
    for (const st of q.stages) {
      const r = locateRef(spec, st.objective.ref) ?? (st.objective.to ? locateRef(spec, st.objective.to) : undefined);
      if (r === undefined) { if (st.objective.type !== "survive" && st.objective.type !== "choice") known = false; continue; }
      at = Math.max(at, orderIdx.get(r) ?? 99);
    }
    if (known && at >= 0) questDoneAt.set(q.id, at);
  }

  const grantsOf = (actions: Action[]) => {
    const abil: string[] = [];
    const items: string[] = [];
    for (const a of actions) {
      if (a.do === "grant_ability" && a.ref) abil.push(a.ref);
      if (a.do === "give_item" && a.ref) { items.push(a.ref); const ab = abilityOfItem(a.ref); if (ab) abil.push(ab); }
    }
    return { abil, items };
  };

  // Items handed out anywhere by dialogue or rules count as obtainable from outside worldgen.
  const externalItems = new Set<string>();
  for (const d of spec.dialogues) for (const n of d.nodes) {
    for (const it of grantsOf(n.do).items) externalItems.add(it);
    for (const c of n.choices) for (const it of grantsOf(c.do).items) externalItems.add(it);
  }
  for (const r of spec.rules) for (const it of grantsOf(r.do).items) externalItems.add(it);
  for (const q of spec.quests) {
    for (const it of grantsOf(q.rewards).items) externalItems.add(it);
    for (const s of q.stages) for (const it of grantsOf(s.then).items) externalItems.add(it);
  }
  for (const b of spec.bosses) for (const d of b.drops) externalItems.add(d.item);
  for (const e of spec.enemies) for (const d of e.drops) externalItems.add(d.item);

  const plans = new Map<string, RegionPlan>();
  const abilities = new Set<string>(spec.player.abilities);
  const items = new Set<string>([...spec.player.items.map((i) => i.item), ...externalItems]);
  order.forEach((id, idx) => {
    const region = byId.get(id)!;
    for (const q of spec.quests) {
      const at = questDoneAt.get(q.id);
      if (at !== undefined && at < idx) for (const a of grantsOf(q.rewards).abil) abilities.add(a);
    }
    const f = from.get(id) ?? "";
    const exits: ExitPlan[] = region.connections
      .filter((c) => byId.has(c.to) && c.to !== id)
      .map((c) => ({ to: c.to, gate: c.gate, back: c.to === f || (orderIdx.get(c.to) ?? 0) < idx }));
    plans.set(id, {
      region,
      order: idx,
      from: f,
      incoming: incoming.get(id) ?? [],
      exits,
      abilities: [...abilities].sort(),
      itemsOnEntry: new Set(items),
      paid: [],
    });
    // What this region hands out becomes available to later regions.
    for (const b of region.beats) {
      if (b.beat === "treasure" && b.ref) { items.add(b.ref); const ab = abilityOfItem(b.ref); if (ab) abilities.add(ab); }
    }
    for (const o of spec.objects) if (o.region === id && o.item) { items.add(o.item); const ab = abilityOfItem(o.item); if (ab) abilities.add(ab); }
  });

  const payments = plansPayments(spec) ? paidMoves(spec).filter((p) => !dropped.has(paymentId(p))) : [];
  const planned = payments.filter((p) => {
    const before = regionsBefore(spec, start, p);
    if (!before.has(p.region)) return false;
    const later = order.map((id) => plans.get(id)!).filter((r) => from.get(r.region.id) && !before.has(r.region.id) && !r.abilities.includes(p.ability));
    for (const r of later) r.abilities = [...r.abilities, p.ability].sort();
    const own = plans.get(p.region)!;
    const here = ONE_WAY.has(own.region.layout) && !own.abilities.includes(p.ability);
    if (here) own.paid.push({ ability: p.ability, beat: p.beat });
    return here || later.length > 0;
  });

  return { spec, regions: plans, ordered: order.map((id) => plans.get(id)!), payments: planned };
}

/**
 * Abilities the player holds when reaching beat `beatIndex` of a region:
 * entry abilities plus ability items from earlier `treasure` beats in it.
 */
export function abilitiesAt(spec: GameSpec, plan: RegionPlan, beatIndex: number, paidIndex = beatIndex): string[] {
  const set = new Set(plan.abilities);
  plan.region.beats.forEach((b, i) => {
    if (i >= beatIndex || b.beat !== "treasure" || !b.ref) return;
    const it = spec.items.find((x) => x.id === b.ref);
    if (it && it.kind === "ability" && it.ref) set.add(it.ref);
  });
  for (const p of plan.paid) if (p.beat < paidIndex) set.add(p.ability);
  return [...set].sort();
}
