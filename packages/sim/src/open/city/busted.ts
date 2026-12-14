/**
 * Busted (docs/FLESHOUT.md C1). At 1 to PROPERTY.bustMaxStars stars the law arrests a
 * player on foot instead of killing them:
 *
 * - a hit that would drop the player, dealt by an enforcer or with one within
 *   PROPERTY.bustRange, leaves them at 1 health and arrests them;
 * - an enforcer standing within PROPERTY.bustRange of a player on foot who has not
 *   attacked for PROPERTY.bustSeconds arrests them (they gave up).
 *
 * The arrest runs at the start of the next step: it costs PROPERTY.bustedShare of what a
 * death would (ECONOMY.deathCost), guns and items stay, worn armour goes, the running job
 * fails, a running mission about the law fails its stage (missions/arrest.ts), the wanted level clears and the player wakes at the nearest station or respawn
 * point with the core's respawn grace (it goes through the core's own respawn). Above
 * bustMaxStars, or in a vehicle, nothing changes: the law fights as before.
 *
 * Arrest first: while an arrest is possible and the player has not attacked anyone for
 * PROPERTY.bustSeconds, law pursuers who see the player hold their fire and walk up to make
 * the arrest (crime/factions.ts asks `arrestFirst`). The first attack ends that: they fight.
 */
import { ECONOMY, PROPERTY } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { HitOpts } from "../../combat/damage";
import { respawn } from "../../modes";
import { core, openArea, respawnPoints, worldPoint } from "../core";
import { clearWanted, factionOf, lawFaction, lawMembers, money, stars, takeMoney, currency } from "../crime";
import { isDriving } from "../vehicles";
import { failOnArrest, holdOnArrest } from "../missions/arrest";
import { dropArmor } from "./armor";
import { city, usesCity } from "./data";
import { endJob } from "./jobs";

const scratch: Entity[] = [];

/** Can the law arrest the player now (wanted level, on foot, an open world with a law faction)? */
export function bustable(g: Game): boolean {
  if (!g.spec.open?.wanted || !lawFaction(g) || !g.player.alive || g.d.state.mode !== "playing") return false;
  const s = stars(g);
  return s >= 1 && s <= PROPERTY.bustMaxStars && !isDriving(g);
}

/** Should the law walk up to arrest the player rather than attack (on foot, 1 to bustMaxStars, not fighting)? */
export function arrestFirst(g: Game): boolean {
  if (!usesCity(g) || !bustable(g)) return false;
  return g.d.playTime - (city(g).foughtAt ?? -1e9) >= PROPERTY.bustSeconds;
}

/** The nearest enforcer within bustRange, or null. */
export function enforcerAtHand(g: Game): Entity | null {
  const p = g.player;
  const R2 = PROPERTY.bustRange * PROPERTY.bustRange;
  for (const e of lawMembers(g, scratch)) if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= R2) return e;
  return null;
}

/** Damage hook part: a hit that would drop a bustable player becomes an arrest. */
export function bustInsteadOfDeath(g: Game, dmg: number, o: HitOpts): number {
  if (dmg < g.player.hp || !bustable(g)) return dmg;
  const src = o.source ? g.get(o.source) : undefined;
  const law = lawFaction(g)?.id;
  const byLaw = !!src && src.kind === "enemy" && factionOf(g, src) === law;
  if (!byLaw && !enforcerAtHand(g)) return dmg;
  city(g).bust = true;
  return Math.max(0, g.player.hp - 1);
}

/** World hook part: an enforcer at a player who stopped fighting makes the arrest. */
export function watchSurrender(g: Game, attacked: boolean): void {
  const d = city(g);
  if (attacked) d.foughtAt = g.d.playTime;
  if (!bustable(g) || attacked || !enforcerAtHand(g)) {
    d.surrender = 0;
    return;
  }
  d.surrender += g.dt;
  if (d.surrender >= PROPERTY.bustSeconds) d.bust = true;
}

/** Carry out a pending arrest (modes hook, before the core's step). */
export function carryOutBust(g: Game): void {
  const d = city(g);
  if (!d.bust) return;
  d.bust = false;
  d.surrender = 0;
  if (!g.player.alive || g.d.state.mode !== "playing") return;
  const pct = ECONOMY.deathCost[Math.max(0, Math.min(5, g.spec.open?.deathCost ?? 0))] ?? 0;
  const cost = Math.floor(((money(g) * pct) / 100) * PROPERTY.bustedShare);
  const took = cost > 0 ? takeMoney(g, cost) : 0;
  dropArmor(g);
  if (d.run) endJob(g, "failed", "you were arrested.");
  // Clearing the stars re-reads quest progress at once: an escape stage must not pass on it.
  holdOnArrest(g);
  clearWanted(g);
  g.emit({ t: "busted", cost: took });
  const cur = g.spec.items.find((i) => i.id === currency(g))?.name ?? "money";
  g.emit({ t: "toast", text: took > 0 ? `Busted. You paid ${took} ${cur.toLowerCase()} and kept your gear.` : "Busted. You kept your gear." });
  const at = wakePoint(g);
  if (at) g.d.checkpoint = at;
  // Through the core's respawn: its next tick counts it (grace, missions fail timed stages).
  core(g).dying = true;
  respawn(g);
  d.respawns = core(g).respawns + 1;
  // A mission about the law fails its stage here, after the respawn (which sets the mode back to playing).
  failOnArrest(g);
}

/** The nearest police station's door, or the nearest respawn point. */
function wakePoint(g: Game): { area: string; x: number; y: number } | null {
  const a = openArea(g);
  const here = worldPoint(g, g.area.id, g.player.x, g.player.y);
  if (!a || !here) return null;
  const options: { area: string; x: number; y: number }[] = [];
  for (const poi of a.open!.pois) if (poi.kind === "station") options.push({ area: a.id, ...(poi.door ?? { x: poi.x, y: poi.y }) });
  options.push(...respawnPoints(g));
  let best: { area: string; x: number; y: number } | null = null;
  let bd = Infinity;
  for (const r of options) {
    const w = worldPoint(g, r.area, r.x, r.y);
    if (!w) continue;
    const dd = (w.x - here.x) ** 2 + (w.y - here.y) ** 2;
    if (dd < bd) (bd = dd), (best = { area: r.area, x: r.x, y: r.y });
  }
  return best;
}
