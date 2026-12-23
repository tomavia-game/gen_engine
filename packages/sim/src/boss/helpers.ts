import { FAIR, SIDE, SIM_BOSS_BODY, type Boss, type BossAttack } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import type { Game } from "../game";
import { bal, bossDamage, bossTell } from "../stats";
import { regionDifficulty, spawnEnemy } from "../spawn";
import { startTell } from "../ai/helpers";
import type { Telegraph } from "@gen/spec";

export const bodyRule = (g: Game): boolean => (g.spec.meta.sim ?? 1) >= SIM_BOSS_BODY;

export function bossDef(g: Game, b: Entity): Boss {
  return g.spec.bosses.find((x) => x.id === b.ref)!;
}

export function atkDamage(g: Game, b: Entity, atk: BossAttack): number {
  return bossDamage(g.spec, bossDef(g, b), atk.power, regionDifficulty(g), g.balance);
}

export function atkTell(b: Entity, atk: BossAttack, mul = 1): number {
  return Math.max(FAIR.minTell, bossTell(atk.speed) * mul * (b.boss!.enraged ? 0.85 : 1));
}

export function bossTellStart(g: Game, b: Entity, atk: BossAttack, shape: Telegraph["shape"], x: number, y: number, r: number, w: number, dir: number, mul = 1): Tell {
  return startTell(b, g, atk.pattern, shape, x, y, r, w, dir, atkTell(b, atk, mul));
}

export function minionCount(g: Game, b: Entity): number {
  const list = b.boss!.minions as number[];
  for (let i = list.length - 1; i >= 0; i--) if (!g.get(list[i]!)) list.splice(i, 1);
  return list.length;
}

export function spawnMinion(g: Game, b: Entity, ref: string, x: number, y: number): Entity | null {
  if (minionCount(g, b) >= FAIR.maxMinions) return null;
  const m = spawnEnemy(g, ref, x, y, true);
  if (m) {
    m.dmg = Math.max(1, Math.round(m.dmg * bal(g.balance, "boss", b.ref, "damage")));
    const mk = bal(g.balance, "boss", b.ref, "minions");
    if (mk !== 1) {
      m.hp = m.maxHp = Math.max(1, Math.round(m.maxHp * mk));
      m.dmg = Math.max(1, Math.round(m.dmg * mk));
      if (typeof m.ai.contact === "number" && m.ai.contact > 0) m.ai.contact = Math.max(1, Math.round(m.ai.contact * mk));
    }
    b.boss!.minions.push(m.id);
    m.ai.boss = b.id;
  }
  return m;
}

export const bossSpeed = (b: Entity) => (b.ai.speed as number) * (b.boss!.enraged ? 1.3 : 1);

export function bodyBand(h: number, jumpHeight: number): number {
  if (h * 0.9 <= FAIR.sideBodyTall * jumpHeight) return Infinity;
  return Math.min(h, FAIR.sideBodyClear * jumpHeight);
}

export function bodyHalfWidth(w: number, band: number, jumpHeight: number, runSpeed: number, playerW: number): number {
  const above = Math.sqrt(Math.max(0, 1 - band / jumpHeight));
  const air = SIDE.jumpApexTime * above * (1 + 1 / Math.sqrt(SIDE.fallGravityMul));
  const half = (runSpeed * air * FAIR.sideBodyCross) / 2 - playerW * 0.4;
  return half < w * 0.4 ? Math.max(0, half) : Infinity;
}

export function harmBand(g: Game, b: Entity): number {
  if (!g.side || b.kind !== "boss" || !b.gravity) return Infinity;
  return bodyBand(b.h, g.env.jumpHeight);
}

export function harmHalfWidth(g: Game, b: Entity): number {
  const band = harmBand(g, b);
  if (band === Infinity) return Infinity;
  return bodyHalfWidth(b.w, band, g.env.jumpHeight, g.env.runSpeed, g.player.w);
}

export function chargeBand(g: Game, b: Entity, centre: number): { w: number; y: number } {
  if (!g.side) return { w: b.w, y: centre };
  const band = harmBand(g, b);
  return band < b.h * 0.9 ? { w: band, y: b.y - band / 2 } : { w: b.h * 0.9, y: centre };
}

export const restContact = (g: Game, b: Entity): number => (bodyRule(g) ? 0 : b.boss!.contact);

export function bodyStrike(g: Game, b: Entity, atk: BossAttack): void {
  b.dmg = atkDamage(g, b, atk);
}

export interface DashLine {
  x: number;
  y: number;
  r: number;
  w: number;
}

const bodyReach = (b: Entity, c: number, s: number) => (b.w / 2) * Math.abs(c) + (b.h / 2) * Math.abs(s);

export function dashLine(g: Game, b: Entity, dir: number, cy: number, travel: number, oldR: number, oldW: number): DashLine {
  const band = chargeBand(g, b, cy);
  if (!bodyRule(g)) return { x: b.x, y: band.y, r: oldR, w: oldW };
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  const back = bodyReach(b, c, s);
  const across = g.side ? band.w : 2 * ((b.w / 2) * Math.abs(s) + (b.h / 2) * Math.abs(c));
  return { x: b.x - c * back, y: band.y - s * back, r: travel + 2 * back, w: across };
}

export function chargeTravel(g: Game, b: Entity, dir: number, cy: number, run: number): number {
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  const ray = Math.min(c ? b.w / 2 / Math.abs(c) : Infinity, s ? b.h / 2 / Math.abs(s) : Infinity);
  const wall = g.grid.castDist(b.x, cy, dir, run + ray + 0.5, b.mask) + 0.25;
  return Math.max(0, Math.min(run, wall - ray));
}
