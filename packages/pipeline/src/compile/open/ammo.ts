/**
 * Every gun the player can hold can be loaded (issue #4, docs/OPENWORLD.md "What compile fills in").
 *
 * Runs on the whole compiled spec, after the closure and the fleshed-out systems:
 * - one ammo item per gun: ammo items that name the same weapon are merged into one, the one a shop
 *   sells first (else one a mission hands out, else the one the weapon names), and every reference to the
 *   others is pointed at it. Two items for one gun left the gun loading one while the shop sold the other;
 * - the ammo of a gun the player can get has a source: the shop that sells the gun, else the mission that
 *   hands the gun out also hands out its ammo (so it comes with the gun, never later), else the first armory
 *   (a shop selling any weapon or ammo), else a start pocket.
 * The check that proves it is `open.ammo_split` / `open.ammo_unsourced` in @gen/verify (open/arsenal.ts).
 */
import { ARSENAL, ECONOMY, t5, type Action, type GameSpec } from "@gen/spec";
import { refSites } from "@gen/verify";
import { SHOP_MAX_OPEN } from "./closure";

type Fix = (m: string) => void;

const fires = (kind: string) => kind !== "none" && !kind.startsWith("melee");

/** Every action list of the spec (missions' rewards and stages, dialogue, rules). */
function actionLists(spec: GameSpec): { list: Action[]; quest?: string }[] {
  const out: { list: Action[]; quest?: string }[] = [];
  for (const q of spec.quests) {
    out.push({ list: q.rewards, quest: q.id });
    for (const st of q.stages) {
      out.push({ list: st.then, quest: q.id });
      if (st.begin) out.push({ list: st.begin, quest: q.id });
    }
  }
  for (const d of spec.dialogues) for (const n of d.nodes) {
    out.push({ list: n.do });
    for (const c of n.choices) out.push({ list: c.do });
  }
  for (const r of spec.rules) out.push({ list: r.do });
  return out;
}

const gives = (a: Action, item: string) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === item;

/** Where an item can be had, apart from mission hand-outs (`free`), and the quests that hand it out. */
function sourcesOf(spec: GameSpec, item: string): { free: boolean; quests: Set<string> } {
  const quests = new Set<string>();
  let free = spec.player.items.some((x) => x.item === item)
    || spec.npcs.some((n) => n.shop.some((x) => x.item === item))
    || spec.objects.some((o) => o.item === item)
    || spec.regions.some((r) => r.beats.some((b) => (b.beat === "treasure" || b.beat === "secret") && b.ref === item))
    || [...spec.enemies, ...spec.bosses].some((e) => e.drops.some((d) => d.item === item && d.chance > 0))
    || (spec.recipes ?? []).some((r) => r.item === item)
    || (spec.blocks ?? []).some((b) => b.drops.some((d) => d.item === item))
    || (spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === item))
    || !!spec.open?.explore?.loot.includes(item);
  for (const { list, quest } of actionLists(spec)) {
    if (!list.some((a) => gives(a, item))) continue;
    const q = quest ? spec.quests.find((x) => x.id === quest) : undefined;
    if (q?.mission) quests.add(q.id);
    else free = true;
  }
  return { free, quests };
}

/** Merge ammo items that name the same gun, in place. */
function mergeSplitAmmo(spec: GameSpec, fix: Fix): void {
  const sold = (id: string) => spec.npcs.some((n) => n.shop.some((x) => x.item === id));
  const handed = (id: string) => actionLists(spec).some(({ list }) => list.some((a) => gives(a, id)));
  for (const w of spec.weapons) {
    if (!fires(w.kind)) continue;
    const mine = spec.items.filter((i) => i.kind === "ammo" && (i.ref === w.id || (i.id === w.ammo && !i.ref)));
    if (mine.length < 2) continue;
    const keep = mine.find((i) => sold(i.id)) ?? mine.find((i) => handed(i.id)) ?? mine.find((i) => i.id === w.ammo) ?? mine[0]!;
    const drop = new Set(mine.filter((i) => i !== keep).map((i) => i.id));
    for (const site of refSites(spec)) if (site.kind === "item" && drop.has(site.value)) site.set(keep.id);
    // Item ids of the fleshed-out tables that refSites does not list (finds, animals' drops, a job's parcel).
    const to = (id: string) => (drop.has(id) ? keep.id : id);
    const ex = spec.open?.explore;
    if (ex) ex.loot = [...new Set(ex.loot.map(to))];
    for (const c of spec.creatures ?? []) for (const d of c.drops) d.item = to(d.item);
    for (const j of spec.jobs ?? []) if (j.item) j.item = to(j.item);
    // A shop that now lists the kept ammo twice keeps the first entry.
    for (const n of spec.npcs) n.shop = n.shop.filter((x, i) => n.shop.findIndex((y) => y.item === x.item) === i);
    spec.items = spec.items.filter((i) => !drop.has(i.id));
    if (!keep.ref) keep.ref = w.id;
    if (!keep.desc) keep.desc = mine.find((i) => i.desc)?.desc ?? "";
    w.ammo = keep.id;
    w.mag = w.mag ?? 2;
    fix(`weapon ${w.id}: ammo items ${[...drop].join(", ")} merged into ${keep.id}, the one the player can get`);
  }
}

/** Weapons the player can hold: start weapons and weapons whose pickup item has any source. */
function heldWeapons(spec: GameSpec): Set<string> {
  const out = new Set([spec.player.primary, spec.player.secondary, spec.player.special].filter(Boolean));
  for (const it of spec.items) {
    if (it.kind !== "weapon" || !it.ref) continue;
    const src = sourcesOf(spec, it.id);
    if (src.free || src.quests.size) out.add(it.ref);
  }
  return out;
}

export function settleAmmo(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  mergeSplitAmmo(spec, fix);
  const held = heldWeapons(spec);
  const sellsArms = (n: GameSpec["npcs"][number]) => n.shop.some((x) => {
    const it = spec.items.find((i) => i.id === x.item);
    return it?.kind === "weapon" || it?.kind === "ammo";
  });
  for (const w of spec.weapons) {
    if (!w.ammo || !fires(w.kind) || !held.has(w.id)) continue;
    const ammo = spec.items.find((i) => i.id === w.ammo);
    if (!ammo) continue; // pruneDangling clears it
    const src = sourcesOf(spec, ammo.id);
    if (src.free) continue;
    const pickups = spec.items.filter((i) => i.kind === "weapon" && i.ref === w.id).map((i) => i.id);
    // The shop that sells the gun sells its rounds.
    const gunShop = spec.npcs.find((n) => n.shop.some((x) => pickups.includes(x.item)) && n.shop.length < SHOP_MAX_OPEN);
    if (gunShop) {
      gunShop.shop.push({ item: ammo.id, price: ECONOMY.price[1]! });
      fix(`npc ${gunShop.id}: sells ${w.id}, so also sells its ammo ${ammo.id}`);
      continue;
    }
    // Every hand-out of the gun by a mission comes with rounds, unless that mission already gives them.
    let handed = false;
    for (const { list, quest } of actionLists(spec)) {
      if (!quest || src.quests.has(quest)) continue;
      const i = list.findIndex((a) => pickups.some((p) => gives(a, p)));
      if (i < 0) continue;
      list.splice(i + 1, 0, { ...list[i]!, ref: ammo.id, n: 1 });
      src.quests.add(quest);
      handed = true;
      fix(`quest ${quest}: hands out ${w.id}, so also hands out its ammo ${ammo.id}`);
    }
    // A quest outside the missions that hands out the gun now hands out rounds too.
    if (handed && sourcesOf(spec, ammo.id).free) continue;
    // Held from the start, or found, bought or dropped outside the missions: the rounds must be too.
    const loose = [spec.player.primary, spec.player.secondary, spec.player.special].includes(w.id) || pickups.some((p) => sourcesOf(spec, p).free);
    if (!loose && (handed || src.quests.size)) continue;
    const armory = spec.npcs.find((n) => sellsArms(n) && n.shop.length < SHOP_MAX_OPEN);
    if (armory) {
      armory.shop.push({ item: ammo.id, price: ECONOMY.price[1]! });
      fix(`npc ${armory.id}: sells arms, so also sells ${ammo.id}, the ammo of ${w.id}`);
    } else {
      // Start items count rounds (docs/OPENWORLD.md): one pickup's worth.
      spec.player.items.push({ item: ammo.id, n: t5(ARSENAL.pickup, ammo.n || 1) });
      fix(`player: starts with ${ammo.id}, the ammo of ${w.id}, which nothing else gives`);
    }
  }
}
