/**
 * Boss attack pattern registry, keyed by BOSS_PATTERNS id. See ARCHITECTURE.md,
 * "How to add a boss pattern".
 */
import type { BossAttack } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { fan } from "./patterns/fan";
import { charge } from "./patterns/charge";

export interface BossPatternModule {
  /**
   * Passive patterns (like enrage) apply when their phase begins and never
   * enter the attack rotation. They implement `apply` instead of start/update.
   */
  passive?: boolean;
  apply?(b: Entity, atk: BossAttack, g: Game): void;
  /** Optional veto, e.g. summon when the minion cap is reached. */
  canStart?(b: Entity, atk: BossAttack, g: Game): boolean;
  /** Begin the attack: store state in b.boss.pat and start its telegraph. */
  start(b: Entity, atk: BossAttack, g: Game): void;
  /** Advance one tick. Return true when the attack is over; the machine then enforces recovery. */
  update(b: Entity, atk: BossAttack, g: Game): boolean;
  /** Optional cleanup when the attack ends or is interrupted by a phase change. */
  end?(b: Entity, atk: BossAttack, g: Game): void;
}

export const BOSS_PATTERN_IMPLS: Record<string, BossPatternModule> = {
  fan,
  charge,
};

const warned = new Set<string>();

/** The pattern module for an id, falling back to fan (one warning per id per process). */
export function patternFor(id: string): BossPatternModule {
  const p = BOSS_PATTERN_IMPLS[id];
  if (p) return p;
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`[sim] boss pattern "${id}" is not implemented; falling back to fan`);
  }
  return BOSS_PATTERN_IMPLS.fan!;
}
