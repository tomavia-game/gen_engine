/**
 * Static checks and solver sources for V1 survival depth (docs/FLESHOUT.md): needs,
 * food, crops, animals, taming, fishing.
 *
 * - `wildMines`: animals, fish and crops as item sources for the open model, so the
 *   progression solver and the recipe check see raw meat, fish and wheat as obtainable:
 *   an animal is "mined" by hand in the districts it lives in, a fish with a rod of
 *   tier 1, a crop's drops anywhere once its seed has a source outside the crop itself,
 *   and what a tame herd animal gives where it lives.
 * - `checkWild`: ids exist (regions, drops, food, gives, vehicles), a steed names a mount
 *   vehicle, a seed names a crop block, food a `tame` asks for is obtainable, hunger above
 *   0 needs at least one obtainable food item, fishing has both a rod and a fish.
 */
import type { Creature, GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import { buildModel } from "../solver/model";
import type { MineSource } from "./model";

/** Regions an animal lives in: its own, else every district without streets. */
const STREET_STYLES = new Set(["downtown", "residential", "industrial", "harbor", "oldtown"]);

export function creatureRegions(spec: GameSpec, c: Creature, districts: Set<string>): string[] {
  if (c.regions.length) return c.regions.filter((r) => districts.has(r));
  return spec.regions.filter((r) => districts.has(r.id) && !STREET_STYLES.has(r.district?.style ?? "wilds") && !r.district?.safe).map((r) => r.id);
}

/** Extra mine sources for the open model (index -1: not a block). */
export function wildMines(spec: GameSpec, districts: Set<string>): MineSource[] {
  if (!spec.open) return [];
  const out: MineSource[] = [];
  for (const c of spec.creatures ?? []) {
    if (!c.drops.length) continue;
    if (c.kind === "fish") {
      const all = [...districts];
      out.push({ block: `creature:${c.id}`, index: -1, regions: c.regions.length ? c.regions.filter((r) => districts.has(r)) : all, tool: "rod", tier: 1, drops: c.drops });
    } else {
      out.push({ block: `creature:${c.id}`, index: -1, regions: creatureRegions(spec, c, districts), tool: "hand", tier: 0, drops: c.drops });
    }
  }
  // What a tame herd animal gives once a day: a source in the districts it lives in once its food can be had
  // (taming is the `tame` objective's business; here the gift is counted where the animal is).
  for (const c of spec.creatures ?? []) {
    if (c.kind !== "herd" || !c.food || !c.gives) continue;
    out.push({ block: `herd:${c.id}`, index: -1, regions: creatureRegions(spec, c, districts), tool: "hand", tier: 0, drops: [{ item: c.gives, n: 1 }] });
  }
  // A crop's drops, when its seed comes from somewhere other than the crop.
  for (const b of spec.blocks ?? []) {
    if (b.kind !== "crop" || !b.drops.length) continue;
    const seed = spec.items.find((i) => i.kind === "seed" && i.ref === b.id);
    if (!seed || !seedSourced(spec, seed.id, b.id)) continue;
    out.push({ block: `crop:${b.id}`, index: -1, regions: [...districts], tool: "hand", tier: 0, drops: b.drops });
  }
  return out;
}

/** The seed is held at the start, dropped by a natural block, an animal, a shop, a recipe or an action. */
function seedSourced(spec: GameSpec, seed: string, crop: string): boolean {
  if (spec.player.items.some((i) => i.item === seed)) return true;
  if ((spec.blocks ?? []).some((b) => b.id !== crop && b.kind !== "crop" && b.abundance > 0 && b.drops.some((d) => d.item === seed))) return true;
  if ((spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === seed) || c.gives === seed)) return true;
  if (spec.npcs.some((n) => n.shop.some((s) => s.item === seed))) return true;
  if ((spec.recipes ?? []).some((r) => r.item === seed)) return true;
  return JSON.stringify(spec.rules).includes(`"${seed}"`) || JSON.stringify(spec.quests).includes(`"${seed}"`);
}

const TAMABLE = new Set(["pet", "steed", "herd"]);

export function checkWild(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  const creatures = spec.creatures ?? [];
  const items = new Map(spec.items.map((i) => [i.id, i] as const));
  const blocks = new Map((spec.blocks ?? []).map((b) => [b.id, b] as const));
  const regions = new Set(spec.regions.map((r) => r.id));
  const needs = spec.open.needs;
  const uses = creatures.length > 0 || (needs?.hunger ?? 0) > 0 || (needs?.warmth ?? 0) > 0
    || spec.items.some((i) => i.kind === "food" || i.kind === "seed" || (i.kind === "tool" && i.ref === "rod"))
    || (spec.blocks ?? []).some((b) => b.kind === "crop");
  if (!uses) return;
  const model = buildModel(spec);
  const sourced = (item: string) => (model.itemSources.get(item) ?? []).length > 0;

  creatures.forEach((c, ci) => {
    const at = `creatures[${ci}]`;
    c.regions.forEach((r, ri) => {
      if (!regions.has(r)) ctx.add("wild.ref", `${at}.regions[${ri}]`, `Creature ${c.id} lives in region ${r}, which does not exist.`, `Name a district id, or leave regions empty for every district without streets.`);
    });
    c.drops.forEach((d, di) => {
      if (!items.has(d.item)) ctx.add("wild.ref", `${at}.drops[${di}].item`, `Creature ${c.id} drops ${d.item}, which is not an item.`, `Add the item or name an existing one.`);
    });
    if (c.food && !items.has(c.food)) ctx.add("wild.ref", `${at}.food`, `Creature ${c.id} is tamed with ${c.food}, which is not an item.`, `Name an existing item, usually a food.`);
    if (c.gives && !items.has(c.gives)) ctx.add("wild.ref", `${at}.gives`, `Creature ${c.id} gives ${c.gives}, which is not an item.`, `Name an existing item.`);
    if (c.kind === "steed") {
      const v = (spec.vehicles ?? []).find((x) => x.id === c.vehicle);
      if (!v) ctx.add("wild.ref", `${at}.vehicle`, `Steed ${c.id} names vehicle "${c.vehicle}", which does not exist, so taming it gives nothing to ride.`, `Add a vehicle of kind "mount" and name it here.`);
      else if (v.kind !== "mount") ctx.add("wild.ref", `${at}.vehicle`, `Steed ${c.id} becomes vehicle ${v.id}, a ${v.kind}, not a mount.`, `Name a vehicle of kind "mount".`);
    }
    if (TAMABLE.has(c.kind) && !c.food && !(c.kind === "herd" && !c.gives && !c.drops.length)) ctx.add("wild.unused", `${at}.food`, `Creature ${c.id} is a ${c.kind} but has no food, so it can never be tamed.`, `Set food to an item it is tamed with.`, "warn");
    if (c.kind === "herd" && c.gives === "" && c.food) ctx.add("wild.unused", `${at}.gives`, `Herd animal ${c.id} gives nothing once tame.`, `Set gives to an item (milk, wool, eggs).`, "info");
    if (c.kind === "pet" && c.bite === 0) ctx.add("wild.unused", `${at}.bite`, `Pet ${c.id} has bite 0, so it never fights.`, `Give it a bite tier of 1 or more if it should fight.`, "info");
    if ((c.kind === "prey" || c.kind === "fish") && !c.drops.length) ctx.add("wild.unused", `${at}.drops`, `${c.kind === "fish" ? "Fish" : "Prey"} ${c.id} drops nothing, so hunting or catching it gives nothing.`, `Add drops (meat, hide, fish).`, "warn");
    if (c.food && items.has(c.food) && TAMABLE.has(c.kind) && !sourced(c.food)) {
      ctx.add("wild.food", `${at}.food`, `Creature ${c.id} is tamed with ${c.food}, but nothing gives ${c.food}.`, `Make ${c.food} drop from a natural block, an animal or a crop, add a recipe for it, or give some at the start.`, "warn");
    }
  });

  spec.items.forEach((it, ii) => {
    if (it.kind === "seed") {
      const b = blocks.get(it.ref);
      if (!b) ctx.add("wild.ref", `items[${ii}].ref`, `Seed ${it.id} plants block "${it.ref}", which does not exist.`, `Name a block of kind "crop".`);
      else if (b.kind !== "crop") ctx.add("wild.ref", `items[${ii}].ref`, `Seed ${it.id} plants ${b.id}, a ${b.kind} block, not a crop.`, `Name a block of kind "crop", or set ${b.id}.kind to "crop".`);
    }
    if (it.kind === "food" && (it.n < 1 || it.n > 5)) ctx.add("wild.ref", `items[${ii}].n`, `Food ${it.id} has tier ${it.n}; food tiers are 1 to 5.`, `Set n to a tier from 1 (a snack) to 5 (a feast).`, "warn");
  });
  (spec.blocks ?? []).forEach((b, bi) => {
    if (b.kind !== "crop") return;
    if (!spec.items.some((i) => i.kind === "seed" && i.ref === b.id)) ctx.add("wild.unused", `blocks[${bi}]`, `Crop ${b.id} has no seed item, so it can never be planted.`, `Add an item of kind "seed" with ref "${b.id}".`, "warn");
    if (b.solid) ctx.add("wild.ref", `blocks[${bi}].solid`, `Crop ${b.id} is solid; crops are walked through.`, `Set solid to false.`, "warn");
  });

  // A tame objective needs a tamable creature whose food can be had.
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    if (o.type !== "tame") return;
    const path = `quests[${qi}].stages[${si}].objective`;
    // #115: with no animal named, any tamable one counts, and neither the tracker nor the guide can say which or where.
    if (!o.ref) ctx.add("wild.tame_any", `${path}.ref`, `Stage "${st.text}" names no animal to tame, so the player is not told which one or where it lives.`, `Name the creature the stage is about (ref), e.g. the one the mission's giver talks about.`, "warn");
    const list = creatures.filter((c) => TAMABLE.has(c.kind) && !!c.food && (!o.ref || c.id === o.ref));
    if (!list.length) {
      ctx.add("wild.ref", `${path}.ref`, `Stage "${st.text}" asks to tame ${o.ref || "an animal"}, but no creature of kind pet, herd or steed with a food matches.`, `Name a creature of kind pet, herd or steed that has a food.`);
      return;
    }
    if (!list.some((c) => sourced(c.food))) {
      ctx.add("wild.food", `${path}.ref`, `Stage "${st.text}" asks to tame ${list[0]!.id}, but nothing gives the food it is tamed with (${list[0]!.food}).`, `Make ${list[0]!.food} obtainable: a plant, crop or animal that drops it, a recipe, or some at the start.`);
    }
  }));

  // Hunger needs food the player can get.
  if ((needs?.hunger ?? 0) > 0) {
    const foods = spec.items.filter((i) => i.kind === "food");
    if (!foods.length || !foods.some((f) => sourced(f.id))) {
      ctx.add("wild.food", "open.needs.hunger", `Hunger is on, but ${foods.length ? "no food item can be had" : "the game has no food items"}.`, `Add a food item (kind "food") that a plant, crop, animal or recipe gives, or set open.needs.hunger to 0.`);
    }
  }

  const rods = spec.items.filter((i) => i.kind === "tool" && i.ref === "rod");
  const fish = creatures.filter((c) => c.kind === "fish");
  if (fish.length && !rods.length) ctx.add("wild.unused", "creatures", `The game has fish but no fishing rod (an item of kind "tool" with ref "rod"), so they can never be caught.`, `Add a rod and a way to get it, or remove the fish.`, "warn");
  if (rods.length && !fish.length) ctx.add("wild.unused", `items[${spec.items.indexOf(rods[0]!)}]`, `The game has a fishing rod but no fish to catch.`, `Add a creature of kind "fish" with drops.`, "warn");
}
