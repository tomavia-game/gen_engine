/**
 * Optimistic progression solver over the region graph.
 *
 * Starting in the start region, repeatedly collect everything obtainable in
 * accessible regions (treasure beats, chests, shops, NPC dialogue gifts, boss
 * and enemy drops, rewards of completable quests, rule actions) and open every
 * gate whose need is met, until nothing changes. What stays locked at the
 * fixpoint can never be opened. Dialogue and rule conditions are ignored
 * (optimistic): the solver proves impossibility, not possibility; playtest
 * bots prove the rest.
 */
import { openTables, type Action, type Gate, type GameSpec } from "@gen/spec";

export interface SolveState {
  regions: Set<string>;
  items: Set<string>;
  abilities: Set<string>;
  flags: Set<string>;
  bosses: Set<string>;
  quests: Set<string>;
  /** Open worlds: the highest tool tier held per tool kind. */
  tools: Map<string, number>;
  /** Connections still locked although their source region is reachable. */
  locked: { from: string; to: string; gate: Gate }[];
  /** Objects with gates that stay closed. */
  lockedObjects: { id: string; region: string; gate: Gate }[];
}

const CONTAINER_TYPES = new Set(["chest", "pickup", "breakable", "altar"]);

export function gateOpen(g: Gate | undefined, s: Pick<SolveState, "items" | "abilities" | "flags" | "bosses" | "quests"> & { tools?: Map<string, number> }): boolean {
  if (!g) return true;
  switch (g.kind) {
    case "key":
    case "items":
      return s.items.has(g.ref);
    case "ability":
      return s.abilities.has(g.ref);
    case "flag":
      return s.flags.has(g.ref);
    case "quest":
      return s.quests.has(g.ref);
    case "boss":
      return s.bosses.has(g.ref);
    case "clear":
      return true;
    // Open worlds: a tool gate needs that tool kind at the tier (docs/OPENWORLD.md). Reputation and
    // vehicle gates are treated as open (optimistic: reputation comes from missions, vehicles from traffic).
    case "tool":
      return (s.tools?.get(g.ref) ?? 0) >= g.n;
    default:
      return true;
  }
}

export function solve(spec: GameSpec): SolveState {
  const s: SolveState = {
    regions: new Set([spec.start]),
    items: new Set(),
    abilities: new Set(spec.player.abilities),
    flags: new Set(),
    bosses: new Set(),
    quests: new Set(),
    tools: new Map(),
    locked: [],
    lockedObjects: [],
  };
  const itemById = new Map(spec.items.map((i) => [i.id, i]));
  const dialogueById = new Map(spec.dialogues.map((d) => [d.id, d]));
  const regionOfBoss = new Map<string, string>();
  for (const r of spec.regions) if (r.boss) regionOfBoss.set(r.boss, r.id);
  const regionOfNpc = new Map(spec.npcs.map((n) => [n.id, n.region]));
  const objById = new Map(spec.objects.map((o) => [o.id, o]));
  const landmarkRegion = new Map<string, string>();
  for (const r of spec.regions) for (const l of r.landmarks) landmarkRegion.set(l.id, r.id);

  const take = (item: string) => {
    if (!item || s.items.has(item)) return false;
    s.items.add(item);
    const it = itemById.get(item);
    if (it?.kind === "ability" && it.ref) s.abilities.add(it.ref);
    if (it?.kind === "tool" && it.ref && (s.tools.get(it.ref) ?? 0) < it.n) s.tools.set(it.ref, it.n);
    return true;
  };
  for (const i of spec.player.items) take(i.item);
  const { blocks, recipes } = openTables(spec);
  const blockItem = new Map(blocks.map((b) => [b.id, b.item]));
  const run = (acts: Action[]) => {
    let changed = false;
    for (const a of acts) {
      if ((a.do === "give_item" || a.do === "spawn_item") && take(a.ref)) changed = true;
      if (a.do === "grant_ability" && a.ref && !s.abilities.has(a.ref)) (s.abilities.add(a.ref), (changed = true));
      if (a.do === "set_flag" && a.ref && !s.flags.has(a.ref)) (s.flags.add(a.ref), (changed = true));
      if (a.do === "open" && a.ref && !s.flags.has(`open:${a.ref}`)) (s.flags.add(`open:${a.ref}`), (changed = true));
    }
    return changed;
  };
  const reachable = (region: string) => s.regions.has(region);
  const objectiveDoable = (o: GameSpec["quests"][number]["stages"][number]["objective"]): boolean => {
    switch (o.type) {
      case "reach":
        return reachable(o.ref) || reachable(landmarkRegion.get(o.ref) ?? "");
      case "defeat":
        return regionOfBoss.has(o.ref) ? s.bosses.has(o.ref) : spec.regions.some((r) => reachable(r.id) && r.enemies.some((e) => e.enemy === o.ref)) || spec.rules.some((r) => r.do.some((a) => a.do === "spawn_enemy" && a.ref === o.ref));
      case "collect":
      case "deliver":
        return s.items.has(o.ref) && (o.type === "collect" || reachable(regionOfNpc.get(o.to) ?? objById.get(o.to)?.region ?? ""));
      case "talk":
        return reachable(regionOfNpc.get(o.ref) ?? "");
      case "activate":
      case "defend": {
        const ob = objById.get(o.ref);
        return !ob || (reachable(ob.region) && gateOpen(ob.gate, s));
      }
      case "clear":
        return reachable(o.ref);
      // Open worlds: gathering and crafting need the item to be obtainable; an escort needs the npc.
      case "gather":
      case "craft":
        return s.items.has(o.ref);
      case "escort":
        return reachable(regionOfNpc.get(o.ref) ?? "");
      default:
        return true;
    }
  };

  for (let iter = 0; iter < 64; iter++) {
    let changed = false;
    for (const r of spec.regions) {
      if (!reachable(r.id)) continue;
      for (const b of r.beats) if (b.beat === "treasure" || b.beat === "secret") if (take(b.ref)) changed = true;
      for (const m of r.enemies) for (const d of spec.enemies.find((e) => e.id === m.enemy)?.drops ?? []) if (d.chance >= 0.2 && take(d.item)) changed = true;
      if (r.boss && !s.bosses.has(r.boss)) {
        s.bosses.add(r.boss);
        changed = true;
        for (const d of spec.bosses.find((b) => b.id === r.boss)?.drops ?? []) take(d.item);
      }
    }
    for (const o of spec.objects) {
      if (!reachable(o.region) || !(gateOpen(o.gate, s) || s.flags.has(`open:${o.id}`))) continue;
      if (CONTAINER_TYPES.has(o.type) && take(o.item)) changed = true;
      if (o.flag && (o.type === "switch" || o.type === "pressure_plate" || o.type === "torch" || o.type === "altar") && !s.flags.has(o.flag)) {
        s.flags.add(o.flag);
        changed = true;
      }
    }
    for (const n of spec.npcs) {
      if (!reachable(n.region)) continue;
      for (const sh of n.shop) if (take(sh.item)) changed = true;
      const d = dialogueById.get(n.dialogue);
      if (d) for (const node of d.nodes) {
        if (run(node.do)) changed = true;
        for (const c of node.choices) if (run(c.do)) changed = true;
      }
    }
    for (const q of spec.quests) {
      if (s.quests.has(q.id)) continue;
      let ok = true;
      for (const st of q.stages) {
        if (st.begin && run(st.begin)) changed = true;
        if (!objectiveDoable(st.objective)) {
          ok = false;
          break;
        }
        if (run(st.then)) changed = true;
      }
      if (ok) {
        s.quests.add(q.id);
        run(q.rewards);
        changed = true;
      }
    }
    for (const rule of spec.rules) if (run(rule.do)) changed = true;
    // Open worlds: natural blocks in reached regions give their drops to a good enough tool; recipes craft.
    for (const b of blocks) {
      if (b.abundance <= 0 || !b.regions.some(reachable)) continue;
      if (b.tier > 0 && (s.tools.get(b.tool) ?? 0) < b.tier) continue;
      for (const d of b.drops) if (take(d.item)) changed = true;
    }
    for (const r of recipes) {
      if (s.items.has(r.item)) continue;
      if (r.station && !s.items.has(blockItem.get(r.station) ?? "")) continue;
      if (r.inputs.every((x) => s.items.has(x.item)) && take(r.item)) changed = true;
    }
    for (const r of spec.regions) {
      if (!reachable(r.id)) continue;
      for (const c of r.connections) {
        if (!reachable(c.to) && gateOpen(c.gate, s)) {
          s.regions.add(c.to);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  for (const r of spec.regions) {
    if (!reachable(r.id)) continue;
    for (const c of r.connections) if (!reachable(c.to) && c.gate && !gateOpen(c.gate, s)) s.locked.push({ from: r.id, to: c.to, gate: c.gate });
  }
  for (const o of spec.objects) {
    if (o.gate && reachable(o.region) && !gateOpen(o.gate, s) && !s.flags.has(`open:${o.id}`)) s.lockedObjects.push({ id: o.id, region: o.region, gate: o.gate });
  }
  return s;
}

/** Breadth-first order of regions from start, ignoring gates. */
export function regionOrder(spec: Pick<GameSpec, "regions" | "start">): string[] {
  const seen = [spec.start];
  for (let i = 0; i < seen.length; i++) {
    const r = spec.regions.find((x) => x.id === seen[i]);
    for (const c of r?.connections ?? []) if (!seen.includes(c.to)) seen.push(c.to);
  }
  return seen;
}
