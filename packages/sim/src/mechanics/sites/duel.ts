import { DUEL_TUNING, Flag, type Site } from "@gen/spec";
import { HIT_VETOES } from "../../combat/damage";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { powerData, settlePower } from "../power/core";
import { recalledFrom } from "../power/recall";
import { timeStopped } from "../power/time";
import { siteKey, sitesData } from "./state";

export const DUEL_REACH = 9;
const INSIDE = 1.2;

export const foesOf = (g: Game, s: Site): Entity[] =>
  (g.d.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && e.ai.duel === siteKey(g.area, s));

export const openedBy = (g: Game, s: Site): void => {
  const p = g.player;
  const d = sitesData(g);
  const from = recalledFrom(powerData(g)) ?? p;
  const near = foesOf(g, s).filter((e) => Math.hypot(e.x - from.x, e.y - from.y) < DUEL_REACH);
  if (!near.length || d.open > 0 || d.duelRest > 0) return;
  const walk = Math.max(0, Math.min(...near.map((e) => Math.hypot(e.x - p.x, e.y - p.y))) - DUEL_TUNING.arm) / DUEL_TUNING.walk;
  d.open = DUEL_TUNING.open + (from === p ? 0 : walk);
  for (const e of near) {
    e.ai.openHp = e.hp - Math.ceil(e.maxHp / DUEL_TUNING.rounds);
    e.telegraphs.length = 0;
    e.stunT = Math.max(e.stunT, d.open);
    setFlag(e, Flag.Shielded, false);
  }
};

const doorOf = (g: Game, s: Site): Entity | undefined =>
  (g.d.state.entities as Entity[]).find((e) => e.kind === "object" && e.variant === "door" && e.uid.startsWith(`${s.id}:`));

export function openArena(g: Game, s: Site): void {
  const door = doorOf(g, s);
  if (door) door.obj!.forced = "open";
}

function holdArena(g: Game, s: Site): void {
  const r = s.duel!;
  const p = g.player;
  const door = doorOf(g, s);
  const inside = p.x > r.x + INSIDE && p.x < r.x + r.w - INSIDE && p.y > r.y + INSIDE && (g.side || p.y < r.y + r.h - INSIDE);
  if (door && door.obj!.forced === "open" && inside) {
    door.obj!.forced = "close";
    settlePower(g);
  }
  if (door?.obj!.forced !== "close") return;
  for (const e of foesOf(g, s)) {
    const x = Math.max(r.x + e.w / 2, Math.min(r.x + r.w - e.w / 2, e.x));
    const y = g.side ? e.y : Math.max(r.y + e.h / 2, Math.min(r.y + r.h - e.h / 2, e.y));
    if (x !== e.x) e.vx = 0;
    if (y !== e.y) e.vy = 0;
    e.x = x;
    e.y = y;
  }
}

export function tickDuel(g: Game, s: Site): void {
  const d = sitesData(g);
  holdArena(g, s);
  if (d.duelRest > 0) d.duelRest -= g.dt;
  if (d.open > 0 && !timeStopped(g)) d.open -= g.dt;
  for (const e of foesOf(g, s)) {
    const shut = d.open <= 0 || (e.ai.openHp !== undefined && e.hp <= e.ai.openHp);
    if (!shut) continue;
    if (e.ai.openHp !== undefined) {
      delete e.ai.openHp;
      d.open = 0;
      d.duelRest = DUEL_TUNING.rest;
      e.ai.speed = (e.ai.speed ?? 3) * (1 + DUEL_TUNING.faster);
    }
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
