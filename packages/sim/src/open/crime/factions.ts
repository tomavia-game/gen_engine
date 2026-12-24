/**
 * Factions and reputation (docs/OPENWORLD.md, "Wanted level and factions").
 *
 * Reputation per faction runs -100..100 from the faction's starting attitude. Whether a
 * member is hostile is decided by its faction kind (FACTION_KIND_IMPLS): the law only
 * while the player is wanted, gangs and guilds by reputation, raiders always, the crew
 * never. A member the player hits is provoked and stays hostile, and so are the members
 * of its faction nearby. Members posted in a special region (a tower, a dungeon) fight unless
 * their faction is friendly (`stronghold`). Members that are not hostile are drawn Flag.Neutral, leave the
 * Hostile team (no contact damage, no aim assist) and wander near their post through the
 * kernel's gate instead of running their archetype.
 */
import { FACTION, Flag, type Faction } from "@gen/spec";
import { setAnim, setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { clearTells, steer, wander } from "../../ai/helpers";
import { crime, startRep } from "./data";
import { sees } from "./wanted";
import { heldFoe } from "../missions/post";

export type Attitude = "hostile" | "neutral" | "friendly";

/** What a faction kind means for its members (FACTION_KIND_IMPLS). */
export interface FactionKindImpl {
  /** Are the members hostile to the player, given reputation and the wanted level? */
  hostile(rep: number, stars: number): boolean;
  /** Hitting a member is a crime the law cares about (bystander factions), not self-defence. */
  crime: "law" | "assault" | "";
}

export const attitudeOf = (rep: number): Attitude =>
  rep < FACTION.hostileBelow ? "hostile" : rep > FACTION.friendlyAbove ? "friendly" : "neutral";

export const FACTION_KINDS_IMPL: Record<string, FactionKindImpl> = {
  law: { hostile: (_rep, stars) => stars > 0, crime: "law" },
  gang: { hostile: (rep) => attitudeOf(rep) === "hostile", crime: "assault" },
  crew: { hostile: () => false, crime: "assault" },
  raiders: { hostile: () => true, crime: "" },
  guild: { hostile: (rep) => attitudeOf(rep) === "hostile", crime: "assault" },
};

export function faction(g: Game, id: string): Faction | undefined {
  return id ? g.spec.factions?.find((f) => f.id === id) : undefined;
}

/** The law faction of the wanted system, if the game has one. */
export function lawFaction(g: Game): Faction | undefined {
  return faction(g, g.spec.open?.wanted.faction ?? "");
}

/** Faction id of an enemy: set on the entity (spawn prop or a system), else its spec entry. */
export function factionOf(g: Game, e: Entity): string {
  if (e.ai.owFac === undefined) e.ai.owFac = g.spec.enemies.find((x) => x.id === e.ref)?.faction ?? "";
  return e.ai.owFac as string;
}

export function repOf(g: Game, id: string): number {
  const c = crime(g);
  if (c.rep[id] === undefined) {
    const f = faction(g, id);
    if (!f) return 0;
    c.rep[id] = startRep(f);
  }
  return c.rep[id]!;
}

/** Is faction `id` hostile to the player right now (ignoring individually provoked members)? */
export function factionHostile(g: Game, id: string): boolean {
  const f = faction(g, id);
  if (!f) return true;
  const impl = FACTION_KINDS_IMPL[f.kind] ?? FACTION_KINDS_IMPL.gang!;
  return impl.hostile(repOf(g, id), crime(g).stars);
}

/**
 * A special region (the boss's tower, a dungeon, an arena: an area of its own, not a district and not a
 * building of one) is the stronghold of whoever is posted there: they fight, whatever their faction makes
 * of the player outside. A tower of the law's officers would otherwise stand idle until the player hurt
 * one, and go idle again each time the wanted level ran out, while a stage asks the player to clear them.
 * A faction friendly to the player keeps the peace, and the crew never fights.
 */
export function stronghold(g: Game, id: string): boolean {
  const a = g.area;
  if (!a || a.open) return false;
  const f = faction(g, id);
  if (!f || f.kind === "crew") return false;
  if ((g.spec.regions.find((r) => r.id === a.regionId)?.layout ?? "top_open") === "top_open") return false;
  return f.kind === "law" || attitudeOf(repOf(g, id)) !== "friendly";
}

/** Change reputation by points; emits `rep` and keeps -100..100. */
export function changeRep(g: Game, id: string, points: number): void {
  const f = faction(g, id);
  if (!f || points === 0) return;
  const c = crime(g);
  const before = repOf(g, id);
  const after = Math.max(-100, Math.min(100, Math.round(before + points)));
  if (after === before) return;
  c.rep[id] = after;
  g.emit({ t: "rep", faction: id, value: after, attitude: attitudeOf(after) });
  g.signal("rep_reached", id, after);
}

/** Change reputation by tiers -3..3 (FACTION.repTier): add_rep and mission rewards. */
export function addRep(g: Game, id: string, tiers: number): void {
  const n = Math.max(-3, Math.min(3, Math.round(tiers)));
  if (!n) return;
  changeRep(g, id, Math.sign(n) * FACTION.repTier[Math.abs(n) - 1]!);
}

/** Set reputation directly (injection). */
export function setRep(g: Game, id: string, value: number): void {
  if (!faction(g, id)) return;
  crime(g).rep[id] = Math.max(-100, Math.min(100, Math.round(value)));
}

/** Provoke a member and the members of its faction within FACTION.alertRadius of it. */
export function provoke(g: Game, e: Entity): void {
  const fac = factionOf(g, e);
  e.ai.owProv = true;
  classify(g, e);
  if (!fac) return;
  const R2 = FACTION.alertRadius * FACTION.alertRadius;
  for (const o of g.d.state.entities as Entity[]) {
    if (o.kind !== "enemy" || !o.alive || o === e) continue;
    if (factionOf(g, o) !== fac || (o.x - e.x) ** 2 + (o.y - e.y) ** 2 > R2) continue;
    o.ai.owProv = true;
    classify(g, o);
  }
}

/**
 * Set team and flags of a faction member for this tick. Members without a faction are
 * left alone (they are hostile as in every other game).
 */
export function classify(g: Game, e: Entity): void {
  const fac = factionOf(g, e);
  if (!fac) return;
  // The law forgives with the wanted level; anyone else remembers being hit. Foes a mission stage spawned
  // (spawn_enemy: the brawlers sent to the bar) come to fight whatever their faction thinks of the player:
  // neutral, they would stand about with no outline while the stage asks the player to defeat them.
  const law = g.spec.open?.wanted.faction;
  // The law's own members included: a defeat stage that sends corrupt officers asks the player to fight them.
  // Others a stage spawns (guards a stealth stage posts, a chase car's crew) keep their faction's attitude.
  const hostile = !!e.ai.owFoe || (fac !== law && !!e.ai.owProv) || factionHostile(g, fac) || stronghold(g, fac);
  if (hostile === !e.ai.owNeu) return;
  e.ai.owNeu = !hostile;
  e.team = hostile ? Team.Hostile : Team.Neutral;
  setFlag(e, Flag.Hostile, hostile);
  setFlag(e, Flag.Neutral, !hostile);
  if (!hostile) {
    clearTells(e);
    e.ai.st = "idle";
    e.ai.stT = 0;
  }
}

/** Keep a member near where it was first seen. */
function post(e: Entity): { x: number; y: number } {
  if (e.ai.owHx === undefined) {
    e.ai.owHx = e.x;
    e.ai.owHy = e.y;
  }
  return { x: e.ai.owHx as number, y: e.ai.owHy as number };
}

/**
 * Whether law pursuers who see the player walk up to arrest them instead of attacking (the city
 * system registers its rule: on foot, at the low stars that arrest, not fighting back). Without
 * an arrest to make, the law fights.
 */
let arrestFirstRule: ((g: Game) => boolean) | null = null;
export function registerArrestFirst(fn: ((g: Game) => boolean) | null): void {
  arrestFirstRule = fn;
}

/** An arresting officer stops this close to the player (inside PROPERTY.bustRange). */
const ARREST_STOP = 1.4;

/** Members stray at most this far from their post while neutral, and walk at this share of their speed. */
const POST_RANGE = 6;
const CALM_SPEED = 0.45;
/** A searching pursuer stops this close to the search centre and looks around. */
const SEARCH_ARRIVE = 3;

/**
 * The kernel gate (ai/kernel.ts): neutral members wander near their post; pursuers that
 * cannot see the player walk to where they were last seen and look around there.
 */
export function enemyGate(g: Game, e: Entity): boolean {
  if (e.ai.owHeld) return heldFoe(g, e);
  if (!factionOf(g, e)) return false;
  if (e.ai.owNeu) {
    const home = post(e);
    if ((e.x - home.x) ** 2 + (e.y - home.y) ** 2 > POST_RANGE * POST_RANGE) steer(e, g, home.x, home.y, e.ai.speed * CALM_SPEED);
    else wander(e, g, e.ai.speed * CALM_SPEED);
    if (e.telegraphs.length) clearTells(e);
    return true;
  }
  if (e.ai.owPur && !e.telegraphs.length) {
    const c = crime(g);
    if (c.stars <= 0) return false;
    const p = g.player;
    if (sees(g, e, p.x, p.y)) {
      // Low stars and a player who is not fighting: walk up and make the arrest, no shots.
      if (!arrestFirstRule?.(g) || factionOf(g, e) !== g.spec.open?.wanted.faction) return false;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > ARREST_STOP * ARREST_STOP) {
        steer(e, g, p.x, p.y, e.ai.speed);
        setAnim(e, "move");
      } else {
        e.vx = 0;
        e.vy = 0;
        setAnim(e, "idle");
      }
      return true;
    }
    if ((e.x - c.lastX) ** 2 + (e.y - c.lastY) ** 2 > SEARCH_ARRIVE * SEARCH_ARRIVE) {
      steer(e, g, c.lastX, c.lastY, e.ai.speed);
      setAnim(e, "move");
    } else wander(e, g, e.ai.speed * 0.6);
    return true;
  }
  return false;
}
