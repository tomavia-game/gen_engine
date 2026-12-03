/**
 * World point to screen for the HUD (`Renderer.worldToScreen`, `HudProps.project`),
 * correct for a camera that can look away from the point (F1 chase and first person).
 *
 * A perspective divide mirrors a point behind the camera to the wrong side of the
 * screen, which would pin an objective marker on screen while the target is behind the
 * player. A point in front projects as usual; a point behind (or on the camera plane)
 * is clamped to the bottom edge of the screen (D2), on the side it lies (the far corner
 * when it is well to one side), so the HUD's edge arrow (`ui/waypoint.ts`) sits at the
 * bottom pointing to that side: "turn around". Clamped, never far off screen, so a label
 * placed at the point stays where the player can read it.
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
  // Behind: on the bottom edge, toward the side it lies on.
  const side = Math.max(-1, Math.min(1, v.x / Math.max(1e-3, Math.abs(v.z) + Math.abs(v.x))));
  return { x: Math.max(0, Math.min(w, w / 2 + side * w)), y: h, behind: true };
}
