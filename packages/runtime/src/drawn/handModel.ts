import * as THREE from "three";

export type Grip = "grip" | "fist" | "open";
export interface HandMats {
  skin: THREE.Material;
  sleeve: THREE.Material;
  cuff: THREE.Material;
}
type Part = (g: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh;

const CURL: Record<Grip, readonly [number, number, number]> = { open: [0.18, 0.22, 0.16], grip: [0.95, 1.35, 0.85], fist: [1.35, 1.55, 1.1] };
const FINGERS = [[0.0095, 0.031, 0.024, 0.019], [0.01, 0.035, 0.027, 0.02], [0.0095, 0.032, 0.025, 0.019], [0.008, 0.025, 0.019, 0.016]] as const;

const bone = (r0: number, r1: number, len: number): THREE.BufferGeometry => {
  const pts = [new THREE.Vector2(0.0001, -r0)];
  for (let i = 1; i <= 3; i++) pts.push(new THREE.Vector2(Math.sin((i / 3) * Math.PI * 0.5) * r0, -Math.cos((i / 3) * Math.PI * 0.5) * r0));
  for (let i = 0; i <= 3; i++) pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos((i / 3) * Math.PI * 0.5) * r1), len + Math.sin((i / 3) * Math.PI * 0.5) * r1));
  return new THREE.LatheGeometry(pts, 9).rotateX(-Math.PI / 2);
};

function palm(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.5, 14, 10), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2, sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62, wide = 0.036 + 0.0075 * (0.5 - z * 0.5);
    p.setXYZ(i, sq(x) * wide, sq(y) * (0.0155 + 0.002 * z), sq(z) * 0.047 - 0.034);
  }
  g.computeVertexNormals();
  return g;
}

function sleeve(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14, fold = Math.sin(u * 21) * 0.0022 * (1 - u) + Math.sin(u * 9 + 1) * 0.0018;
    pts.push(new THREE.Vector2(0.036 + u * 0.018 + fold, 0.052 + u * 0.27));
  }
  return new THREE.LatheGeometry(pts, 14).rotateX(Math.PI / 2).scale(1.08, 0.92, 1);
}

export function handModel(side: number, grip: Grip, part: Part, m: HandMats): THREE.Group {
  const a = new THREE.Group(), curl = CURL[grip];
  const wrist = part(bone(0.0285, 0.026, 0.075), m.skin);
  wrist.scale.set(1.05, 0.76, 1);
  wrist.position.z = 0.075;
  const band = new THREE.CylinderGeometry(0.0405, 0.0415, 0.03, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.058).scale(1.08, 0.92, 1), rim = new THREE.TorusGeometry(0.0385, 0.0036, 6, 18).translate(0, 0, 0.044).scale(1.08, 0.92, 1);
  a.add(part(sleeve(), m.sleeve), part(band, m.cuff), part(rim, m.cuff), wrist, part(palm(), m.skin));
  FINGERS.forEach(([r, l0, l1, l2], i) => {
    const root = new THREE.Group(), k = 1 + (i === 3 ? 0.12 : i === 0 ? -0.1 : 0);
    root.position.set((i - 1.5) * 0.0195 * side, 0.004 - Math.abs(i - 1.2) * 0.0016, -0.074 + Math.abs(i - 1.2) * 0.0035);
    root.rotation.set(-curl[0] * k, (1.5 - i) * 0.05 * side, 0);
    root.add(part(bone(r * 1.1, r, l0), m.skin));
    const mid = new THREE.Group(), tip = new THREE.Group();
    mid.position.z = -l0;
    mid.rotation.x = -curl[1] * k;
    mid.add(part(bone(r, r * 0.92, l1), m.skin));
    tip.position.z = -l1;
    tip.rotation.x = -curl[2] * k;
    tip.add(part(bone(r * 0.92, r * 0.8, l2), m.skin));
    mid.add(tip);
    root.add(mid);
    a.add(root);
  });
  const base = new THREE.Group(), end = new THREE.Group();
  base.position.set(-0.03 * side, -0.004, -0.016);
  base.rotation.set(grip === "open" ? -0.15 : -0.45, (grip === "open" ? 0.75 : 0.5) * side, 0);
  base.add(part(bone(0.0145, 0.0115, 0.036), m.skin));
  end.position.z = -0.036;
  end.rotation.set(grip === "open" ? -0.1 : -0.35, -(grip === "fist" ? 0.95 : grip === "grip" ? 0.6 : 0.15) * side, 0);
  end.add(part(bone(0.0112, 0.009, 0.026), m.skin));
  base.add(end);
  a.add(base);
  return a;
}
