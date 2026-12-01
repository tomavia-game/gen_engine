// How much ground the open-world orbit camera shows, for the sim's "on screen" rules (spawn
// fairness, despawn). Casts the four screen corners and edge midpoints onto the ground at the
// focus height and reports, per aspect, the farthest visible ground point from the player (the
// radius a spawn must stay outside to be off screen at any camera heading) and the box ahead,
// behind and to each side. Pure geometry from OrbitCam, no WebGL.
// Usage: npx tsx scripts/view-extent.ts
import * as THREE from "three";
import { OrbitCam } from "../src/render3d/open/orbitCam";

const aspects: [string, number, number][] = [
  ["16:9 desktop", 1280, 720],
  ["phone landscape 19.5:9", 844, 390],
  ["phone portrait 9:19.5", 390, 844],
];

function extent(cam: OrbitCam, w: number, h: number) {
  cam.resize(w, h);
  cam.place();
  const c = cam.cam;
  c.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let far = 0, ahead = 0, behind = 0, side = 0;
  const fwd = new THREE.Vector2(Math.sin(cam.yaw), -Math.cos(cam.yaw));
  const right = new THREE.Vector2(Math.cos(cam.yaw), Math.sin(cam.yaw));
  for (const sx of [-1, -0.5, 0, 0.5, 1])
    for (const sy of [-1, -0.5, 0, 0.5, 1]) {
      ray.setFromCamera(new THREE.Vector2(sx, sy), c);
      const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
      // A corner above the horizon sees to the fog: count it as the draw radius.
      const d = p ? new THREE.Vector2(p.x - cam.fx, p.z - cam.fy) : fwd.clone().multiplyScalar(96);
      far = Math.max(far, d.length());
      ahead = Math.max(ahead, d.dot(fwd));
      behind = Math.max(behind, -d.dot(fwd));
      side = Math.max(side, Math.abs(d.dot(right)));
    }
  return { far: +far.toFixed(1), ahead: +ahead.toFixed(1), behind: +behind.toFixed(1), side: +side.toFixed(1) };
}

for (const [name, w, h] of aspects) {
  const foot = new OrbitCam();
  foot.resize(w, h);
  foot.snap(0, 0, { x: 0, y: 0, w: 1, h: 1 }, false);
  for (let i = 0; i < 120; i++) foot.update(1 / 60, 0, 0, 0, 0, { x: 0, y: 0, w: 1, h: 1 }, false);
  const onFoot = extent(foot, w, h);
  const car = new OrbitCam();
  car.resize(w, h);
  car.drive = { heading: -Math.PI / 2, speed: 22 };
  car.snap(0, 0, { x: 0, y: 0, w: 1, h: 1 }, false);
  // Settle the drive blend and pull-back at top speed.
  for (let i = 0; i < 600; i++) car.update(1 / 60, 0, 0, 0, -22, { x: 0, y: 0, w: 1, h: 1 }, false);
  car.fx = 0;
  car.fy = 0;
  const driving = extent(car, w, h);
  console.log(`${name.padEnd(24)} on foot ${JSON.stringify(onFoot)}  driving at 22 t/s ${JSON.stringify(driving)}`);
}
