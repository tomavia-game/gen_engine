import { CRIMES, WANTED, type WantedView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { MASK } from "../../world/grid";
import { core } from "../core";
import { crime, type CrimeData } from "./data";
import { factionOf, lawFaction } from "./factions";

export type CrimeKind = (typeof CRIMES)[number] | "law";

export function maxStars(g: Game): number {
  return Math.max(1, Math.min(5, g.spec.open?.wanted.max ?? 5));
}

export function hasWanted(g: Game): boolean {
  return !!g.spec.open && !!lawFaction(g);
}

export function stars(g: Game): number {
  return hasWanted(g) ? crime(g).stars : 0;
}

const heatMul = (g: Game) => WANTED.heatMul[Math.max(1, Math.min(5, g.spec.open?.wanted.heat ?? 3)) - 1]!;

export function inGrace(g: Game): boolean {
  const c = core(g);
  return c.dying || g.d.playTime - c.respawnAt < WANTED.respawnGrace;
}

export function lawMembers(g: Game, out: Entity[] = []): Entity[] {
  out.length = 0;
  const law = lawFaction(g)?.id;
  if (!law) return out;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind === "enemy" && e.alive && !e.gone && factionOf(g, e) === law) out.push(e);
  }
  return out;
}

const scratch: Entity[] = [];

export function sees(g: Game, e: Entity, x: number, y: number, range: number = WANTED.sight): boolean {
  if ((e.x - x) ** 2 + (e.y - y) ** 2 > range * range) return false;
  return g.grid.los(e.x, e.y, x, y, MASK.projectile);
}

const crewedPursuer = (e: Entity) => e.kind === "vehicle" && e.alive && !e.gone && !!e.ai.owPur && !!(e.ai.crew as string[] | undefined)?.length;

export function lawSeesPlayer(g: Game): boolean {
  const p = g.player;
  if (!p.alive || !g.area.open) return false;
  for (const e of lawMembers(g, scratch)) if (sees(g, e, p.x, p.y)) return true;
  for (const e of g.d.state.entities as Entity[]) if (crewedPursuer(e) && sees(g, e, p.x, p.y)) return true;
  return false;
}

export function setStars(g: Game, n: number, frac = 0): void {
  const c = crime(g);
  const to = Math.max(0, Math.min(maxStars(g), Math.round(n)));
  const from = c.stars;
  c.heat = to + (to > 0 ? Math.max(0, Math.min(0.99, frac)) : 0);
  if (to === from) return;
  c.stars = to;
  c.escapeT = 0;
  if (to > from) {
    c.lastX = g.player.x;
    c.lastY = g.player.y;
    c.riseAt = g.d.playTime;
  }
  if (to === 0) {
    c.seen = false;
    c.witnesses.length = 0;
  }
  g.emit({ t: "wanted", level: to, from });
  g.signal("wanted_changed", "", to);
}

export function addWanted(g: Game, n: number): void {
  if (!hasWanted(g)) return;
  const c = crime(g);
  setStars(g, c.stars + n, n > 0 ? 0 : c.heat - c.stars);
  if (n > 0) {
    c.lastX = g.player.x;
    c.lastY = g.player.y;
  }
}

export function clearWanted(g: Game): void {
  if (!hasWanted(g)) return;
  const c = crime(g);
  c.heat = 0;
  c.witnesses.length = 0;
  setStars(g, 0);
}

function riseOne(g: Game, c: CrimeData): void {
  if (Math.min(maxStars(g), Math.floor(c.heat)) <= c.stars) return;
  if (c.stars > 0 && g.d.playTime - c.riseAt < WANTED.riseGap) return;
  const heat = c.heat;
  setStars(g, c.stars + 1);
  c.heat = Math.max(c.heat, heat);
}

function addHeat(g: Game, kind: CrimeKind, x: number, y: number): void {
  const c = crime(g);
  const add = (WANTED.heat[kind] ?? 0) * heatMul(g);
  if (add <= 0) return;
  const cap = maxStars(g) + 0.99;
  c.heat = Math.min(cap, c.heat + add);
  g.emit({ t: "crime", crime: kind, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
  g.signal("crime", kind, 0);
  riseOne(g, c);
  c.lastX = g.player.x;
  c.lastY = g.player.y;
  c.escapeT = 0;
}

export function reportCrime(g: Game, kind: CrimeKind, x: number, y: number): void {
  if (!hasWanted(g) || inGrace(g) || g.d.state.mode !== "playing") return;
  const p = g.player;
  for (const e of lawMembers(g, scratch)) {
    if (sees(g, e, x, y) || sees(g, e, p.x, p.y)) {
      addHeat(g, kind, x, y);
      return;
    }
  }
  for (const e of g.d.state.entities as Entity[]) {
    if (crewedPursuer(e) && (sees(g, e, x, y) || sees(g, e, p.x, p.y))) {
      addHeat(g, kind, x, y);
      return;
    }
  }
  const c = crime(g);
  const R = WANTED.witnessRadius;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "ped" || !e.alive || e.gone) continue;
    if (!sees(g, e, x, y, R) || c.witnesses.some((w) => w.id === e.id)) continue;
    c.witnesses.push({ id: e.id, crime: kind, t: WANTED.reportDelay });
  }
}

export function reportKnownCrime(g: Game, kind: CrimeKind, x: number, y: number, minStars = 0): boolean {
  if (!hasWanted(g) || inGrace(g) || g.d.state.mode !== "playing") return false;
  addHeat(g, kind, x, y);
  const c = crime(g);
  if (c.stars < minStars) setStars(g, minStars, c.heat - minStars);
  return true;
}

const REPORTED_UNSEEN: ReadonlySet<string> = new Set(["theft"]);

function tickWitnesses(g: Game, c: CrimeData): void {
  if (!c.witnesses.length) return;
  const p = g.player;
  for (let i = c.witnesses.length - 1; i >= 0; i--) {
    const w = c.witnesses[i]!;
    w.t -= g.dt;
    if (w.t > 0) continue;
    c.witnesses.splice(i, 1);
    const e = g.get(w.id);
    if (!e || !e.alive || e.gone || inGrace(g)) continue;
    if (REPORTED_UNSEEN.has(w.crime) || sees(g, e, p.x, p.y, WANTED.witnessRadius)) addHeat(g, w.crime as CrimeKind, p.x, p.y);
  }
}

export function tickWanted(g: Game): void {
  if (!hasWanted(g)) return;
  const c = crime(g);
  const dt = g.dt;
  tickWitnesses(g, c);
  if (c.stars <= 0) {
    c.seen = false;
    c.escapeT = 0;
    if (c.heat > 0) c.heat = Math.max(0, c.heat - WANTED.cool * dt);
    return;
  }
  const p = g.player;
  c.seen = lawSeesPlayer(g);
  if (c.seen) {
    c.lastX = p.x;
    c.lastY = p.y;
    c.escapeT = 0;
    riseOne(g, c);
    return;
  }
  const r = WANTED.searchRadius[c.stars]!;
  const outside = !g.area.open || (p.x - c.lastX) ** 2 + (p.y - c.lastY) ** 2 > r * r;
  if (!outside) return;
  c.escapeT += dt;
  if (c.escapeT >= WANTED.escape[c.stars]!) setStars(g, c.stars - 1);
}

export function wantedView(g: Game): WantedView | null {
  if (!hasWanted(g)) return null;
  const c = crime(g);
  const max = maxStars(g);
  const searching = c.stars > 0 && !c.seen;
  const need = WANTED.escape[c.stars] ?? 0;
  return {
    level: c.stars,
    max,
    heat: c.stars >= max ? 0 : Math.round(Math.max(0, Math.min(1, c.heat - c.stars)) * 1000) / 1000,
    searching,
    escape: searching && need > 0 ? Math.round(Math.min(1, c.escapeT / need) * 1000) / 1000 : 0,
    search: c.stars > 0 && g.area.open ? { x: Math.round(c.lastX * 100) / 100, y: Math.round(c.lastY * 100) / 100, r: WANTED.searchRadius[c.stars]! } : null,
  };
}
