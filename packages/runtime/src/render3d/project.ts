/**
 * World point to screen for the HUD (`Renderer.worldToScreen`, `HudProps.project`),
 * correct for a camera that can look away from the point (F1 chase and first person).
 *
 * A perspective divide mirrors a point behind the camera to the wrong side of the
 * screen, which would pin an objective marker on screen while the target is behind the
 * player. A point in front projects as usual; a point behind (or on the camera plane)
 * goes far outside the bottom edge, on the side it lies, so the HUD's edge arrow
 * (`ui/waypoint.ts`) points down and to that side: "turn around".
 */
import * as THREE from "three";

const tmp = new THREE.Vector3();

export interface Projected {
  x: number;
  y: number;
  /** True when the point is behind the camera (the coordinates are an edge direction). */
  behind: boolean;
}

/** Project a world point (three's axes) to CSS pixels of a w x h view. `cam` must have current matrices. */
export function projectPoint(p: THREE.Vector3, cam: THREE.PerspectiveCamera, w: number, h: number): Projected {
  const v = tmp.copy(p).applyMatrix4(cam.matrixWorldInverse);
  if (v.z < -cam.near) {
    v.applyMatrix4(cam.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, behind: false };
  }
  // Behind: the side it lies on, pushed far below the screen.
  const side = Math.max(-1, Math.min(1, v.x / Math.max(1e-3, Math.abs(v.z) + Math.abs(v.x))));
  return { x: w / 2 + side * w * 2, y: h * 4, behind: true };
}
