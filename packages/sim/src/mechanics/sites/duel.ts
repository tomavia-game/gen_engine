import { DUEL_TUNING, Flag, type Site } from "@gen/spec";
import { HIT_VETOES } from "../../combat/damage";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { timeStopped } from "../power/time";
import { siteKey, sitesData } from "./state";

export const DUEL_REACH = 9;
const SHARE = 1 / 3;

export const foesOf = (g: Game, s: Site): Entity[] =>
  (g.d.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && e.ai.duel === siteKey(g.area, s));

export const openedBy = (g: Game, s: Site): void => {
  const p = g.player;
  const d = sitesData(g);
  const near = foesOf(g, s).filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < DUEL_REACH);
  if (!near.length || d.open > 0) return;
  d.open = DUEL_TUNING.open;
  for (const e of near) {
    e.ai.openHp = e.hp - Math.ceil(e.maxHp * SHARE);
    e.telegraphs.length = 0;
    e.stunT = Math.max(e.stunT, DUEL_TUNING.open);
    setFlag(e, Flag.Shielded, false);
  }
};

export function tickDuel(g: Game, s: Site): void {
  const d = sitesData(g);
  if (d.open > 0 && !timeStopped(g)) d.open -= g.dt;
  for (const e of foesOf(g, s)) {
    const shut = d.open <= 0 || (e.ai.openHp !== undefined && e.hp <= e.ai.openHp);
    if (!shut) continue;
    delete e.ai.openHp;
    if (!(e.flags & Flag.Shielded)) e.stunT = 0;
    setFlag(e, Flag.Shielded, true);
  }
  if (d.open < 0) d.open = 0;
}

HIT_VETOES.push((g, target, o) => {
  if (!target.ai.duel || !g.spec.signature) return false;
  if (!(target.flags & Flag.Shielded)) return false;
  if (o.source === g.player.id) g.emit({ t: "blocked", target: target.id, x: target.x, y: g.side ? target.y - target.h / 2 : target.y });
  return true;
});
