import { ARSENAL, Button, FEEL_LIMITS, t5, THROWN_WEAPON_KINDS, type ArsenalView, type Item, type Weapon } from "@gen/spec";
import type { Game } from "../../game";
import { takeItem, type ItemKindImpl } from "../../logic/items";
import type { AmmoHook } from "../../combat/weapons";
import { crime, type CrimeData } from "./data";
import { drivingPrimary } from "./vehicles";
import { emitFeel, fl } from "../../handling/data";
import { onSwitch } from "../../handling/arms";

const MELEE = new Set(["melee_swing", "melee_thrust", "melee_spin"]);
const THROWN: ReadonlySet<string> = new Set(THROWN_WEAPON_KINDS);
const freeFirst = (w: Weapon) => !!w.ammo && !THROWN.has(w.kind);

export const hasArsenal = (g: Game) => !!g.spec.open?.arsenal;

const weaponDef = (g: Game, id: string): Weapon | undefined => g.spec.weapons.find((w) => w.id === id);
const isMelee = (w: Weapon | undefined) => !!w && MELEE.has(w.kind);

export function magSize(w: Weapon): number {
  return t5(ARSENAL.mag, w.mag ?? 3);
}

function held(g: Game, w: Weapon): number {
  return w.ammo ? g.d.state.player.inventory[w.ammo] ?? 0 : 0;
}

function loadedElsewhere(g: Game, c: CrimeData, w: Weapon): number {
  if (!w.ammo) return 0;
  let n = 0;
  for (const id in c.mags) if (id !== w.id && weaponDef(g, id)?.ammo === w.ammo) n += c.mags[id] ?? 0;
  return n;
}

function free(g: Game, c: CrimeData, w: Weapon): number {
  return Math.max(0, held(g, w) - loadedElsewhere(g, c, w));
}

export function reserveOf(g: Game, w: Weapon): number {
  const c = crime(g);
  return Math.max(0, free(g, c, w) - (c.mags[w.id] ?? 0));
}

function fill(g: Game, c: CrimeData, w: Weapon): void {
  c.mags[w.id] = Math.min(magSize(w), free(g, c, w));
}

function topUp(g: Game, c: CrimeData, w: Weapon): void {
  const lack = magSize(w) - (c.mags[w.id] ?? 0);
  if (lack <= 0 || !w.ammo) return;
  const inv = g.d.state.player.inventory;
  inv[w.ammo] = (inv[w.ammo] ?? 0) + lack;
  delete c.reload[w.id];
  fill(g, c, w);
}

export function magOf(g: Game, w: Weapon): number {
  const c = crime(g);
  if (!c.loaded.includes(w.id)) {
    c.loaded.push(w.id);
    fill(g, c, w);
    if (freeFirst(w)) topUp(g, c, w);
  }
  const m = Math.min(c.mags[w.id] ?? 0, free(g, c, w));
  c.mags[w.id] = m;
  return m;
}

export function dry(g: Game, w: Weapon | undefined): boolean {
  if (!w?.ammo) return false;
  const c = crime(g);
  return magOf(g, w) <= 0 && reserveOf(g, w) <= 0 && c.reload[w.id] === undefined;
}

const byRounds = (g: Game) => g.handling?.weapons.reload.style === "rounds";

export function reloadTime(g: Game, w: Weapon): number {
  const full = t5(ARSENAL.reload, w.speed);
  const R = g.handling?.weapons.reload;
  if (!R) return full;
  return R.style === "rounds" ? Math.max(FEEL_LIMITS.reloadMin, (full * R.mul) / magSize(w)) : full * R.mul;
}

export function startReload(g: Game, w: Weapon): boolean {
  if (!w.ammo) return false;
  const c = crime(g);
  if (c.reload[w.id] !== undefined || magOf(g, w) >= magSize(w) || reserveOf(g, w) <= 0) return false;
  c.reload[w.id] = reloadTime(g, w);
  g.emit({ t: "weapon", weapon: w.id, state: "reload" });
  return true;
}

export function wheel(g: Game): string[] {
  const c = crime(g);
  if (!c.wheel.length && g.spec.player.primary && weaponDef(g, g.spec.player.primary)) c.wheel.push(g.spec.player.primary);
  if (c.cur >= c.wheel.length) c.cur = 0;
  return c.wheel;
}

export function currentWeapon(g: Game): Weapon | undefined {
  const w = wheel(g);
  return weaponDef(g, w[crime(g).cur] ?? "");
}

function fallbackMelee(g: Game): string {
  for (const id of wheel(g)) if (isMelee(weaponDef(g, id))) return id;
  const sec = g.d.state.player.weapons.secondary;
  return isMelee(weaponDef(g, sec)) ? sec : "";
}

export function applyPrimary(g: Game): void {
  if (!hasArsenal(g)) return;
  const cur = currentWeapon(g);
  let id = cur?.id ?? g.d.state.player.weapons.primary;
  if (cur && dry(g, cur)) id = fallbackMelee(g) || cur.id;
  const driving = drivingPrimary(g, id, (w) => isMelee(weaponDef(g, w)));
  if (driving !== null) id = driving;
  const wv = g.d.state.player.weapons;
  if (wv.primary !== id) {
    wv.primary = id;
    g.recalcPlayer();
  }
}

export function selectWeapon(g: Game, index: number, quick = false): void {
  const c = crime(g);
  const w = wheel(g);
  if (!w.length) return;
  const i = ((index % w.length) + w.length) % w.length;
  if (i === c.cur) return;
  const old = weaponDef(g, w[c.cur] ?? "");
  if (old) delete c.reload[old.id];
  c.cur = i;
  const now = weaponDef(g, w[i]!)!;
  magOf(g, now);
  g.emit({ t: "weapon", weapon: now.id, state: "switch" });
  if (g.handling) onSwitch(g, g.handling, old?.id ?? "", quick);
  applyPrimary(g);
}

function lastWeapon(g: Game): void {
  const c = crime(g);
  const list = wheel(g);
  const i = list.indexOf(fl(g).last);
  selectWeapon(g, i >= 0 && i !== c.cur ? i : c.cur - 1, true);
}

export function addToWheel(g: Game, id: string): void {
  const w = weaponDef(g, id);
  if (!w) return;
  const c = crime(g);
  const list = wheel(g);
  const owned = list.includes(id) || (freeFirst(w) && c.loaded.includes(id));
  if (owned && w.ammo) {
    if (freeFirst(w) && magOf(g, w) < magSize(w)) topUp(g, c, w);
    else {
      const inv = g.d.state.player.inventory;
      inv[w.ammo] = (inv[w.ammo] ?? 0) + magSize(w);
    }
  }
  if (list.includes(id)) {
    g.emit({ t: "weapon", weapon: id, state: "pickup" });
    return;
  }
  const cur = currentWeapon(g);
  const switchTo = isMelee(cur) || (!!cur && dry(g, cur));
  if (list.length >= ARSENAL.maxWeapons) list[c.cur] = id;
  else list.push(id);
  magOf(g, w);
  g.emit({ t: "weapon", weapon: id, state: "pickup" });
  g.hint(`weapon:${id}`);
  if (switchTo) selectWeapon(g, list.indexOf(id));
  applyPrimary(g);
}

export function tickArsenal(g: Game): void {
  if (!hasArsenal(g)) return;
  const c = crime(g);
  const list = wheel(g);
  if (c.emptyT > 0) c.emptyT -= g.dt;
  const building = !!g.d.state.open?.build;
  if (list.length > 1 && !building) {
    if (g.pressed(Button.Next)) selectWeapon(g, c.cur + 1);
    else if (g.pressed(Button.Prev)) {
      if (g.handling && g.handling.weapons.quick !== null) lastWeapon(g);
      else selectWeapon(g, c.cur - 1);
    }
  }
  const cur = currentWeapon(g);
  if (cur && !building && g.pressed(Button.Reload)) startReload(g, cur);
  for (const id in c.reload) {
    c.reload[id]! -= g.dt;
    if (c.reload[id]! > 0) continue;
    delete c.reload[id];
    const w = weaponDef(g, id);
    if (!w) continue;
    if (byRounds(g)) {
      const want = Math.min(magSize(w), free(g, c, w));
      c.mags[id] = Math.min(want, (c.mags[id] ?? 0) + 1);
      emitFeel(g, "round", c.mags[id]!);
      if (c.mags[id]! < want) {
        c.reload[id] = reloadTime(g, w);
        continue;
      }
    } else fill(g, c, w);
    g.emit({ t: "weapon", weapon: id, state: "reloaded" });
  }
  const wv = g.d.state.player.weapons;
  for (const id of [cur?.id ?? "", wv.secondary, wv.special]) {
    const w = id ? weaponDef(g, id) : undefined;
    if (w?.ammo && magOf(g, w) <= 0 && reserveOf(g, w) > 0) startReload(g, w);
  }
  applyPrimary(g);
}

export const ARSENAL_AMMO: AmmoHook = {
  canFire(g, _i, w) {
    if (!hasArsenal(g) || !w.ammo) return true;
    const c = crime(g);
    if (c.reload[w.id] !== undefined && byRounds(g) && (c.mags[w.id] ?? 0) > 0) {
      delete c.reload[w.id];
      g.emit({ t: "weapon", weapon: w.id, state: "reloaded" });
    }
    if (c.reload[w.id] === undefined && magOf(g, w) > 0) return true;
    if (c.emptyT <= 0 && c.reload[w.id] === undefined) {
      c.emptyT = 0.6;
      g.emit({ t: "weapon", weapon: w.id, state: "empty" });
    }
    return false;
  },
  spent(g, _i, w) {
    if (!hasArsenal(g) || !w.ammo) return;
    const c = crime(g);
    c.mags[w.id] = Math.max(0, (c.mags[w.id] ?? 0) - 1);
    takeItem(g, w.ammo, 1);
    if (c.mags[w.id] === 0 && !startReload(g, w)) g.emit({ t: "weapon", weapon: w.id, state: "empty" });
  },
};

export function weaponItemKind(base: ItemKindImpl): ItemKindImpl {
  return {
    gain(g, item, n) {
      if (!hasArsenal(g)) return base.gain(g, item, n);
      addToWheel(g, item.ref);
      return true;
    },
  };
}

export const AMMO_ITEM: ItemKindImpl = {
  gain(g: Game, item: Item, n: number) {
    const rounds = t5(ARSENAL.pickup, item.n || 1) * n;
    const inv = g.d.state.player.inventory;
    inv[item.id] = (inv[item.id] ?? 0) + rounds;
    return false;
  },
};

function reloadShare(g: Game, c: CrimeData, w: Weapon, left: number): number {
  const step = 1 - left / reloadTime(g, w);
  if (!byRounds(g)) return step;
  const want = Math.max(1, Math.min(magSize(w), free(g, c, w)));
  return ((c.mags[w.id] ?? 0) + step) / want;
}

export function arsenalView(g: Game): ArsenalView | null {
  if (!hasArsenal(g)) return null;
  const c = crime(g);
  const list = wheel(g);
  const cur = currentWeapon(g);
  const reserve: Record<string, number> = {};
  for (const id of list) {
    const w = weaponDef(g, id);
    if (w?.ammo) reserve[id] = reserveOf(g, w);
  }
  const rl = cur ? c.reload[cur.id] : undefined;
  return {
    weapons: [...list],
    current: c.cur,
    mag: cur?.ammo ? c.mags[cur.id] ?? 0 : -1,
    magMax: cur?.ammo ? magSize(cur) : -1,
    reserve,
    reload: rl === undefined || !cur ? 1 : Math.round(Math.max(0, Math.min(1, reloadShare(g, c, cur, rl))) * 1000) / 1000,
  };
}
