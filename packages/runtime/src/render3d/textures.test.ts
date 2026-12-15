/**
 * m2 of the visuals review: walking out of a building to the open world kept meanwhile (#132)
 * lets go of the room's textures but not of those the street still holds, even when the room
 * used them too (the player, a prop on both sides of the door).
 */
import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import type { Texture as PixiTexture } from "pixi.js";
import type { AssetLibrary } from "../assets/library";
import { TexBridge } from "./textures";

/** A Pixi texture as the bridge reads it: a source with a loaded image. */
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
    // The open world, built at generation 1.
    b.gen = 1;
    const tPlayer = b.three(player)!, tLamp = b.three(lamp)!;
    const goneP = disposed(tPlayer), goneL = disposed(tLamp);
    // Parked: what the street holds now.
    const inUse = b.keysAt(1);
    // Inside the building (generation 2): the player is drawn again, and a room-only shelf.
    b.gen = 2;
    expect(b.three(player)).toBe(tPlayer);
    const tShelf = b.three(roomOnly)!;
    const goneS = disposed(tShelf);
    // Back out.
    b.gen = 1;
    b.sweepAbove(1, inUse);
    expect(goneP()).toBe(false);
    expect(goneL()).toBe(false);
    expect(goneS()).toBe(true);
    // The street gets the very texture its materials still hold, not a second copy.
    expect(b.three(player)).toBe(tPlayer);
    expect(b.count).toBe(2);
  });
});
