/**
 * Survival's ids in the core tables (triggers crafted, block_mined, block_placed; condition
 * knows_recipe; action unlock_recipe; gate tool; item kinds tool, block, material,
 * blueprint; object storage) and its own tables (BLOCK_KIND_IMPLS, TOOL_KIND_IMPLS).
 */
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
  /** ref = item crafted (empty = anything); fires once per craft command with n = items made. */
  crafted: {},
  /** ref = block id (empty = any). */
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
  /** Open when the best tool held of kind ref has at least tier n. W1 builds tool gates as seal blocks too. */
  tool: { open: (g, gate) => bestTool(g, gate.ref).tier >= Math.max(1, gate.n) },
};

export const SURVIVAL_ITEM_KINDS: Record<string, ItemKindImpl> = {
  tool: {
    gain: (g, item) => {
      // The first tool of each kind says it is used by itself.
      g.hint(`tool:${item.ref}`, `You have ${indefinite(item.name)}. Just hit things: the best tool you carry is used for you.`);
      return true;
    },
  },
  block: {
    gain: (g, item) => {
      g.hint("block_item", `${item.name} can be placed: open build mode with {build}.`);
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

/** Per BLOCK_KINDS id: how the kind behaves in play (read by tests, the HUD and bots). */
export interface BlockKindImpl {
  /** Grows back when the edit cap is reached. */
  regrows: boolean;
  /** Mined by plain swings outside build mode when the world put it there. */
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

/** Per TOOL_KINDS id: the block kinds it is meant for (blocks say their own tool; this is for hints and bots). */
export const SURVIVAL_TOOL_KINDS: Record<string, { for: string[] }> = {
  hand: { for: ["plant", "soil", "light"] },
  axe: { for: ["tree", "built"] },
  pick: { for: ["rock", "ore", "seal", "station"] },
  shovel: { for: ["soil"] },
};
