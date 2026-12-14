/**
 * The arsenal (docs/OPENWORLD.md, "Weapons, ammo and the arsenal"), for games with
 * spec.open.arsenal.
 *
 * - The wheel starts with the spec's primary weapon. Picking up a weapon item adds it to
 *   the wheel (at most ARSENAL.maxWeapons; a full wheel swaps out the current weapon)
 *   and switches to it when the current one is melee or a gun with nothing left to fire;
 *   picking up one already held gives a magazine of its ammo instead. Next and Prev cycle, the HUD sends `select_weapon`.
 *   The current wheel weapon is the primary slot; secondary and special keep theirs.
 * - A weapon with `ammo` has a magazine of ARSENAL.mag[mag] rounds. The ammo item in the
 *   inventory counts every round held (one unit is one round); the magazine is a share of
 *   it and the reserve the rest, so a shot takes one unit. Reload (the button, or
 *   automatically when the magazine runs dry) takes ARSENAL.reload[speed] seconds;
 *   switching away cancels it. A weapon's first magazine fills at once and, for a gun (not a
 *   thrown weapon), for free (#130): a gun the player starts with, is given, buys or picks up
 *   arrives with a full magazine. A weapon item for a gun the player already owns (on the
 *   wheel or in the secondary or special slot) tops its magazine up to full, or when it is
 *   full adds a magazine of reserve.
 * - Ammo items picked up or bought give ARSENAL.pickup[n] rounds each (start items and
 *   injections count rounds directly).
 * - A gun with an empty magazine and no reserve hands the primary button to a melee
 *   weapon (the first melee on the wheel, else a melee secondary) until ammo arrives, so
 *   the player is never weaponless.
 *
 * Without spec.open.arsenal nothing here runs and weapons never run dry.
 */
import { ARSENAL, Button, t5, THROWN_WEAPON_KINDS, type ArsenalView, type Item, type Weapon } from "@gen/spec";
import type { Game } from "../../game";
import { takeItem, type ItemKindImpl } from "../../logic/items";
import type { AmmoHook } from "../../combat/weapons";
import { crime, type CrimeData } from "./data";
import { drivingPrimary } from "./vehicles";

const MELEE = new Set(["melee_swing", "melee_thrust", "melee_spin"]);
/** Thrown weapons count their ammo as things carried (bottles, bombs): no free first magazine. */
const THROWN: ReadonlySet<string> = new Set(THROWN_WEAPON_KINDS);
const freeFirst = (w: Weapon) => !!w.ammo && !THROWN.has(w.kind);

export const hasArsenal = (g: Game) => !!g.spec.open?.arsenal;

const weaponDef = (g: Game, id: string): Weapon | undefined => g.spec.weapons.find((w) => w.id === id);
const isMelee = (w: Weapon | undefined) => !!w && MELEE.has(w.kind);

export function magSize(w: Weapon): number {
  return t5(ARSENAL.mag, w.mag ?? 3);
}

/** Rounds of the weapon's ammo item held in all (the magazine is a share of them). */
function held(g: Game, w: Weapon): number {
  return w.ammo ? g.d.state.player.inventory[w.ammo] ?? 0 : 0;
}

/**
 * Rounds of the weapon's ammo item that the magazines of other weapons sharing it hold.
 * Two guns that load the same item share one pile of rounds: each magazine is its own
 * share, so a round in one magazine is not also in the other's reserve.
 */
function loadedElsewhere(g: Game, c: CrimeData, w: Weapon): number {
  if (!w.ammo) return 0;
  let n = 0;
  for (const id in c.mags) if (id !== w.id && weaponDef(g, id)?.ammo === w.ammo) n += c.mags[id] ?? 0;
  return n;
}

/** Rounds of the item this weapon may use: held, less what other weapons' magazines hold. */
function free(g: Game, c: CrimeData, w: Weapon): number {
  return Math.max(0, held(g, w) - loadedElsewhere(g, c, w));
}

/** Rounds held outside every magazine. */
export function reserveOf(g: Game, w: Weapon): number {
  const c = crime(g);
  return Math.max(0, free(g, c, w) - (c.mags[w.id] ?? 0));
}

/** Fill a weapon's magazine from what is held (first load, finished reload). */
function fill(g: Game, c: CrimeData, w: Weapon): void {
  c.mags[w.id] = Math.min(magSize(w), free(g, c, w));
}

/** Give the rounds a gun's magazine lacks and load them: it is full at once. */
function topUp(g: Game, c: CrimeData, w: Weapon): void {
  const lack = magSize(w) - (c.mags[w.id] ?? 0);
  if (lack <= 0 || !w.ammo) return;
  const inv = g.d.state.player.inventory;
  inv[w.ammo] = (inv[w.ammo] ?? 0) + lack;
  delete c.reload[w.id];
  fill(g, c, w);
}

/** Rounds in the magazine; a weapon seen for the first time loads its first magazine (a gun's for free). */
export function magOf(g: Game, w: Weapon): number {
  const c = crime(g);
  if (!c.loaded.includes(w.id)) {
    c.loaded.push(w.id);
    fill(g, c, w);
    if (freeFirst(w)) topUp(g, c, w);
  }
  // Rounds taken away some other way (an injection, a quest) leave the magazine too.
  const m = Math.min(c.mags[w.id] ?? 0, free(g, c, w));
  c.mags[w.id] = m;
  return m;
}

/** Is this gun out of everything (nothing in the magazine, nothing to reload, not reloading)? */
export function dry(g: Game, w: Weapon | undefined): boolean {
  if (!w?.ammo) return false;
  const c = crime(g);
  return magOf(g, w) <= 0 && reserveOf(g, w) <= 0 && c.reload[w.id] === undefined;
}

export function startReload(g: Game, w: Weapon): boolean {
  if (!w.ammo) return false;
  const c = crime(g);
  if (c.reload[w.id] !== undefined || magOf(g, w) >= magSize(w) || reserveOf(g, w) <= 0) return false;
  c.reload[w.id] = t5(ARSENAL.reload, w.speed);
  g.emit({ t: "weapon", weapon: w.id, state: "reload" });
  return true;
}

/** The wheel, created on first use from the spec's primary weapon. */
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

/** The melee weapon that takes over the primary button when the current gun is dry. */
function fallbackMelee(g: Game): string {
  for (const id of wheel(g)) if (isMelee(weaponDef(g, id))) return id;
  const sec = g.d.state.player.weapons.secondary;
  return isMelee(weaponDef(g, sec)) ? sec : "";
}

/** Put the right weapon into the primary slot (the current one, or the melee fallback). */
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

export function selectWeapon(g: Game, index: number): void {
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
  applyPrimary(g);
}

/** Add a weapon to the wheel (weapon item with the arsenal on). */
export function addToWheel(g: Game, id: string): void {
  const w = weaponDef(g, id);
  if (!w) return;
  const c = crime(g);
  const list = wheel(g);
  // A gun already owned (on the wheel, or seen in the secondary or special slot) takes a copy as ammo.
  const owned = list.includes(id) || (freeFirst(w) && c.loaded.includes(id));
  if (owned && w.ammo) {
    if (freeFirst(w) && magOf(g, w) < magSize(w)) topUp(g, c, w);
    else {
      // A second copy is a magazine of ammo for it.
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

/** Per tick while playing: buttons, reloads, and the melee fallback. */
export function tickArsenal(g: Game): void {
  if (!hasArsenal(g)) return;
  const c = crime(g);
  const list = wheel(g);
  if (c.emptyT > 0) c.emptyT -= g.dt;
  // In build mode (S4) Next and Prev change the block in hand and nothing is reloaded by hand.
  const building = !!g.d.state.open?.build;
  if (list.length > 1 && !building) {
    if (g.pressed(Button.Next)) selectWeapon(g, c.cur + 1);
    else if (g.pressed(Button.Prev)) selectWeapon(g, c.cur - 1);
  }
  const cur = currentWeapon(g);
  if (cur && !building && g.pressed(Button.Reload)) startReload(g, cur);
  for (const id in c.reload) {
    c.reload[id]! -= g.dt;
    if (c.reload[id]! > 0) continue;
    delete c.reload[id];
    const w = weaponDef(g, id);
    if (!w) continue;
    fill(g, c, w);
    g.emit({ t: "weapon", weapon: id, state: "reloaded" });
  }
  // Empty magazines of weapons in hand reload by themselves when there is a reserve.
  const wv = g.d.state.player.weapons;
  for (const id of [cur?.id ?? "", wv.secondary, wv.special]) {
    const w = id ? weaponDef(g, id) : undefined;
    if (w?.ammo && magOf(g, w) <= 0 && reserveOf(g, w) > 0) startReload(g, w);
  }
  applyPrimary(g);
}

/** The ammunition hook the weapon code asks before every shot (combat/weapons.ts). */
export const ARSENAL_AMMO: AmmoHook = {
  canFire(g, _i, w) {
    if (!hasArsenal(g) || !w.ammo) return true;
    const c = crime(g);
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

/** Weapon items join the wheel when the arsenal is on; otherwise the core's slot logic. */
export function weaponItemKind(base: ItemKindImpl): ItemKindImpl {
  return {
    gain(g, item, n) {
      if (!hasArsenal(g)) return base.gain(g, item, n);
      addToWheel(g, item.ref);
      return true;
    },
  };
}

/** Ammo items: each one picked up or bought is ARSENAL.pickup[n] rounds of reserve. */
export const AMMO_ITEM: ItemKindImpl = {
  gain(g: Game, item: Item, n: number) {
    const rounds = t5(ARSENAL.pickup, item.n || 1) * n;
    const inv = g.d.state.player.inventory;
    inv[item.id] = (inv[item.id] ?? 0) + rounds;
    return false;
  },
};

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
    reload: rl === undefined || !cur ? 1 : Math.round(Math.max(0, Math.min(1, 1 - rl / t5(ARSENAL.reload, cur.speed))) * 1000) / 1000,
  };
}
