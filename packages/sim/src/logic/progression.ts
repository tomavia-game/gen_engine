/**
 * Kills, drops, XP, level-up drafts and upgrades. UPGRADE_STAT_IMPLS documents
 * where each UPGRADE_STATS id takes effect; all of them flow through
 * `computeMods` (stats.ts) into the systems named.
 */
import { XP } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { pct } from "../stats";
import { spawnPickup } from "../spawn";

/** Where each upgrade stat is applied. Keys must cover UPGRADE_STATS (tested). */
export const UPGRADE_STAT_IMPLS: Record<string, { where: string; percent: boolean }> = {
  max_hp: { where: "stats.playerMaxHp", percent: true },
  damage: { where: "stats.weaponStats dmg", percent: true },
  move_speed: { where: "stats.playerMoveSpeed", percent: true },
  attack_speed: { where: "stats.weaponStats cd", percent: true },
  crit: { where: "combat/weapons rollCrit (added chance)", percent: true },
  dash_cooldown: { where: "Game.recalcPlayer dashCdMax", percent: true },
  projectile_count: { where: "stats.weaponStats count (flat)", percent: false },
  pierce: { where: "stats.weaponStats pierce (flat)", percent: false },
  area: { where: "stats.weaponStats reach / aura / orbit radius", percent: true },
  pickup_range: { where: "objects updatePickup range and magnet", percent: true },
  regen: { where: "player/controller: percent of max health per 10 s", percent: true },
  armor: { where: "combat/damage hurtPlayer (capped at 75%)", percent: true },
  lifesteal: { where: "logic/progression onEnemyKilled: percent of max health per kill", percent: true },
  xp_gain: { where: "logic/progression grantXp", percent: true },
  luck: { where: "drop chances multiplied by (1 + luck%)", percent: true },
};

export function onEnemyKilled(g: Game, e: Entity): void {
  g.d.killsBy[e.ref] = (g.d.killsBy[e.ref] ?? 0) + 1;
  const def = g.spec.enemies.find((x) => x.id === e.ref);
  const luck = 1 + pct(g.mods, "luck");
  if (def) {
    for (const d of def.drops) {
      if (g.rand() < d.chance * luck) {
        const pk = spawnPickup(g, d.item, e.x, g.side ? e.y - 0.2 : e.y, 1);
        if (pk?.obj) {
          pk.obj.delay = 0.25;
          pk.obj.fall = g.side;
        }
      }
    }
  }
  if (g.spec.progression.xp) grantXp(g, (e.ai.xp as number) ?? XP.perKill[0]!);
  const ls = pct(g.mods, "lifesteal");
  if (ls > 0 && g.player.alive) {
    const p = g.player;
    p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round(p.maxHp * ls)));
    g.d.state.player.hp = p.hp;
  }
}

export function grantXp(g: Game, n: number): void {
  const pv = g.d.state.player;
  pv.xp += Math.round(n * (1 + pct(g.mods, "xp_gain")));
  if (!pv.xpNext) pv.xpNext = XP.next(pv.level);
  while (pv.xp >= pv.xpNext) {
    pv.xp -= pv.xpNext;
    pv.level++;
    pv.xpNext = XP.next(pv.level);
    g.d.drafts++;
    g.emit({ t: "levelup", level: pv.level });
  }
}

function draftPool(g: Game): string[] {
  const ups = g.d.state.player.upgrades;
  const ids = g.spec.progression.draft.length ? g.spec.progression.draft : g.spec.upgrades.map((u) => u.id);
  return ids.filter((id) => {
    const u = g.spec.upgrades.find((x) => x.id === id);
    return u && (ups[id] ?? 0) < u.maxStacks;
  });
}

/** Offer three upgrades (mode "levelup"). */
export function openDraft(g: Game): void {
  const s = g.d.state;
  const pool = draftPool(g);
  if (!pool.length) {
    g.d.drafts = 0;
    return;
  }
  const pick: string[] = [];
  while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(g.rand() * pool.length), 1)[0]!);
  s.draft = pick;
  s.mode = "levelup";
}

export function pickUpgrade(g: Game, index: number): void {
  const s = g.d.state;
  const id = s.draft[index];
  if (!id) return;
  applyUpgrade(g, id);
  g.d.drafts = Math.max(0, g.d.drafts - 1);
  s.draft = [];
  s.mode = "playing";
  if (g.d.drafts > 0) openDraft(g);
}

export function applyUpgrade(g: Game, id: string): void {
  const u = g.spec.upgrades.find((x) => x.id === id);
  if (!u) {
    g.warnOnce(`upg:${id}`, `unknown upgrade "${id}"`);
    return;
  }
  const ups = g.d.state.player.upgrades;
  if ((ups[id] ?? 0) >= u.maxStacks) return;
  ups[id] = (ups[id] ?? 0) + 1;
  g.recalcPlayer();
  g.emit({ t: "upgrade", id });
}
