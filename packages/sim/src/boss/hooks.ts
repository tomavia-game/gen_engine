/**
 * Per-tick boss upkeep that is not tied to one attack (today: the
 * shield_phase shield). The machine calls a movement function every idle
 * tick and the current pattern's update every attack tick, so wrapping both
 * covers every tick in which the boss can be hit, without touching the
 * machine.
 */
import type { Entity } from "../entity";
import type { Game } from "../game";
import type { BossPatternModule } from "./registry";
import { BOSS_MOVES } from "./movement";
import { shieldTick } from "./patterns/shield_phase";

export function bossTick(b: Entity, g: Game): void {
  shieldTick(b, g);
}

/** A pattern whose update runs the boss upkeep first. */
export function withUpkeep(m: BossPatternModule): BossPatternModule {
  if (m.passive) return m;
  const update = m.update;
  return {
    ...m,
    update(b, atk, g) {
      bossTick(b, g);
      return update(b, atk, g);
    },
  };
}

let wrapped = false;

/** Wrap every movement once so idle ticks run the upkeep too. */
export function wrapMoves(): void {
  if (wrapped) return;
  wrapped = true;
  for (const k of Object.keys(BOSS_MOVES)) {
    const f = BOSS_MOVES[k]!;
    BOSS_MOVES[k] = (b, g) => {
      bossTick(b, g);
      f(b, g);
    };
  }
}
