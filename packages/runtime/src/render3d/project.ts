import * as THREE from "three";

const tmp = new THREE.Vector3();

export interface Projected {
  x: number;
  y: number;
  behind: boolean;
}

export function projectPoint(p: THREE.Vector3, cam: THREE.PerspectiveCamera, w: number, h: number): Projected {
  const v = tmp.copy(p).applyMatrix4(cam.matrixWorldInverse);
  if (v.z < -cam.near) {
    v.applyMatrix4(cam.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, behind: false };
  }
  const side = Math.max(-1, Math.min(1, v.x / Math.max(1e-3, Math.abs(v.z) + Math.abs(v.x))));
  return { x: Math.max(0, Math.min(w, w / 2 + side * w)), y: h, behind: true };
}
