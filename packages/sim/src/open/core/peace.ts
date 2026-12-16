/**
 * A peaceful open world (study round C, #251): the creator asked for no fighting, which a game states by
 * having no weapon of any kind but "none" (the pipeline's compile writes exactly that). In such a world a
 * vehicle the player drives never hurts anyone it meets, and the law answers a driving player with its
 * vehicles only: a racing game's patrol used to run at the car on foot and die under it, 38 in one drive.
 * Every other game is untouched.
 */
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
