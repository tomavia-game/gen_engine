import type { Action, Cond } from "@gen/spec";
import type { Game } from "../../game";
import type { TriggerImpl } from "../../logic";
import type { GateImpl } from "../../logic/gates";
import type { ItemKindImpl } from "../../logic/items";
import type { ObjectImpl } from "../../objects";
import { findRecipe, learnRecipe, recipeKnown } from "./crafting";
import { STORAGE_OBJECT } from "./objects";
import { bestTool } from "./tools";
import { REGROWS } from "./layer";
import { indefinite } from "../../guide/words";

export const SURVIVAL_TRIGGERS: Record<string, TriggerImpl> = {
  crafted: {},
  block_mined: {},
  block_placed: {},
};

export const SURVIVAL_CONDS: Record<string, (g: Game, c: Cond) => boolean> = {
  knows_recipe: (g, c) => {
    const r = findRecipe(g, c.ref);
    const known = !!r && recipeKnown(g, r);
    return c.op === "not" ? !known : known;
  },
};

export const SURVIVAL_ACTIONS: Record<string, (g: Game, a: Action) => void> = {
  unlock_recipe: (g, a) => {
    learnRecipe(g, a.ref);
  },
};

export const SURVIVAL_GATES: Record<string, GateImpl> = {
  tool: { open: (g, gate) => bestTool(g, gate.ref).tier >= Math.max(1, gate.n) },
};

export const SURVIVAL_ITEM_KINDS: Record<string, ItemKindImpl> = {
  tool: {
    gain: (g, item) => {
      g.hint(`tool:${item.ref}`, `You have ${indefinite(item.name)}. You don't have to select a tool, because the best one you carry is always used.`);
      return true;
    },
  },
  block: {
    gain: (g, item) => {
      g.hint("block_item", `You can place ${item.name}. Press {build} to start.`);
      return true;
    },
  },
  material: { gain: () => true },
  blueprint: {
    gain: (g, item) => {
      learnRecipe(g, item.ref);
      return false;
    },
  },
};

export const SURVIVAL_OBJECTS: Record<string, ObjectImpl> = {
  storage: STORAGE_OBJECT,
};

export interface BlockKindImpl {
  regrows: boolean;
  natural: boolean;
}

const kind = (natural: boolean, id: string): BlockKindImpl => ({ regrows: REGROWS.has(id), natural });

export const SURVIVAL_BLOCK_KINDS: Record<string, BlockKindImpl> = {
  tree: kind(true, "tree"),
  plant: kind(true, "plant"),
  rock: kind(true, "rock"),
  ore: kind(true, "ore"),
  soil: kind(true, "soil"),
  built: kind(false, "built"),
  station: kind(false, "station"),
  light: kind(false, "light"),
  seal: kind(true, "seal"),
};

export const SURVIVAL_TOOL_KINDS: Record<string, { for: string[] }> = {
  hand: { for: ["plant", "soil", "light"] },
  axe: { for: ["tree", "built"] },
  pick: { for: ["rock", "ore", "seal", "station"] },
  shovel: { for: ["soil"] },
};
