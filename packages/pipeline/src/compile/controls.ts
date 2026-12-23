import { controlKind, controlsEmpty, fitControls, type ControlsSpec, type GameSpec } from "@gen/spec";

export function applyControls(spec: GameSpec, controls: ControlsSpec | undefined): GameSpec {
  if (!controls) return spec;
  const fitted = fitControls(controlKind(spec), controls);
  if (controlsEmpty(fitted)) return spec;
  return { ...spec, controls: fitted };
}
