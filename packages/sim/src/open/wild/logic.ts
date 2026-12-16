/**
 * V1's ids in the core tables (objective tame, trigger tamed, item kinds food and seed)
 * and the open-world tables (block kind crop, tool kind rod, POI kind fishing, every
 * creature kind).
 */
import type { Block, GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import type { TriggerImpl } from "../../logic";
import type { ItemKindImpl } from "../../logic/items";
import type { ObjectiveImpl } from "../../logic/quests";
import type { PoiKindImpl } from "../core/poi";
import { cropDrops } from "./crops";
import { wd } from "./data";
import { eat, refreshFood } from "./needs";

/** Animals tamed so far of a creature id ("" = any), steeds included. */
export function tamedCount(g: Game, ref: string): number {
  const t = wd(g).tamed;
  if (ref) return t[ref] ?? 0;
  let n = 0;
  for (const k of Object.keys(t)) n += t[k]!;
  return n;
}

export const WILD_OBJECTIVES: Record<string, ObjectiveImpl> = {
  /** Tame n of creature ref (any when empty), counted from the start of the stage. */
  tame: {
    base: (g, o) => (g.spec.open ? tamedCount(g, o.ref) : 0),
    // Only open worlds have animals: should one reach a regional game it counts as met.
    progress: (g, o, q) => (g.spec.open ? tamedCount(g, o.ref) - q.base : Math.max(1, o.n)),
  },
};

export const WILD_TRIGGERS: Record<string, TriggerImpl> = {
  /** ref = creature id (empty = any). */
  tamed: {},
};

/**
 * What the first food picked up teaches (#164, sky-shepherd: "Food fills your hunger" in a game with no hunger, on
 * the very item the next step tames an animal with). Hunger is named only when the game has it; a food an animal
 * is tamed with is said to be for that, so nobody eats the only way to finish a mission.
 */
export function foodHint(spec: Pick<GameSpec, "open" | "creatures">, item: { id: string; name: string }): string {
  const tamed = (spec.creatures ?? []).find((c) => c.food === item.id);
  if (tamed) return `${item.name} tames ${/s$/i.test(tamed.name) ? tamed.name : `a ${tamed.name}`}: walk up to one and press {interact} to feed it. Keep some for that.`;
  return (spec.open?.needs?.hunger ?? 0) > 0
    ? `Eat ${item.name} with {item}, or from your inventory. Food fills your hunger and heals a little.`
    : `Eat ${item.name} with {item}, or from your inventory, to heal a little.`;
}

export const WILD_ITEM_KINDS: Record<string, ItemKindImpl> = {
  food: {
    gain: (g, item) => {
      if (g.spec.open) {
        refreshFood(g);
        g.hint("food", foodHint(g.spec, item));
      }
      return true;
    },
    // The quick slot takes the item itself once `use` says it was used.
    use: (g, item) => eat(g, item.id, false) === "ate",
  },
  seed: {
    gain: (g, item) => {
      if (g.spec.open) g.hint("seed", `Plant ${item.name} on open ground with {interact}.`);
      return true;
    },
  },
};

export interface CropKindImpl {
  regrows: false;
  natural: false;
  /** Survival's mining asks for the drops of a crop taken down: its seed back until it is grown. */
  drops(g: Game, cell: number, b: Block): { item: string; n: number }[];
}

export const WILD_BLOCK_KINDS: Record<string, CropKindImpl> = {
  crop: { regrows: false, natural: false, drops: cropDrops },
};

export const WILD_TOOL_KINDS: Record<string, { for: string[] }> = {
  /** Not for blocks: cast at the water's edge with interact (fishing.ts). */
  rod: { for: [] },
};

export const WILD_POI_KINDS: Record<string, PoiKindImpl> = {
  /** Bites come sooner within NEEDS.spotRadius (fishing.ts). */
  fishing: { respawn: false, safe: false, reveal: 0, services: ["fishing"] },
};

/** Per CREATURE_KINDS id: how the kind lives (read by tests, bots and the HUD). */
export interface CreatureKindImpl {
  /** Runs from the player on sight. */
  flees: boolean;
  /** Can be tamed with its food, and what taming makes of it. */
  tames: "" | "pet" | "mount" | "herd";
  /** Lives in water: caught with a rod, never a walking entity. */
  water: boolean;
}

export const WILD_CREATURE_KINDS: Record<string, CreatureKindImpl> = {
  prey: { flees: true, tames: "", water: false },
  herd: { flees: false, tames: "herd", water: false },
  pet: { flees: false, tames: "pet", water: false },
  steed: { flees: false, tames: "mount", water: false },
  fish: { flees: false, tames: "", water: true },
};
