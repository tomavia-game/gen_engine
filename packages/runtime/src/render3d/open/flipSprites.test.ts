import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { AssetLibrary } from "../../assets/library";
import { makeShared } from "../billboard";
import type { Frame3, TexBridge } from "../textures";
import { FxArt3 } from "./fxArt";
import { FIRE_NEAR_FADE, FLIP_VERT, QUAD_GLSL, flipNearFade, type FlipLayer } from "./flipSprites";
import { NEAR_FADE } from "../particles";

/**
 * The painted flame and smoke sprites as the GPU gets them (review of fb72baa9: a mirrored flame
 * was sent with a negative width, which reversed the quad's winding, so three.js culled it, and the
 * shader's mirrored u un-mirrored it again). The corners are computed with the shader's own
 * expressions (QUAD_GLSL, from which the vertex shader is built) on the instance data FxArt3 wrote.
 */

type V4 = { x: number; y: number; z: number; w: number };
type V2 = { x: number; y: number };
const glsl = (e: string) => new Function("position", "uv", "aPos", "aSize", "abs", `return ${e};`) as (p: V2, uv: V2, a: V4, s: V2, abs: (n: number) => number) => number;
const QX = glsl(QUAD_GLSL.qx), QY = glsl(QUAD_GLSL.qy), UX = glsl(QUAD_GLSL.ux);

/** Six frames side by side in one sheet, each a little taller than wide, pivot at the foot. */
function fakeArt(): { lib: AssetLibrary; tex: TexBridge } {
  const t = new THREE.Texture();
  const frames: Frame3[] = Array.from({ length: 6 }, (_, i) => ({ tex: t, uv: new THREE.Vector4(i / 6, 0, 1 / 6, 1), ax: 0.5, ay: 1, w: 64, h: 96 }));
  const lib = { has: (k: string) => k === "fx:fire" || k === "fx:smoke", visual: () => ({ placeholder: false }) } as unknown as AssetLibrary;
  const tex = { frames: () => ({ idle: frames }) } as unknown as TexBridge;
  return { lib, tex };
}

interface Corner {
  qx: number;
  qy: number;
  /** u within the frame, 0 (its left edge) to 1. */
  u: number;
}

/** Each instance's triangles, its corners computed by the shader's expressions from the layer's buffers. */
function quads(layer: FlipLayer): { w: number; tris: Corner[][] }[] {
  const g = layer.mesh.geometry as THREE.InstancedBufferGeometry;
  const pos = g.getAttribute("position"), uv = g.getAttribute("uv"), idx = g.index!;
  const aPos = g.getAttribute("aPos"), aSize = g.getAttribute("aSize");
  const out: { w: number; tris: Corner[][] }[] = [];
  for (let i = 0; i < g.instanceCount; i++) {
    const a = { x: aPos.getX(i), y: aPos.getY(i), z: aPos.getZ(i), w: aPos.getW(i) };
    const s = { x: aSize.getX(i), y: aSize.getY(i) };
    const corner = (k: number): Corner => {
      const p = { x: pos.getX(k), y: pos.getY(k) }, t = { x: uv.getX(k), y: uv.getY(k) };
      return { qx: QX(p, t, a, s, Math.abs), qy: QY(p, t, a, s, Math.abs), u: UX(p, t, a, s, Math.abs) };
    };
    const tris: Corner[][] = [];
    for (let j = 0; j < idx.count; j += 3) tris.push([corner(idx.getX(j)), corner(idx.getX(j + 1)), corner(idx.getX(j + 2))]);
    out.push({ w: a.w, tris });
  }
  return out;
}

/** Twice the signed area in (camera right, world up): positive is counter-clockwise, the side facing the camera. */
const area = ([a, b, c]: Corner[]) => (b!.qx - a!.qx) * (c!.qy - a!.qy) - (c!.qx - a!.qx) * (b!.qy - a!.qy);

/** The u sampled at the quad's leftmost corners on screen (0: the frame's left edge, as painted). */
function leftU(tris: Corner[][]): number {
  const all = tris.flat();
  const minX = Math.min(...all.map((c) => c.qx));
  const us = all.filter((c) => Math.abs(c.qx - minX) < 1e-9).map((c) => c.u);
  return us.reduce((t, u) => t + u, 0) / us.length;
}

function drawn(): { art: FxArt3; fire: FlipLayer; smoke: FlipLayer } {
  const { lib, tex } = fakeArt();
  const art = new FxArt3(lib, tex, makeShared(), () => 0, "high");
  // Phase 0.2 is drawn as painted, phase 0.8 mirrored (fxArt.ts); the second puff is mirrored too.
  art.flame(0, 0, 0, 1.5, 0.2);
  art.flame(1, 0, 0, 1.5, 0.8);
  art.puff(0, 0, 0, 1, 1, 3, 0x808080, 1);
  art.puff(1, 0, 0, 1, 1, 3, 0x808080, 1);
  art.update(0.05);
  return { art, fire: art.fire, smoke: art.smoke };
}

describe("painted flame and smoke sprites (flipSprites.ts)", () => {
  it("builds its vertex shader from the quad expressions the tests evaluate", () => {
    for (const e of Object.values(QUAD_GLSL)) expect(FLIP_VERT).toContain(e);
  });

  it("never sends a sprite with a winding its material culls: a mirrored flame or puff is drawn", () => {
    const { fire, smoke } = drawn();
    for (const layer of [fire, smoke]) {
      const qs = quads(layer);
      expect(qs).toHaveLength(2);
      const side = (layer.mesh.material as THREE.Material).side;
      const shows = (t: Corner[]) => side === THREE.DoubleSide || (side === THREE.FrontSide ? area(t) > 0 : area(t) < 0);
      const culled = qs.filter((q) => !q.tris.every(shows)).length;
      expect(`${layer.kind}: ${culled} of ${qs.length} sprites culled`).toBe(`${layer.kind}: 0 of ${qs.length} sprites culled`);
    }
  });

  it("mirrors a mirrored sprite's picture: its left edge samples the frame's right edge, at the same size and place", () => {
    const { fire, smoke } = drawn();
    for (const layer of [fire, smoke]) {
      // Flames are written in the order asked; puffs newest first.
      const qs = quads(layer);
      const [plain, mirrored] = layer === fire ? qs : [qs[1], qs[0]];
      expect(leftU(plain!.tris)).toBeCloseTo(0, 6);
      expect(leftU(mirrored!.tris)).toBeCloseTo(1, 6);
      // The quad stays round its pivot (the middle of the frame) with a positive extent: the mirror changes the picture only.
      for (const q of [plain!, mirrored!]) {
        const xs = q.tris.flat().map((c) => c.qx);
        expect(Math.max(...xs)).toBeGreaterThan(0);
        expect(Math.min(...xs)).toBeCloseTo(-Math.max(...xs), 6);
      }
    }
  });

  it("fades flames and smoke at the lens (first person inside a burning vehicle), flames over a shorter band", () => {
    for (const k of ["fire", "smoke"] as const) {
      expect(flipNearFade(k, 0.1)).toBe(0);
      expect(flipNearFade(k, 5)).toBe(1);
    }
    // A flame a step from the camera shows whole; one at the seat does not show.
    expect(flipNearFade("fire", FIRE_NEAR_FADE.to)).toBe(1);
    expect(flipNearFade("fire", 0.3)).toBe(0);
    expect(flipNearFade("fire", 1)).toBeGreaterThan(flipNearFade("smoke", 1));
    // The shader carries both bands.
    for (const f of [FIRE_NEAR_FADE, NEAR_FADE]) expect(FLIP_VERT).toContain(`smoothstep(${f.from}`);
  });
});
