/**
 * The design sheet's controls (docs/feedback/streams/d-controls.md). The host checked them
 * against the kind of game the answers led to; here they are fitted again to the kind of
 * game that was actually built (an open world that fell back to a top view keeps nothing
 * open-world-only) and written to `spec.controls`. No model sees them and no prompt reads
 * them. Without controls, or when nothing is left after fitting, the spec is returned as it
 * came, so the default path does not change.
 */
import { controlKind, controlsEmpty, fitControls, type ControlsSpec, type GameSpec } from "@gen/spec";

export function applyControls(spec: GameSpec, controls: ControlsSpec | undefined): GameSpec {
  if (!controls) return spec;
  const fitted = fitControls(controlKind(spec), controls);
  if (controlsEmpty(fitted)) return spec;
  return { ...spec, controls: fitted };
}
