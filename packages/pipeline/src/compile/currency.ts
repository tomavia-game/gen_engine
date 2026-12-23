import type { GameSpec } from "@gen/spec";
import { unspentCurrency } from "@gen/verify/uses";

export const UNSPENT_LINE = "A currency nothing spends is counted as a collectible";

export function settleUnspentCurrency(spec: GameSpec, fix: (msg: string) => void): void {
  const id = unspentCurrency(spec);
  if (!id) return;
  const item = spec.items.find((i) => i.id === id)!;
  item.kind = "collectible";
  spec.progression.currency = "";
  fix(`${UNSPENT_LINE}: ${item.name} (${id}); no shop or gate spends it.`);
}
