import * as THREE from "three";
import type { ScarGround } from "../scars/ground";

function drape(tops: THREE.BufferGeometry, w: number, h: number): THREE.BufferGeometry {
  const at = tops.getAttribute("position"), uv = new Float32Array(at.count * 2), all = tops.getIndex()!.array, first = tops.groups[0];
  for (let i = 0; i < at.count; i++) uv.set([at.getX(i) / w, at.getZ(i) / h], i * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", at.clone());
  geo.setAttribute("normal", tops.getAttribute("normal").clone());
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(Array.from(all.slice(first?.start ?? 0, (first?.start ?? 0) + (first?.count ?? all.length))));
  return geo;
}

export function scarCover(ground: ScarGround, area: { w: number; h: number }, tops: THREE.BufferGeometry | undefined): { group: THREE.Group; dispose(): void } {
  const map = new THREE.CanvasTexture(ground.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.flipY = false;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  const flat = new THREE.PlaneGeometry(area.w, area.h);
  flat.rotateX(-Math.PI / 2);
  flat.translate(area.w / 2, 0.008, area.h / 2);
  const uv = flat.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const geos = [flat, ...(tops ? [drape(tops, area.w, area.h)] : [])];
  const mat = new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const group = new THREE.Group();
  for (const geo of geos) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = -1;
    group.add(mesh);
  }
  return {
    group,
    dispose() {
      map.dispose();
      mat.dispose();
      for (const g of geos) g.dispose();
    },
  };
}
