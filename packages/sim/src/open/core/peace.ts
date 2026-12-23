import type { GameSpec } from "@gen/spec";

const known = new WeakMap<GameSpec, boolean>();

export function peacefulWorld(spec: GameSpec): boolean {
  let v = known.get(spec);
  if (v === undefined) {
    v = !!spec.open && spec.weapons.every((w) => w.kind === "none");
    known.set(spec, v);
  }
  return v;
}
