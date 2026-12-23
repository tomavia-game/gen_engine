import { handlingOf, type GameSpec, type Handling, type SimState } from "@gen/spec";
import type { FeelCue } from "./contracts";

const cache = new WeakMap<object, Handling | null>();

export function handlingFor(spec: GameSpec): Handling | null {
  let h = cache.get(spec);
  if (h === undefined) {
    h = handlingOf(spec);
    cache.set(spec, h);
  }
  return h;
}

export function feelCue(spec: GameSpec, state: Pick<SimState, "feel">): FeelCue | null {
  const h = handlingFor(spec);
  const v = state.feel;
  if (!h || !v) return null;
  return {
    stance: v.stance,
    sprint: v.sprint,
    spread: v.bloom,
    rest: h.weapons.hip,
    aim: v.aim,
    sights: !!h.weapons.sights,
    swap: v.draw,
    ready: v.draw >= 1,
  };
}
