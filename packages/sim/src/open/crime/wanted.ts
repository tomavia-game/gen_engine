/**
 * The wanted level (docs/OPENWORLD.md, "Wanted level and factions").
 *
 * A crime adds heat WANTED.heat[crime] * WANTED.heatMul[heat tier] when a law member
 * sees it (within WANTED.sight, line of sight), or WANTED.reportDelay seconds later when
 * a pedestrian within WANTED.witnessRadius saw it and still sees the player (a car theft
 * is reported whatever the witness sees by then: they saw the car go, and nobody can
 * drive out of sight before WANTED.reportDelay). A theft of a vehicle the law already
 * watches (`reportKnownCrime`, a mission's marked steal target) is known at once. One star
 * per 1.0 heat, up to open.wanted.max, but the level rises at most one star per crime and
 * per WANTED.riseGap seconds: heat beyond the next star waits and raises it one more star
 * per riseGap only while the law sees the player (a jump from two stars to five in one
 * second, with no chance to see three and four, was the bug this prevents). While a law member sees the player the search
 * centre follows them and the escape timer resets; out of sight and outside the search
 * circle (WANTED.searchRadius[stars] around where they were last seen) it counts to
 * WANTED.escape[stars] and drops one star. Heat below one star cools by WANTED.cool per
 * second. No heat for WANTED.respawnGrace after a respawn; a respawn clears everything.
 *
 * Everything the player can learn from: the `crime` event names the crime, the wanted
 * view says whether they are searching, where the circle is and how full the escape is.
 */
import { CRIMES, WANTED, type WantedView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { MASK } from "../../world/grid";
import { core } from "../core";
import { crime, type CrimeData } from "./data";
import { factionOf, lawFaction } from "./factions";

/** Crime kinds the law reacts to: the vocabulary's CRIMES plus "law" (attacking the law itself). */
export type CrimeKind = (typeof CRIMES)[number] | "law";

export function maxStars(g: Game): number {
  return Math.max(1, Math.min(5, g.spec.open?.wanted.max ?? 5));
}

/** Does the game have a wanted system at all? */
export function hasWanted(g: Game): boolean {
  return !!g.spec.open && !!lawFaction(g);
}

export function stars(g: Game): number {
  return hasWanted(g) ? crime(g).stars : 0;
}

const heatMul = (g: Game) => WANTED.heatMul[Math.max(1, Math.min(5, g.spec.open?.wanted.heat ?? 3)) - 1]!;

/** Seconds since the last respawn are inside the no-heat grace. */
export function inGrace(g: Game): boolean {
  const c = core(g);
  return c.dying || g.d.playTime - c.respawnAt < WANTED.respawnGrace;
}

/** Live law members (pursuers, patrols, streamed ones). */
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

/** Can this entity see the point (x, y): within WANTED.sight and a clear line? */
export function sees(g: Game, e: Entity, x: number, y: number, range: number = WANTED.sight): boolean {
  if ((e.x - x) ** 2 + (e.y - y) ** 2 > range * range) return false;
  return g.grid.los(e.x, e.y, x, y, MASK.projectile);
}

/** Pursuit vehicles that still carry a crew are eyes of the law too. */
const crewedPursuer = (e: Entity) => e.kind === "vehicle" && e.alive && !e.gone && !!e.ai.owPur && !!(e.ai.crew as string[] | undefined)?.length;

/** Does any live law member (or crewed pursuit car) see the player right now? */
export function lawSeesPlayer(g: Game): boolean {
  const p = g.player;
  if (!p.alive || !g.area.open) return false;
  for (const e of lawMembers(g, scratch)) if (sees(g, e, p.x, p.y)) return true;
  for (const e of g.d.state.entities as Entity[]) if (crewedPursuer(e) && sees(g, e, p.x, p.y)) return true;
  return false;
}

/** Set the level directly (actions, injection, garage, respawn). Emits `wanted` and the trigger on change. */
export function setStars(g: Game, n: number, frac = 0): void {
  const c = crime(g);
  const to = Math.max(0, Math.min(maxStars(g), Math.round(n)));
  const from = c.stars;
  c.heat = to + (to > 0 ? Math.max(0, Math.min(0.99, frac)) : 0);
  if (to === from) return;
  c.stars = to;
  c.escapeT = 0;
  if (to > from) {
    // A rise always comes from what the law saw or was told: the search starts where the player is.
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

/** Add stars (negative removes them); scripted chases never exceed open.wanted.max. */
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

/**
 * Raise the level by one star when the heat has reached the next one and the last rise was at least
 * WANTED.riseGap ago. The heat beyond stays (it is what the law already knows) for the next rise.
 */
function riseOne(g: Game, c: CrimeData): void {
  if (Math.min(maxStars(g), Math.floor(c.heat)) <= c.stars) return;
  if (c.stars > 0 && g.d.playTime - c.riseAt < WANTED.riseGap) return;
  const heat = c.heat;
  setStars(g, c.stars + 1);
  c.heat = Math.max(c.heat, heat);
}

/** Heat from a crime the law knows about now. */
function addHeat(g: Game, kind: CrimeKind, x: number, y: number): void {
  const c = crime(g);
  const add = (WANTED.heat[kind] ?? 0) * heatMul(g);
  if (add <= 0) return;
  const cap = maxStars(g) + 0.99;
  c.heat = Math.min(cap, c.heat + add);
  g.emit({ t: "crime", crime: kind, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
  g.signal("crime", kind, 0);
  riseOne(g, c);
  // Seen in the act: the search centre is here, the escape starts over.
  c.lastX = g.player.x;
  c.lastY = g.player.y;
  c.escapeT = 0;
}

/**
 * A crime happened at (x, y). The law reacts at once when a member sees it; pedestrians
 * who saw it report after WANTED.reportDelay. Other systems call this for crimes the
 * crime system cannot see itself (S2: theft of a car, running people over).
 */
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

/**
 * A crime the law knows about without a witness (a mission's steal target the law watches):
 * heat at once, and at least `minStars` stars whatever the heat tier. Respects the respawn
 * grace and the mode like every report.
 */
export function reportKnownCrime(g: Game, kind: CrimeKind, x: number, y: number, minStars = 0): boolean {
  if (!hasWanted(g) || inGrace(g) || g.d.state.mode !== "playing") return false;
  addHeat(g, kind, x, y);
  const c = crime(g);
  if (c.stars < minStars) setStars(g, minStars, c.heat - minStars);
  return true;
}

/** Crimes a witness reports even when the player is out of their sight by then: a stolen car is described, not watched. */
const REPORTED_UNSEEN: ReadonlySet<string> = new Set(["theft"]);

/** Pedestrian reports: a witness who is still alive and still sees the player when the delay ends tells the law (thefts: alive is enough). */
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

/** Per tick while playing: witnesses, line of sight, the search circle, the escape timer, cooling heat. */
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
    // Heat the law already has, beyond this star: the next star, a riseGap after the last.
    riseOne(g, c);
    return;
  }
  // Inside an interior the pursuers wait outside: the escape counts as if outside the circle.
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
