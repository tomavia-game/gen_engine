/**
 * The fleshed-out systems before ids are registered (docs/FLESHOUT.md, P2): the raw records
 * the streets and wild sections imply join the open-world tables, so every later reference
 * resolves like any other.
 *
 * - prepareFlesh (before block, vehicle and recipe ids): crop blocks, a cooking station when the
 *   game has none, cooking, campfire and rod recipes, a mount vehicle for each steed, and code
 *   defaults for a section that failed (a deer and its meat when the game has animals or hunger,
 *   a trout and a rod when it has fishing).
 * - registerFlesh (with the item ids): food, seeds, the rod, armour, notes, the collectible and
 *   the items animals drop and are tamed with; the ids of animals, side jobs and places to buy
 *   (a `buy` stage that names a landmark makes that landmark a place to buy).
 *
 * A system the game does not have is left out here, unless the sections come from a compiled
 * game (decompile's `settings`), whose content is kept as it was.
 */
import { animalsIn, isAnimal } from "@gen/verify";
import type { FleshPlan } from "../../../authoring/flesh";
import { clip, int, slug, str } from "../../../util/text";
import { list, o, titleish, type OpenCtx, type Rec } from "../context";
import type { Ctx } from "../../logic";

/** Raw content of the fleshed-out systems, kept on the context between registration and building. */
export interface FleshRaw {
  creatures: Rec[];
  foods: Rec[];
  crops: { block: string; gives: string; seed: string; wild: string; grow: number }[];
  rod: string;
  /** The station cooking recipes use ("" when the game crafts nothing). */
  station: string;
  /** Steed creature name -> mount vehicle id. */
  mounts: Map<string, string>;
  /** Side jobs and places to buy, in the order of their ids (ctx.t.job, ctx.t.property). */
  jobs: Rec[];
  properties: Rec[];
  /** Street event kinds to try (a compiled game's own); undefined: every kind the family suits. */
  eventKinds?: string[];
}

const FOODISH = /meat|venison|steak|fish|trout|salmon|carp|perch|cod|milk|egg|honey|berr|bread|wheat|corn|apple|cheese|roast|stew|grain|potato|carrot|mushroom|fruit|jerky|soup|pie/i;
const FIREISH = /fire|stove|oven|hearth|grill|cook|kitchen|brazier|smoker/i;
const STREET = new Set(["downtown", "residential", "industrial", "harbor", "oldtown"]);

/** True while compiling the sections of a compiled game: its content is kept whatever the sheet says. */
const asCompiled = (oc: OpenCtx) => !!oc.settings;

/** Which systems the content may use: the plan, or everything for a compiled game. */
export function allowed(oc: OpenCtx): Pick<FleshPlan, "animals" | "fishing" | "farming" | "jobs" | "property" | "armor" | "notes" | "collectible" | "companions"> & { hunger: boolean; talk: boolean } {
  if (asCompiled(oc)) return { animals: true, fishing: true, farming: true, jobs: true, property: true, armor: true, notes: true, collectible: true, companions: 4, hunger: true, talk: true };
  const p = oc.plan;
  return { animals: p.animals, fishing: p.fishing, farming: p.farming, jobs: p.jobs, property: p.property, armor: p.armor, notes: p.notes, collectible: p.collectible, companions: p.companions, hunger: !!p.needs, talk: !!p.life?.talk };
}

export const isWatched = (oc: OpenCtx, c: Rec): boolean =>
  (oc.plan.watch ?? []).some((name) => animalsIn(name).some((a) => isAnimal(a.species, `${str(c.name)}`)));

/** The natural material a cooking station, a rod or a fire is made from: a tree's drop, else any natural block's. */
function woodOf(oc: OpenCtx): string {
  const nat = oc.raw.blocks.filter((b) => ["tree", "plant", "rock", "soil"].includes(str(b.kind)) && str(b.drop));
  return str((nat.find((b) => str(b.kind) === "tree") ?? nat[0])?.drop);
}
function fibreOf(oc: OpenCtx): string {
  return str(oc.raw.blocks.find((b) => str(b.kind) === "plant" && str(b.drop))?.drop);
}

/** Code defaults for a wild section that failed or was not written, so the systems the game has still work. */
function wildDefaults(oc: OpenCtx): Rec {
  const a = allowed(oc);
  const w = { ...oc.wild };
  const creatures = list(w.creatures);
  const foods = list(w.foods);
  if (((a.animals && !oc.plan.calm) || a.hunger) && !creatures.some((c) => str(c.kind) === "prey")) {
    creatures.push({ name: "Deer", kind: "prey", lookTags: "brown deer with white spots", region: "", abundance: 3, hp: 1, drops: [{ item: "Raw Meat", n: 2 }], food: "", gives: "", night: false });
    if (!foods.some((f) => slug(f.name) === "raw_meat")) foods.push({ name: "Raw Meat", tier: 1, lookTags: "raw red meat", cookedFrom: "" });
    if (!foods.some((f) => slug(f.cookedFrom, "") === "raw_meat")) foods.push({ name: "Roast Meat", tier: 3, lookTags: "roasted meat on the bone", cookedFrom: "Raw Meat" });
  }
  if (a.fishing && !creatures.some((c) => str(c.kind) === "fish")) {
    creatures.push({ name: "Trout", kind: "fish", lookTags: "silver trout", region: "", abundance: 3, hp: 1, drops: [{ item: "Raw Trout", n: 1 }], food: "", gives: "", night: false });
    if (!foods.some((f) => slug(f.name) === "raw_trout")) foods.push({ name: "Raw Trout", tier: 1, lookTags: "silver trout", cookedFrom: "" });
  }
  return { ...w, creatures, foods };
}

export function prepareFlesh(oc: OpenCtx): void {
  const a = allowed(oc);
  const compiled = asCompiled(oc);
  if (!compiled) oc.wild = wildDefaults(oc);
  const w = oc.wild;
  const crafts = oc.raw.blocks.length > 0;
  const raw: FleshRaw = { creatures: [], foods: list(w.foods).slice(0, 10), crops: [], rod: "", station: "", mounts: new Map(), jobs: [], properties: [] };
  oc.flesh = raw;

  // Animals the game has: prey, herd, pet and steed with animals on, fish with fishing on.
  raw.creatures = list(w.creatures)
    .filter((c) => str(c.name))
    .filter((c) => (str(c.kind) === "fish" ? a.fishing : a.animals || (a.hunger && str(c.kind) === "prey")))
    .sort((x, y) => Number(isWatched(oc, y)) - Number(isWatched(oc, x)))
    .slice(0, 8)
    .map((c) => {
      const kind = str(c.kind);
      // Prey and fish give something when brought down or caught.
      const drops = list(c.drops).filter((d) => str(d.item));
      if ((kind === "prey" || kind === "fish") && !drops.length) drops.push({ item: kind === "fish" ? `Raw ${titleish(str(c.name))}` : "Raw Meat", n: kind === "fish" ? 1 : 2 });
      return { ...c, drops };
    });

  // A steed becomes a mount vehicle when tamed: the game's unclaimed mount, else one made for it.
  const claimed = new Set<string>();
  for (const c of raw.creatures.filter((x) => str(x.kind) === "steed")) {
    const named = str(c.vehicle) ? oc.raw.vehicles.find((v) => slug(v.id || v.name, "") === slug(c.vehicle, "") && slug(v.kind, "") === "mount") : undefined;
    const free = named ?? oc.raw.vehicles.find((v) => slug(v.kind, "") === "mount" && !claimed.has(slug(v.id || v.name, "")) && !v.siren);
    const id = free ? slug(free.id || free.name) : `${slug(c.name)}_mount`;
    if (!free) oc.raw.vehicles.push({ id, name: clip(str(c.name), 40), kind: "mount", lookTags: str(c.lookTags) || str(c.name), speed: 3, handling: 3, toughness: 2, traffic: 0, price: 0, siren: false, regions: [] });
    claimed.add(id);
    raw.mounts.set(str(c.name), id);
  }

  // Crops: a crop block per crop, walked through, grown from its seed (the seed and its wild source are items).
  if (a.farming) {
    for (const c of list(w.crops).slice(0, 2)) {
      const name = str(c.name);
      if (!name) continue;
      const gives = str(c.gives) || name;
      // A compiled game's crop block is already among the blocks, and the crafting section may have written one
      // of the same name: either is the crop's block, so there are never two "Turnip" blocks.
      const bid = (b: Rec) => slug(b.id || b.name, "");
      const same = oc.raw.blocks.find((b) => (str(c.block) && bid(b) === slug(c.block, "")) || (slug(b.kind, "") === "crop" && (slug(b.name, "") === slug(name) || bid(b) === slug(name))));
      if (same) same.kind = "crop";
      const block = same ? bid(same) : `${slug(name)}_crop`;
      if (raw.crops.some((x) => x.block === block)) continue;
      if (!oc.raw.blocks.some((b) => slug(b.id || b.name, "") === block)) {
        if (oc.raw.blocks.length >= 24) break;
        oc.raw.blocks.push({ id: block, name: clip(name, 40), kind: "crop", lookTags: str(c.lookTags) || `rows of ${name.toLowerCase()}`, tool: "hand", tier: 0, hardness: 1, drop: gives, dropN: 2, abundance: 0, regions: [], placeable: false, solid: false, light: false, object: "" });
      }
      raw.crops.push({ block, gives, seed: str(c.seed) || `${titleish(name)} Seeds`, wild: str(c.wild), grow: int(c.grow, 2, 1, 5) });
      if (!raw.foods.some((f) => slug(f.name) === slug(gives))) raw.foods.push({ name: gives, tier: 2, lookTags: `bundle of ${gives.toLowerCase()}`, cookedFrom: "" });
    }
  }
  // Crop blocks the crafting section wrote on its own: grown from a seed like any crop, or wild plants without farming.
  for (const b of oc.raw.blocks.filter((x) => slug(x.kind, "") === "crop")) {
    const id = slug(b.id || b.name, "");
    if (raw.crops.some((x) => x.block === id)) continue;
    if (!a.farming || compiled) {
      if (!compiled) Object.assign(b, { kind: "plant", abundance: 2 });
      continue;
    }
    const name = str(b.name) || titleish(id);
    const gives = str(b.drop) || name;
    raw.crops.push({ block: id, gives, seed: `${titleish(name)} Seeds`, wild: "", grow: 2 });
    if (!raw.foods.some((f) => slug(f.name) === slug(gives))) raw.foods.push({ name: gives, tier: 2, lookTags: `bundle of ${gives.toLowerCase()}`, cookedFrom: "" });
  }

  // Cooking and the rod are recipes; only games that craft (survival and both) have them.
  const cooked = raw.foods.filter((f) => str(f.cookedFrom));
  const wood = woodOf(oc);
  // A compiled game's stations and recipes are among the crafting section's already.
  if (crafts && cooked.length && !compiled) {
    const fire = oc.raw.blocks.find((b) => slug(b.kind, "") === "station" && FIREISH.test(`${str(b.name)} ${str(b.id)}`));
    if (fire) raw.station = slug(fire.id || fire.name);
    else if (wood && oc.raw.blocks.length < 24) {
      raw.station = "campfire";
      oc.raw.blocks.push({ id: "campfire", name: "Campfire", kind: "station", lookTags: "ring of stones around burning logs", tool: "hand", tier: 0, hardness: 1, drop: "", dropN: 1, abundance: 0, regions: [], placeable: true, solid: false, light: true, object: "" });
      oc.raw.recipes.push({ id: "r_campfire", item: "campfire", n: 1, inputs: [{ item: wood, n: 3 }], station: "", known: true });
    }
    if (raw.station) {
      for (const f of cooked) {
        if (oc.raw.recipes.length >= 30) break;
        if (oc.raw.recipes.some((r) => slug(r.item, "") === slug(f.name))) continue;
        oc.raw.recipes.push({ id: `cook_${slug(f.name)}`, item: str(f.name), n: 1, inputs: [{ item: str(f.cookedFrom), n: 1 }], station: raw.station, known: true });
      }
    }
  }

  // The rod exists exactly when there are fish to catch.
  const fish = raw.creatures.some((c) => str(c.kind) === "fish");
  if (fish) {
    raw.rod = str(o(w.rod).name) || "Fishing Rod";
    if (!compiled && crafts && wood && oc.raw.recipes.length < 30 && !oc.raw.recipes.some((r) => slug(r.item, "") === slug(raw.rod))) {
      const fibre = fibreOf(oc);
      oc.raw.recipes.push({ id: "r_rod", item: raw.rod, n: 1, inputs: [{ item: wood, n: 2 }, ...(fibre && fibre !== wood ? [{ item: fibre, n: 2 }] : [])], station: "", known: true });
    }
  }
}

/** The raw item record with this name or id, if one exists. */
function findItem(rawItems: Rec[], name: string): Rec | undefined {
  const s = slug(name, "");
  if (!s) return undefined;
  return rawItems.find((x) => slug(x.id, "") === s || slug(x.name, "") === s);
}

export function registerFlesh(oc: OpenCtx, ctx: Ctx, rawItems: Rec[]): void {
  const raw = oc.flesh;
  if (!raw) return;
  const a = allowed(oc);
  const st = oc.streets;
  const w = oc.wild;
  /**
   * An item of a kind: a new record, or an existing one of a plain kind turned into it. Matched
   * by exact name, since "Wheat Seeds" and "Wheat" are different items.
   */
  const ensure = (name: string, kind: string, extra: Rec = {}) => {
    if (!name) return;
    const cur = findItem(rawItems, name);
    if (cur) {
      // A compiled game's items already have their kinds (berries that heal stay a heal, even fed to a goat).
      if (!asCompiled(oc) && ["material", "consumable", "collectible", "quest", "heal", ""].includes(str(cur.kind)) && str(cur.kind) !== kind && !(kind === "material")) {
        Object.assign(cur, { kind, ...extra });
      }
      return;
    }
    rawItems.push({ id: slug(name), name: clip(titleish(name), 40), kind, lookTags: str(extra.lookTags) || titleish(name).toLowerCase(), ref: "", n: 0, ...extra });
  };
  const foodOrMaterial = (name: string) => {
    const f = raw.foods.find((x) => slug(x.name) === slug(name));
    if (f) ensure(name, "food", { n: int(f.tier, 1, 1, 5), lookTags: str(f.lookTags) });
    else if (FOODISH.test(name)) ensure(name, "food", { n: /roast|stew|cooked|pie|soup|bread/i.test(name) ? 3 : 1 });
    else ensure(name, "material");
  };

  for (const f of raw.foods) ensure(str(f.name), "food", { n: int(f.tier, 1, 1, 5), lookTags: str(f.lookTags) || str(f.name).toLowerCase() });
  for (const c of raw.creatures) {
    for (const d of list(c.drops)) foodOrMaterial(str(d.item));
    if (str(c.food)) foodOrMaterial(str(c.food));
    if (str(c.gives)) foodOrMaterial(str(c.gives));
  }
  for (const c of raw.crops) {
    foodOrMaterial(c.gives);
    ensure(c.seed, "seed", { ref: c.block, lookTags: "small pouch of seeds" });
  }
  if (raw.rod) ensure(raw.rod, "tool", { ref: "rod", n: 1, lookTags: str(o(w.rod).lookTags) || "wooden fishing rod with a line" });
  if (a.armor) for (const x of list(st.armor).slice(0, 2)) ensure(str(x.name), "armor", { n: int(x.tier, 2, 1, 5), lookTags: str(x.lookTags) || "padded vest" });
  // Notes and the collectible: from streets when it was written, else from wild.
  const finds = list(st.notes).length || str(o(st.collectible).name) ? st : w;
  if (a.notes) for (const n of list(finds.notes).slice(0, 4)) ensure(str(n.name), "note", { desc: clip(str(n.text), 140), ref: str(n.flag) ? slug(n.flag) : "", lookTags: "folded paper note" });
  const col = o(finds.collectible);
  if (a.collectible && str(col.name)) ensure(str(col.name), "collectible", { lookTags: str(col.lookTags) || str(col.name) });

  // Ids of the new tables, so mission stages and actions resolve into them.
  raw.creatures.forEach((c, i) => ctx.t.creature.add(c.id || c.name, c.name, `creature_${i + 1}`));
  if (a.jobs) {
    raw.jobs = list(st.jobs).filter((j) => str(j.name) || str(j.id)).slice(0, 6);
    raw.jobs.forEach((j, i) => ctx.t.job.add(j.id || j.name, j.name, `job_${i + 1}`));
  }
  if (a.property) {
    raw.properties = list(st.properties).filter((p) => str(p.name) || str(p.id)).slice(0, 4);
    raw.properties.forEach((p, i) => ctx.t.property.add(p.id || p.name, p.name, `property_${i + 1}`));
    // A buy stage that names a landmark rather than a written property: that landmark is for sale.
    for (const m of list(oc.missions.missions)) for (const s of list(m.stages)) {
      if (slug(s.type, "") !== "buy" || !str(s.ref).trim() || ctx.t.property.resolve(s.ref, undefined, 0.7)) continue;
      const at = ctx.t.landmark.resolve(s.ref, undefined, 0.7);
      if (!at || ctx.t.property.size >= 6) continue;
      const name = ctx.t.landmark.name(at) || titleish(at);
      ctx.t.property.add(at, name);
      raw.properties.push({ name, at, region: "", price: 1, income: 1, vehicle: "" });
    }
  }
}

export { STREET };
