/**
 * spawner: a stationary nest. While the player is near it marks a spot beside
 * itself with a circle telegraph, then its minion enemy (spec `minion`)
 * appears there (with the normal spawn grace). It keeps at most
 * `spawnerCap` of its own minions alive (2 to 4 by power). A spawner with no
 * valid minion just sits there, warning once.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { endTell, halt, startTell, tellReady } from "../helpers";
import { attackEvent, enemyDef, liveIds, mainTell, recover, recovering, spotFree } from "../kit";
import { spawnEnemy } from "../../spawn";

export const spawnerCap = (power: number) => Math.max(2, Math.min(4, 1 + Math.ceil(power / 2)));

function minionRef(g: Game, e: Entity): string {
  const def = enemyDef(g, e);
  const m = def?.minion ?? "";
  if (!m || m === e.ref || !g.spec.enemies.some((x) => x.id === m)) {
    g.warnOnce(`spawner:${e.ref}`, `spawner "${e.ref}" has no valid minion; it will not spawn`);
    return "";
  }
  return m;
}

/** A free spot next to the nest for a minion of the given kind. */
function spot(g: Game, e: Entity, ref: string): { x: number; y: number } | null {
  const md = g.spec.enemies.find((x) => x.id === ref)!;
  const flying = md.flying || md.archetype === "flyer" || md.archetype === "orbiter";
  const n = 8;
  const start = Math.floor(g.rand() * n);
  for (let k = 0; k < n; k++) {
    const a = ((start + k) / n) * Math.PI * 2;
    const r = e.w * 0.5 + 0.8;
    if (g.side) {
      if (flying) {
        const x = e.x + Math.cos(a) * r;
        const y = e.y - e.h - 0.3 + Math.sin(a) * 0.5;
        if (spotFree(g, x, y, 0.9, 0.9, 0)) return { x, y };
      } else {
        const x = e.x + (k % 2 ? -1 : 1) * r;
        if (spotFree(g, x, e.y, 0.9, 0.9, 0) && g.grid.blocked(Math.floor(x), Math.floor(e.y + 0.05), 0)) return { x, y: e.y };
      }
    } else {
      const x = e.x + Math.cos(a) * r;
      const y = e.y + Math.sin(a) * r;
      if (spotFree(g, x, y, 0.8, 0.6, e.mask)) return { x, y };
    }
  }
  return null;
}

export const spawner: Archetype = {
  init(e, g) {
    e.kbResist = 1;
    e.heavy = true;
    e.ai.kids = [];
    e.ai.minion = "";
    e.ai.cap = spawnerCap(enemyDef(g, e)?.power ?? 2);
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    halt(e, g);
    if (recovering(e, g)) return;
    if (!e.ai.minion) e.ai.minion = minionRef(g, e) || "-";
    if (e.ai.st === "tell") {
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.1);
      const m = spawnEnemy(g, e.ai.minion, tg.x, g.side ? tg.y + 0.45 : tg.y, true);
      if (m) {
        e.ai.kids.push(m.id);
        m.ai.aggro = Math.max(m.ai.aggro, e.ai.aggro);
        m.ai.nest = e.id;
      }
      attackEvent(e, g, "spawn", 0);
      setAnim(e, "attack");
      e.ai.cd = Math.max(2.5, e.ai.cooldown * 2);
      return recover(e, g, 0.5);
    }
    setAnim(e, "idle");
    if (e.ai.minion === "-" || e.ai.cd > 0 || e.ai.pdist > e.ai.aggro * 1.5) return;
    if (liveIds(g, e.ai.kids) >= e.ai.cap) return;
    const s = spot(g, e, e.ai.minion);
    if (!s) return void (e.ai.cd = 1);
    e.ai.st = "tell";
    startTell(e, g, "spawn", "circle", s.x, g.side ? s.y - 0.45 : s.y, 0.6, 0, 0, e.tellTime);
  },
};
