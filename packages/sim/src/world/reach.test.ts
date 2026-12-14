/** Walking reach (world/reach.ts): shut doors and walls stop it, tile writes refresh it, a long flood is cut short. */
import { describe, expect, it } from "vitest";
import { Tile } from "@gen/spec";
import { asciiArea } from "../testing";
import { Grid, MASK } from "./grid";
import { REACH_LIMIT, canWalk, walkMask } from "./reach";

const grid = (map: string) => new Grid(asciiArea({ view: "top", map }), undefined);
const MAP = `
  ###########
  #....#....#
  #.........#
  #....#....#
  #~~~~#....#
  #....#....#
  ###########`;
const m = walkMask(MASK.player);

describe("walking reach", () => {
  it("reaches through an open doorway, not through walls or water; a door shut later refreshes it", () => {
    const g = grid(MAP);
    expect(canWalk(g, m, 1, 1, 8, 5)).toBe(true);
    expect(canWalk(g, m, 1, 1, 2, 5)).toBe(false); // across the water
    g.set(5, 2, Tile.Solid); // the doorway shuts
    expect(canWalk(g, m, 1, 1, 8, 5)).toBe(false);
    g.set(5, 2, Tile.Empty);
    expect(canWalk(g, m, 1, 1, 8, 5)).toBe(true);
    // A direct write to the tiles is seen once the writer touches the grid.
    g.tiles[2 * g.w + 5] = Tile.Solid;
    g.touch();
    expect(canWalk(g, m, 1, 1, 8, 5)).toBe(false);
  });

  it("a swimmer's mask crosses the water", () => {
    const g = grid(MAP);
    expect(canWalk(g, walkMask(MASK.player | 1), 1, 1, 2, 5)).toBe(true);
  });

  it("a flood bigger than the limit is cut short: far tiles count as out of reach", () => {
    const n = Math.ceil(Math.sqrt(REACH_LIMIT)) + 40;
    const row = "#" + ".".repeat(n) + "#";
    const g = grid(["#".repeat(n + 2), ...Array.from({ length: n }, () => row), "#".repeat(n + 2)].join("\n"));
    expect(canWalk(g, m, 1, 1, 3, 3)).toBe(true);
    expect(canWalk(g, m, 1, 1, n, n)).toBe(false);
    // From the far corner it is near again: the flood is redone from there.
    expect(canWalk(g, m, n, n, n - 2, n - 2)).toBe(true);
  });
});
