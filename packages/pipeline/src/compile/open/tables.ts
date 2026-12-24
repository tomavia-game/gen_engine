import {
  BLOCK_KINDS, FACTION_KINDS, OBJECT_TYPES, TOOL_KINDS, VEHICLE_KINDS, ids,
  type Block, type Faction, type Item, type Ped, type Recipe, type Vehicle,
} from "@gen/spec";
import { BLOCK_OBJECTS } from "../../authoring/open";
import type { Ctx } from "../logic";
import { bool, clamp, clip, int, slug, str, tier, titleCase, uniq } from "../../util/text";
import { list, titleish, type OpenCtx, type Rec } from "./context";
import { sameThing } from "./outputs";

const keyOf = (keys: string[], v: unknown, fallback: string): string => {
  if (!str(v).trim()) return fallback;
  const s = slug(v, "");
  if (keys.includes(s)) return s;
  return keys.find((k) => s && (s.includes(k) || k.includes(s))) ?? fallback;
};

export const toolKindOf = (v: unknown, fallback = "pick") => keyOf(ids(TOOL_KINDS), v, fallback);

export function openItemFields(kind: string, x: Rec, ctx: Ctx): { kind: Item["kind"]; ref: string; n: number } | null {
  const { t } = ctx;
  switch (kind) {
    case "tool":
      return { kind, ref: toolKindOf(x.ref || x.name), n: int(x.n, 1, 1, 5) };
    case "block": {
      const ref = t.block.resolve(x.ref) || t.block.resolve(x.name);
      return ref ? { kind, ref, n: 0 } : { kind: "material", ref: "", n: 0 };
    }
    case "ammo":
      return { kind, ref: t.weapon.resolve(x.ref), n: int(x.n, 2, 1, 5) };
    case "vehicle": {
      const ref = t.vehicle.resolve(x.ref) || t.vehicle.resolve(x.name);
      return ref ? { kind, ref, n: 0 } : { kind: "collectible", ref: "", n: 0 };
    }
    case "blueprint": {
      const ref = t.recipe.resolve(x.ref) || t.recipe.resolve(x.name);
      return ref ? { kind, ref, n: 0 } : { kind: "collectible", ref: "", n: 0 };
    }
    case "material":
      return { kind, ref: "", n: 0 };
    case "food":
      return { kind, ref: "", n: int(x.n, 1, 1, 5) };
    case "armor":
      return { kind, ref: "", n: int(x.n, 2, 1, 5) };
    case "seed": {
      const ref = t.block.resolve(x.ref, undefined, 0.8);
      return ref ? { kind, ref, n: 0 } : { kind: "material", ref: "", n: 0 };
    }
    case "note":
      return { kind, ref: str(x.ref).trim() ? slug(x.ref) : "", n: 0 };
    default:
      return null;
  }
}

export function buildVehicles(oc: OpenCtx, ctx: Ctx): Vehicle[] {
  const { t } = ctx;
  return oc.raw.vehicles.map((v, i) => {
    const kind = keyOf(ids(VEHICLE_KINDS), v.kind, "car") as Vehicle["kind"];
    return {
      id: t.vehicle.ids[i]!,
      name: clip(v.name || titleCase(t.vehicle.ids[i]!), 40),
      kind,
      look: { tags: clip(v.lookTags || v.name || kind, 160) },
      speed: tier(v.speed), handling: tier(v.handling), toughness: tier(v.toughness),
      seats: kind === "bike" || kind === "mount" ? 1 : 2,
      weapon: t.weapon.resolve(v.weapon),
      siren: bool(v.siren),
      traffic: int(v.traffic, bool(v.siren) ? 0 : 2, 0, 5),
      regions: uniq((Array.isArray(v.regions) ? v.regions : []).map((r) => t.region.resolve(r)).filter(Boolean)),
      price: int(v.price, 0, 0, 5),
    };
  });
}

export function buildFactions(oc: OpenCtx, ctx: Ctx): Faction[] {
  const { t } = ctx;
  const ids_ = (xs: unknown, table: "enemy" | "vehicle" | "region" | "faction") => uniq((Array.isArray(xs) ? xs : []).map((x) => t[table].resolve(x)).filter(Boolean));
  const out = oc.raw.factions.map((f, i): Faction => {
    const id = t.faction.ids[i]!;
    const kind = keyOf(ids(FACTION_KINDS), f.kind, "gang") as Faction["kind"];
    const att = str(f.attitude);
    return {
      id, name: clip(f.name || titleCase(id), 40), kind,
      color: FACTION_COLORS[i % FACTION_COLORS.length]!,
      members: ids_(f.members, "enemy").slice(0, 6),
      vehicles: ids_(f.vehicles, "vehicle").slice(0, 4),
      turf: ids_(f.turf, "region"),
      attitude: kind === "raiders" ? "hostile" : kind === "crew" ? "friendly" : (["hostile", "neutral", "friendly"].includes(att) ? att : "neutral") as Faction["attitude"],
      ranks: list(f.ranks)
        .map((r) => ({ stars: int(r.stars, 1, 1, 5), enemy: t.enemy.resolve(r.enemy), vehicle: t.vehicle.resolve(r.vehicle) }))
        .filter((r) => r.enemy)
        .slice(0, 5),
      rivals: ids_(f.rivals, "faction").filter((x) => x !== id),
    };
  });
  return out;
}

const FACTION_COLORS = ["#3a6fd8", "#d8a93a", "#8a3ad8", "#3ad88a", "#d83a5a", "#3ac8d8"];

export function buildPeds(oc: OpenCtx, ctx: Ctx): Ped[] {
  const { t } = ctx;
  return oc.raw.peds.map((p, i) => ({
    id: t.ped.ids[i]!,
    name: clip(p.name, 40),
    look: { tags: clip(p.lookTags || p.name || "passer-by in everyday clothes", 160) },
    regions: uniq((Array.isArray(p.regions) ? p.regions : []).map((r) => t.region.resolve(r)).filter(Boolean)),
  }));
}

export function blockNeed(b: Rec): { kind: Block["kind"]; tool: Block["tool"]; tier: number } {
  const kind = keyOf(ids(BLOCK_KINDS), b.kind, "rock") as Block["kind"];
  const defTool = kind === "tree" || kind === "built" ? "axe" : kind === "plant" || kind === "light" ? "hand" : kind === "soil" ? "shovel" : "pick";
  return { kind, tool: toolKindOf(b.tool, defTool) as Block["tool"], tier: int(b.tier, kind === "rock" ? 1 : 0, 0, 5) };
}

export function buildBlocks(oc: OpenCtx, ctx: Ctx, items: Item[]): Block[] {
  const { t } = ctx;
  return oc.raw.blocks.map((b, i) => {
    const id = t.block.ids[i]!;
    const { kind, tool, tier: need } = blockNeed(b);
    const drop = t.item.resolve(b.drop);
    const placer = items.find((x) => x.kind === "block" && x.ref === id)?.id ?? "";
    const obj = slug(b.object, "");
    const objectOk = (BLOCK_OBJECTS as readonly string[]).includes(obj) && Object.hasOwn(OBJECT_TYPES, obj);
    const solidDefault = !(kind === "plant" || kind === "light" || (kind === "soil"));
    const natural = kind === "tree" || kind === "plant" || kind === "rock" || kind === "ore" || kind === "soil";
    return {
      id, name: clip(b.name || titleCase(id), 40), kind,
      look: { tags: clip(b.lookTags || b.name || kind, 160) },
      tool, tier: need, hardness: tier(b.hardness, 2),
      drops: drop ? [{ item: drop, n: int(b.dropN, 1, 1, 8) }] : placer ? [{ item: placer, n: 1 }] : [],
      item: placer,
      regions: uniq((Array.isArray(b.regions) ? b.regions : []).map((r) => t.region.resolve(r)).filter(Boolean)),
      abundance: natural ? int(b.abundance, 2, 0, 5) : 0,
      solid: b.solid === undefined ? solidDefault : bool(b.solid),
      light: bool(b.light),
      ...(objectOk ? { object: obj as Block["object"] } : {}),
    } as Block;
  });
}

export function recipeOutput(ctx: Ctx, blocks: readonly Block[], ref: unknown, planned = ""): string {
  const { t } = ctx;
  const mine = planned ? t.item.resolve(planned, undefined, 1.01) : "";
  if (mine) return mine;
  const exact = t.item.resolve(ref, undefined, 1.01);
  if (exact) return exact;
  const bid = t.block.resolve(ref, undefined, 1.01);
  const placer = bid ? blocks.find((b) => b.id === bid)?.item : "";
  return placer || t.item.ids.find((id) => sameThing(ref, id) || sameThing(ref, t.item.name(id))) || "";
}

export function buildRecipes(oc: OpenCtx, ctx: Ctx, fix: (m: string) => void, blocks: readonly Block[] = []): Recipe[] {
  const { t } = ctx;
  const out: Recipe[] = [];
  oc.raw.recipes.forEach((r, i) => {
    const id = t.recipe.ids[i]!;
    const item = recipeOutput(ctx, blocks, r.item, oc.outputs?.get(i));
    if (!item && str(r.item)) return fix(`recipe ${id}: its output "${str(r.item)}" is nothing the game has; dropped (issue #279)`);
    const inputs = list(r.inputs)
      .map((x) => ({ item: t.item.resolve(x.item), n: int(x.n, 1, 1, 12) }))
      .filter((x) => x.item && x.item !== item)
      .slice(0, 4);
    if (!item || !inputs.length) return fix(`recipe ${id}: output or inputs did not resolve; dropped`);
    out.push({ id, item, n: int(r.n, 1, 1, 8), inputs: mergeInputs(inputs), station: t.block.resolve(r.station), known: r.known === undefined ? true : bool(r.known, true) });
  });
  for (const b of blocks) {
    if (!b.item || out.some((r) => r.item === b.item)) continue;
    const r = out.find((x) => new RegExp(`(^|_)${b.id}($|_)`).test(x.id) && !blocks.some((o) => o.item === x.item));
    if (!r) continue;
    fix(`recipe ${r.id}: made ${r.item}, but it is named for the ${b.id} block, which nothing made; it makes ${b.item} now`);
    r.item = b.item;
  }
  const key = (r: Recipe) => `${r.item}|${r.station}|${[...r.inputs].sort((a, b) => a.item.localeCompare(b.item)).map((x) => `${x.item}*${x.n}`).join(",")}`;
  const seen = new Map<string, Recipe>();
  for (const r of [...out]) {
    if (!r.known) continue;
    const k = key(r);
    const first = seen.get(k);
    if (!first) { seen.set(k, r); continue; }
    out.splice(out.indexOf(r), 1);
    fix(`recipe ${r.id}: made ${r.item} from what recipe ${first.id} does; dropped (issue #279)`);
  }
  return out;
}

function mergeInputs(xs: { item: string; n: number }[]): { item: string; n: number }[] {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x.item, Math.min(12, (m.get(x.item) ?? 0) + x.n));
  return [...m].map(([item, n]) => ({ item, n }));
}

export function toolName(kind: string, n: number): string {
  const mat = ["Wooden", "Stone", "Iron", "Steel", "Crystal"][clamp(n, 1, 5) - 1]!;
  return `${mat} ${titleish(kind)}`;
}
