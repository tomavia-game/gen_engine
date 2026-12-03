/**
 * X1 exploration: climb and search prompts, the collectible counter (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of
 * `state.open` and renders nothing when that part is absent. The work package owns
 * this file and any others it adds beside it; it does not edit OpenHud.tsx.
 */
import type { ReactElement } from "react";

export function ExploreHud(_props: { quiet: boolean }): ReactElement | null {
  return null;
}
