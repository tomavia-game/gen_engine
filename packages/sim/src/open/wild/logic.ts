import type { Block, GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import type { TriggerImpl } from "../../logic";
import type { ItemKindImpl } from "../../logic/items";
import type { ObjectiveImpl } from "../../logic/quests";
import type { PoiKindImpl } from "../core/poi";
import { cropDrops } from "./crops";
import { wd } from "./data";
import { eat, refreshFood } from "./needs";

export function tamedCount(g: Game, ref: string): number {
  const t = wd(g).tamed;
  if (ref) return t[ref] ?? 0;
  let n = 0;
  for (const k of Object.keys(t)) n += t[k]!;
  return n;
}

export const WILD_OBJECTIVES: Record<string, ObjectiveImpl> = {
  tame: {
    base: (g, o) => (g.spec.open ? tamedCount(g, o.ref) : 0),
    progress: (g, o, q) => (g.spec.open ? tamedCount(g, o.ref) - q.base : Math.max(1, o.n)),
  },
};

export const WILD_TRIGGERS: Record<string, TriggerImpl> = {
  tamed: {},
};

export function foodHint(spec: Pick<GameSpec, "open" | "creatures">, item: { id: string; name: string }): string {
  const tamed = (spec.creatures ?? []).find((c) => c.food === item.id);
  if (tamed) return `${item.name} tames ${/s$/i.test(tamed.name) ? tamed.name : `a ${tamed.name}`}. Walk up to one and press {interact} to feed it, so keep some for that.`;
  return (spec.open?.needs?.hunger ?? 0) > 0
    ? `Eat ${item.name} with {item}, or from your inventory. It makes you less hungry and heals you a little.`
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
  drops(g: Game, cell: number, b: Block): { item: string; n: number }[];
}

export const WILD_BLOCK_KINDS: Record<string, CropKindImpl> = {
  crop: { regrows: false, natural: false, drops: cropDrops },
};

export const WILD_TOOL_KINDS: Record<string, { for: string[] }> = {
  rod: { for: [] },
};

export const WILD_POI_KINDS: Record<string, PoiKindImpl> = {
  fishing: { respawn: false, safe: false, reveal: 0, services: ["fishing"] },
};

export interface CreatureKindImpl {
  flees: boolean;
  tames: "" | "pet" | "mount" | "herd";
  water: boolean;
}

export const WILD_CREATURE_KINDS: Record<string, CreatureKindImpl> = {
  prey: { flees: true, tames: "", water: false },
  herd: { flees: false, tames: "herd", water: false },
  pet: { flees: false, tames: "pet", water: false },
  steed: { flees: false, tames: "mount", water: false },
  fish: { flees: false, tames: "", water: true },
};
