import { POUR, POUR_FOE, POUR_HAND, type SubstanceId } from "@gen/spec";
import { armed, endTell, halt, startTell, tellReady, clearTells } from "../../ai/helpers";
import { Team, type Entity, type Tell } from "../../entity";
import type { Game } from "../../game";
import { handOf, pourAim } from "../stuff/aim";
import { throwSubstance } from "../stuff/pour";
import { hasPower } from "./foes";
import { registerPower } from "./registry";
import type { PowerContext } from "./types";
import { siteAt } from "./where";

function inHand(c: PowerContext): SubstanceId[] {
  const s = c.signature;
  const site = siteAt(c.g);
  if (site?.power === "pour" && site.substance) return site.second ? [site.substance, site.second] : [site.substance];
  const own = c.substance ?? "fire";
  const other = s.power === "pour" && s.second?.power === "pour" && c.d.second ? s.second.substance : undefined;
  return other && other !== own ? [own, other] : [own];
}

const turn = (c: PowerContext, held = inHand(c)): 1 | 2 => (held.length > 1 && c.d.bag.other ? 2 : 1);
const substanceOf = (c: PowerContext): SubstanceId => {
  const held = inHand(c);
  return held[turn(c, held) - 1]!;
};

function settleHand(c: PowerContext): void {
  const { bag } = c.d;
  const at = siteAt(c.g)?.id ?? "";
  bag.idle = ((bag.idle as number) ?? 0) + c.g.dt;
  if (at === (bag.at ?? "") && (bag.idle as number) < POUR_HAND.settles) return;
  bag.at = at;
  bag.other = false;
}

function cast(c: PowerContext, share: number): void {
  const { g } = c;
  const substance = substanceOf(c);
  const dir = pourAim(g, substance);
  const hand = handOf(g);
  if (Math.abs(Math.cos(dir)) > 0.1) g.player.facing = Math.cos(dir) > 0 ? 1 : -1;
  throwSubstance(g, { owner: g.player.id, team: Team.Player, x: hand.x, y: hand.y, dir, substance, strength: c.strength, share });
}

function lend(g: Game): void {
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || e.ai.pourWait !== undefined) continue;
    e.ai.pourWait = POUR_FOE.every * (0.4 + ((e.id * 7) % 10) / 12);
  }
}

function windUp(g: Game, e: Entity): boolean {
  const tg = e.telegraphs[0] as Tell | undefined;
  if (!e.alive || e.stunT > 0 || e.staggerT > 0 || !tg) {
    e.ai.pouring = false;
    clearTells(e);
    return false;
  }
  halt(e, g);
  if (!tellReady(tg)) {
    e.t += g.dt;
    e.animT++;
    e.hurtT++;
    tg.el += g.dt;
    tg.t = Math.min(1, tg.el / tg.dur);
    return true;
  }
  endTell(e, tg);
  e.ai.pouring = false;
  e.ai.pourWait = POUR_FOE.every;
  if (armed(e, "throw"))
    throwSubstance(g, {
      owner: e.id, team: Team.Hostile, x: tg.x, y: tg.y, dir: tg.dir, substance: e.ai.pourWhat as SubstanceId, strength: 2,
      speed: Math.min(POUR[e.ai.pourWhat as SubstanceId].speed, e.shotSpeed), dmg: e.dmg * POUR_FOE.damage,
    });
  return false;
}

function foeThrows(g: Game, e: Entity, substance: SubstanceId): boolean {
  if (e.ai.pouring) return windUp(g, e);
  if (!e.alive || e.spawnT > 0 || e.stunT > 0) return false;
  e.ai.pourWait -= g.dt;
  if (e.ai.pourWait > 0 || !e.ai.see || e.telegraphs.length || e.armedT > 0) return false;
  if (e.ai.pdist > POUR_FOE.far || e.ai.pdist < POUR_FOE.near || (g.side && e.gravity && !e.grounded)) return false;
  const y = g.side ? e.y - e.h * 0.6 : e.y;
  const p = g.player;
  const dir = Math.atan2((g.side ? p.y - p.h / 2 : p.y) - y, p.x - e.x);
  startTell(e, g, "pour", "line", e.x, y, Math.min(POUR[substance].range, POUR_FOE.far), 0.5, dir, POUR_FOE.tell);
  e.ai.pouring = true;
  e.ai.pourWhat = substance;
  return true;
}

registerPower({
  id: "pour",
  mode: "pulse",
  on(c) {
    const hold = c.signature.use === "hold";
    cast(c, hold ? POUR_HAND.streamShare : 1);
    c.d.bag.next = POUR_HAND.streamEvery;
    c.d.bag.idle = 0;
    if (!hold) c.d.bag.other = !c.d.bag.other;
  },
  tick(c) {
    const { g, d } = c;
    if (c.twist === "foes_have_it") lend(g);
    settleHand(c);
    if (c.signature.use !== "hold") return;
    if (!d.held && d.bag.flowing) d.bag.other = !d.bag.other;
    d.bag.flowing = d.held;
    if (d.held) d.bag.idle = 0;
    if (!d.held || !g.player.alive || g.player.stunT > 0) return;
    d.bag.next = ((d.bag.next as number) ?? 0) - g.dt;
    if ((d.bag.next as number) > 0) return;
    d.bag.next = POUR_HAND.streamEvery;
    cast(c, POUR_HAND.streamShare);
  },
  view(c, v) {
    const held = inHand(c);
    const now = turn(c, held);
    v.substance = held[now - 1]!;
    v.state = now;
    if (held.length > 1) v.second = { power: "pour", substance: held[2 - now]! };
    else if (v.second?.power === "pour") delete v.second;
  },
  frozen: (g, d, e) => e.kind === "enemy" && hasPower(g, e) && foeThrows(g, e, (d.power === g.spec.signature!.power ? g.spec.signature!.substance : g.spec.signature!.second?.substance) ?? "fire"),
});
