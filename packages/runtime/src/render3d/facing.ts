import { dirFrame } from "./open/vehicles";

export interface ViewFacing {
  view: "front" | "back" | "side";
  index: number;
  flip: boolean;
}

export function viewFacing(dir: number, camYaw: number, facing = 1): ViewFacing {
  const { i } = dirFrame(dir, camYaw);
  const across = Math.cos(dir) * Math.cos(camYaw) + Math.sin(dir) * Math.sin(camYaw);
  const view = i <= 1 ? "front" : i >= 3 ? "back" : "side";
  return { view, index: i, flip: across < -0.15 ? true : across > 0.15 ? false : facing < 0 };
}
