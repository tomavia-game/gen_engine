import { flatFeelView, flatHandlingOf, type FlatCameraFeel, type GameSpec } from "@gen/spec";

export const FEEL_FX = {
  dip: { decay: 9, max: 0.8 },
  streak: { from: 0.82, every: 0.035, life: 0.2, size: 0.09, reach: 1.1 },
  skid: { speed: 2.5, every: 0.05, size: 0.26 },
  squashMax: 0.6,
  ghostEvery: 0.03,
} as const;

export function cameraFeelFor(spec: GameSpec, view: "side" | "top"): FlatCameraFeel | null {
  const h = flatHandlingOf(spec);
  return h && flatFeelView(h.model) === view ? h.camera : null;
}
