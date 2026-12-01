/**
 * Low-poly vehicles drawn while a `vehicle:<id>` slot has no directional art:
 * flat-shaded boxes in the vehicle's colour with glass, wheels, bumpers,
 * headlights, tail lights and, for siren vehicles, a light bar. One merged
 * geometry per (kind, colour, siren), vertex-coloured, with a glow channel the
 * vehicle material lights at night or while the siren runs.
 *
 * Local axes: +x forward, +y up, +z to the vehicle's right (sim +y when it
 * heads east). Sizes come from VEHICLE.kind in tuning (length w, width h).
 */
import * as THREE from "three";
import { VEHICLE } from "@gen/spec";
import { darken, lighten, mix } from "../../assets/color";

/** Glow channel values. */
export const GLOW = { None: 0, Head: 1, Tail: 2, SirenA: 3, SirenB: 4, Glass: 5, Hover: 6 } as const;

class Builder {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  glow: number[] = [];
  private c = new THREE.Color();

  /** Axis-aligned box from (x0, y0, z0) to (x1, y1, z1); `taper` narrows the top in z (cabins). */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number, glow = 0, taper = 0, slantF = 0, slantB = 0): void {
    this.c.set(color);
    const tz0 = z0 + taper, tz1 = z1 - taper;
    // Top corners can slant forward and back (windscreens).
    const tx0 = x0 + slantB, tx1 = x1 - slantF;
    const v = {
      a: [x0, y0, z0], b: [x1, y0, z0], c: [x1, y0, z1], d: [x0, y0, z1],
      e: [tx0, y1, tz0], f: [tx1, y1, tz0], g: [tx1, y1, tz1], h: [tx0, y1, tz1],
    };
    const faces: number[][][] = [
      [v.e, v.h, v.g, v.f], // top
      [v.d, v.c, v.g, v.h], // right (+z)
      [v.b, v.a, v.e, v.f], // left (-z)
      [v.c, v.b, v.f, v.g], // front (+x)
      [v.a, v.d, v.h, v.e], // back (-x)
      [v.a, v.b, v.c, v.d], // bottom
    ];
    for (const [p, q, r, s] of faces) {
      const n = new THREE.Vector3().crossVectors(new THREE.Vector3(r![0]! - p![0]!, r![1]! - p![1]!, r![2]! - p![2]!), new THREE.Vector3(s![0]! - q![0]!, s![1]! - q![1]!, s![2]! - q![2]!)).normalize();
      for (const pt of [p, q, r, p, r, s]) {
        this.pos.push(pt![0]!, pt![1]!, pt![2]!);
        this.nrm.push(n.x, n.y, n.z);
        this.col.push(this.c.r, this.c.g, this.c.b);
        this.glow.push(glow);
      }
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aGlow", new THREE.Float32BufferAttribute(this.glow, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const TYRE = 0x1e1e22;
const GLASS = 0x2a3a4c;
const TRIM = 0x2c2c30;

/** Vehicle size in tiles: [length, width]. */
export function vehicleSize(kind: string): [number, number] {
  const k = (VEHICLE.kind as Record<string, { w: number; h: number }>)[kind] ?? VEHICLE.kind.car;
  return [k.w, k.h];
}

export function buildVehicleGeometry(kind: string, color: number, siren: boolean, rider = false): THREE.BufferGeometry {
  const b = new Builder();
  const [L, W] = vehicleSize(kind);
  const l = L / 2, w = W / 2;
  const dark = darken(color, 0.35);
  const wheels = (r: number, xs: number[], inset = 0.02) => {
    for (const x of xs) for (const z of [-w - 0.02 + inset, w - 0.14 - inset]) b.box(x - r, 0, z, x + r, r * 2, z + 0.16, TYRE);
  };
  const lights = (y0: number, y1: number) => {
    b.box(l - 0.04, y0, -w + 0.06, l + 0.02, y1, -w + 0.3, 0xfff6d8, GLOW.Head);
    b.box(l - 0.04, y0, w - 0.3, l + 0.02, y1, w - 0.06, 0xfff6d8, GLOW.Head);
    b.box(-l - 0.02, y0, -w + 0.06, -l + 0.04, y1, -w + 0.26, 0xc0262a, GLOW.Tail);
    b.box(-l - 0.02, y0, w - 0.26, -l + 0.04, y1, w - 0.06, 0xc0262a, GLOW.Tail);
  };
  const bar = (y: number, x = -0.05) => {
    if (!siren) return;
    b.box(x - 0.14, y, -w * 0.55, x + 0.14, y + 0.12, -0.02, 0xd02a2a, GLOW.SirenA);
    b.box(x - 0.14, y, 0.02, x + 0.14, y + 0.12, w * 0.55, 0x2a52e0, GLOW.SirenB);
  };
  switch (kind) {
    case "fast_car": {
      wheels(0.2, [l * 0.62, -l * 0.6]);
      b.box(-l, 0.12, -w, l, 0.46, w, color, 0, 0, 0.12, 0.04);
      b.box(-l * 0.5, 0.46, -w + 0.06, l * 0.25, 0.76, w - 0.06, GLASS, GLOW.Glass, 0.08, 0.28, 0.22);
      b.box(-l * 0.4, 0.76, -w + 0.16, l * 0.0, 0.79, w - 0.16, color);
      b.box(-l * 0.2, 0.465, -0.08, l, 0.47, 0.08, lighten(color, 0.8));
      b.box(-l - 0.03, 0.12, -w + 0.02, -l + 0.06, 0.26, w - 0.02, TRIM);
      lights(0.28, 0.38);
      bar(0.79, -l * 0.2);
      break;
    }
    case "heavy": {
      wheels(0.26, [l * 0.6, -l * 0.55, -l * 0.2]);
      b.box(-l, 0.24, -w, l, 0.7, w, dark);
      // Cab in front, box body behind.
      b.box(l * 0.42, 0.7, -w, l, 1.35, w, color, 0, 0, 0.14, 0);
      b.box(l * 0.55, 0.85, -w - 0.01, l + 0.005, 1.28, w + 0.01, GLASS, GLOW.Glass, 0, 0.14, 0);
      b.box(-l, 0.7, -w, l * 0.4, 1.75, w, mix(color, 0xffffff, 0.08));
      b.box(-l - 0.02, 0.24, -w + 0.04, -l + 0.03, 1.7, w - 0.04, darken(color, 0.15));
      lights(0.5, 0.64);
      bar(1.75, -l * 0.3);
      break;
    }
    case "bike": {
      wheels(0.22, [l * 0.6, -l * 0.6], w - 0.16);
      b.box(-l * 0.7, 0.3, -w * 0.45, l * 0.55, 0.62, w * 0.45, color, 0, 0.04, 0.1, 0.05);
      b.box(-l * 0.5, 0.62, -w * 0.35, -l * 0.05, 0.72, w * 0.35, TRIM);
      b.box(l * 0.45, 0.62, -w * 0.08, l * 0.55, 0.95, w * 0.08, TRIM);
      b.box(l * 0.4, 0.9, -w * 0.6, l * 0.5, 0.95, w * 0.6, TRIM);
      b.box(l * 0.55, 0.62, -0.08, l * 0.62, 0.74, 0.08, 0xfff6d8, GLOW.Head);
      b.box(-l * 0.72, 0.55, -0.06, -l * 0.66, 0.64, 0.06, 0xc0262a, GLOW.Tail);
      if (rider) {
        b.box(-l * 0.4, 0.72, -w * 0.4, l * 0.05, 1.35, w * 0.4, 0x34384a, 0, 0.06);
        b.box(-l * 0.25, 1.35, -0.17, l * 0.05, 1.68, 0.17, 0xe8e2d8);
      }
      bar(0.95, l * 0.45);
      break;
    }
    case "boat": {
      // Hull with a pinched bow, a deck and a little wheelhouse.
      b.box(-l, -0.1, -w, l * 0.55, 0.42, w, color);
      b.box(l * 0.55, -0.1, -w * 0.75, l, 0.42, w * 0.75, color, 0, w * 0.5, 0, 0);
      b.box(-l * 0.9, 0.42, -w * 0.85, l * 0.5, 0.48, w * 0.85, 0xc8a878);
      b.box(-l * 0.45, 0.48, -w * 0.55, l * 0.05, 1.05, w * 0.55, 0xeeeeea);
      b.box(-l * 0.1, 0.62, -w * 0.56, l * 0.06, 0.92, w * 0.56, GLASS, GLOW.Glass);
      b.box(l * 0.9, 0.42, -0.06, l, 0.5, 0.06, 0xfff6d8, GLOW.Head);
      break;
    }
    case "cart": {
      wheels(0.42, [-l * 0.25]);
      b.box(-l, 0.45, -w, l * 0.5, 0.75, w, 0x8a5a34);
      b.box(-l, 0.75, -w, l * 0.5, 1.6, w, mix(color, 0xeeeedd, 0.6), 0, 0.12);
      b.box(l * 0.5, 0.5, -0.05, l, 0.58, 0.05, 0x6a4a2a);
      break;
    }
    case "hover": {
      b.box(-l, 0.35, -w, l, 0.72, w, color, 0, 0.04, 0.18, 0.05);
      b.box(-l * 0.35, 0.72, -w + 0.1, l * 0.2, 0.98, w - 0.1, GLASS, GLOW.Glass, 0.08, 0.15, 0.1);
      b.box(-l * 0.8, 0.22, -w * 0.8, l * 0.8, 0.35, w * 0.8, 0x5ae0ff, GLOW.Hover);
      lights(0.48, 0.6);
      bar(0.98);
      break;
    }
    case "car":
    default: {
      wheels(0.23, [l * 0.6, -l * 0.6]);
      b.box(-l, 0.16, -w, l, 0.6, w, color, 0, 0, 0.06, 0.03);
      b.box(-l * 0.55, 0.6, -w + 0.05, l * 0.35, 0.98, w - 0.05, GLASS, GLOW.Glass, 0.08, 0.22, 0.12);
      b.box(-l * 0.48, 0.98, -w + 0.14, l * 0.14, 1.02, w - 0.14, color);
      b.box(l - 0.04, 0.16, -w + 0.02, l + 0.05, 0.3, w - 0.02, TRIM);
      b.box(-l - 0.05, 0.16, -w + 0.02, -l + 0.04, 0.3, w - 0.02, TRIM);
      lights(0.38, 0.5);
      bar(1.02, -l * 0.18);
      break;
    }
  }
  return b.geometry();
}

export interface VehicleUniforms {
  uLamps: { value: number };
  uSirenA: { value: number };
  uSirenB: { value: number };
  uFlash: { value: number };
}

export function makeVehicleMaterial(): { mat: THREE.MeshLambertMaterial; u: VehicleUniforms } {
  const u: VehicleUniforms = { uLamps: { value: 0 }, uSirenA: { value: 0 }, uSirenB: { value: 0 }, uFlash: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = "attribute float aGlow;\nvarying float vGlow;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
    sh.fragmentShader =
      "uniform float uLamps, uSirenA, uSirenB, uFlash;\nvarying float vGlow;\n" +
      sh.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
float gk = floor(vGlow + 0.5);
if (gk == 1.0) totalEmissiveRadiance += vec3(1.0, 0.95, 0.8) * (0.12 + 1.4 * uLamps);
else if (gk == 2.0) totalEmissiveRadiance += vec3(1.0, 0.1, 0.08) * (0.2 + 1.0 * uLamps);
else if (gk == 3.0) totalEmissiveRadiance += vec3(1.0, 0.12, 0.1) * uSirenA * 2.2;
else if (gk == 4.0) totalEmissiveRadiance += vec3(0.15, 0.35, 1.0) * uSirenB * 2.2;
else if (gk == 5.0) totalEmissiveRadiance += vec3(0.25, 0.32, 0.4) * 0.12;
else if (gk == 6.0) totalEmissiveRadiance += vec3(0.3, 0.9, 1.0) * 1.2;
totalEmissiveRadiance += vec3(1.0) * uFlash;`,
      );
  };
  mat.customProgramCacheKey = () => "open-vehicle";
  return { mat, u };
}
