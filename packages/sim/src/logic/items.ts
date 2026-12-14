/**
 * Items: pickups, inventory, the quick slot and ITEM_KINDS effects.
 */
import type { Item } from "@gen/spec";
import type { Game } from "../game";
import { applyUpgrade } from "./progression";
import { openSignal } from "../open/systems";

export interface ItemKindImpl {
  /** Effect on pickup. Return true when the item also goes into the inventory. */
  gain(g: Game, item: Item, n: number): boolean;
  /** Quick-slot use. Return true when used (and one is consumed). */
  use?(g: Game, item: Item): boolean;
}

function heal(g: Game, pctHeal: number): boolean {
  const p = g.player;
  if (p.hp >= p.maxHp) return false;
  p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round((p.maxHp * pctHeal) / 100)));
  g.d.state.player.hp = p.hp;
  return true;
}

export function grantAbility(g: Game, ability: string): void {
  const s = g.d.state.player;
  if (!ability || s.abilities.includes(ability)) return;
  s.abilities.push(ability);
  g.recalcPlayer();
  g.emit({ t: "ability", ability });
  g.hint(ability);
}

const WEAPON_FAMILY: Record<string, string> = {
  melee_swing: "melee", melee_thrust: "melee", melee_spin: "melee", ranged_shot: "ranged", ranged_charge: "ranged",
  thrown_bomb: "ranged", boomerang: "ranged", auto_shot: "ranged", orbit: "passive", aura: "passive", heal_pulse: "special", none: "none",
};

/** Equip a weapon into the slot it best fits: same family first, then an empty slot, else secondary. */
export function equipWeapon(g: Game, weaponId: string): void {
  const w = g.spec.weapons.find((x) => x.id === weaponId);
  if (!w) return;
  const wv = g.d.state.player.weapons;
  const keys = ["primary", "secondary", "special"] as const;
  const fam = WEAPON_FAMILY[w.kind] ?? "ranged";
  const famOf = (id: string) => WEAPON_FAMILY[g.spec.weapons.find((x) => x.id === id)?.kind ?? "none"];
  let slot: (typeof keys)[number] | undefined;
  if (fam === "special") slot = "special";
  else {
    const order = fam === "melee" ? keys : (["secondary", "primary", "special"] as const);
    slot = order.find((k) => wv[k] && famOf(wv[k]) === fam) ?? order.find((k) => !wv[k]) ?? "secondary";
  }
  wv[slot] = w.id;
  g.recalcPlayer();
  g.hint(`weapon:${w.id}`);
}

export const ITEM_KIND_IMPLS: Record<string, ItemKindImpl> = {
  key: { gain: () => true },
  consumable: {
    gain: (g, item) => {
      if (!g.d.state.player.quickItem) g.d.state.player.quickItem = item.id;
      g.hint("item");
      return true;
    },
    use: (g, item) => heal(g, item.n || 30),
  },
  quest: { gain: () => true },
  currency: { gain: () => true },
  ability: {
    gain: (g, item) => {
      grantAbility(g, item.ref);
      return true;
    },
  },
  upgrade: {
    gain: (g, item) => {
      if (item.ref) applyUpgrade(g, item.ref);
      return true;
    },
  },
  weapon: {
    gain: (g, item) => {
      equipWeapon(g, item.ref);
      return true;
    },
  },
  collectible: { gain: () => true },
  heal: {
    gain: (g, item) => {
      heal(g, item.n || 25);
      return false;
    },
  },
};

/** Give n of an item with its kind's effect. Emits "pickup" and the item_collected trigger. */
export function giveItem(g: Game, id: string, n = 1, at?: { x: number; y: number }, quiet = false): void {
  const item = g.spec.items.find((i) => i.id === id);
  if (!item || n <= 0) {
    if (!item) g.warnOnce(`item:${id}`, `unknown item "${id}" not given`);
    return;
  }
  const impl = ITEM_KIND_IMPLS[item.kind] ?? ITEM_KIND_IMPLS.quest!;
  const amount = item.kind === "currency" ? n * Math.max(1, item.n || 1) : n;
  const inv = g.d.state.player.inventory;
  const before = inv[id] ?? 0;
  const keep = impl.gain(g, item, amount);
  // What this gain adds, in the units the inventory counts (ammo: rounds), for a mission stage that
  // counts copies gained since it began (open/missions/fresh.ts). Used up on the spot: the copies.
  const added = keep ? amount : Math.max(0, (inv[id] ?? 0) - before) || amount;
  if (keep) {
    inv[id] = (inv[id] ?? 0) + amount;
  } else if (!(id in g.d.state.player.inventory)) {
    // Used up on the spot (worn, eaten, learned): remembered so a collect objective can count it. Ammo keeps
    // its rounds in the inventory itself and is counted there.
    const got = (g.d.gained ??= {});
    got[id] = (got[id] ?? 0) + amount;
  }
  openSignal(g, "gained", id, added);
  g.d.state.stats.itemsCollected += n;
  if (!quiet) {
    const p = at ?? g.player;
    g.emit({ t: "pickup", item: id, n: amount, x: p.x, y: p.y });
  }
  g.signal("item_collected", id, amount);
}

export function takeItem(g: Game, id: string, n = 1): number {
  const inv = g.d.state.player.inventory;
  const have = inv[id] ?? 0;
  const take = Math.min(have, n);
  if (have - take <= 0) delete inv[id];
  else inv[id] = have - take;
  refreshQuickItem(g);
  return take;
}

export function refreshQuickItem(g: Game): void {
  const pv = g.d.state.player;
  if (pv.quickItem && (pv.inventory[pv.quickItem] ?? 0) > 0) return;
  pv.quickItem = "";
  for (const id of Object.keys(pv.inventory)) {
    if (g.spec.items.find((i) => i.id === id)?.kind === "consumable") {
      pv.quickItem = id;
      return;
    }
  }
}

/** Use the quick-slot consumable (Button.Item). */
export function useQuickItem(g: Game): boolean {
  const pv = g.d.state.player;
  refreshQuickItem(g);
  const item = g.spec.items.find((i) => i.id === pv.quickItem);
  if (!item) return false;
  const impl = ITEM_KIND_IMPLS[item.kind];
  if (!impl?.use || !impl.use(g, item)) return false;
  takeItem(g, item.id, 1);
  g.emit({ t: "object", id: g.player.id, ref: item.id, type: "item", state: "use", x: g.player.x, y: g.player.y });
  return true;
}
