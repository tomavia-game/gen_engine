import { BURN, STUFF, Stuff, Tile, type SubstanceId } from "@gen/spec";
import type { Game } from "../../game";
import { Role, burns, type StuffField } from "./field";
import { addFluid, addSmoke, clearFluid, conducts, eachNear, opened, setTile, tell } from "./cells";

export type Touch = "fire" | "water" | "cold" | "charge";

type Rule = (g: Game, f: StuffField, i: number) => boolean;

export function ignite(g: Game, f: StuffField, i: number): boolean {
  if (!burns(f.kind[i]!) || f.fireT[i]! > 0 || f.damp(i)) return false;
  f.fireT[i] = 1;
  f.drawFire(i);
  f.lit.add(i);
  f.rev++;
  tell(g, f, "ignite", i);
  return true;
}

function relight(g: Game, f: StuffField, i: number): boolean {
  if (!f.flameOut(i)) return ignite(g, f, i);
  f.level[i] = 0;
  f.drawFire(i);
  f.rev++;
  tell(g, f, "ignite", i);
  return true;
}

function warmMetal(_g: Game, f: StuffField, i: number): boolean {
  if (f.role[i]! & Role.Flame) return false;
  f.level[i] = Math.min(250, Math.max(f.level[i]!, STUFF.metalCool));
  f.timed.add(i);
  f.rev++;
  return true;
}

function dampen(g: Game, f: StuffField, i: number): boolean {
  const was = f.fireT[i]! > 0;
  f.fireT[i] = 0;
  f.level[i] = STUFF.wetTime;
  f.drawFire(i);
  f.timed.add(i);
  f.rev++;
  if (was) {
    addSmoke(f, i, STUFF.steam);
    tell(g, f, "douse", i);
  }
  return was;
}

function quench(g: Game, f: StuffField, i: number): boolean {
  if (!(f.role[i]! & Role.Flame)) {
    if (f.kind[i] !== Stuff.Metal || !f.level[i]) return false;
    f.level[i] = 0;
    f.rev++;
    return true;
  }
  const lit = f.level[i] === 0;
  f.level[i] = STUFF.relight;
  f.drawFire(i);
  f.timed.add(i);
  f.rev++;
  if (lit) {
    addSmoke(f, i, STUFF.steam);
    tell(g, f, "douse", i);
  }
  return true;
}

export function melt(g: Game, f: StuffField, i: number): boolean {
  if (f.kind[i] !== Stuff.Ice) return false;
  const amount = Math.max(1, f.amount[i]!);
  f.kind[i] = Stuff.Water;
  f.level[i] = 0;
  f.amount[i] = f.base[i] === Stuff.Water ? STUFF.full : amount;
  const t = f.home[i]!;
  setTile(g, f, i, f.base[i] === Stuff.Ice && t !== Tile.Water ? Tile.Empty : t);
  if (f.isPool(i)) f.pools.add(i);
  f.rev++;
  tell(g, f, "melt", i);
  opened(f, i);
  return true;
}

export function boil(_g: Game, f: StuffField, i: number): boolean {
  if (f.tiles[i] === Tile.Water) {
    addSmoke(f, i, STUFF.steam);
    return true;
  }
  addSmoke(f, i, STUFF.steam);
  if (f.base[i] === Stuff.Water) return true;
  f.amount[i]!--;
  if (f.amount[i] === 0) clearFluid(f, i);
  f.rev++;
  return true;
}

function bodyIn(g: Game, f: StuffField, i: number): boolean {
  const p = g.player;
  const x = i % f.w;
  const y = Math.floor(i / f.w);
  const top = g.side ? p.y - p.h : p.y - p.h / 2;
  const bottom = g.side ? p.y : p.y + p.h / 2;
  return p.x + p.w / 2 > x && p.x - p.w / 2 < x + 1 && bottom > y + 0.02 && top < y + 1;
}

export function freeze(g: Game, f: StuffField, i: number): boolean {
  if (f.kind[i] !== Stuff.Water) return false;
  const deep = f.tiles[i] === Tile.Water;
  const solid = f.side && f.amount[i]! >= 3;
  if (solid && bodyIn(g, f, i)) return false;
  f.kind[i] = Stuff.Ice;
  f.level[i] = STUFF.iceTime;
  f.timed.add(i);
  if (deep && !f.side) setTile(g, f, i, Tile.Empty);
  else if (solid) setTile(g, f, i, Tile.Solid);
  f.rev++;
  tell(g, f, "freeze", i);
  return true;
}

function shatter(g: Game, f: StuffField, i: number): boolean {
  if (!(f.role[i]! & Role.Brittle) || f.level[i]! < STUFF.heatMetal || f.kind[i] !== Stuff.Metal) return quench(g, f, i);
  const queue = [i];
  const seen = new Set(queue);
  for (let k = 0; k < queue.length && k < 64; k++) {
    const c = queue[k]!;
    f.kind[c] = Stuff.None;
    f.level[c] = 0;
    setTile(g, f, c, Tile.Empty);
    f.rev++;
    eachNear(f, c, (j) => {
      if (seen.has(j) || !(f.role[j]! & Role.Brittle) || f.kind[j] !== Stuff.Metal) return;
      seen.add(j);
      queue.push(j);
    });
  }
  for (const c of queue) opened(f, c);
  tell(g, f, "collapse", i, queue.length);
  return true;
}

const chill: Rule = (g, f, i) => {
  if (f.fireT[i]! > 0) return dampen(g, f, i);
  return false;
};

export function shock(g: Game, f: StuffField, i: number): boolean {
  if (!conducts(f, i) || f.chargeT[i]! > 0) return false;
  const queue = [i];
  const dist = new Map<number, number>([[i, 0]]);
  for (let k = 0; k < queue.length && k < STUFF.maxWave; k++) {
    const c = queue[k]!;
    const d = dist.get(c)!;
    f.chargeT[c] = Math.min(250, Math.floor(d / STUFF.chargeSpeed) + STUFF.chargeWarn + STUFF.chargeLive);
    f.drawCharge(c);
    f.sparks.add(c);
    eachNear(f, c, (j) => {
      if (dist.has(j) || !conducts(f, j) || f.chargeT[j]! > 0) return;
      dist.set(j, d + 1);
      queue.push(j);
    });
  }
  f.rev++;
  tell(g, f, "charge", i, queue.length);
  return true;
}

const never: Rule = () => false;
const wetWater: Rule = (_g, f, i) => addFluid(f, i, Stuff.Water, 1) > 0;

export const REACTIONS: Record<Touch, Partial<Record<number, Rule>>> = {
  fire: {
    [Stuff.Brush]: ignite,
    [Stuff.Timber]: ignite,
    [Stuff.Prop]: ignite,
    [Stuff.Oil]: ignite,
    [Stuff.Ice]: melt,
    [Stuff.Water]: boil,
    [Stuff.Metal]: (g, f, i) => (f.role[i]! & Role.Flame ? relight(g, f, i) : warmMetal(g, f, i)),
  },
  water: {
    [Stuff.Brush]: dampen,
    [Stuff.Timber]: dampen,
    [Stuff.Prop]: dampen,
    [Stuff.Metal]: shatter,
    [Stuff.Water]: wetWater,
  },
  cold: {
    [Stuff.Water]: freeze,
    [Stuff.Metal]: shatter,
    [Stuff.Brush]: chill,
    [Stuff.Timber]: chill,
    [Stuff.Prop]: chill,
    [Stuff.Ice]: (_g, f, i) => {
      if (f.level[i]! > 0) f.level[i] = STUFF.iceTime;
      return false;
    },
  },
  charge: {
    [Stuff.Metal]: shock,
    [Stuff.Water]: shock,
    [Stuff.Socket]: shock,
    [Stuff.Oil]: (g, f, i) => (f.under[i] ? shock(g, f, i) : false) || ignite(g, f, i),
  },
};

export function touch(g: Game, f: StuffField, i: number, what: Touch): boolean {
  if (i < 0 || i >= f.n) return false;
  return (REACTIONS[what][f.kind[i]!] ?? never)(g, f, i);
}

export const TOUCH_OF: Record<string, Touch | undefined> = { fire: "fire", ice: "cold", electric: "charge" };
export const TOUCH_OF_SUBSTANCE: Partial<Record<SubstanceId, Touch>> = { fire: "fire", water: "water", cold: "cold", charge: "charge" };

export const answers = (f: StuffField, i: number, what: Touch): boolean => {
  const k = f.kind[i]!;
  if (what === "fire") return burns(k) ? f.fireT[i] === 0 && !f.damp(i) : k === Stuff.Ice;
  const hot = k === Stuff.Metal && f.level[i]! > 0 && (f.role[i]! & Role.Brittle) !== 0;
  if (what === "water") return hot || (f.fire[i]! > 0 && k !== Stuff.Oil);
  if (what === "cold") return hot || k === Stuff.Water || (f.fire[i]! > 0 && k !== Stuff.Oil);
  return (conducts(f, i) && f.chargeT[i] === 0) || (k === Stuff.Oil && f.fireT[i] === 0);
};

export const burnOf = (k: number) => BURN[k]!;
