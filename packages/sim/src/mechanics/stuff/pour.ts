import { POUR, POUR_STRENGTH, STUFF, Stuff, WEAPON_DAMAGE, t5, type SubstanceId } from "@gen/spec";
import type { Entity } from "../../entity";
import { Team } from "../../entity";
import type { Game } from "../../game";
import { spawnShot } from "../../combat/projectiles";
import { areaDamage, spawnZone } from "../../combat/zones";
import type { StuffField } from "./field";
import { addFluid, addSmoke, eachNear } from "./cells";
import { TOUCH_OF_SUBSTANCE, answers, freeze, touch, type Touch } from "./react";

export interface Throw {
  owner: number;
  team: number;
  x: number;
  y: number;
  dir: number;
  substance: SubstanceId;
  strength: number;
  share?: number;
  speed?: number;
  dmg?: number;
}

const power = (strength: number) => POUR_STRENGTH[Math.max(1, Math.min(5, Math.round(strength))) as 1 | 2 | 3 | 4 | 5];

export function throwSubstance(g: Game, o: Throw): Entity {
  const P = POUR[o.substance];
  const k = power(o.strength);
  const e = spawnShot(g, {
    owner: o.owner, team: o.team, x: o.x, y: o.y, dir: o.dir, speed: o.speed ?? P.speed, range: P.range * k,
    dmg: o.dmg ?? t5(WEAPON_DAMAGE, 3) * P.damage * k * (o.share ?? 1), element: P.element, kb: o.substance === "water" ? 4 : 1, variant: `glob_${o.substance}`, r: 0.22,
  });
  e.ai.pour = o.substance;
  e.ai.pourK = k * (o.share ?? 1);
  e.ai.pourAt = -1;
  return e;
}

export function touchDisc(g: Game, f: StuffField, x: number, y: number, r: number, what: Touch): number {
  let n = 0;
  for (let cy = Math.max(0, Math.floor(y - r)); cy <= Math.min(f.h - 1, Math.floor(y + r)); cy++)
    for (let cx = Math.max(0, Math.floor(x - r)); cx <= Math.min(f.w - 1, Math.floor(x + r)); cx++) {
      const nx = Math.max(cx, Math.min(x, cx + 1));
      const ny = Math.max(cy, Math.min(y, cy + 1));
      if ((nx - x) ** 2 + (ny - y) ** 2 > r * r) continue;
      if (touch(g, f, cy * f.w + cx, what)) n++;
    }
  return n;
}

function fill(f: StuffField, at: number, kind: number, units: number, each: number): void {
  const room = Math.max(0, STUFF.pourCap - f.poured);
  let left = Math.min(units, room);
  const queue = [at];
  const seen = new Set(queue);
  for (let k = 0; k < queue.length && k < 40 && left > 0; k++) {
    const c = queue[k]!;
    if (f.blocksFlow(c)) continue;
    const got = addFluid(f, c, kind, Math.min(left, each));
    left -= got;
    f.poured += got;
    eachNear(f, c, (j) => {
      if (seen.has(j) || f.blocksFlow(j)) return;
      seen.add(j);
      queue.push(j);
    });
  }
}

function waterNear(f: StuffField, x: number, y: number, r: number): number {
  let best = -1;
  let bd = r;
  for (let cy = Math.max(0, Math.floor(y - r)); cy <= Math.min(f.h - 1, y + r); cy++)
    for (let cx = Math.max(0, Math.floor(x - r)); cx <= Math.min(f.w - 1, x + r); cx++) {
      const d = Math.hypot(Math.max(cx - x, 0, x - cx - 1), Math.max(cy - y, 0, y - cy - 1));
      const i = cy * f.w + cx;
      if (d >= bd || (f.kind[i] !== Stuff.Water && f.kind[i] !== Stuff.Ice)) continue;
      bd = d;
      best = i;
    }
  return best;
}

function surfaceFreeze(g: Game, f: StuffField, at: number, k: number): void {
  const run = Math.round(STUFF.freezeRun * k);
  let i = at;
  if (i < 0) return;
  while (i >= f.w && f.kind[i - f.w] === Stuff.Water) i -= f.w;
  if (f.kind[i] === Stuff.Water) freeze(g, f, i);
  const y = Math.floor(i / f.w);
  for (const d of [-1, 1]) for (let n = 1, left = run; n <= STUFF.freezeReach && left > 0; n++) {
    const j = i + d * n;
    if (Math.floor(j / f.w) !== y) break;
    if (f.kind[j] === Stuff.Ice) continue;
    if (f.kind[j] !== Stuff.Water || f.kind[j - f.w] === Stuff.Water) break;
    if (freeze(g, f, j)) left--;
  }
}

export function splash(g: Game, f: StuffField | null, x: number, y: number, substance: SubstanceId, k: number, team: number, owner: number, hit?: number): void {
  const P = POUR[substance];
  const r = P.splash * Math.max(0.6, k);
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const dmg = hit ?? t5(WEAPON_DAMAGE, 3) * P.damage * k;
  if (P.damage > 0 && substance !== "fire") areaDamage(g, x, y, r, dmg, team, P.element, 0.5, owner);
  if (!f || cx < 0 || cy < 0 || cx >= f.w || cy >= f.h) return;
  if (team === Team.Player) f.mine = true;
  f.idle = 0;
  let at = cy * f.w + cx;
  if (f.blocksFlow(at)) eachNear(f, at, (j) => { if (f.blocksFlow(at) && !f.blocksFlow(j)) at = j; });
  const what = TOUCH_OF_SUBSTANCE[substance];
  const met = what ? touchDisc(g, f, x, y, r, what) : 0;
  if (substance === "water") fill(f, at, Stuff.Water, Math.round(P.amount * k), 6);
  else if (substance === "oil") fill(f, at, Stuff.Oil, Math.round(P.amount * STUFF.oilSpread * k), P.amount);
  else if (substance === "cold" && f.side) surfaceFreeze(g, f, waterNear(f, x, y, r + 0.4), k);
  else if (substance === "smoke") {
    const w = Math.ceil(r);
    for (let dy = -w; dy <= w; dy++) for (let dx = -w; dx <= w; dx++) {
      if (dx * dx + dy * dy > r * r || cx + dx < 0 || cx + dx >= f.w) continue;
      addSmoke(f, at + dy * f.w + dx, P.amount);
    }
    g.emit({ t: "stuff", what: "smoke", x, y, n: 1 });
  } else if (substance === "fire" && !met) {
    spawnZone(g, "pool_fire", x, y, 0.7, { team, dmg: Math.max(1, Math.round(dmg)), element: "fire", life: 1.2, period: 0.4, source: owner });
  }
}

export function flyGlob(g: Game, f: StuffField | null, e: Entity): void {
  const substance = e.ai.pour as SubstanceId;
  const P = POUR[substance];
  const p = e.proj!;
  const x = e.x;
  const y = g.side ? e.y - p.r : e.y;
  const k = e.ai.pourK as number;
  if (e.gone) {
    if (!e.ai.pourDone) splash(g, f, x, y, substance, k, p.team, p.owner, p.dmg);
    e.ai.pourDone = true;
    return;
  }
  if (!f) return;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= f.w || cy >= f.h) return;
  const i = cy * f.w + cx;
  if (i === e.ai.pourAt) return;
  e.ai.pourAt = i;
  const what = TOUCH_OF_SUBSTANCE[substance];
  if (P.trail && !f.side) {
    if (p.team === Team.Player) f.mine = true;
    if (substance === "oil") {
      if (Math.hypot(x - p.sx, y - p.sy) > 1.2 && f.poured < STUFF.pourCap) f.poured += addFluid(f, i, Stuff.Oil, P.amount);
    } else if (what) touchDisc(g, f, x, y, 0.75, what);
    return;
  }
  if (what && answers(f, i, what)) {
    e.ai.pourDone = true;
    splash(g, f, x, y, substance, k, p.team, p.owner, p.dmg);
    g.remove(e);
  }
}
