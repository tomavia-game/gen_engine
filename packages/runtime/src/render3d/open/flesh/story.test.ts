import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, SimState } from "@gen/spec";
import type { OpenExtraCtx } from "../extras";
import { storyExtra } from "./story";

function ctxFor(spec: GameSpec): OpenExtraCtx {
  return {
    init: { spec } as unknown as OpenExtraCtx["init"], group: new THREE.Group(),
    ground: () => 1, stand: () => 1, view: () => ({ x: 0, y: 0, yaw: 0, camera: new THREE.PerspectiveCamera() }),
  };
}

const visible = (g: THREE.Object3D) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) n++; }); return n; };

describe("story 3D layer", () => {
  it("is absent from a game that never sneaks, tails or fails when seen", () => {
    const spec = structuredClone(OPEN_FIXTURES.open_sundered_vale!);
    spec.player.abilities = spec.player.abilities.filter((a) => a !== "sneak");
    for (const q of spec.quests) for (const s of q.stages) delete s.fail;
    expect(storyExtra(ctxFor(spec))).toBeNull();
  });

  it("lays a cone per watcher on the ground and floats a marker over the tail target", () => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    spec.player.abilities.push("sneak");
    const ctx = ctxFor(spec);
    const layer = storyExtra(ctx)!;
    expect(layer).not.toBeNull();
    const state = {
      entities: [{ id: 7, kind: "npc", x: 10, y: 12 }],
      open: { stealth: { sneaking: true, notice: 0.4, tail: 0, target: 7, dist: 8, near: 5, far: 18,
        watchers: [{ entity: 3, x: 4, y: 4, dir: 0, range: 9, cone: 90, notice: 0.4 }, { entity: 4, x: 8, y: 4, dir: 1.5, range: 9, cone: 90, notice: 1 }] } },
    } as unknown as SimState;
    layer.prepare!(state, [], 1, 1 / 60);
    expect(visible(ctx.group)).toBe(3);
    const cone = ctx.group.children[0]!.children[0] as THREE.Mesh;
    expect(cone.position.x).toBe(4);
    expect(cone.position.y).toBeGreaterThan(1);
    // Nothing on screen once stealth is off.
    layer.prepare!({ entities: [], open: { stealth: null } } as unknown as SimState, [], 1, 1 / 60);
    expect(visible(ctx.group)).toBe(0);
    layer.dispose();
    expect(ctx.group.children).toHaveLength(0);
  });
});
