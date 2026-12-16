/**
 * The simulation version a game is compiled with (spec.meta.sim; SIM_VERSION in @gen/spec). A sim rule that would
 * change how a stored game plays is switched on by this number, so the bots balance and prove every new game under
 * the rules it will be played with: compile writes SIM_VERSION into every new game, regional and open world.
 *
 * A rebuild of a stored game (a revision: decompile, edit, compile) is compiled with the stored game's version,
 * which decompile carries in `Authoring.sim` (and revise/run.ts sectionsOf in `Sections.sim`): absent stays absent
 * and version 1 is never raised silently. Bringing an old game to a newer version is a republish choice of its own.
 */
import { SIM_VERSION, type GameSpec } from "@gen/spec";

/** `stored`: the version of the game being rebuilt (1 for a game stored without the field); absent for a new game. */
export function settleSimVersion(spec: GameSpec, stored: number | undefined): void {
  const v = stored ?? SIM_VERSION;
  if (v > 1) spec.meta.sim = v;
  else delete spec.meta.sim;
}
