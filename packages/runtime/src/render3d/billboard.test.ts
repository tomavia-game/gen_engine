import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CAMERA } from "@gen/spec";
import { CARD_NEAR_FADE, SCENERY_NEAR_FADE, buildBatch, cardNearFade, makeBillboardMaterial, makeShared, nearCardGlsl, personToShow } from "./billboard";

/** Run a material's onBeforeCompile on three's own Lambert or depth shader text, as the renderer would. */
function compiled(mat: THREE.Material, lib: "lambert" | "depth"): { vertex: string; fragment: string } {
  const src = THREE.ShaderLib[lib];
  const sh = { uniforms: {}, vertexShader: src.vertexShader, fragmentShader: src.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  mat.onBeforeCompile(sh, undefined as unknown as THREE.WebGLRenderer);
  return { vertex: sh.vertexShader, fragment: sh.fragmentShader };
}

describe("scenery cards' lens fade (#194)", () => {
  it("is gone at the lens, whole beyond the band, and monotonic and continuous in between", () => {
    expect(cardNearFade(0)).toBe(0);
    expect(cardNearFade(CARD_NEAR_FADE.from)).toBe(0);
    expect(cardNearFade(CARD_NEAR_FADE.to)).toBe(1);
    expect(cardNearFade(20)).toBe(1);
    let prev = 0;
    for (let d = 0; d <= 2; d += 0.01) {
      const a = cardNearFade(d);
      expect(a).toBeGreaterThanOrEqual(prev);
      // Continuous: no step larger than the smoothstep's steepest slope (1.5 / band) allows.
      expect(a - prev).toBeLessThanOrEqual((1.5 / (CARD_NEAR_FADE.to - CARD_NEAR_FADE.from)) * 0.01 + 1e-9);
      prev = a;
    }
  });

  it("hides a tuft on the player's own tile and keeps the next tile's plant nearly whole", () => {
    const eye = CAMERA.eye.foot;
    // A tuft a quarter and two fifths of a tile ahead, its top just under the eye.
    expect(cardNearFade(Math.hypot(0.25, eye - 0.9))).toBe(0);
    expect(cardNearFade(Math.hypot(0.4, eye - 0.8))).toBeLessThan(0.2);
    // A plant on the next tile, a tile ahead: from its top to its foot.
    expect(cardNearFade(Math.hypot(0.9, eye - 0.8))).toBeGreaterThan(0.85);
    expect(cardNearFade(Math.hypot(0.9, eye))).toBe(1);
    // The chase camera stands CAMERA.chase.back tiles behind: nothing near the player fades.
    expect(cardNearFade(CAMERA.chase.back - 1)).toBe(1);
  });

  it("decor takes a wider band: a decor card a tile from the eye is still thin, gone by half a tile", () => {
    expect(cardNearFade(SCENERY_NEAR_FADE.from, "scenery")).toBe(0);
    expect(cardNearFade(SCENERY_NEAR_FADE.to, "scenery")).toBe(1);
    expect(cardNearFade(1, "scenery")).toBeLessThan(0.35);
    for (let d = 0; d <= 2.5; d += 0.05) expect(cardNearFade(d, "scenery")).toBeLessThanOrEqual(cardNearFade(d, "block") + 1e-12);
    expect(cardNearFade(CAMERA.chase.back - 1, "scenery")).toBe(1);
  });

  it("the shader uses the same constants and the fragment's own view-space distance", () => {
    for (const [kind, b] of [["block", CARD_NEAR_FADE], ["scenery", SCENERY_NEAR_FADE]] as const) {
      const g = nearCardGlsl(kind);
      expect(g).toContain(`smoothstep(${b.from}`);
      expect(g).toContain(`${b.to}`);
      expect(g).toContain("length(vEyeP)");
    }
  });

  it("is wired into scenery batches only when asked, and never into the shadow pass", () => {
    const tex = new THREE.Texture();
    const card = { x: 0, y: 0, z: 0, w: 1, h: 1, uv: new THREE.Vector4(0, 0, 1, 1), ax: 0.5, ay: 1, flip: false, sway: 0, color: new THREE.Color(1, 1, 1) };
    const on = buildBatch(tex, [card], makeShared(), { lean: 0.35, castShadow: true, seeThru: true, nearFade: "scenery" });
    const off = buildBatch(tex, [card], makeShared(), { lean: 0.35, castShadow: true, seeThru: true });
    const a = compiled(on.material as THREE.Material, "lambert");
    expect(a.vertex).toContain("vEyeP = mvPosition.xyz;");
    expect(a.fragment).toContain("nearCard();");
    expect(a.fragment).toContain("void nearCard()");
    expect(a.fragment).toContain(`smoothstep(${SCENERY_NEAR_FADE.from}`);
    const blk = buildBatch(tex, [card], makeShared(), { lean: 0.35, castShadow: true, seeThru: true, nearFade: "block" });
    expect((blk.material as THREE.Material).customProgramCacheKey()).not.toBe((on.material as THREE.Material).customProgramCacheKey());
    expect(compiled(off.material as THREE.Material, "lambert").fragment).not.toContain("nearCard");
    expect(compiled(on.customDepthMaterial!, "depth").fragment).not.toContain("nearCard");
    // Distinct programs: a cached program without the fade must not be reused for one with it.
    expect((on.material as THREE.Material).customProgramCacheKey()).not.toBe((off.material as THREE.Material).customProgramCacheKey());
    // Entities (people, animals, items) make their materials without it.
    const ent = makeBillboardMaterial({ map: tex, shared: makeShared(), lean: 0.4, fade: true });
    expect(compiled(ent.mat, "lambert").fragment).not.toContain("nearCard");
  });
});

describe("the person of a room behind its furniture (#327)", () => {
  it("scenery that opens for the player opens for the person too, and only such scenery", () => {
    const map = new THREE.Texture();
    const shared = makeShared();
    expect(shared.uSeePerson.value.w).toBe(0);
    const scenery = makeBillboardMaterial({ map, shared, instanced: true, seeThru: true });
    expect(compiled(scenery.mat, "lambert").fragment).toContain("seePerson(vViewDepth);");
    expect(compiled(scenery.depth, "depth").fragment).not.toContain("seePerson");
    expect(compiled(makeBillboardMaterial({ map, shared }).mat, "lambert").fragment).not.toContain("seePerson");
  });

  it("is the named person nearest the player", () => {
    const e = (id: number, kind: string, x: number) => ({ id, kind, x, y: 0 });
    expect(personToShow([e(1, "player", 0), e(2, "npc", 6), e(3, "npc", 2), e(4, "object", 1)], { x: 0, y: 0 })?.id).toBe(3);
    expect(personToShow([e(1, "player", 0)], { x: 0, y: 0 })).toBeUndefined();
  });
});
