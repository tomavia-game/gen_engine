/**
 * X1 exploration: ladders, pipes, zip lines, roof props, doors of buildings that can be entered, stash glints (docs/FLESHOUT.md).
 *
 * The 3D open-world renderer builds this layer once per world and calls it every frame.
 * The work package owns this file and any others it adds beside it; it does not edit
 * OpenWorld3D.ts. Return null when the game does not use the system.
 */
import type { OpenExtra, OpenExtraCtx } from "../extras";

export function exploreExtra(_ctx: OpenExtraCtx): OpenExtra | null {
  return null;
}
