/** Injection of a playthrough's world edits: seals already broken through. */
import { describe, expect, it } from "vitest";
import { Tile } from "@gen/spec";
import { Game } from "../../game";
import { run } from "../../testing";
import { openSpec } from "../core/test-helpers";
import { openTestWorld } from "../core/testworld";

describe("injection", () => {
  it("seals: every tile of an injected seal block is cleared, other blocks stay", () => {
    const spec = openSpec("open_sundered_vale", true);
    const world = openTestWorld(spec, 1);
    world.blocks = ["", "delve_seal", "ash_seal"];
    const a = Object.values(world.areas).find((x) => x.open)!;
    a.open!.block = new Array(a.w * a.h).fill(0);
    const st = a.anchors.start!;
    const row = (Math.floor(st.y) + 3) * a.w;
    for (let i = 0; i < 6; i++) {
      a.open!.block[row + Math.floor(st.x) + i] = 1;
      a.open!.block[row + a.w * 2 + Math.floor(st.x) + i] = 2;
      a.tiles[row + Math.floor(st.x) + i] = Tile.Solid;
      a.tiles[row + a.w * 2 + Math.floor(st.x) + i] = Tile.Solid;
    }
    const g = new Game({ spec, world, seed: 1, autostart: true });
    run(g, 1);
    expect(g.blockAt(Math.floor(st.x) + 0.5, Math.floor(st.y) + 3.5)).toBe("delve_seal");
    g.inject({ seals: ["delve_seal"] });
    run(g, 1);
    for (let i = 0; i < 6; i++) {
      expect(g.blockAt(Math.floor(st.x) + i + 0.5, Math.floor(st.y) + 3.5)).toBe("");
      expect(g.solidAt(Math.floor(st.x) + i + 0.5, Math.floor(st.y) + 3.5)).toBe(false);
      expect(g.blockAt(Math.floor(st.x) + i + 0.5, Math.floor(st.y) + 5.5)).toBe("ash_seal");
    }
  });
});
