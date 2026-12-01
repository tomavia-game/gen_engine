/** Shared player helpers: movement fx, safe ground, hazards and pits, ground pound impact. */
import { Tile, WEAPON_DAMAGE, t5 } from "@gen/spec";
import type { Game } from "../game";
import { FEEL } from "../feel";
import { overlapsTile } from "../world/collide";
import { hurtPlayer } from "../combat/damage";
import { areaDamage, breakTile } from "../combat/zones";
import { Team } from "../entity";

type MoveFx = "jump" | "double_jump" | "land" | "dash" | "wall_jump" | "step" | "ground_pound" | "splash" | "bounce";

export function emitMove(g: Game, fx: MoveFx): void {
  const e = g.player;
  g.emit({ t: "move_fx", fx, id: e.id, x: e.x, y: e.y });
}

function nearDanger(g: Game, x: number, y: number): boolean {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const t = g.grid.at(cx + dx, cy + dy);
      if (t === Tile.Hazard || t === Tile.Pit) return true;
    }
  return false;
}

/** Remember the last spot the player stood safely, for hazard and pit returns. */
export function trackSafeSpot(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  let ok: boolean;
  if (g.side) ok = e.grounded && e.groundRef === 0 && !nearDanger(g, e.x, e.y + 0.5) && !nearDanger(g, e.x, e.y - 0.5);
  else ok = !nearDanger(g, e.x, e.y) && !P.inWater;
  if (!ok) {
    P.groundT = 0;
    return;
  }
  P.groundT += g.dt;
  if (P.groundT >= 0.15) {
    P.safeX = e.x;
    P.safeY = e.y;
  }
}

/** Hazard tiles, pits (top) and falling out of the world (side) cost health and return the player to safe ground. */
export function hazardCheck(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  if (P.dashT > 0 || !e.alive) return;
  const fell = g.side ? e.y > g.grid.h + 3 : g.grid.atf(e.x, e.y) === Tile.Pit;
  const hazard = overlapsTile(g.grid, e, Tile.Hazard, 0.15);
  if (!fell && !hazard) return;
  const dmg = Math.max(1, Math.round(g.d.state.player.maxHp * FEEL.hazardDamagePct));
  const before = e.hp;
  hurtPlayer(g, dmg, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  if (!e.alive) return;
  if (hazard && !fell && before === e.hp && e.invulnT > 0 && e.hurtT > 2) {
    // Invulnerable on spikes: still put the player back, so they never stand in a hazard.
  }
  e.x = P.safeX;
  e.y = P.safeY;
  e.vx = e.vy = 0;
  P.swing = null;
  P.pound = 0;
  P.climbing = false;
  g.emit({ t: "respawn", x: e.x, y: e.y });
}

/**
 * Ground pound landing. Breaks breakable tiles under the feet (returning true
 * so the slam continues through them), otherwise sends out a damaging shock.
 */
export function groundPoundImpact(g: Game): boolean {
  const e = g.player;
  const r = Math.floor(e.y + 0.02);
  const c0 = Math.floor(e.x - e.w / 2 + 1e-4);
  const c1 = Math.floor(e.x + e.w / 2 - 1e-4);
  let broke = false;
  for (let c = c0; c <= c1; c++) if (g.grid.at(c, r) === Tile.Breakable) broke = breakTile(g, c, r) || broke;
  if (broke) {
    e.grounded = false;
    return true;
  }
  const ws = g.wstats[0];
  const dmg = (ws ? ws.dmg : t5(WEAPON_DAMAGE, 3)) * 1.5;
  areaDamage(g, e.x, e.y - 0.4, 1.8, dmg, Team.Player, "none", 6, e.id);
  emitMove(g, "ground_pound");
  g.shake(FEEL.shakePound);
  g.hitstop(3);
  return false;
}
