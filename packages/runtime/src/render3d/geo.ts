import * as THREE from "three";
import { hash01 } from "../assets/hash";

export class Geo {
  pos: number[] = [];
  uv: number[] = [];
  colr: number[] = [];
  idx: number[] = [];
  groups: { start: number; count: number; mat: number }[] = [];
  owner = -1;
  private owners: number[] = [];
  private gStart = 0;
  private built: THREE.BufferGeometry | null = null;

  quad(p: number[][], w: number[][], shade: number[], c: THREE.Color): void {
    const b = this.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      this.pos.push(p[i]![0]!, p[i]![1]!, p[i]![2]!);
      this.uv.push(w[i]![0]!, w[i]![1]!);
      const s = shade[i]!;
      this.colr.push(c.r * s, c.g * s, c.b * s);
    }
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    this.owners.push(this.owner);
  }

  group(mat: number): void {
    const n = this.idx.length - this.gStart;
    if (n > 0) this.groups.push({ start: this.gStart, count: n, mat });
    this.gStart = this.idx.length;
  }

  cut(cell: number): void {
    const index = this.built?.index;
    if (!index) return;
    for (let q = this.owners.indexOf(cell); q >= 0; q = this.owners.indexOf(cell, q + 1)) {
      for (let k = 0; k < 6; k++) index.setX(q * 6 + k, 0);
      index.needsUpdate = true;
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aWorld", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.colr, 3));
    g.setIndex(this.idx);
    for (const gr of this.groups) g.addGroup(gr.start, gr.count, gr.mat);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    this.built = g;
    this.pos = [];
    this.uv = [];
    this.colr = [];
    return g;
  }
}

type Height = number | ((x: number, y: number) => number);
type InSet = (x: number, y: number) => boolean;
const SHADE = [0.55, 0.55, 1.08, 1.08];

export function extrudeCell(geo: Geo, part: 0 | 1, x: number, y: number, inSet: InSet, h: Height, topCol: THREE.Color, sideCol: THREE.Color, base = 0): void {
  const t = typeof h === "number" ? h : h(x, y);
  if (part === 0) {
    const v = 0.92 + hash01(x, y, 3) * 0.12;
    geo.quad([[x, t, y + 1], [x + 1, t, y + 1], [x + 1, t, y], [x, t, y]], [[x, y + 1], [x + 1, y + 1], [x + 1, y], [x, y]], [v, v, v, v], topCol);
    return;
  }
  if (!inSet(x, y + 1)) geo.quad([[x, base, y + 1], [x + 1, base, y + 1], [x + 1, t, y + 1], [x, t, y + 1]], [[x, -base], [x + 1, -base], [x + 1, -t], [x, -t]], SHADE, sideCol);
  if (!inSet(x, y - 1)) geo.quad([[x + 1, base, y], [x, base, y], [x, t, y], [x + 1, t, y]], [[x + 1, -base], [x, -base], [x, -t], [x + 1, -t]], SHADE.map((s) => s * 0.8), sideCol);
  if (!inSet(x + 1, y)) geo.quad([[x + 1, base, y + 1], [x + 1, base, y], [x + 1, t, y], [x + 1, t, y + 1]], [[y + 1, -base], [y, -base], [y, -t], [y + 1, -t]], SHADE.map((s) => s * 0.9), sideCol);
  if (!inSet(x - 1, y)) geo.quad([[x, base, y], [x, base, y + 1], [x, t, y + 1], [x, t, y]], [[y, -base], [y + 1, -base], [y + 1, -t], [y, -t]], SHADE.map((s) => s * 0.95), sideCol);
}

export function extrude(geo: Geo, rect: [number, number, number, number], inSet: InSet, h: Height, topCol: THREE.Color, sideCol: THREE.Color, span = 0): void {
  const [x0, y0, x1, y1] = rect;
  for (const part of [0, 1] as const) {
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (!inSet(x, y)) continue;
        geo.owner = span && x >= 0 && x < span && y >= 0 ? y * span + x : -1;
        extrudeCell(geo, part, x, y, inSet, h, topCol, sideCol);
      }
    geo.group(part);
  }
}
