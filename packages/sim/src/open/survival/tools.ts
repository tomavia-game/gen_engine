import { blockHits, type Block, type Item } from "@gen/spec";
import type { Game } from "../../game";
import { definite, indefinite } from "../../guide/words";

export interface HeldTool {
  item: string;
  tier: number;
}

const HANDS: HeldTool = { item: "", tier: 0 };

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
  hits: number;
  tool: string;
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

export function needText(g: Game, b: Block): string {
  const tool = toolFor(g, b);
  const what = tool ? indefinite(tool.name) : `a stronger ${b.tool}`;
  return `You need ${what} to ${VERB[b.kind] ?? "mine"} ${b.kind === "seal" ? definite(b.name) : indefinite(b.name)}.`;
}

export function verbFor(b: Block): string {
  return VERB[b.kind] ?? "mine";
}
