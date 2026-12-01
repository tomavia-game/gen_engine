/**
 * What a block of the open world is made of, for its mining and placing sounds:
 * "wood", "stone", "metal" or "soft". The look's words win (a plank wall is wood
 * whatever its kind), then the block kind decides. Pure.
 */
import type { Block } from "@gen/spec";

const BY_KIND: Record<string, string> = {
  tree: "wood", plant: "soft", rock: "stone", ore: "metal", soil: "soft", built: "stone",
  station: "wood", light: "wood", seal: "stone",
};

export function blockMaterial(b: Pick<Block, "kind" | "look" | "name">): string {
  const words = `${b.name} ${b.look.tags}`.toLowerCase();
  if (/\b(plank|log|wood|wooden|timber|bark|oak|pine|birch|workbench|bed|crate|door)\b/.test(words)) return "wood";
  if (/\b(iron|anvil|metal|steel|copper|gold|bronze)\b/.test(words) && b.kind !== "ore") return "metal";
  if (/\b(stone|cobble|cobblestone|rock|brick|furnace|boulder)\b/.test(words) && b.kind !== "ore") return "stone";
  if (/\b(grass|berry|bush|reed|mushroom|leaf|leaves|cotton|wheat|dirt|mud|sand|soil|snow|clay|quilt|wool)\b/.test(words)) return "soft";
  return BY_KIND[b.kind] ?? "stone";
}
