import { ECONOMY, PROPERTY } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { HitOpts } from "../../combat/damage";
import { respawn } from "../../modes";
import { core, openArea, respawnPoints, worldPoint } from "../core";
import { clearWanted, factionOf, lawFaction, lawMembers, money, stars, takeMoney } from "../crime";
import { isDriving } from "../vehicles";
import { holdEscapes } from "../missions/escape";
import { dropArmor } from "./armor";
import { city, usesCity } from "./data";
import { endJob } from "./jobs";

const scratch: Entity[] = [];

export function bustable(g: Game): boolean {
  if (!g.spec.open?.wanted || !lawFaction(g) || !g.player.alive || g.d.state.mode !== "playing") return false;
  const s = stars(g);
  return s >= 1 && s <= PROPERTY.bustMaxStars && !isDriving(g);
}

export function arrestFirst(g: Game): boolean {
  if (!usesCity(g) || !bustable(g)) return false;
  return g.d.playTime - (city(g).foughtAt ?? -1e9) >= PROPERTY.bustSeconds;
}

export function enforcerAtHand(g: Game): Entity | null {
  const p = g.player;
  const R2 = PROPERTY.bustRange * PROPERTY.bustRange;
  for (const e of lawMembers(g, scratch)) if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= R2) return e;
  return null;
}

export function bustInsteadOfDeath(g: Game, dmg: number, o: HitOpts): number {
  if (dmg < g.player.hp || !bustable(g)) return dmg;
  const src = o.source ? g.get(o.source) : undefined;
  const law = lawFaction(g)?.id;
  const byLaw = !!src && src.kind === "enemy" && factionOf(g, src) === law;
  if (!byLaw && !enforcerAtHand(g)) return dmg;
  city(g).bust = true;
  return Math.max(0, g.player.hp - 1);
}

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
  holdEscapes(g);
  clearWanted(g);
  g.emit({ t: "busted", cost: took });
  core(g).arrested = { cost: took };
  const at = wakePoint(g);
  if (at) g.d.checkpoint = at;
  core(g).dying = true;
  respawn(g);
  d.respawns = core(g).respawns + 1;
}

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
