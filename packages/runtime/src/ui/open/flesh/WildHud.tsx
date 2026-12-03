/**
 * V1 survival depth: the needs bars, taming and fishing prompts (docs/FLESHOUT.md).
 *
 * Mounted by OpenHud for every open world. Reads its own optional part of
 * `state.open` and renders nothing when that part is absent. The work package owns
 * this file and any others it adds beside it; it does not edit OpenHud.tsx.
 */
import type { ReactElement } from "react";

export function WildHud(_props: { quiet: boolean }): ReactElement | null {
  return null;
}
