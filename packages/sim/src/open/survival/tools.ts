/**
 * Tools: the best tool held of each kind is used automatically. A block mines fastest
 * with its own tool kind; any other tool counts as bare hands (BLOCKS.wrongTool), and a
 * block of tier n needs a tool of its kind of at least tier n (tier 0 needs nothing).
 */
import { blockHits, type Block, type Item } from "@gen/spec";
import type { Game } from "../../game";
import { definite, indefinite } from "../../guide/words";

export interface HeldTool {
  /** Item id of the tool, "" for bare hands. */
  item: string;
  tier: number;
}

const HANDS: HeldTool = { item: "", tier: 0 };

/** The highest-tier tool of a kind in the inventory (first in spec order on a tie). */
export function bestTool(g: Game, kind: string): HeldTool {
  if (kind === "hand") return HANDS;
  const inv = g.d.state.player.inventory;
  let best = HANDS;
  for (const it of g.spec.items) {
    if (it.kind !== "tool" || it.ref !== kind || !(inv[it.id]! > 0)) continue;
    const tier = Math.max(1, Math.round(it.n || 1));
    if (tier > best.tier) best = { item: it.id, tier };
  }
  return best;
}

export interface MineCheck {
  /** Hits this block takes with what the player holds; Infinity when it cannot be mined. */
  hits: number;
  /** Tool used ("" = hands). */
  tool: string;
  /** Plain reason when it cannot be mined ("You need a Stone Pick to break the Ironroot Seal."). */
  why: string;
}

export function mineCheck(g: Game, b: Block): MineCheck {
  const kind = b.tool ?? "hand";
  const held = bestTool(g, kind);
  const right = kind === "hand" || held.tier > 0;
  const tier = b.tier ?? 0;
  const hits = blockHits(b.hardness ?? 2, tier, held.tier, right);
  if (hits !== Infinity) return { hits, tool: held.item, why: "" };
  return { hits, tool: held.item, why: needText(g, b) };
}

/** The tool item that would mine this block: the lowest tier of its kind at or above the block's tier. */
export function toolFor(g: Game, b: Block): Item | undefined {
  let best: Item | undefined;
  for (const it of g.spec.items) {
    if (it.kind !== "tool" || it.ref !== b.tool) continue;
    const t = Math.max(1, Math.round(it.n || 1));
    if (t < (b.tier ?? 0)) continue;
    if (!best || t < Math.max(1, Math.round(best.n || 1))) best = it;
  }
  return best;
}

const VERB: Record<string, string> = { tree: "chop", plant: "pick", rock: "mine", ore: "mine", soil: "dig", seal: "break", built: "take down", station: "take down", light: "take down" };

/** "You need a Stone Pick to break the Ironroot Seal." */
export function needText(g: Game, b: Block): string {
  const tool = toolFor(g, b);
  const what = tool ? indefinite(tool.name) : `a stronger ${b.tool}`;
  return `You need ${what} to ${VERB[b.kind] ?? "mine"} ${b.kind === "seal" ? definite(b.name) : indefinite(b.name)}.`;
}

/** The verb the HUD and hints use for a block kind ("chop", "mine", "break"...). */
export function verbFor(b: Block): string {
  return VERB[b.kind] ?? "mine";
}
