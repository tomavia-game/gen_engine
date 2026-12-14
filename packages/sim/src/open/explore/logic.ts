/**
 * X1 exploration in the core logic tables: the `discover` objective, the `discovered`
 * and `entered_building` triggers, the `note` item kind, and the `vault` and `climb`
 * abilities (implemented in move.ts).
 *
 * `discover` counts places found during the stage: points of interest of kind `ref`,
 * secrets (`ref` "secret"), or any point of interest (`ref` empty). When the world holds
 * fewer of them still unfound than the stage asks for, the shortfall counts as found, so
 * the stage can always be finished.
 */
import type { Objective, TriggerType } from "@gen/spec";
import type { Game } from "../../game";
import { setFlagValue, type TriggerImpl } from "../../logic";
import type { ItemKindImpl } from "../../logic/items";
import type { ObjectiveImpl } from "../../logic/quests";
import { openSign } from "../../modes";
import { core, openArea } from "../core";
import { cache, ed } from "./data";

/** Places of the kind a discover objective counts that the player has found, and how many the world holds. */
export function discoverCount(g: Game, ref: string): { found: number; total: number } {
  if (ref === "secret") {
    const c = cache(g);
    return { found: ed(g).found.length, total: c.byId.size };
  }
  // The game's collectible only (issue #128: a hunt for Silver Flasks counted any stash).
  if (ref === "collectible") {
    const c = cache(g);
    return { found: ed(g).found.filter((id) => c.byId.get(id)?.kind === "collectible").length, total: c.collectibles };
  }
  const a = openArea(g);
  const pois = a?.open?.pois ?? [];
  const home = g.spec.open?.home ?? "";
  const match = pois.filter((p) => p.id !== home && (!ref || p.kind === ref));
  const seen = new Set(core(g).found);
  return { found: match.filter((p) => seen.has(p.id)).length, total: match.length };
}

export const EXPLORE_OBJECTIVES: Record<string, ObjectiveImpl> = {
  discover: {
    base: (g, o) => (g.spec.open ? discoverCount(g, o.ref).found : 0),
    progress: (g, o, q) => {
      if (!g.spec.open) return Math.max(1, o.n);
      const { found, total } = discoverCount(g, o.ref);
      const short = Math.max(0, Math.max(1, o.n) - (total - q.base));
      return found - q.base + short;
    },
  },
};

/** "lm_id|kind" for a point of interest, "secret_id|secret" for a secret: a rule's ref may name either part. */
const partMatch = (ruleRef: string, ref: string) => !ruleRef || ref.split("|").includes(ruleRef);

export const EXPLORE_TRIGGERS: Partial<Record<TriggerType, TriggerImpl>> = {
  discovered: { match: (r, ref) => partMatch(r.ref, ref) },
  entered_building: { match: (r, ref) => !r.ref || r.ref === ref },
};

export const EXPLORE_ITEM_KINDS: Record<string, ItemKindImpl> = {
  /** A note is read when found: its text shows like a sign, and its ref (a flag) is set. */
  note: {
    gain: (g, item) => {
      if (item.ref) setFlagValue(g, item.ref, true);
      if (item.desc && g.d.state.mode === "playing") openSign(g, item.name, item.desc);
      return true;
    },
  },
};

export const EXPLORE_ABILITIES: Record<string, { where: string }> = {
  vault: { where: "open/explore/move.ts vaultLanding (street) and edgeOption (roof to roof)" },
  climb: { where: "open/explore/move.ts jumpOption: ladders, pipes, vines, zip lines, climbing down" },
};

/** Does the discover objective `o` still have places left to find? Used by the guide. */
export function discoverLeft(g: Game, o: Objective): boolean {
  const { found, total } = discoverCount(g, o.ref);
  return found < total;
}
