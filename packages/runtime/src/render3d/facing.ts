/**
 * Which way a sprite faces as a horizon camera sees it (F1, docs/FLESHOUT.md).
 *
 * The overhead camera looks down at a small angle off north, so the R1 rule "mirror an
 * art-facing-right sprite when the entity faces west" (`EntityView.facing`) reads right.
 * A chase or first-person camera turns freely: an entity walking east seen from the east
 * walks toward the viewer, and one walking north seen from the west walks right. Here the
 * choice is made from the angle between where the entity faces (`EntityView.dir`) and
 * where the camera looks:
 *
 * - `view`: "front" (toward the camera), "back" (away) or "side";
 * - `index`: the directional frame (0 toward the viewer .. 4 away), as vehicles use;
 * - `flip`: mirror an art-facing-right sprite, when the entity moves to screen left.
 *
 * Sprites with a five-frame `dir` set use `index`; everything else uses `flip`, so a
 * character drawn side on walks the right way across the screen at any camera heading.
 */
import { dirFrame } from "./open/vehicles";

export interface ViewFacing {
  view: "front" | "back" | "side";
  index: number;
  flip: boolean;
}

/**
 * `dir` is the entity's heading in sim radians (0 east, pi/2 south); `camYaw` the camera
 * yaw (0 looks north, clockwise on screen). `facing` (+1 or -1) breaks the tie when the
 * entity faces straight toward or away from the camera.
 */
export function viewFacing(dir: number, camYaw: number, facing = 1): ViewFacing {
  const { i } = dirFrame(dir, camYaw);
  // Screen right on the ground is (cos yaw, sin yaw); the sign of the heading along it is the walk across the screen.
  const across = Math.cos(dir) * Math.cos(camYaw) + Math.sin(dir) * Math.sin(camYaw);
  const view = i <= 1 ? "front" : i >= 3 ? "back" : "side";
  return { view, index: i, flip: across < -0.15 ? true : across > 0.15 ? false : facing < 0 };
}
