/** Review 5 f5: the near-camera fade is for smoke only; a spark at the lens keeps its alpha. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PALETTES } from "@gen/design";
import { biomeLook } from "../assets/biomes";
import { Fx3 } from "./fx";
import { NEAR_FADE, Particles, nearFade, packMisc } from "./particles";
import { PCELL } from "./textures";
import type { SharedUniforms } from "./billboard";

const shared = () => ({ uCamRight: { value: new THREE.Vector3(1, 0, 0) }, uCamUp: { value: new THREE.Vector3(0, 1, 0) }, uCamBack: { value: new THREE.Vector3(0, 0, 1) }, uTime: { value: 0 }, uSeeThru: { value: new THREE.Vector4() } }) as unknown as SharedUniforms;

/** What the two instanced draws hold after an update: each particle's packed code and alpha. */
function drawn(ps: Particles): { misc: number; alpha: number }[] {
  const out: { misc: number; alpha: number }[] = [];
  for (const m of ps.group.children as THREE.Mesh[]) {
    const g = m.geometry as THREE.InstancedBufferGeometry;
    const misc = g.getAttribute("aMisc") as THREE.InstancedBufferAttribute;
    const col = g.getAttribute("aCol") as THREE.InstancedBufferAttribute;
    for (let i = 0; i < g.instanceCount; i++) out.push({ misc: misc.array[i * 2 + 1]!, alpha: col.array[i * 4 + 3]! });
  }
  return out;
}

describe("near-camera fade (particles.ts)", () => {
  it("a spark right in front of the lens keeps its alpha; a smoke puff there fades", () => {
    const ps = new Particles(new THREE.Texture(), 64, shared());
    const fx = new Fx3(ps, PALETTES[0]!, biomeLook("forest"), "high");
    fx.sparks(0, 0, 1, 0xffd080, 4);
    ps.update(0);
    const sparks = drawn(ps);
    expect(sparks.length).toBeGreaterThan(0);
    ps.clear();
    fx.puff(0, 0, 1, 0.5, 1, 2, 0x444444, 0.7);
    ps.update(0);
    const smoke = drawn(ps);
    expect(smoke).toHaveLength(1);
    // Half a tile from the camera: inside the fade band's near end.
    const near = 0.5;
    for (const s of sparks) {
      expect(s.misc % 16).toBe(PCELL.spark);
      expect(s.alpha * nearFade(s.misc, near)).toBe(s.alpha);
    }
    expect(smoke[0]!.alpha * nearFade(smoke[0]!.misc, near)).toBeLessThan(smoke[0]!.alpha * 0.05);
    // Far enough away, smoke is drawn in full.
    expect(nearFade(smoke[0]!.misc, NEAR_FADE.to + 0.1)).toBe(1);
  });

  it("the shader decodes the same flags packMisc writes", () => {
    const misc = packMisc({ cell: PCELL.smoke, flat: false, upright: true, smoke: true });
    expect(misc % 16).toBe(PCELL.smoke);
    expect(Math.floor(misc / 32) % 2).toBe(1);
    expect(Math.floor(misc / 16) % 2).toBe(0);
    expect(nearFade(packMisc({ cell: PCELL.glow, flat: true, upright: true }), 0)).toBe(1);
    expect(nearFade(misc, 0)).toBe(0);
  });

  it("the blast's fireball does not fade, its dark rim does", () => {
    const ps = new Particles(new THREE.Texture(), 256, shared());
    const fx = new Fx3(ps, PALETTES[0]!, biomeLook("forest"), "high");
    fx.explosion(0, 0, 2, "fire");
    ps.update(0);
    const d = drawn(ps);
    const smokeCell = d.filter((p) => p.misc % 16 === PCELL.smoke);
    expect(smokeCell.some((p) => p.misc >= 64)).toBe(true);
    expect(smokeCell.some((p) => p.misc < 64)).toBe(true);
    expect(d.filter((p) => p.misc % 16 !== PCELL.smoke).every((p) => p.misc < 64)).toBe(true);
  });
});
