import type { VariantSetView } from "@gen/spec";
import type { Storage, StoredGame } from "../storage/types";

export const VARIANT_SCAN = 1000;

export async function variantGames(storage: Pick<Storage, "listPublishedGames">, set?: string): Promise<StoredGame[]> {
  const games = (await storage.listPublishedGames(VARIANT_SCAN)).filter((g) => !!g.variant && (set === undefined || g.variant.set === set));
  return games.sort((a, b) => (a.variant!.set === b.variant!.set ? (a.variant!.key < b.variant!.key ? -1 : 1) : a.variant!.set < b.variant!.set ? -1 : 1));
}

export function groupVariants<G extends { variant?: StoredGame["variant"] }>(games: G[]): (Omit<VariantSetView, "games"> & { games: G[] })[] {
  const sets = new Map<string, Omit<VariantSetView, "games"> & { games: G[] }>();
  for (const g of games) {
    const v = g.variant;
    if (!v) continue;
    const row = sets.get(v.set) ?? { set: v.set, name: v.name, tag: v.tag, question: v.question, games: [] };
    row.games.push(g);
    sets.set(v.set, row);
  }
  return [...sets.values()];
}
