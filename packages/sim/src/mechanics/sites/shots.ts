import { FAIR, SIDE, TOP, t5, type Site } from "@gen/spec";
import { spawnShot } from "../../combat/projectiles";
import { Team } from "../../entity";
import type { Game } from "../../game";
import { hazardDamage } from "../../stats";
import { timeStopped } from "../power/time";
import { siteKey, sitesData } from "./state";

const SEEN = 26;

export function siteShots(g: Game, s: Site): void {
  if (!s.shots || timeStopped(g)) return;
  const d = sitesData(g);
  s.shots.forEach((l, i) => {
    if (Math.abs(l.x - g.player.x) > SEEN || Math.abs(l.y - g.player.y) > SEEN) return;
    const key = `${siteKey(g.area, s)}#${i}`;
    const t = (d.shotT[key] ?? l.every - l.at) + g.dt;
    d.shotT[key] = t >= l.every ? t - l.every : t;
    if (t < l.every) return;
    const run = g.side ? t5(SIDE.runSpeed, g.spec.player.speed) : t5(TOP.moveSpeed, g.spec.player.speed);
    const e = spawnShot(g, {
      owner: 0, team: Team.Hostile, x: l.x, y: l.y, dir: Math.atan2(l.dirY, l.dirX), speed: Math.min(l.speed, run * FAIR.maxProjectileSpeedRatio),
      range: l.range, dmg: hazardDamage(g.spec, g.d.state.player.maxHp, g.balance), element: "none", kb: 5, variant: "site_shot", r: 0.25,
    });
    e.w = l.w;
    e.h = l.h;
  });
}
