/**
 * "No fighting" means nothing that hurts the player (#127). In the regional engine every enemy
 * deals contact or attack damage (combat/damage.ts), guards included, so an unarmed player in a
 * game that promises no fighting can only dash past them: Pearls in the Snow's Bell Hound bit
 * the inspector fourteen times by the only door into the cellar. A regional game whose brief
 * promises no fighting (peace.ts) places no enemy: none in a region's mix, none spawned by a rule.
 * Open worlds are not covered here (their animals and the law are #43's business).
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { promisesPeace } from "./peace";
import { forEachActionList } from "./view";

export interface HurtingEnemy {
  path: string;
  enemy: string;
  where: string;
}

/**
 * A no-fighting game built on guards to get past ("Sneak, explore, solve and talk your way
 * through"): the brief asks for guards (`uses_archetype guard`; compile adds it for a stealth
 * puzzle). Its guards stay and are not reported; anything else that hurts still goes.
 */
export function guardsKept(spec: GameSpec): boolean {
  return spec.brief.checklist.some((c) => c.check === "uses_archetype" && c.ref === "guard");
}

/** Enemies a peaceful regional game still places (its guards excepted when the game is built on them). */
export function hurtingEnemies(spec: GameSpec): HurtingEnemy[] {
  if (spec.open || !promisesPeace(spec)) return [];
  const keep = guardsKept(spec);
  const guard = (id: string) => keep && spec.enemies.find((e) => e.id === id)?.archetype === "guard";
  const out: HurtingEnemy[] = [];
  spec.regions.forEach((r, ri) => r.enemies.forEach((e, ei) => { if (!guard(e.enemy)) out.push({ path: `regions[${ri}].enemies[${ei}]`, enemy: e.enemy, where: r.name }); }));
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => { if (a.do === "spawn_enemy" && !guard(a.ref)) out.push({ path: `${path}[${i}]`, enemy: a.ref, where: "a rule or stage" }); }));
  return out;
}

export function checkPeaceEnemies(ctx: Ctx): void {
  for (const h of hurtingEnemies(ctx.spec)) {
    const name = ctx.spec.enemies.find((e) => e.id === h.enemy)?.name ?? h.enemy;
    ctx.add("peace.enemy_hurts", h.path, `The game promises no fighting, but ${name} in ${h.where} can hurt the unarmed player.`,
      "Remove the enemy from a game without fighting; hazards that are plainly hazards may stay.");
  }
}
