/** Issue #143: fog weather draws faint banks on the ground away from the player, never sprites over the lens. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PALETTES } from "@gen/design";
import { biomeLook } from "../assets/biomes";
import { rgb } from "../assets/color";
import { Particles, viewShare } from "./particles";
import { FOG_BANK_RING, Weather3 } from "./weather";
import type { SharedUniforms } from "./billboard";

const shared = () => ({ uCamRight: { value: new THREE.Vector3(1, 0, 0) }, uCamUp: { value: new THREE.Vector3(0, 1, 0) }, uCamBack: { value: new THREE.Vector3(0, 0, 1) }, uTime: { value: 0 }, uSeeThru: { value: new THREE.Vector4() } }) as unknown as SharedUniforms;

/** A camera `back` tiles behind the point (fx, fy) at `height`, looking at it, as the chase (low) and overhead (high) rigs do. */
function camAt(fx: number, fy: number, back: number, height: number): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 500);
  c.position.set(fx, height, fy + back);
  c.lookAt(fx, 0.8, fy);
  c.updateMatrixWorld(true);
  return c;
}

describe("viewShare", () => {
  it("is the clipped screen share of a polygon in view space", () => {
    const c = camAt(0, 0, 10, 0);
    // A quad facing the camera that fills exactly the view at depth 10.
    const h = Math.tan((55 * Math.PI) / 360) * 10, w = h * (16 / 9);
    const full = [new THREE.Vector3(-w, -h, -10), new THREE.Vector3(w, -h, -10), new THREE.Vector3(w, h, -10), new THREE.Vector3(-w, h, -10)];
    expect(viewShare(full, c)).toBeCloseTo(1, 3);
    const quarter = full.map((p) => new THREE.Vector3(p.x / 2, p.y / 2, p.z));
    expect(viewShare(quarter, c)).toBeCloseTo(0.25, 3);
    // Twice the view, clipped: still the whole view; wholly behind the camera: nothing.
    expect(viewShare(full.map((p) => new THREE.Vector3(p.x * 2, p.y * 2, p.z)), c)).toBeCloseTo(1, 3);
    expect(viewShare(full.map((p) => new THREE.Vector3(p.x, p.y, 10)), c)).toBe(0);
  });
});

describe("fog weather (#143)", () => {
  const run = (seconds: number) => {
    const ps = new Particles(new THREE.Texture(), 1400, shared());
    const w = new Weather3(ps, PALETTES[0]!, biomeLook("downtown"), "high", true);
    w.tint = 0xc9ced4;
    w.set("fog");
    for (let i = 0; i < seconds * 60; i++) w.update(1 / 60, 50, 50);
    return ps;
  };

  it("lays thin, faint banks on the ground in a ring away from the player, in the haze colour", () => {
    const ps = run(12);
    const live = (ps as unknown as { ps: { x: number; y: number; z: number; flat: boolean; alpha: number; color: number }[] }).ps;
    expect(live.length).toBeGreaterThan(10);
    for (const p of live) {
      expect(p.flat).toBe(true);
      expect(p.z).toBeLessThan(0.1);
      expect(p.alpha).toBeLessThanOrEqual(0.08);
      // They drift slowly, so the ring's inner edge is kept to within a tile or two.
      expect(Math.hypot(p.x - 50, p.y - 50)).toBeGreaterThan(FOG_BANK_RING[0] - 3);
      const [r, g, b] = rgb(p.color);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(20);
    }
  });

  it("never covers more than a small share of the view in the chase, first-person or overhead camera", () => {
    const ps = run(12);
    for (const [back, height] of [[5, 2.2], [0.01, 1.6], [16, 22]] as const) {
      const c = ps.cover(camAt(50, 50, back, height));
      // A visible piece, faint as it is, stays small; nothing hangs over the lens.
      expect(c.share * c.alpha).toBeLessThan(0.01);
      expect(c.share).toBeLessThan(0.25);
    }
  });
});
