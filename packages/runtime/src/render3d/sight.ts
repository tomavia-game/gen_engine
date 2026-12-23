import * as THREE from "three";
import { GUARD_VIEW, type GuardSight } from "@gen/spec";
import { SIGHT_ALERT, SIGHT_CALM, SIGHT_EDGE, sightFan } from "../presentation/sight";

interface Fan {
  fill: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  edge: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

export class Sight3 {
  readonly group = new THREE.Group();
  private pool: Fan[] = [];
  private used = 0;

  begin(): void {
    this.used = 0;
  }

  draw(s: GuardSight, x: number, y: number, ground: number): void {
    if (s.rays.length < 2) return;
    const f = (this.pool[this.used] ??= this.make());
    this.used++;
    const pts = sightFan(s, x, y);
    const at = f.fill.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) at.setXYZ(i, pts[i * 2] ?? x, ground, pts[i * 2 + 1] ?? y);
    at.needsUpdate = true;
    f.fill.material.color.set(s.alert ? SIGHT_ALERT : SIGHT_CALM);
    f.fill.visible = f.edge.visible = true;
  }

  end(): void {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i]!.fill.visible = this.pool[i]!.edge.visible = false;
  }

  dispose(): void {
    for (const f of this.pool) {
      f.fill.geometry.dispose();
      f.fill.material.dispose();
      f.edge.geometry.dispose();
      f.edge.material.dispose();
    }
  }

  private make(): Fan {
    const n = GUARD_VIEW.rays + 2;
    const geo = new THREE.BufferGeometry();
    const at = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute("position", at);
    geo.setIndex(Array.from({ length: n - 2 }, (_, i) => [0, i + 2, i + 1]).flat());
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const rim = new THREE.BufferGeometry();
    rim.setAttribute("position", at);
    const edge = new THREE.LineLoop(rim, new THREE.LineBasicMaterial({ color: SIGHT_EDGE, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
    fill.renderOrder = 2;
    edge.renderOrder = 2;
    fill.frustumCulled = edge.frustumCulled = false;
    this.group.add(fill, edge);
    return { fill, edge };
  }
}
