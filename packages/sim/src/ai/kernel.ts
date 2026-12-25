import { Flag, SIDE } from "@gen/spec";
import type { Entity } from "../entity";
import { setAnim, setFlag } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { HIT_D, moveBody, supported } from "../world/collide";
import { archetypeFor } from "./registry";
import { clearTells, friction, sense } from "./helpers";
import { runBehavior } from "../logic/behaviors";
import { approach } from "./kit";
import { siegeTarget } from "../logic/defend";
import { kill } from "../combat/damage";

export type EnemyGate = (g: Game, e: Entity) => boolean;
let enemyGate: EnemyGate | null = null;
export function setEnemyGate(gate: EnemyGate | null): void {
  enemyGate = gate;
}

export function updateEnemy(g: Game, e: Entity): void {
  const dt = g.dt;
  e.armedT -= dt;
  setFlag(e, Flag.Invulnerable, e.spawnT > 0 || e.invulnT > 0);
  if (e.spawnT > 0) {
    e.spawnT -= dt;
    setAnim(e, "spawn");
    friction(e, g);
    enemyPhysics(g, e, true);
    return;
  }
  sense(e, g);
  if (e.stunT > 0 || e.staggerT > 0) {
    e.staggerT -= dt;
    if (e.ai.st !== "idle" || e.telegraphs.length) {
      clearTells(e);
      e.ai.st = "idle";
      e.ai.stT = 0;
      archetypeFor(g, e.arch).interrupt?.(e, g);
    }
    friction(e, g);
    setAnim(e, e.stunT > 0 ? "stun" : "hurt");
    enemyPhysics(g, e, true);
    return;
  }
  if (enemyGate && g.spec.open && enemyGate(g, e)) return enemyPhysics(g, e, false);
  if (e.ai.wave && besiege(g, e)) return enemyPhysics(g, e, false);
  if ((e.ai.hunt || e.ai.heard > g.d.playTime) && hunt(g, e)) return enemyPhysics(g, e, false);
  if (!(e.beh && !e.beh.off && runBehavior(g, e))) archetypeFor(g, e.arch).update(e, g);
  enemyPhysics(g, e, false);
}

function hunt(g: Game, e: Entity): boolean {
  if ((e.ai.st && e.ai.st !== "idle") || e.telegraphs.length) return false;
  if (e.ai.see && e.ai.pdist <= e.ai.aggro * 0.85) return false;
  approach(e, g, g.player.x, g.player.y, e.ai.speed * 0.8);
  e.facing = e.ai.pdx >= 0 ? 1 : -1;
  return true;
}

const MOVING = new Set(["idle", "chase", "engage", "return", "back"]);

function besiege(g: Game, e: Entity): boolean {
  if ((e.ai.st && !MOVING.has(e.ai.st)) || e.telegraphs.length) return false;
  const t = siegeTarget(g, e);
  if (!t) return false;
  approach(e, g, t.x, t.y, e.ai.speed);
  e.facing = t.x >= e.x ? 1 : -1;
  return true;
}

export function enemyPhysics(g: Game, e: Entity, passive: boolean): void {
  const dt = g.dt;
  const m = passive ? 1 : (e.chillT > 0 ? FEEL.chillMul : 1) * e.speedMul;
  if (g.side) {
    if (e.gravity) {
      const acc = e.vy < 0 ? g.env.gravity : g.env.gravity * SIDE.fallGravityMul;
      e.vy = Math.min(SIDE.maxFallSpeed, e.vy + acc * dt);
    }
    const vyMul = e.gravity ? 1 : m;
    if (e.collide) e.hits = moveBody(g.grid, g.platforms, e, e.vx * dt * m, e.vy * dt * vyMul, 0);
    else {
      e.x += e.vx * dt * m;
      e.y += e.vy * dt * vyMul;
      e.hits = 0;
    }
    e.grounded = e.gravity && ((e.hits & HIT_D) !== 0 || (e.vy >= 0 && supported(g.grid, g.platforms, e)));
    if (e.y > g.grid.h + 4) kill(g, e, 0);
  } else if (e.collide) e.hits = moveBody(g.grid, null, e, e.vx * dt * m, e.vy * dt * m, 0);
  else {
    e.x += e.vx * dt * m;
    e.y += e.vy * dt * m;
    e.hits = 0;
  }
}
