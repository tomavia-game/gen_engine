import type { BossAttack } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { fan } from "./patterns/fan";
import { charge } from "./patterns/charge";
import { MORE_PATTERNS } from "./patterns/index";
import { withUpkeep, wrapMoves } from "./hooks";

export interface BossPatternModule {
  passive?: boolean;
  body?: boolean;
  apply?(b: Entity, atk: BossAttack, g: Game): void;
  canStart?(b: Entity, atk: BossAttack, g: Game): boolean;
  start(b: Entity, atk: BossAttack, g: Game): void;
  update(b: Entity, atk: BossAttack, g: Game): boolean;
  end?(b: Entity, atk: BossAttack, g: Game): void;
}

export const BOSS_PATTERN_IMPLS: Record<string, BossPatternModule> = {
  fan,
  charge,
  ...MORE_PATTERNS,
};
for (const k of Object.keys(BOSS_PATTERN_IMPLS)) BOSS_PATTERN_IMPLS[k] = withUpkeep(BOSS_PATTERN_IMPLS[k]!);
wrapMoves();

export const BODY_PATTERNS: readonly string[] = Object.keys(BOSS_PATTERN_IMPLS).filter((k) => BOSS_PATTERN_IMPLS[k]!.body);

const warned = new Set<string>();

export function patternFor(id: string): BossPatternModule {
  const p = BOSS_PATTERN_IMPLS[id];
  if (p) return p;
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`[sim] boss pattern "${id}" is not implemented; falling back to fan`);
  }
  return BOSS_PATTERN_IMPLS.fan!;
}
