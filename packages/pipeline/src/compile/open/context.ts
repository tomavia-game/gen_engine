/**
 * Open-world compile context: which family, the raw open-world sections read
 * defensively, and the ids registered for the open-world tables before the
 * rest of compile() resolves references into them (docs/OPENWORLD.md).
 */
import type { OpenFamily } from "@gen/spec";
import { decidedSize, type Axes } from "../../authoring/axes";
import { writesCrafting, writesSandbox, type OpenSections } from "../../authoring/open";
import { openFamilyFor } from "@gen/design";
import { IdTable } from "../ids";
import { fleshPlan, type FleshPlan, type FleshSettings } from "../../authoring/flesh";
import { prepareFlesh, registerFlesh, type FleshRaw } from "./flesh/prepare";
import type { Ctx } from "../logic";
import { arr, slug, str } from "../../util/text";

export type Rec = Record<string, unknown>;
export const o = (x: unknown): Rec => (x && typeof x === "object" && !Array.isArray(x) ? (x as Rec) : {});
export const list = (x: unknown): Rec[] => arr(x).map(o);

export interface OpenCtx {
  family: OpenFamily;
  briefOpen: Rec;
  sandbox: Rec;
  crafting: Rec;
  missions: Rec;
  /** The story bible (authoring/story.ts); {} when none was written. */
  story: Rec;
  /** The fleshed-out systems (authoring/flesh.ts): the streets and wild sections ({} when not written). */
  streets: Rec;
  wild: Rec;
  /** Settings of a compiled game carried through decompile; absent for a freshly written one. */
  settings?: FleshSettings;
  /** What the game has, decided in code from the design sheet (authoring/flesh.ts). */
  plan: FleshPlan;
  /** Raw content of the fleshed-out systems once prepared (compile/open/flesh/prepare.ts). */
  flesh?: FleshRaw;
  /** What a recipe written for a tool makes, by its index in `raw.recipes` (outputs.ts planToolOutputs, issue #279). */
  outputs?: Map<number, string>;
  /** Raw records of the open-world tables, in the order their ids were registered. */
  raw: { vehicles: Rec[]; factions: Rec[]; peds: Rec[]; blocks: Rec[]; recipes: Rec[] };
}

/** The open-world context of an authoring input, or null for a regional game. */
export function openContext(open: Partial<OpenSections> | null | undefined, axes: Axes): OpenCtx | null {
  if (!open) return null;
  const fam = str(open.family) || str(o(open.briefOpen).family) || openFamilyFor(axes.genre, axes.secondaryGenre) || "core";
  const family = (["city", "survival", "both", "core"].includes(fam) ? fam : "core") as OpenFamily;
  return {
    family,
    // The world size chosen on the design sheet decides open.size (authoring/axes.ts decidedSize).
    briefOpen: decidedSize(axes, o(open.briefOpen)),
    sandbox: o(open.sandbox),
    crafting: o(open.crafting),
    missions: o(open.missions),
    story: o(open.story),
    streets: o(open.streets),
    wild: o(open.wild),
    ...(open.settings ? { settings: open.settings } : {}),
    plan: fleshPlan(family, axes),
    raw: { vehicles: [], factions: [], peds: [], blocks: [], recipes: [] },
  };
}

/**
 * Register the ids of the open-world tables (vehicles, factions, pedestrians,
 * blocks, recipes) and add raw item records the open sections imply but the
 * people part did not write: materials, tools, block items, drops, ammo.
 * Runs before compile() registers item ids, so everything resolves later.
 */
export function registerOpen(oc: OpenCtx, ctx: Ctx, rawItems: Rec[]): void {
  const { t } = ctx;
  const bo = oc.briefOpen;
  // Vehicles and factions: the sandbox part, else the brief-open plan (names and kinds).
  oc.raw.vehicles = (list(oc.sandbox.vehicles).length ? list(oc.sandbox.vehicles) : writesSandbox(oc.family) ? list(bo.vehicles) : []).slice(0, 12);
  oc.raw.factions = (list(oc.sandbox.factions).length ? list(oc.sandbox.factions) : writesSandbox(oc.family) ? list(bo.factions) : []).slice(0, 6);
  oc.raw.peds = list(oc.sandbox.peds).slice(0, 8);
  oc.raw.blocks = (list(oc.crafting.blocks).length ? list(oc.crafting.blocks) : writesCrafting(oc.family) ? list(bo.materials) : []).slice(0, 24);
  oc.raw.recipes = list(oc.crafting.recipes).slice(0, 30);
  // Fleshed-out systems: crops, a campfire, cooking and rod recipes, mounts for steeds (compile/open/flesh/).
  prepareFlesh(oc);
  oc.raw.vehicles.forEach((v, i) => t.vehicle.add(v.id, v.name, `vehicle_${i + 1}`));
  oc.raw.factions.forEach((f, i) => t.faction.add(f.id, f.name, `faction_${i + 1}`));
  oc.raw.peds.forEach((p, i) => t.ped.add(p.id, p.name, `ped_${i + 1}`));
  oc.raw.blocks.forEach((b, i) => t.block.add(b.id, b.name, `block_${i + 1}`));
  oc.raw.recipes.forEach((r, i) => t.recipe.add(r.id, r.item ? `r_${slug(r.item)}` : "", `recipe_${i + 1}`));

  // Items the open sections imply. A temporary table answers "does this item already exist?".
  const known = new IdTable("item");
  rawItems.forEach((x, i) => known.add(x.id, x.name, `item_${i + 1}`));
  const has = (ref: unknown) => !!known.resolve(ref, undefined, 0.8);
  const add = (x: Rec) => {
    if (!str(x.id) && !str(x.name)) return;
    if (has(x.id) || has(x.name)) return;
    rawItems.push(x);
    known.add(x.id, x.name);
  };
  for (const m of list(oc.crafting.materials)) add({ id: m.id, name: m.name, kind: "material", lookTags: m.lookTags || m.name, ref: "", n: 0 });
  for (const tl of list(oc.crafting.tools)) add({ id: tl.id, name: tl.name, kind: "tool", lookTags: tl.lookTags || tl.name, ref: tl.kind, n: tl.tier });
  for (const b of oc.raw.blocks) {
    const drop = str(b.drop);
    if (drop) add({ id: slug(drop), name: titleish(drop), kind: "material", lookTags: titleish(drop).toLowerCase(), ref: "", n: 0 });
    // A placeable block needs an item that places it, unless one already names it.
    const id = t.block.resolve(b.id) || t.block.resolve(b.name);
    if (b.placeable === true && id && !rawItems.some((x) => str(x.kind) === "block" && (slug(x.ref, "") === id || slug(x.name, "") === slug(b.name, "")))) {
      add({ id: `${id}_item`, name: str(b.name) || titleish(id), kind: "block", lookTags: str(b.lookTags) || str(b.name), ref: id, n: 0 });
    }
  }
  for (const g of list(oc.sandbox.guns)) {
    const ammo = str(g.ammo);
    // A gun whose ammo the people part already wrote (an ammo item naming that weapon) loads that item: a
    // second one minted from the sandbox's name would split the gun from the ammo its shop sells (issue #4).
    const w = t.weapon.resolve(g.weapon);
    if (w && rawItems.some((x) => str(x.kind) === "ammo" && t.weapon.resolve(x.ref) === w)) continue;
    if (ammo) add({ id: slug(ammo), name: titleish(ammo), kind: "ammo", lookTags: `${titleish(ammo).toLowerCase()} box`, ref: g.weapon, n: 2 });
  }
  for (const r of oc.raw.recipes) for (const x of list(r.inputs)) {
    const it = str(x.item);
    if (it && !has(it) && oc.raw.blocks.some((b) => slug(b.drop, "") === slug(it, ""))) add({ id: slug(it), name: titleish(it), kind: "material", lookTags: titleish(it).toLowerCase(), ref: "", n: 0 });
  }
  // Fleshed-out systems: food, seeds, the rod, armour, notes, the collectible; animal, job and property ids.
  registerFlesh(oc, ctx, rawItems);
}

/** "oak_log" -> "Oak Log"; names stay as written. */
export function titleish(s: string): string {
  if (/[A-Z ]/.test(s)) return s.trim();
  return s.split(/[_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}
