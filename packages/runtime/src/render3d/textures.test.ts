import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import type { Texture as PixiTexture } from "pixi.js";
import type { AssetLibrary } from "../assets/library";
import { TexBridge } from "./textures";

const pixi = (): PixiTexture => ({ source: { resource: { width: 4, height: 4 }, destroyed: false } }) as unknown as PixiTexture;

function disposed(t: THREE.Texture): () => boolean {
  let gone = false;
  t.addEventListener("dispose", () => (gone = true));
  return () => gone;
}

describe("TexBridge across a building visit (#132)", () => {
  it("keeps the street's textures the room touched again and drops what only the room used", () => {
    const b = new TexBridge({} as AssetLibrary, 1);
    const player = pixi(), lamp = pixi(), roomOnly = pixi();
    b.gen = 1;
    const tPlayer = b.three(player)!, tLamp = b.three(lamp)!;
    const goneP = disposed(tPlayer), goneL = disposed(tLamp);
    const inUse = b.keysAt(1);
    b.gen = 2;
    expect(b.three(player)).toBe(tPlayer);
    const tShelf = b.three(roomOnly)!;
    const goneS = disposed(tShelf);
    b.gen = 1;
    b.sweepAbove(1, inUse);
    expect(goneP()).toBe(false);
    expect(goneL()).toBe(false);
    expect(goneS()).toBe(true);
    expect(b.three(player)).toBe(tPlayer);
    expect(b.count).toBe(2);
  });
});
