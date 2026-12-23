import { type GameSpec, type SimState, type Weapon } from "@gen/spec";

export function weaponScore(w: Weapon | undefined): number {
  if (!w || w.kind === "none" || w.kind === "heal_pulse") return 0;
  const dmg = w.damage * Math.max(1, w.count ?? 1) ** 0.6;
  const rate = w.kind === "ranged_auto" ? 3 : 1 + w.speed * 0.25;
  const reach = w.kind.startsWith("ranged") ? 1.6 : w.kind.startsWith("thrown") ? 0.4 : 1;
  return dmg * rate * reach;
}

export function bestWeapon(spec: GameSpec, st: SimState, saveRounds = false): string {
  const a = st.open?.arsenal;
  if (!a || a.weapons.length < 2) return "";
  const inv = st.player.inventory;
  const def = (id: string) => spec.weapons.find((x) => x.id === id);
  const melee = a.weapons.some((o) => !def(o)?.ammo && weaponScore(def(o)) > 0 && !def(o)!.kind.startsWith("thrown"));
  let best = "";
  let bs = -1;
  for (const id of a.weapons) {
    const w = def(id);
    if (!w) continue;
    if (w.ammo && (inv[w.ammo] ?? 0) <= 0 && (a.reserve[id] ?? 0) <= 0) continue;
    if (w.kind.startsWith("thrown")) continue;
    if (saveRounds && w.ammo && melee) continue;
    const s = weaponScore(w);
    if (s > bs) {
      bs = s;
      best = id;
    }
  }
  return best && best !== a.weapons[a.current] ? best : "";
}

export interface Purchase {
  npc: string;
  item: string;
  price: number;
}

export function shoppingList(spec: GameSpec, st: SimState, reachable: (npc: string) => boolean): Purchase[] {
  const cur = spec.progression.currency;
  if (!cur) return [];
  let money = st.player.inventory[cur] ?? 0;
  const out: Purchase[] = [];
  const offers: Purchase[] = [];
  for (const n of spec.npcs) {
    if (!n.shop?.length || !reachable(n.id)) continue;
    for (const s of n.shop) offers.push({ npc: n.id, item: s.item, price: s.price });
  }
  const item = (id: string) => spec.items.find((i) => i.id === id);
  const held = new Set(Object.keys(st.player.inventory).filter((k) => (st.player.inventory[k] ?? 0) > 0));
  for (const w of st.open?.arsenal?.weapons ?? []) held.add(spec.items.find((i) => i.kind === "weapon" && i.ref === w)?.id ?? "");
  const guns = offers
    .filter((o) => item(o.item)?.kind === "weapon" && !held.has(o.item))
    .map((o) => {
      const w = spec.weapons.find((x) => x.id === item(o.item)?.ref);
      const ammo = w?.ammo ? offers.find((a) => a.item === w.ammo) : undefined;
      return { o, ammo, w, cost: o.price + (ammo?.price ?? 0) };
    })
    .filter((g) => g.cost <= money && (!g.w?.ammo || g.ammo))
    .sort((a, b) => weaponScore(b.w) - weaponScore(a.w) || a.cost - b.cost);
  const gun = guns[0];
  if (gun && weaponScore(gun.w) > currentBest(spec, st)) {
    out.push(gun.o);
    money -= gun.o.price;
  }
  const meleeNow = Math.max(0, ...(st.open?.arsenal?.weapons ?? [st.player.weapons.primary]).map((id) => spec.weapons.find((w) => w.id === id)).filter((w) => !!w && !w.ammo && w.kind.startsWith("melee")).map((w) => weaponScore(w)));
  const melee = offers
    .filter((o) => item(o.item)?.kind === "weapon" && !held.has(o.item))
    .map((o) => ({ o, w: spec.weapons.find((x) => x.id === item(o.item)?.ref) }))
    .filter((m) => m.w && !m.w.ammo && m.w.kind.startsWith("melee") && weaponScore(m.w) > meleeNow && m.o.price <= money * 0.1)
    .sort((a, b) => weaponScore(b.w) - weaponScore(a.w))[0];
  if (melee) {
    out.push(melee.o);
    money -= melee.o.price;
  }
  const gunsHeld = [...(st.open?.arsenal?.weapons ?? []), ...(gun ? [gun.w!.id] : [])]
    .map((id) => spec.weapons.find((w) => w.id === id))
    .filter((w): w is Weapon => !!w?.ammo)
    .sort((a, b) => weaponScore(b) - weaponScore(a));
  for (const w of gunsHeld) {
    const ammo = offers.find((a) => a.item === w.ammo);
    if (!ammo) continue;
    for (let k = 0; k < 3 && ammo.price <= money; k++) {
      out.push(ammo);
      money -= ammo.price;
    }
  }
  const heal = offers.filter((o) => item(o.item)?.kind === "consumable").sort((a, b) => a.price - b.price)[0];
  for (let k = 0; heal && k < 2 && heal.price <= money; k++) {
    out.push(heal);
    money -= heal.price;
  }
  return out;
}

function currentBest(spec: GameSpec, st: SimState): number {
  let b = 0;
  for (const id of st.open?.arsenal?.weapons ?? [st.player.weapons.primary]) b = Math.max(b, weaponScore(spec.weapons.find((w) => w.id === id)));
  return b;
}

export function bossAhead(spec: GameSpec, st: SimState, quest: string): boolean {
  const q = st.quests.find((x) => x.id === quest);
  const def = spec.quests.find((x) => x.id === quest);
  if (!q || !def || q.state !== "active") return false;
  return def.stages.slice(q.stage).some((s) => s.objective.type === "defeat" && spec.bosses.some((b) => b.id === s.objective.ref));
}
