/**
 * V1 in the guide (guide/registry.ts), inert for games without animals, crops or fishing:
 *
 *   tame     "Tame a Ridge Goat in Greenhollow: feed it Berries (0 of 1)."  (the nearest one, live)
 *            working back through the food it wants when none is held.
 *   sources  where food, seeds, crops, animal drops and fish come from:
 *            "Harvest the Wheat in Greenhollow to get Wheat."  "Plant Wheat Seeds on open ground, then harvest the Wheat."
 *            "Hunt a Red Deer in Greenhollow to get Raw Venison."  "Catch a Trout with your Fishing Rod at the water in Mirefen."
 *            "Collect Milk from your Ridge Goat."
 *   gather   of a crop's drop: harvest, plant or get seeds first (the mining describer would say "Mine").
 */
import { districtAt, placeInSentence, type Creature } from "@gen/spec";
import type { Entity } from "../../entity";
import { itemCount, itemName, itemOne } from "../../guide/names";
import type { Plan, Planner, Spot } from "../../guide/plan";
import { ITEM_SOURCES, OBJECTIVE_GUIDES } from "../../guide/registry";
import { capitalize, definite, indefinite, plural, sentence } from "../../guide/words";
import { livesIn } from "./creatures";
import { cropAt, cropCells, cropStage, seedOf } from "./crops";
import { wd, wildSpec } from "./data";
import { cellX, cellY } from "../survival/layer";
import { feedsNeeded, tamable } from "./tame";
import { NEEDS } from "@gen/spec";

/** The nearest live animal of a creature id in the current area (wild only when `wild`). */
function nearestAnimal(p: Planner, ref: string, wild: boolean): Entity | null {
  let best: Entity | null = null;
  let bd = Infinity;
  for (const e of p.g.d.state.entities as Entity[]) {
    if (e.kind !== "creature" || e.ref !== ref || !e.alive || e.gone) continue;
    if (wild && e.ai.tame) continue;
    const d = (e.x - p.c.px) ** 2 + (e.y - p.c.py) ** 2;
    if (d < bd) (bd = d), (best = e);
  }
  return best;
}

/** Where an animal lives: a live one here, else the nearest district it lives in. */
function animalSpot(p: Planner, c: Creature, wild = true): Spot | null {
  const e = nearestAnimal(p, c.id, wild);
  if (e) return { area: p.c.area, x: e.x, y: e.y, entity: e.id, label: indefinite(c.name) };
  return districtOf(p, (region) => livesIn(p.g, c, region), indefinite(c.name));
}

function districtOf(p: Planner, ok: (region: string) => boolean, _label: string): Spot | null {
  const g = p.g;
  let best: Spot | null = null;
  let bd = Infinity;
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    for (const d of a.open?.districts ?? []) {
      if (!ok(d.regionId)) continue;
      const dd = id === p.c.area ? (d.center.x - p.c.px) ** 2 + (d.center.y - p.c.py) ** 2 : 1e12;
      if (dd < bd) (bd = dd), (best = { area: id, x: d.center.x, y: d.center.y, label: placeInSentence(d.name) });
    }
  }
  return best;
}

/** "in Greenhollow" for a spot (the district under it). */
const whereOf = (p: Planner, s: Spot | null) => (s ? p.c.where(s.area, s) : "");

/* ----------------------------------------------------------------- tame */

function describeTame(p: Planner, o: { ref: string; n: number }, have: number): Plan | null {
  const g = p.g;
  const k = p.k;
  const list = (g.spec.creatures ?? []).filter((c) => tamable(c) && (!o.ref || c.id === o.ref));
  const c = list[0];
  if (!c) return null;
  const n = Math.max(1, o.n);
  const e = nearestAnimal(p, c.id, true);
  const feeds = feedsNeeded(c);
  const fed = e?.ai.fed ?? 0;
  const want = Math.max(1, feeds - fed);
  if (p.guiding && p.c.inv(c.food) < want) {
    const held = p.c.inv(c.food);
    const plan = p.sub(`item:${c.food}`, () => `${capitalize(definite(c.name))} is tamed with ${itemName(k, c.food)}. You have ${held}.`, () => p.acquire(c.food, want));
    if (plan) return plan;
  }
  const spot = animalSpot(p, c);
  const what = n > 1 ? `${n} ${plural(c.name)}` : indefinite(c.name);
  const times = feeds > 1 ? ` ${feeds} times` : "";
  const progress = n > 1 && have > 0 ? ` (${Math.min(have, n)} so far)` : feeds > 1 && fed > 0 ? ` (${fed} of ${feeds})` : "";
  const text = sentence(`Tame ${what} ${whereOf(p, spot)}: feed it ${itemName(k, c.food)}${times}${progress}`.replace(/\s+:/, ":"));
  const plan: Plan = { text, reason: "", spot };
  return spot ? p.go(plan) : plan;
}

/* -------------------------------------------------------------- sources */

/** Natural blocks other than crops that drop the item (the mining source answers those). */
function naturalNonCrop(p: Planner, item: string): boolean {
  return (p.g.spec.blocks ?? []).some((b) => b.kind !== "crop" && b.kind !== "built" && b.kind !== "station" && b.kind !== "seal" && b.kind !== "light" && b.abundance > 0 && b.drops.some((d) => d.item === item));
}

/** Grow it: harvest a grown crop, wait for a planted one, plant a seed, or get the seed. */
function cropSource(p: Planner, item: string, n: number): Plan | null {
  const g = p.g;
  const k = p.k;
  const crops = (g.spec.blocks ?? []).filter((b) => b.kind === "crop" && b.drops.some((d) => d.item === item));
  if (!crops.length) return null;
  const need = Math.max(1, n - p.c.inv(item));
  const goal = need > 1 ? itemCount(k, item, need) : itemOne(k, item);
  // Planted crops in this area: a grown one first, else the one nearest to grown.
  let best = -1;
  let bs = -Infinity;
  if (g.area.open) {
    for (const b of crops) {
      for (const cell of cropCells(g, b.id)) {
        const st = cropStage(g, cell);
        const d = Math.hypot(cellX(g, cell) + 0.5 - p.c.px, cellY(g, cell) + 0.5 - p.c.py);
        const score = st * 1000 - d;
        if (score > bs) (bs = score), (best = cell);
      }
    }
  }
  if (best >= 0) {
    const b = cropAt(g, best)!;
    const spot: Spot = { area: g.area.id, x: cellX(g, best) + 0.5, y: cellY(g, best) + 0.5, label: definite(b.name) };
    const grown = cropStage(g, best) >= NEEDS.growStages;
    const text = grown ? `Harvest ${definite(b.name)} ${whereOf(p, spot)} to get ${goal}` : `Wait for ${definite(b.name)} ${whereOf(p, spot)} to grow, then harvest it`;
    return p.go({ text: sentence(text), reason: "", spot });
  }
  for (const b of crops) {
    const seed = seedOf(g, b.id);
    if (!seed) continue;
    if (p.c.inv(seed.id) > 0) return { text: sentence(`Plant ${itemName(k, seed.id)} on open ground, then harvest ${definite(b.name)}`), reason: "", spot: null };
    if (!p.guiding) return { text: sentence(`Grow ${b.name} from ${itemName(k, seed.id)} to get ${goal}`), reason: "", spot: null };
    const plan = p.sub(`item:${seed.id}`, () => `${capitalize(b.name)} grows from ${itemName(k, seed.id)}.`, () => p.acquire(seed.id, 1));
    if (plan) return plan;
  }
  return null;
}

/** Hunt an animal that drops it. */
function huntSource(p: Planner, item: string, n: number): Plan | null {
  const g = p.g;
  const land = wildSpec(g.spec).land.filter((c) => c.drops.some((d) => d.item === item));
  if (!land.length) return null;
  const need = Math.max(1, n - p.c.inv(item));
  const goal = need > 1 ? itemCount(p.k, item, need) : itemOne(p.k, item);
  let best: { c: Creature; s: Spot } | null = null;
  for (const c of land) {
    const s = animalSpot(p, c);
    if (s && (!best || (s.entity !== undefined && best.s.entity === undefined))) best = { c, s };
  }
  if (!best) return null;
  const night = best.c.night ? " at night" : "";
  return p.go({ text: sentence(`Hunt ${indefinite(best.c.name)} ${whereOf(p, best.s)}${night} to get ${goal}`), reason: "", spot: best.s });
}

/** Catch a fish that drops it, getting a rod first. */
function fishSource(p: Planner, item: string, n: number): Plan | null {
  const g = p.g;
  const fish = wildSpec(g.spec).fish.filter((c) => c.drops.some((d) => d.item === item));
  if (!fish.length) return null;
  const k = p.k;
  const rods = g.spec.items.filter((i) => i.kind === "tool" && i.ref === "rod");
  const held = rods.find((r) => p.c.inv(r.id) > 0);
  if (!held) {
    if (!p.guiding || !rods.length) return null;
    const rod = rods.reduce((a, b) => ((a.n || 1) <= (b.n || 1) ? a : b));
    return p.sub(`item:${rod.id}`, () => `Fish are caught with ${itemOne(k, rod.id)}.`, () => p.acquire(rod.id, 1));
  }
  const c = fish[0]!;
  const need = Math.max(1, n - p.c.inv(item));
  const goal = need > 1 ? itemCount(k, item, need) : itemOne(k, item);
  // A fishing spot if the world has one where this fish lives, else the district's water.
  let spot: Spot | null = null;
  let bd = Infinity;
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    for (const poi of a.open?.pois ?? []) {
      if (poi.kind !== "fishing") continue;
      if (c.regions.length && !c.regions.includes(districtAt(a, poi.x, poi.y))) continue;
      const d = id === p.c.area ? (poi.x - p.c.px) ** 2 + (poi.y - p.c.py) ** 2 : 1e12;
      if (d < bd) (bd = d), (spot = { area: id, x: poi.x, y: poi.y, label: poi.name });
    }
  }
  if (!spot && c.regions.length) spot = districtOf(p, (r) => c.regions.includes(r), "");
  const at = spot ? ` at the water ${whereOf(p, spot)}` : " at the water's edge";
  const plan: Plan = { text: sentence(`Catch ${indefinite(c.name)} with your ${itemName(k, held.id)}${at} to get ${goal}`), reason: "", spot };
  return spot ? p.go(plan) : plan;
}

/** Collect it from a tame herd animal. */
function herdSource(p: Planner, item: string, _n: number): Plan | null {
  const g = p.g;
  const d = wd(g);
  for (const rec of d.tame) {
    const c = g.spec.creatures?.find((x) => x.id === rec.ref);
    if (!c || c.gives !== item) continue;
    const spot: Spot = { area: g.area.open ? g.area.id : p.c.area, x: rec.x, y: rec.y, label: `your ${c.name}` };
    return p.go({ text: sentence(`Collect ${itemName(p.k, item)} from your ${c.name} ${whereOf(p, spot)}`), reason: "", spot });
  }
  return null;
}

function wildSource(p: Planner, item: string, n: number): Plan | null {
  const g = p.g;
  if (!g.spec.open || !wildSpec(g.spec).any) return null;
  // A wild plant that drops it is quicker than growing it: the mining source answers.
  if (!naturalNonCrop(p, item)) {
    const crop = cropSource(p, item, n);
    if (crop) return crop;
  }
  return herdSource(p, item, n) ?? huntSource(p, item, n) ?? fishSource(p, item, n);
}

/* --------------------------------------------------------------- register */

export function registerWildGuide(): void {
  // Before the mining and crafting sources: a crop is grown and harvested, never mined.
  if (!ITEM_SOURCES.includes(wildSource)) ITEM_SOURCES.unshift(wildSource);
  OBJECTIVE_GUIDES.tame = {
    describe: (p, o, q) => describeTame(p, o, q?.progress ?? 0),
  };
  const gather = OBJECTIVE_GUIDES.gather;
  if (gather && !(gather as { wild?: boolean }).wild) {
    OBJECTIVE_GUIDES.gather = {
      describe: (p, o, q) => {
        const g = p.g;
        const isCrop = (g.spec.blocks ?? []).some((b) => b.kind === "crop" && b.drops.some((d) => d.item === o.ref));
        if (g.spec.open && isCrop && !naturalNonCrop(p, o.ref)) {
          const have = q?.progress ?? 0;
          const n = Math.max(1, o.n);
          const src = cropSource(p, o.ref, p.c.inv(o.ref) + Math.max(1, n - have));
          const soFar = n > 1 && have > 0 ? ` (${Math.min(have, n)} so far)` : "";
          if (src) return { ...src, text: src.reason ? sentence(`Gather ${itemCount(p.k, o.ref, n)}${soFar}`) : src.text.replace(/\.$/, `${soFar}.`) };
        }
        return gather.describe(p, o, q);
      },
      ...(gather.target ? { target: gather.target } : {}),
      wild: true,
    } as typeof gather;
  }
}
