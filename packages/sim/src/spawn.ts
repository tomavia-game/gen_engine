/** Entity factories for the player, enemies, NPCs and pickups. */
import { Flag, SIDE, TOP } from "@gen/spec";
import type { Entity } from "./entity";
import { setFlag, Team } from "./entity";
import { FEEL } from "./feel";
import type { Game } from "./game";
import { enemyStats, fairShotSpeed } from "./stats";
import { MASK } from "./world/grid";
import { archetypeFor } from "./ai/registry";
import { initBehavior } from "./logic/behaviors";

export function spawnPlayer(g: Game, x: number, y: number): Entity {
  const side = g.side;
  const e = g.newEntity("player", "player", x, y, side ? SIDE.bodyW : TOP.bodyW, side ? SIDE.bodyH : TOP.bodyH);
  e.team = Team.Player;
  e.gravity = side;
  e.mask = MASK.player | (g.has("swim") ? 1 : 0);
  e.hp = g.d.state.player.hp;
  e.maxHp = g.d.state.player.maxHp;
  e.scale = g.spec.player.look.scale ?? 1;
  e.light = g.has("light") ? 6 : 0;
  e.ai.persist = true;
  return e;
}

export function regionDifficulty(g: Game): number {
  return g.spec.regions.find((r) => r.id === g.area.regionId)?.difficulty ?? 3;
}

/** Collider size for enemies by archetype, before look.scale. */
function enemySize(g: Game, arch: string, flying: boolean): [number, number] {
  const big = arch === "brute" || arch === "spawner";
  const tiny = arch === "swarm";
  if (g.side) return big ? [1.4, 1.7] : tiny ? [0.5, 0.5] : flying ? [0.8, 0.7] : [0.9, 0.9];
  return big ? [1.3, 1.0] : tiny ? [0.45, 0.4] : [0.8, 0.6];
}

export function spawnEnemy(g: Game, ref: string, x: number, y: number, withSpawnState: boolean): Entity | null {
  const def = g.spec.enemies.find((e) => e.id === ref);
  if (!def) {
    g.warnOnce(`enemy:${ref}`, `unknown enemy "${ref}" skipped`);
    return null;
  }
  const st = enemyStats(g.spec, def, regionDifficulty(g), g.balance, g.d.buffs[g.area.regionId] ?? 0);
  const sc = def.look.scale ?? 1;
  const [w, h] = enemySize(g, def.archetype, def.flying);
  const e = g.newEntity("enemy", ref, x, y, w * sc, h * sc);
  e.team = Team.Hostile;
  e.arch = def.archetype;
  e.hp = e.maxHp = st.hp;
  e.dmg = st.dmg;
  e.kb = 4;
  e.element = def.element;
  e.atkElement = def.element;
  e.scale = sc;
  e.tellTime = st.tell;
  e.shotSpeed = fairShotSpeed(g.spec, FEEL.enemyProjectileSpeed);
  e.heavy = def.toughness >= 4 || def.archetype === "brute";
  e.kbResist = def.archetype === "brute" ? 0.8 : def.toughness >= 4 ? 0.4 : 0;
  e.gravity = g.side && !def.flying;
  e.mask = def.flying ? MASK.flyer : MASK.walker;
  e.facing = x < g.player.x ? 1 : -1;
  e.flags |= Flag.Hostile;
  if (def.flying) setFlag(e, Flag.Flying, true);
  e.ai.speed = st.speed;
  e.ai.aggro = st.aggro;
  e.ai.cooldown = st.cooldown;
  e.ai.xp = st.xp;
  e.ai.st = "idle";
  e.ai.stT = 0;
  e.ai.cd = st.cooldown * (0.5 + 0.5 * g.rand());
  if (withSpawnState) {
    e.spawnT = FEEL.enemySpawnTime;
    e.anim = "spawn";
  }
  archetypeFor(g, def.archetype).init(e, g);
  if (def.behavior) initBehavior(g, e, def.behavior);
  g.emit({ t: "spawn", id: e.id, kind: "enemy", ref, x, y });
  return e;
}

export function spawnNpc(g: Game, ref: string, x: number, y: number): Entity | null {
  const def = g.spec.npcs.find((n) => n.id === ref);
  if (!def) {
    g.warnOnce(`npc:${ref}`, `unknown npc "${ref}" skipped`);
    return null;
  }
  const e = g.newEntity("npc", ref, x, y, g.side ? 0.8 : 0.7, g.side ? 1.5 : 0.6);
  e.team = Team.Neutral;
  e.scale = def.look.scale ?? 1;
  e.collide = false;
  e.facing = x < g.player.x ? 1 : -1;
  return e;
}

export function spawnPickup(g: Game, item: string, x: number, y: number, n: number): Entity | null {
  const def = g.spec.items.find((i) => i.id === item);
  if (!def) {
    g.warnOnce(`item:${item}`, `unknown item "${item}" skipped`);
    return null;
  }
  const e = g.newEntity("pickup", item, x, y, 0.6, 0.6);
  e.team = Team.Neutral;
  e.variant = def.kind;
  e.collide = false;
  e.obj = { n, type: "pickup", delay: 0 };
  e.scale = def.look.scale ?? 1;
  return e;
}
