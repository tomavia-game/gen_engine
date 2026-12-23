import { handlingOf, type GameSpec, type Handling } from "@gen/spec";

const cache = new WeakMap<object, Handling | null>();

export function handlingFor(spec: GameSpec): Handling | null {
  let h = cache.get(spec);
  if (h === undefined) {
    h = handlingOf(spec);
    cache.set(spec, h);
  }
  return h;
}
