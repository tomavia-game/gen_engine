import { STUFF, Stuff, Tile, WEAPON_DAMAGE, t5 } from "@gen/spec";
import type { Entity } from "../../entity";
import { Team } from "../../entity";
import type { Game } from "../../game";
import { damage, hurtPlayer } from "../../combat/damage";
import { hitObject } from "../../objects";
import { hazardDamage } from "../../stats";
import type { StuffField } from "./field";

const FEET = 0.06;

export function cellsOf(g: Game, f: StuffField, e: Entity, fn: (i: number) => boolean | void): boolean {
  const x0 = Math.max(0, Math.floor(e.x - e.w * 0.4));
  const x1 = Math.min(f.w - 1, Math.floor(e.x + e.w * 0.4));
  const y0 = Math.max(0, Math.floor(g.side ? e.y - e.h * 0.9 : e.y - e.h * 0.4));
  const y1 = Math.min(f.h - 1, Math.floor(g.side ? e.y + FEET : e.y + e.h * 0.4));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (fn(y * f.w + x)) return true;
  return false;
}

const baseHurt = (g: Game) => hazardDamage(g.spec, g.d.state.player.maxHp, g.balance);
const baseHit = (g: Game) => t5(WEAPON_DAMAGE, 3);

function harm(g: Game, f: StuffField, e: Entity, element: "fire" | "electric", i: number): void {
  const fire = element === "fire";
  const dirX = Math.sign(e.x - ((i % f.w) + 0.5)) || 1;
  if (e.kind === "player") {
    hurtPlayer(g, Math.max(1, Math.round(baseHurt(g) * (fire ? STUFF.fireHurt : STUFF.chargeHurt))), { source: 0, element, kb: 0, dirX, dirY: 0, kind: "area", noStatus: fire });
    return;
  }
  const now = f.steps * STUFF.step;
  if ((e.ai.stuffT ?? -9) + STUFF.fireAgain > now && e.ai.stuffT <= now) return;
  e.ai.stuffT = now;
  const dmg = baseHit(g) * (fire ? STUFF.fireEnemy : STUFF.chargeEnemy);
  if (e.kind === "object") {
    hitObject(g, e, dmg, element, f.mine ? g.player.id : 0);
    return;
  }
  damage(g, e, dmg, { source: f.mine ? g.player.id : 0, element, kb: 0, dirX, dirY: 0, kind: "status" });
  if (!fire && e.kind === "enemy") e.stunT = Math.max(e.stunT, STUFF.chargeStun);
}

export function hurtBodies(g: Game, f: StuffField): void {
  if (!f.lit.list.length && !f.sparks.list.length) return;
  const list = g.d.state.entities as Entity[];
  for (let k = 0; k < list.length; k++) {
    const e = list[k]!;
    if (e.gone || !e.alive || (e.kind !== "player" && !e.active)) continue;
    if (e.kind !== "player" && e.kind !== "enemy" && e.kind !== "boss" && !(e.kind === "object" && e.obj?.hittable)) continue;
    let hot = -1;
    let live = -1;
    cellsOf(g, f, e, (i) => {
      if (f.burning(i)) hot = i;
      if (f.live(i)) live = i;
      return hot >= 0 && live >= 0;
    });
    if (live >= 0) harm(g, f, e, "electric", live);
    else if (hot >= 0) harm(g, f, e, "fire", hot);
  }
}

export function pushedOut(g: Game): void {
  const p = g.player;
  const site = g.area.sites?.find((s) => s.entry && s.power === "pour" && p.x >= s.rect.x && p.x < s.rect.x + s.rect.w && p.y > s.rect.y && p.y <= s.rect.y + s.rect.h);
  const to = site?.entry ?? { x: g.d.pl.safeX, y: g.d.pl.safeY };
  hurtPlayer(g, baseHurt(g), { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  if (!p.alive) return;
  p.x = g.d.pl.safeX = to.x;
  p.y = g.d.pl.safeY = to.y;
  p.vx = p.vy = 0;
  g.emit({ t: "respawn", x: p.x, y: p.y });
}

export function crush(g: Game, f: StuffField, cells: number[]): boolean {
  const at = new Set(cells);
  const list = g.d.state.entities as Entity[];
  const hit: Entity[] = [];
  for (const e of list) {
    if (e.gone || !e.alive || (e.kind !== "player" && e.kind !== "enemy" && e.kind !== "boss" && e.kind !== "npc")) continue;
    if (!cellsOf(g, f, e, (i) => at.has(i))) continue;
    if (e.kind === "player" || e.kind === "npc") return false;
    hit.push(e);
  }
  for (const e of hit) damage(g, e, baseHit(g) * STUFF.crush, { source: f.mine ? g.player.id : 0, element: "none", kb: 0, dirX: 0, dirY: 1, kind: "status", noStatus: true });
  return true;
}

export function someoneIn(g: Game, f: StuffField, cells: readonly number[]): boolean {
  return (g.d.state.entities as Entity[]).some((e) => !e.gone && e.alive && (e.kind === "player" || e.kind === "enemy" || e.kind === "boss" || e.kind === "npc") && cellsOf(g, f, e, (i) => cells.includes(i)));
}

export function footing(g: Game, f: StuffField, e: Entity): { kind: number; i: number } {
  const x = Math.floor(e.x);
  const y = Math.floor(g.side ? e.y - 0.05 : e.y);
  if (x < 0 || y < 0 || x >= f.w || y >= f.h) return { kind: 0, i: -1 };
  const i = y * f.w + x;
  if (!g.side) return { kind: f.kind[i]!, i };
  const under = i + f.w < f.n ? i + f.w : -1;
  if (f.kind[i] === Stuff.Oil && e.grounded) return { kind: Stuff.Oil, i };
  if (under >= 0 && e.grounded && f.kind[under] === Stuff.Ice) return { kind: Stuff.Ice, i: under };
  if (f.kind[i] === Stuff.Water) return { kind: Stuff.Water, i };
  return under >= 0 && e.grounded ? { kind: f.kind[under]!, i: under } : { kind: 0, i };
}

export function slip(g: Game, f: StuffField, e: Entity, before: { vx: number; vy: number }): void {
  const at = footing(g, f, e);
  const oily = at.kind === Stuff.Oil;
  if (oily || at.kind === Stuff.Ice) {
    if (g.d.pl.dashT > 0 || g.d.pl.hurtLock > 0) return;
    const grip = oily ? STUFF.oilGrip : STUFF.iceGrip;
    e.vx = before.vx + (e.vx - before.vx) * grip;
    if (!g.side) e.vy = before.vy + (e.vy - before.vy) * grip;
  } else if (at.kind === Stuff.Water && f.tiles[at.i] !== Tile.Water && f.amount[at.i]! >= 2) {
    const cap = g.moveSpeed * STUFF.wadeSlow;
    if (g.side) e.vx = Math.max(-cap, Math.min(cap, e.vx));
    if (e.burnT > 0) e.burnT = 0;
  }
}

export function trip(g: Game, f: StuffField): void {
  if (!f.pools.list.length) return;
  const now = f.steps * STUFF.step;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || e.gone || !e.alive || !e.active || e.team !== Team.Hostile || e.heavy || (g.side && !e.grounded)) continue;
    if (footing(g, f, e).kind !== Stuff.Oil || Math.abs(e.vx) + Math.abs(e.vy) < 1) continue;
    if ((e.ai.tripT ?? -9) + STUFF.tripEvery + STUFF.tripTime > now && e.ai.tripT <= now) continue;
    e.ai.tripT = now;
    e.stunT = Math.max(e.stunT, STUFF.tripTime);
  }
}
