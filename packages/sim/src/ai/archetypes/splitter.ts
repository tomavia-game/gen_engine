/**
 * splitter: fights like a chaser. When killed it bursts into two (three at
 * toughness 4+) copies of its minion enemy, thrown outward. With no valid
 * minion it splits into smaller, weaker copies of itself that do not split
 * again. Splitting is capped: a chain is at most two generations deep and no
 * more than SPLIT_CAP split-born enemies are alive at once.
 */
import { Flag } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { centerY } from "../helpers";
import { enemyDef, spotFree } from "../kit";
import { spawnEnemy } from "../../spawn";
import { chaser } from "./chaser";

export const SPLIT_CAP = 12;
const MAX_GEN = 2;

function liveSplits(g: Game): number {
  let n = 0;
  for (const x of g.state.entities as Entity[]) if (x.kind === "enemy" && x.alive && !x.gone && x.ai.gen) n++;
  return n;
}

export const splitter: Archetype = {
  init(e, g) {
    chaser.init(e, g);
    e.ai.gen = e.ai.gen ?? 0;
  },
  update(e, g) {
    chaser.update(e, g);
  },
  onDeath(e, g) {
    const gen: number = e.ai.gen ?? 0;
    const def = enemyDef(g, e);
    const m = def?.minion ?? "";
    const valid = !!m && m !== e.ref && g.spec.enemies.some((x) => x.id === m);
    if (gen >= MAX_GEN || (!valid && gen >= 1)) return;
    const n = Math.min((def?.toughness ?? 1) >= 4 ? 3 : 2, SPLIT_CAP - liveSplits(g));
    const ref = valid ? m : e.ref;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.2;
      let x = e.x + off;
      if (!spotFree(g, x, e.y, 0.5, 0.5, 0)) x = e.x;
      const c = spawnEnemy(g, ref, x, e.y, true);
      if (!c) continue;
      c.ai.gen = gen + 1;
      c.vx = (off >= 0 ? 1 : -1) * 3;
      if (g.side) {
        if (c.gravity) c.vy = -4;
      } else c.vy = (i % 2 ? 1 : -1) * 2;
      c.facing = c.vx > 0 ? 1 : -1;
      c.room = e.room;
      if (!valid) {
        // Smaller, weaker copies of itself.
        c.w *= 0.7;
        c.h *= 0.7;
        c.scale *= 0.7;
        c.hp = c.maxHp = Math.max(1, Math.round(e.maxHp * 0.4));
        c.dmg = Math.max(1, Math.round(c.dmg * 0.7));
        c.ai.contact = c.dmg;
        c.ai.xp = Math.max(1, Math.round((c.ai.xp ?? 1) * 0.4));
        if (g.side) c.y = e.y;
        else c.y = centerY(g, e) + off * 0.3;
      }
      if (c.arch === "chaser" || c.arch === "splitter") c.ai.st = "chase";
      c.flags |= e.flags & Flag.Flying;
    }
  },
};
