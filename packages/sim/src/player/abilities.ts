/**
 * Where each ABILITIES id is implemented. Abilities are checked with
 * `g.has(id)` inside the controllers and systems listed; this table exists so
 * the coverage test can prove every enabled id is handled.
 */
export const ABILITY_IMPLS: Record<string, { where: string }> = {
  double_jump: { where: "player/side.ts jumps (airJumps)" },
  dash: { where: "player/side.ts air dash, player/top.ts dodge roll" },
  wall_jump: { where: "player/side.ts wall slide and wall jump" },
  glide: { where: "player/side.ts gravity (glideFallSpeed)" },
  ground_pound: { where: "player/side.ts pound, player/common.ts groundPoundImpact" },
  stomp: { where: "combat/damage.ts contactDamage" },
  sprint: { where: "player/top.ts (hold Dash)" },
  swim: { where: "player mask PassWater (Game.recalcPlayer), side swim physics, top water slow" },
  shield_block: { where: "player/controller.ts block, combat/damage.ts hurtPlayer, combat/projectiles.ts reflect" },
  magnet: { where: "objects updatePickup magnet range" },
  light: { where: "Game.recalcPlayer sets player.light" },
};
