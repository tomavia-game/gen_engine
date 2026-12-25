import { BURN, STUFF, Stuff, Tile, type StuffLink } from "@gen/spec";
import type { Game } from "../../game";
import { Role, SETTLED, burns, holdsFluid, type StuffField } from "./field";
import { addFluid, addSmoke, clearFluid, eachNear, isChannel, opened, setTile, tell } from "./cells";
import { ignite, melt, shock } from "./react";
import { crush, pushedOut, someoneIn } from "./bodies";
import { smokeHides } from "./sight";
import { MASK } from "../../world/grid";

const jitter = (i: number) => (Math.imul(i + 7, 2654435761) >>> 0) % 3;

function warm(g: Game, f: StuffField, j: number, age: number): void {
  const k = f.kind[j]!;
  if (burns(k)) {
    if (f.fireT[j] === 0 && !f.damp(j) && age >= BURN[k]!.catchAt + (k === Stuff.Oil ? 0 : jitter(j))) ignite(g, f, j);
    return;
  }
  if (k === Stuff.Ice) {
    if (age % STUFF.heatMelt === STUFF.heatMelt - 1) melt(g, f, j);
  } else if (k === Stuff.Metal && !(f.role[j]! & Role.Flame)) {
    f.level[j] = Math.min(STUFF.metalCool, f.level[j]! + 2);
    f.timed.add(j);
  }
}

function burnOut(g: Game, f: StuffField, i: number): void {
  const k = f.kind[i]!;
  f.fireT[i] = 0;
  f.fire[i] = 0;
  if (k === Stuff.Oil) {
    clearFluid(f, i);
    return;
  }
  const was = f.tiles[i]!;
  const over = f.overTile.get(i);
  const built = was === Tile.Solid || was === Tile.OneWay || was === Tile.Low || was === Tile.Breakable || over !== undefined;
  f.kind[i] = Stuff.None;
  f.level[i] = 0;
  if (built) setTile(g, f, i, over ?? Tile.Empty);
  const floor = f.side ? i + f.w < f.n && f.tiles[i + f.w] === Tile.Solid : f.tiles[i] === Tile.Empty;
  if (floor) f.kind[i] = Stuff.Ash;
  f.rev++;
  if (built && k !== Stuff.Brush) tell(g, f, "collapse", i);
  opened(f, i);
}

export function fireStep(g: Game, f: StuffField): void {
  const list = f.lit.sort();
  const n = list.length;
  for (let q = 0; q < n; q++) {
    const i = list[q]!;
    if (f.role[i]! & Role.Flame) {
      if (!f.flameOut(i)) eachNear(f, i, (j) => warm(g, f, j, f.steps + 2));
      continue;
    }
    if (f.fireT[i] === 0) continue;
    const b = BURN[f.kind[i]!];
    if (!b) {
      f.fireT[i] = 0;
      f.fire[i] = 0;
      continue;
    }
    const t = ++f.fireT[i]!;
    f.drawFire(i);
    f.rev++;
    eachNear(f, i, (j) => warm(g, f, j, t));
    if (t > b.warn && t % 3 === 0) addSmoke(f, f.side && i >= f.w && !f.blocksFlow(i - f.w) ? i - f.w : i, b.smoke);
    if (t > b.warn + b.fuel) burnOut(g, f, i);
  }
  f.lit.keep((i) => f.fireT[i]! > 0 || (f.role[i]! & Role.Flame) !== 0);
}

export function chargeStep(g: Game, f: StuffField): void {
  const list = f.sparks.sort();
  if (!list.length) return;
  for (let q = 0; q < list.length; q++) {
    const i = list[q]!;
    const t = --f.chargeT[i]!;
    f.drawCharge(i);
    if (t === STUFF.chargeLive && f.kind[i] === Stuff.Socket) power(g, f, i);
  }
  f.rev++;
  f.sparks.keep((i) => f.chargeT[i]! > 0);
}

function power(g: Game, f: StuffField, i: number): void {
  f.links.forEach((l, k) => {
    if (l.kind !== "wire" || f.wires[k] || !l.from.includes(i)) return;
    tell(g, f, "socket", i);
    letGo(g, f, l.cells, k);
  });
}

function letGo(g: Game, f: StuffField, cells: readonly number[], k: number): void {
  f.wires[k] = 1;
  for (const c of cells) {
    f.kind[c] = Stuff.None;
    f.level[c] = 0;
    setTile(g, f, c, Tile.Empty);
  }
  for (const c of cells) opened(f, c);
  f.rev++;
  tell(g, f, "collapse", cells[0]!, cells.length);
}

const canHold = (f: StuffField, from: number, to: number, kind: number): boolean => {
  if (f.blocksFlow(to)) return false;
  const k = f.kind[to]!;
  if (burns(k) && k !== Stuff.Oil) return false;
  if (k === Stuff.Ice || k === Stuff.Socket) return false;
  if (isChannel(f, from) && !isChannel(f, to)) return false;
  if (kind === Stuff.Water && k === Stuff.Oil) return false;
  return true;
};

const depth = (f: StuffField, i: number, kind: number) => (f.kind[i] === kind ? f.amount[i]! : 0);

function move(f: StuffField, from: number, to: number, n: number): void {
  const kind = f.kind[from]!;
  const got = addFluid(f, to, kind, n);
  if (!got) return;
  f.amount[from]! -= got;
  if (f.amount[from] === 0) clearFluid(f, from);
}

function wetNear(g: Game, f: StuffField, i: number): void {
  eachNear(f, i, (j) => {
    if (f.amount[i] === 0 || f.kind[i] !== Stuff.Water) return;
    if (f.fire[j] === 0) return;
    if (f.kind[j] === Stuff.Oil) return;
    if (f.role[j]! & Role.Flame) return;
    f.fireT[j] = 0;
    f.drawFire(j);
    f.level[j] = STUFF.wetTime;
    f.timed.add(j);
    addSmoke(f, j, STUFF.steam);
    tell(g, f, "douse", j);
    f.amount[i]!--;
    if (f.amount[i] === 0) clearFluid(f, i);
  });
}

export function flowStep(g: Game, f: StuffField): void {
  if (!f.pools.list.length) return;
  const list = f.pools.sort().slice();
  if (f.side) list.reverse();
  const flip = f.steps & 1;
  for (const i of list) {
    const k = f.kind[i]!;
    if (!holdsFluid(k) || f.tiles[i] === Tile.Water) continue;
    if (k === Stuff.Water && !isChannel(f, i)) wetNear(g, f, i);
    if (f.kind[i] !== k || f.fireT[i]! > 0) continue;
    if (f.side) {
      const below = i + f.w;
      if (below >= f.n) {
        clearFluid(f, i);
        continue;
      }
      if (canHold(f, i, below, k) && f.tiles[below] !== Tile.OneWay && depth(f, below, k) < STUFF.full) {
        if (f.kind[below] === (k === Stuff.Oil ? Stuff.Water : k) && k === Stuff.Oil) {
          settle(f, i, k, flip);
          continue;
        }
        move(f, i, below, f.amount[i]!);
        if (f.amount[i] === 0 || f.kind[i] !== k) continue;
      }
      settle(f, i, k, flip);
    } else settle(f, i, k, flip);
  }
  f.pools.keep((i) => f.isPool(i));
}

function settle(f: StuffField, i: number, k: number, flip: number): void {
  const x = i % f.w;
  const y = Math.floor(i / f.w);
  const near = f.side ? (flip ? [i - 1, i + 1] : [i + 1, i - 1]) : flip ? [i - 1, i + 1, i - f.w, i + f.w] : [i + f.w, i - f.w, i + 1, i - 1];
  let moved = false;
  for (const j of near) {
    if (f.kind[i] !== k || f.amount[i]! < 2) break;
    if ((j === i - 1 && x === 0) || (j === i + 1 && x === f.w - 1) || (j === i - f.w && y === 0) || (j === i + f.w && y === f.h - 1)) continue;
    const still = f.kind[j] === k && !f.pools.has(j);
    if (!canHold(f, i, j, k)) continue;
    const d = f.amount[i]! - depth(f, j, k);
    if (d >= 2) {
      move(f, i, j, Math.max(1, d >> 1));
      moved = true;
    } else if (still && d <= -2 && f.tiles[j] !== Tile.Water) {
      f.amount[j]!--;
      f.amount[i]!++;
      f.pools.add(j);
      moved = true;
    }
  }
  if (moved || f.base[i] === k || isChannel(f, i) || (f.side && f.amount[i]! > 1)) {
    if (moved) f.level[i] = 0;
    return;
  }
  if (++f.level[i]! < STUFF.dryTime) return;
  f.level[i] = 0;
  f.poured = Math.max(0, f.poured - 1);
  if (--f.amount[i]! === 0) clearFluid(f, i);
}

const delta = { d: new Int16Array(0) };

export function smokeStep(f: StuffField): void {
  if (!f.smoky.list.length || f.steps % 2) return;
  if (delta.d.length < f.n) delta.d = new Int16Array(f.n);
  const d = delta.d;
  const list = f.smoky.sort();
  const n = list.length;
  const wind = f.area.lighting === "interior" ? 0 : 1;
  const touched: number[] = [];
  const give = (from: number, to: number, amount: number) => {
    if (amount <= 0 || f.blocksFlow(to)) return;
    d[from]! -= amount;
    d[to]! += amount;
    touched.push(to);
  };
  for (let q = 0; q < n; q++) {
    const i = list[q]!;
    const s = f.smoke[i]!;
    const x = i % f.w;
    const lift = f.side && i >= f.w && !f.blocksFlow(i - f.w) && f.smoke[i - f.w]! < 200;
    if (lift) give(i, i - f.w, s >> 3);
    if (x > 0) give(i, i - 1, (s - f.smoke[i - 1]!) >> 3);
    if (x < f.w - 1) give(i, i + 1, ((s - f.smoke[i + 1]!) >> 3) + (wind && s > 24 ? s >> 5 : 0));
    if (!lift && i >= f.w) give(i, i - f.w, (s - f.smoke[i - f.w]!) >> 3);
    if (i + f.w < f.n) give(i, i + f.w, (s - f.smoke[i + f.w]!) >> (f.side ? 4 : 3));
  }
  for (const i of touched) f.smoky.add(i);
  for (const i of f.smoky.list) {
    f.smoke[i] = Math.max(0, Math.min(255, f.smoke[i]! + d[i]! - STUFF.smokeFade));
    d[i] = 0;
  }
  f.smoky.keep((i) => f.smoke[i]! > 0);
  f.rev++;
}

export function timedStep(g: Game, f: StuffField): void {
  if (!f.timed.list.length) return;
  const list = f.timed.sort().slice().reverse();
  for (const i of list) {
    const k = f.kind[i]!;
    if (!f.level[i] || holdsFluid(k)) continue;
    if (k === Stuff.Prop && f.fireT[i] === 0 && f.side && propFalls(g, f, i)) continue;
    f.level[i]!--;
    if (f.level[i] === 0 && k === Stuff.Ice) melt(g, f, i);
    if (f.role[i]! & Role.Flame) f.drawFire(i);
  }
  f.rev++;
  f.timed.keep((i) => f.isTimed(i));
}

function propFalls(g: Game, f: StuffField, i: number): boolean {
  const below = i + f.w;
  if (below >= f.n || f.tiles[i] === Tile.Empty || f.tiles[below] !== Tile.Empty || burns(f.kind[below]!)) return false;
  if (f.level[i]! < STUFF.creak) {
    f.level[i]!++;
    return true;
  }
  if (!crush(g, f, [below])) return true;
  const tile = f.tiles[i]!;
  f.kind[i] = Stuff.None;
  f.level[i] = 0;
  setTile(g, f, i, Tile.Empty);
  f.kind[below] = Stuff.Prop;
  f.under[below] = 0;
  f.amount[below] = 0;
  f.level[below] = STUFF.creak;
  f.timed.add(below);
  setTile(g, f, below, tile);
  opened(f, i);
  f.rev++;
  if (below + f.w < f.n && f.tiles[below + f.w] !== Tile.Empty) tell(g, f, "collapse", below);
  return true;
}

export function linkStep(g: Game, f: StuffField): void {
  for (let k = 0; k < f.links.length; k++) {
    const l = f.links[k]!;
    if (f.wires[k]! >= SETTLED) continue;
    if (l.kind === "spark") {
      if (f.steps % l.every === 0) for (const c of l.cells) shock(g, f, c);
    } else if (l.kind === "spring") {
      if (f.steps % l.every === 0) for (const c of l.cells) addFluid(f, c, Stuff.Water, 1);
    } else if (l.kind === "hang") hangStep(g, f, l, k);
    else if (l.kind === "latch") {
      if (!f.wires[k] && !l.from.some((c) => burns(f.kind[c]!))) letGo(g, f, l.cells, k);
    } else if (l.kind === "watch") watchStep(g, f, l, k);
  }
}

function watchStep(g: Game, f: StuffField, l: Extract<StuffLink, { kind: "watch" }>, k: number): void {
  const p = g.player;
  const py = g.side ? p.y - p.h / 2 : p.y;
  const seen = p.alive && l.from.some((c) => {
    const x = (c % f.w) + 0.5;
    const y = Math.floor(c / f.w) + 0.5;
    return Math.hypot(p.x - x, py - y) <= STUFF.eyeRange && !smokeHides(f, x, y, p.x, py) && g.grid.los(x, y, p.x, py, MASK.projectile);
  });
  const shut = f.tiles[l.cells[0]!] === Tile.Solid;
  if (!seen) {
    f.wires[k] = Math.min(STUFF.eyeBlink, f.wires[k]! + 1);
    if (!shut || f.wires[k]! < STUFF.eyeBlink) return;
    for (const c of l.cells) setTile(g, f, c, Tile.Empty);
  } else {
    f.wires[k] = 0;
    if (shut || someoneIn(g, f, l.cells)) return;
    for (const c of l.cells) setTile(g, f, c, Tile.Solid);
  }
  f.rev++;
  tell(g, f, "socket", l.cells[0]!);
}

function hangStep(g: Game, f: StuffField, l: Extract<StuffLink, { kind: "hang" }>, k: number): void {
  const at = f.hung[k]!;
  if (at === -1) {
    if (l.from.some((c) => burns(f.kind[c]!))) return;
    f.hung[k] = -2;
    tell(g, f, "collapse", l.cells[0]!, 0);
    return;
  }
  if (at < -1) {
    f.hung[k] = at <= -STUFF.creak ? 0 : at - 1;
    return;
  }
  if (at >= 1000) return;
  const here = l.cells.map((c) => c + at * f.w);
  const own = new Set(here);
  const next = here.map((c) => c + f.w);
  const down = next.filter((c) => !own.has(c));
  if (down.some((c) => c >= f.n || (f.tiles[c] !== Tile.Empty && f.tiles[c] !== Tile.Hazard))) {
    f.hung[k] = 1000 + at;
    tell(g, f, "collapse", here[0]!, here.length);
    g.shake(0.3);
    return;
  }
  if (!crush(g, f, down)) {
    f.wires[k]!++;
    if (f.wires[k]! >= STUFF.pinned) pushedOut(g);
    return;
  }
  f.wires[k] = 0;
  const kinds = here.map((c) => f.kind[c]!);
  const tiles = here.map((c) => f.tiles[c]!);
  for (const c of here) {
    f.kind[c] = Stuff.None;
    setTile(g, f, c, f.home[c] === Tile.Hazard ? Tile.Hazard : Tile.Empty);
  }
  next.forEach((c, n) => {
    f.kind[c] = kinds[n]!;
    f.under[c] = 0;
    f.amount[c] = 0;
    f.level[c] = 0;
    setTile(g, f, c, tiles[n]!);
  });
  f.hung[k] = at + 1;
  f.rev++;
}
