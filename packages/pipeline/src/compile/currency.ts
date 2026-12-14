/**
 * A currency nothing spends (round B, Straw Sentinel): the model made enemies drop "Harvest Seeds",
 * set them as the game's currency and described them as filling the level bar, in a game with no
 * shop. Experience comes only from defeating enemies (packages/sim/src/logic/progression.ts), and no
 * item spends or reads the seeds. Compile makes such an item what it really is: a collectible the HUD
 * counts, with no currency set, so no text calls it money. Regional games only: open worlds keep
 * their own money systems.
 */
import type { GameSpec } from "@gen/spec";
import { unspentCurrency } from "@gen/verify/uses";

/** Opening of the build note (a compile.repair issue): nothing the player can do changes. */
export const UNSPENT_LINE = "A currency nothing spends is counted as a collectible";

export function settleUnspentCurrency(spec: GameSpec, fix: (msg: string) => void): void {
  const id = unspentCurrency(spec);
  if (!id) return;
  const item = spec.items.find((i) => i.id === id)!;
  item.kind = "collectible";
  spec.progression.currency = "";
  fix(`${UNSPENT_LINE}: ${item.name} (${id}); no shop or gate spends it.`);
}
