import { SIM_VERSION, type GameSpec } from "@gen/spec";

export function settleSimVersion(spec: GameSpec, stored: number | undefined): void {
  const v = stored ?? SIM_VERSION;
  if (v > 1) spec.meta.sim = v;
  else delete spec.meta.sim;
}
