import type { Entity } from "../entity";
import type { Game } from "../game";
import type { BossPatternModule } from "./registry";
import { BOSS_MOVES } from "./movement";
import { shieldTick } from "./patterns/shield_phase";

export function bossTick(b: Entity, g: Game): void {
  shieldTick(b, g);
}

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
