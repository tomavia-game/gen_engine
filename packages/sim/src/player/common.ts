import { Tile, WEAPON_DAMAGE, t5 } from "@gen/spec";
import type { Game } from "../game";
import { FEEL } from "../feel";
import { hazardDamage } from "../stats";
import { overlapsTile } from "../world/collide";
import { hurtPlayer } from "../combat/damage";
import { areaDamage, breakTile } from "../combat/zones";
import { Team } from "../entity";
import { skyAt } from "../world/sky";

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

function onLoose(g: Game): boolean {
  if (!g.loose?.size) return false;
  const e = g.player;
  const y = Math.floor(g.side ? e.y + 0.05 : e.y);
  for (const x of [e.x - e.w / 2, e.x, e.x + e.w / 2]) if (g.loose.has(y * g.grid.w + Math.floor(x))) return true;
  return false;
}

export function trackSafeSpot(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  let ok: boolean;
  if (g.side) ok = e.grounded && e.groundRef === 0 && !nearDanger(g, e.x, e.y + 0.5) && !nearDanger(g, e.x, e.y - 0.5);
  else ok = !nearDanger(g, e.x, e.y) && !P.inWater;
  if (!ok || g.powerAway || onLoose(g)) {
    P.groundT = 0;
    return;
  }
  P.groundT += g.dt;
  if (P.groundT >= 0.15) {
    P.safeX = e.x;
    P.safeY = e.y;
  }
}

export const HAZARD_MARGIN = 0.15;

export function hazardCheck(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  if (P.dashT > 0 || !e.alive) return;
  const fell = g.side ? e.y > g.grid.h + 3 : g.grid.atf(e.x, e.y) === Tile.Pit || (g.grid.atf(e.x, e.y) === Tile.Water && skyAt(g.area, Math.floor(e.x), Math.floor(e.y)));
  const hazard = overlapsTile(g.grid, e, Tile.Hazard, HAZARD_MARGIN);
  if (!fell && !hazard) return;
  const dmg = hazardDamage(g.spec, g.d.state.player.maxHp, g.balance);
  hurtPlayer(g, dmg, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  if (!e.alive) return;
  e.x = P.safeX;
  e.y = P.safeY;
  e.vx = e.vy = 0;
  P.swing = null;
  P.pound = 0;
  P.climbing = false;
  g.emit({ t: "respawn", x: e.x, y: e.y });
}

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
