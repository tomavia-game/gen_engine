/**
 * Collect stages that ask for fresh copies (docs/OPENWORLD.md, "What counts in a mission stage").
 *
 * In a mission stage, a `collect` of an item the player spends or uses up (money, food, materials,
 * drops) counts the copies GAINED since the stage began, not the copies held: otherwise "Find the
 * cash" or "Collect 3 Pelts" passes the moment it begins for a player who kept some from before
 * (round A, the stored open worlds of Milestone 2). Copies the player owns but that were made before
 * the stage are not this stage's work.
 *
 * Counting gains is only safe while the world can still give n more: a stage that asked for fresh
 * copies of something the world has no more of (a chest already opened, a pickup already taken)
 * could never be finished. So a stage asks for fresh copies only when one of these holds, read from
 * the spec alone (the same answer in the sim, the solver and the bot):
 * - the stage's own begin actions put down or hand over at least n (every retry runs them again), or
 * - the world renews the item: a natural block with abundance that drops it, an animal that drops it
 *   (animals keep coming back), an enemy of a district's mix that drops it (the mix keeps spawning),
 *   a free or affordable shop that sells it, or a known recipe whose inputs all renew.
 * Otherwise the stage keeps the old rule (what is held), as do regional games and quests without
 * `mission`.
 */
import type { GameSpec, Item, Quest } from "@gen/spec";

/** Item kinds that are spent or used up: the player cannot be trusted to still have them, nor to have kept them for this. */
const SPENT_KINDS: ReadonlySet<string> = new Set(["currency", "consumable", "material", "block", "food", "seed", "heal", "armor"]);

/** Block kinds the world grows by itself (the generator places them by abundance). */
const NATURAL: ReadonlySet<string> = new Set(["tree", "plant", "rock", "ore", "soil", "crop"]);

/**
 * Is `item` something the player spends or uses up? By its kind, or because a recipe consumes it or
 * something drops it (a pelt of kind quest that animals drop is a drop like any other).
 */
export function spentItem(spec: GameSpec, item: string): boolean {
  const it = spec.items.find((i) => i.id === item);
  if (!it) return false;
  if (SPENT_KINDS.has(it.kind)) return true;
  if ((spec.recipes ?? []).some((r) => r.inputs.some((x) => x.item === item))) return true;
  if ((spec.blocks ?? []).some((b) => b.drops.some((d) => d.item === item))) return true;
  if ((spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === item))) return true;
  return spec.enemies.some((e) => e.drops.some((d) => d.item === item && d.chance > 0));
}

/** Does the open world keep giving `item` however many were taken before? */
export function renewable(spec: GameSpec, item: string, seen: Set<string> = new Set()): boolean {
  if (!spec.open || !item || seen.has(item)) return false;
  seen.add(item);
  if ((spec.blocks ?? []).some((b) => NATURAL.has(b.kind) && b.abundance > 0 && b.drops.some((d) => d.item === item))) return true;
  if ((spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === item))) return true;
  // The district mixes the ambient spawner draws from.
  const mixed = new Set(spec.regions.filter((r) => r.layout === "top_open").flatMap((r) => r.enemies.map((e) => e.enemy)));
  if (spec.enemies.some((e) => mixed.has(e.id) && e.drops.some((d) => d.item === item && d.chance > 0))) return true;
  const cur = spec.progression.currency;
  for (const n of spec.npcs) {
    for (const s of n.shop) if (s.item === item && (s.price === 0 || (!!cur && cur !== item && renewable(spec, cur, seen)))) return true;
  }
  return (spec.recipes ?? []).some((r) => r.item === item && r.known && r.inputs.every((x) => renewable(spec, x.item, new Set(seen))));
}

/** How many units of `item` an action gives (currency: its value per copy). */
function units(it: Item, n: number): number {
  return Math.max(1, n) * (it.kind === "currency" ? Math.max(1, it.n || 1) : 1);
}

/**
 * Where the fresh copies a collect stage asks for come from: "begin" (its own begin actions put down or
 * hand over at least n), "world" (the world renews the item), "" when the stage counts what is held
 * (not a mission's collect in an open world, not something spent, or nothing left to supply it afresh).
 */
export function freshFrom(spec: GameSpec, quest: Quest | string, stage: number): "" | "begin" | "world" {
  const q = typeof quest === "string" ? spec.quests.find((x) => x.id === quest) : quest;
  const st = q?.stages[stage];
  if (!spec.open || !q?.mission || st?.objective.type !== "collect") return "";
  const o = st.objective;
  const it = spec.items.find((i) => i.id === o.ref);
  if (!it || !spentItem(spec, o.ref)) return "";
  let given = 0;
  for (const a of st.begin ?? []) if ((a.do === "spawn_item" || a.do === "give_item") && a.ref === o.ref) given += units(it, a.n);
  if (given >= Math.max(1, o.n)) return "begin";
  return renewable(spec, o.ref) ? "world" : "";
}

/** Does stage `stage` of quest `quest` ask for copies gained after it began (freshFrom)? */
export function freshCollect(spec: GameSpec, quest: Quest | string, stage: number): boolean {
  return freshFrom(spec, quest, stage) !== "";
}
