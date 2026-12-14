import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import type { ResolvedAssets } from "@gen/spec";
import { AssetLibrary } from "../../assets/library";
import { makeShared } from "../billboard";
import type { Frame3, TexBridge } from "../textures";
import { FxArt3 } from "./fxArt";

/**
 * Which games draw the painted fire: the renderer reads the bundle's own resolved `fx:fire` and
 * `fx:smoke` slots, nothing else (no library lookup at play time). A published bundle without them
 * (Heat Run's, republished on the Milestone 1 build) keeps the procedural fire and asks for no
 * texture; a bundle that carries them draws the flipbooks, whenever it was published.
 */
const heatRun = JSON.parse(readFileSync(join(__dirname, "../../../scripts/fixtures/heat-run.bundle.json"), "utf8")) as { assets: ResolvedAssets };

function sink(assets: ResolvedAssets): { art: FxArt3; visual: ReturnType<typeof vi.fn> } {
  const lib = new AssetLibrary(assets);
  const t = new THREE.Texture();
  const frames: Frame3[] = Array.from({ length: 6 }, (_, i) => ({ tex: t, uv: new THREE.Vector4(i / 6, 0, 1 / 6, 1), ax: 0.5, ay: 1, w: 64, h: 96 }));
  const visual = vi.fn(() => ({ placeholder: false }));
  (lib as unknown as { visual: typeof visual }).visual = visual;
  const tex = { frames: () => ({ idle: frames }) } as unknown as TexBridge;
  return { art: new FxArt3(lib, tex, makeShared(), () => 0, "high"), visual };
}

describe("painted fire in old and new bundles", () => {
  it("an open-world bundle without fx:fire and fx:smoke keeps the procedural fire and requests no texture", () => {
    expect(Object.keys(heatRun.assets.slots).filter((k) => k.startsWith("fx:"))).toEqual([]);
    const { art, visual } = sink(heatRun.assets);
    expect(art.has("fire")).toBe(false);
    expect(art.has("smoke")).toBe(false);
    art.flame(0, 0, 0, 1.5, 0.3);
    art.update(0.05);
    expect(art.fire.count).toBe(0);
    expect(visual).not.toHaveBeenCalled();
  });

  it("a bundle that carries the slots draws the painted fire, whatever its stored report says", () => {
    const assets: ResolvedAssets = {
      ...heatRun.assets,
      slots: { ...heatRun.assets.slots, "fx:fire": { asset: "fx_fire_loop" }, "fx:smoke": { asset: "fx_smoke_seq" } },
    };
    const { art, visual } = sink(assets);
    expect(art.has("fire")).toBe(true);
    expect(art.has("smoke")).toBe(true);
    art.flame(0, 0, 0, 1.5, 0.3);
    art.update(0.05);
    expect(art.fire.count).toBe(1);
    expect(visual.mock.calls.map((c) => (c as unknown[])[0])).toContain("fx:fire");
  });
});

describe("painted fire after the texture bridge disposes its textures", () => {
  it("never draws a disposed texture: frames are read again once the bridge's epoch moves", () => {
    const assets: ResolvedAssets = { ...heatRun.assets, slots: { ...heatRun.assets.slots, "fx:fire": { asset: "fx_fire_loop" }, "fx:smoke": { asset: "fx_smoke_seq" } } };
    const lib = new AssetLibrary(assets);
    (lib as unknown as { visual: () => unknown }).visual = () => ({ placeholder: false });
    // A bridge in the shape of TexBridge: each read hands out the live texture; a sweep disposes it and moves the epoch.
    let live = new THREE.Texture();
    const disposed = new Set<THREE.Texture>();
    const reads = vi.fn(() => ({ idle: Array.from({ length: 6 }, (_, i) => ({ tex: live, uv: new THREE.Vector4(i / 6, 0, 1 / 6, 1), ax: 0.5, ay: 1, w: 64, h: 96 })) }));
    const tex = { epoch: 0, frames: reads } as unknown as TexBridge & { epoch: number };
    const art = new FxArt3(lib, tex, makeShared(), () => 0, "high");
    const drawn = () => (art.fire.mesh.material as THREE.ShaderMaterial).uniforms.uMap!.value as THREE.Texture;
    art.flame(0, 0, 0, 1.5, 0.3);
    art.update(0.05);
    const first = drawn();
    expect(first).toBe(live);
    art.flame(0, 0, 0, 1.5, 0.3);
    art.update(0.05);
    const n = reads.mock.calls.length;
    expect(drawn()).toBe(first); // cached while nothing was disposed
    // The sweep: the old texture is disposed, the bridge's epoch moves, a new texture is live.
    disposed.add(live);
    live.dispose();
    live = new THREE.Texture();
    tex.epoch++;
    art.flame(0, 0, 0, 1.5, 0.3);
    art.update(0.05);
    expect(reads.mock.calls.length).toBeGreaterThan(n);
    expect(disposed.has(drawn())).toBe(false);
    expect(drawn()).toBe(live);
  });
});
