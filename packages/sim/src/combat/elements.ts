/**
 * Element status effects, keyed by ELEMENTS id. `apply` runs when a hit lands;
 * `tickStatus` advances timers, damage over time and status flags.
 */
import { Flag } from "@gen/spec";
import type { Entity } from "../entity";
import { setFlag } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { damage, hurtPlayer, type HitOpts } from "./damage";

export interface ElementImpl {
  apply(g: Game, t: Entity, dmg: number, o: HitOpts): void;
}

export const ELEMENT_IMPLS: Record<string, ElementImpl> = {
  none: { apply() {} },
  fire: {
    apply(_g, t, dmg) {
      t.burnT = FEEL.burnTime;
      t.burnDmg = Math.max(1, Math.round(dmg * FEEL.burnFrac));
      if (t.burnTick <= 0) t.burnTick = FEEL.burnTick;
    },
  },
  ice: {
    apply(_g, t) {
      t.chillT = FEEL.chillTime;
    },
  },
  poison: {
    apply(_g, t, dmg) {
      t.poisonT = FEEL.poisonTime;
      t.poisonDmg = Math.max(1, Math.round(dmg * FEEL.poisonFrac));
      if (t.poisonTick <= 0) t.poisonTick = FEEL.poisonTick;
    },
  },
  electric: {
    apply(g, t, dmg, o) {
      if (t.kind === "player") t.stunT = Math.max(t.stunT, FEEL.playerShockStun);
      else if (t.kind !== "boss") t.stunT = Math.max(t.stunT, FEEL.shockStun);
      if (o.chained || t.kind === "player") return;
      // Chain to the nearest other target on the same team.
      const near = g.spatial.query(t.x - FEEL.chainRange, t.y - FEEL.chainRange, t.x + FEEL.chainRange, t.y + FEEL.chainRange, g.q2);
      let best: Entity | null = null;
      let bd = FEEL.chainRange * FEEL.chainRange;
      for (const n of near) {
        if (n === t || n.team !== t.team || !n.alive || (n.kind !== "enemy" && n.kind !== "boss")) continue;
        const d = (n.x - t.x) ** 2 + (n.y - t.y) ** 2;
        if (d < bd) {
          bd = d;
          best = n;
        }
      }
      if (best) damage(g, best, dmg * FEEL.chainFrac, { ...o, kb: 0, chained: true, crit: false });
    },
  },
  /** Arcane's effect (ignoring shields and armour) lives in the damage pipeline. */
  arcane: { apply() {} },
};

const DOT: HitOpts = { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "status", noStatus: true };

export function tickStatus(g: Game, e: Entity): void {
  const dt = g.dt;
  if (e.invulnT > 0) e.invulnT -= dt;
  if (e.stunT > 0) e.stunT -= dt;
  if (e.chillT > 0) e.chillT -= dt;
  if (e.burnT > 0) {
    e.burnT -= dt;
    e.burnTick -= dt;
    if (e.burnTick <= 0) {
      e.burnTick += FEEL.burnTick;
      hit(g, e, e.burnDmg);
    }
  }
  if (e.poisonT > 0) {
    e.poisonT -= dt;
    e.poisonTick -= dt;
    if (e.poisonTick <= 0) {
      e.poisonTick += FEEL.poisonTick;
      hit(g, e, e.poisonDmg);
    }
  }
  setFlag(e, Flag.Burning, e.burnT > 0);
  setFlag(e, Flag.Chilled, e.chillT > 0);
  setFlag(e, Flag.Poisoned, e.poisonT > 0);
  setFlag(e, Flag.Stunned, e.stunT > 0);
  if (e.kind !== "player") setFlag(e, Flag.Invulnerable, e.invulnT > 0 || e.spawnT > 0 || !!e.boss?.invuln);
}

function hit(g: Game, e: Entity, n: number): void {
  if (!e.alive) return;
  if (e.kind === "player") hurtPlayer(g, n, DOT);
  else damage(g, e, n, DOT);
}
