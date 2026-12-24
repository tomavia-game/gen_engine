import { openTables, type Gate, type Recipe } from "@gen/spec";
import type { Ctx } from "../context";
import { buildModel, type Model } from "../solver/model";
import { forEachActionList } from "../view";

export function checkSurvival(ctx: Ctx): void {
  const spec = ctx.spec;
  const t = openTables(spec);
  if (!t.recipes.length && !t.blocks.length && !hasToolGates(ctx)) return;
  const model = buildModel(spec);
  const sourced = (item: string) => (model.itemSources.get(item) ?? []).length > 0;

  t.recipes.forEach((r, ri) => r.inputs.forEach((x, xi) => {
    if (!ctx.ix.items.has(x.item) || sourced(x.item)) return;
    ctx.add("open.recipe_input", `recipes[${ri}].inputs[${xi}].item`,
      `Recipe ${r.id} needs ${x.n} × ${x.item}, but nothing gives ${x.item}: no block drops it, no recipe makes it, and no drop, shop, chest or action gives it.`,
      `Add ${x.item} to the drops of a natural block (with abundance) or add a recipe that makes it; or change this input.`);
  }));

  t.recipes.forEach((r, ri) => {
    if (!r.station) return;
    const b = t.blocks.find((x) => x.id === r.station);
    if (!b) return;
    const path = `recipes[${ri}].station`;
    if (b.kind !== "station") {
      ctx.add("open.station_invalid", path, `Recipe ${r.id} needs station ${b.id}, which is a ${b.kind} block, not a station.`,
        `Set blocks.${b.id}.kind to "station", or name a station block.`);
    } else if (!b.item && b.abundance <= 0) {
      ctx.add("open.station_invalid", path, `Recipe ${r.id} needs a ${b.id}, but no item places one and none occurs in the world.`,
        `Set blocks.${b.id}.item to a block item and add a recipe for it.`);
    } else if (b.item && b.abundance <= 0 && ctx.ix.items.has(b.item) && !sourced(b.item)) {
      ctx.add("open.station_invalid", path, `Recipe ${r.id} needs a ${b.id}, but nothing gives its item ${b.item}.`,
        `Add a recipe that makes ${b.item} (at a station the player already has), or give it as a reward.`);
    }
  });

  checkToolLadder(ctx, model);
  checkSkippedTiers(ctx, model);
}

function hasToolGates(ctx: Ctx): boolean {
  return toolGates(ctx).length > 0;
}

function toolGates(ctx: Ctx): { gate: Gate; path: string }[] {
  const spec = ctx.spec;
  const out: { gate: Gate; path: string }[] = [];
  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => { if (c.gate?.kind === "tool") out.push({ gate: c.gate, path: `regions[${ri}].connections[${ci}].gate` }); }));
  spec.objects.forEach((o, oi) => { if (o.gate?.kind === "tool") out.push({ gate: o.gate, path: `objects[${oi}].gate` }); });
  spec.quests.forEach((q, qi) => q.mission?.requires.forEach((g, gi) => { if (g.kind === "tool") out.push({ gate: g, path: `quests[${qi}].mission.requires[${gi}]` }); }));
  return out;
}

export function ladderItems(model: Model, capKind = "", capTier = Infinity, minedOnly?: ReadonlySet<string>): Set<string> {
  const o = model.open;
  const have = new Set<string>();
  for (const [item, sources] of model.itemSources) if (!minedOnly?.has(item) && sources.some((s) => s.type !== "recipe" && s.type !== "block" && s.type !== "reward")) have.add(item);
  if (!o) return have;
  const learnable = new Set<string>(o.blueprints.values());
  forEachActionList(model.spec, (arr) => arr.forEach((a) => { if (a.do === "unlock_recipe") learnable.add(a.ref); }));
  const tier = (kind: string) => {
    let best = 0;
    for (const [id, tl] of o.tools) if (tl.kind === kind && have.has(id) && (kind !== capKind || tl.tier < capTier)) best = Math.max(best, tl.tier);
    return best;
  };
  const stationOk = (r: Recipe) => {
    if (!r.station) return true;
    const b = o.blocks.get(r.station);
    return !!b && ((!!b.item && have.has(b.item)) || o.mines.some((m) => m.block === b.id));
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const m of o.mines) {
      if (m.tier > 0 && tier(m.tool) < m.tier) continue;
      for (const d of m.drops) if (!have.has(d.item)) { have.add(d.item); changed = true; }
    }
    for (const r of o.recipes.values()) {
      if (have.has(r.item) || !(r.known || learnable.has(r.id)) || !stationOk(r) || !r.inputs.every((x) => have.has(x.item))) continue;
      have.add(r.item);
      changed = true;
    }
  }
  return have;
}

function checkToolLadder(ctx: Ctx, model: Model): void {
  const o = model.open;
  if (!o) return;
  for (const { gate, path } of toolGates(ctx)) {
    const tier = Math.max(1, gate.n);
    const candidates = [...o.tools].filter(([, t]) => t.kind === gate.ref && t.tier >= tier).map(([id]) => id);
    if (!candidates.length) {
      ctx.add("open.tool_uncraftable", `${path}.n`, `The tool gate needs a ${gate.ref} of tier ${tier}, but no tool item is a ${gate.ref} of tier ${tier} or better.`,
        `Add a tool item (kind "tool", ref "${gate.ref}", n ${tier}) with a recipe whose inputs tier ${tier - 1} can mine, or lower the gate to a tier that exists.`);
      continue;
    }
    const have = ladderItems(model, gate.ref, tier);
    if (candidates.some((id) => have.has(id))) continue;
    const why = whyNot(model, candidates[0]!, have, gate.ref, tier);
    ctx.add("open.tool_uncraftable", `${path}.n`,
      `The tool gate needs a ${gate.ref} of tier ${tier}, but ${candidates.join(" or ")} cannot be made from what lower tiers mine: ${why}.`,
      `Make the ${candidates[0]}'s recipe use only materials a ${gate.ref} of tier ${tier - 1} can mine, or lower the tier of the blocks it needs.`);
  }
}

function whyNot(model: Model, item: string, have: Set<string>, kind: string, tier: number, depth = 0, seen = new Set<string>()): string {
  const o = model.open!;
  if (seen.has(item)) return `${item} is needed to make itself (circular)`;
  if (depth > 4) return `${item} is out of reach`;
  seen.add(item);
  const recipes = o.recipesFor.get(item) ?? [];
  const mines = o.mines.filter((m) => m.drops.some((d) => d.item === item));
  if (mines.length) {
    const m = mines[0]!;
    if (m.tool === kind && m.tier >= tier) return `${item} comes from ${m.block}, which itself needs a ${kind} of tier ${m.tier}`;
    return `${item} comes from ${m.block}, which needs a ${m.tool} of tier ${m.tier}`;
  }
  if (!recipes.length) return `nothing makes ${item}`;
  const r = recipes[0]!;
  if (r.station) {
    const b = o.blocks.get(r.station);
    if (b?.item && !have.has(b.item)) return `${item} is made at the station ${r.station}; ${whyNot(model, b.item, have, kind, tier, depth + 1, seen)}`;
  }
  const miss = r.inputs.find((x) => !have.has(x.item));
  return miss ? `${item} needs ${miss.item}; ${whyNot(model, miss.item, have, kind, tier, depth + 1, seen)}` : `recipe ${r.id} is never learned`;
}

export interface SkippedTier {
  tool: string;
  index: number;
  kind: string;
  tier: number;
  below: number;
  blocks: string[];
  materials: string[];
  reach: Set<string>;
}

export function skippedTiers(model: Model): SkippedTier[] {
  const o = model.open;
  if (!o) return [];
  const spec = model.spec;
  const out: SkippedTier[] = [];
  const gateTiers = (kind: string) => [
    ...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)),
    ...spec.objects.map((x) => x.gate),
    ...spec.quests.flatMap((q) => q.mission?.requires ?? []),
  ].filter((g) => g?.kind === "tool" && g.ref === kind).map((g) => g!.n);
  spec.items.forEach((it, index) => {
    const tl = o.tools.get(it.id);
    if (!tl || it.kind !== "tool") return;
    const sources = model.itemSources.get(it.id) ?? [];
    if (!sources.some((x) => x.type === "recipe") || sources.some((x) => x.type === "start")) return;
    const blockTiers = (spec.blocks ?? []).filter((b) => b.tool === tl.kind).map((b) => b.tier ?? 0);
    const top = Math.max(0, ...blockTiers, ...gateTiers(tl.kind));
    const tier = Math.min(tl.tier, top);
    if (tier < 2) return;
    const lower = o.mines.filter((m) => m.tool === tl.kind && m.tier >= 1 && m.tier < tier);
    if (!lower.length) return;
    const below = Math.max(...lower.map((m) => m.tier));
    const under = new Set(o.mines.filter((m) => m.tool !== tl.kind || m.tier < below).flatMap((m) => m.drops.map((d) => d.item)));
    const materials = [...new Set(o.mines.filter((m) => m.tool === tl.kind && m.tier >= below && m.tier < tier).flatMap((m) => m.drops.map((d) => d.item)))].filter((x) => !under.has(x));
    if (!materials.length) return;
    const tierMaterial = new Set([it.id, ...o.mines.filter((m) => m.tool === tl.kind && m.tier >= below).flatMap((m) => m.drops.map((d) => d.item))]);
    const reach = ladderItems(model, tl.kind, below, tierMaterial);
    if (!reach.has(it.id)) return;
    out.push({ tool: it.id, index, kind: tl.kind, tier, below, blocks: [...new Set(lower.filter((m) => m.tier === below).map((m) => m.block))], materials, reach });
  });
  return out;
}

function checkSkippedTiers(ctx: Ctx, model: Model): void {
  for (const f of skippedTiers(model)) {
    ctx.add("open.tool_tier_skipped", `items[${f.index}].n`,
      `The ${f.kind} ${f.tool} counts for tier ${f.tier}, but it can be made without anything a tier ${f.below} ${f.kind} mines (${f.blocks.join(", ")}): the tier ${f.below} step is skipped and what tier ${f.tier} opens is open from the start.`,
      `Make a recipe of ${f.tool} need a material of ${f.blocks.join(" or ")}, and give tier ${f.below} its own tool made from what the tier below mines.`);
  }
}
