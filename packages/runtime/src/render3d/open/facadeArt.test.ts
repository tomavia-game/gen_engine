import { describe, expect, it } from "vitest";
import { roofed, biomeLook } from "../../assets/biomes";
import { facadeStyles } from "./fallbackArt";
import { takesArt } from "./layers";

const tex = (...roles: string[]) => ({ kind: "texture", roles });

describe("what a building's wall may be drawn with (#351)", () => {
  it("a facade layer takes a facade and refuses a plain wall, another kind of art or nothing", () => {
    expect(takesArt({ roles: ["facade"] }, tex("facade", "wall", "stone"))).toBe(true);
    expect(takesArt({ roles: ["facade"] }, tex("wall", "terrain"))).toBe(false);
    expect(takesArt({ roles: ["facade"] }, { kind: "prop", roles: ["facade"] })).toBe(false);
    expect(takesArt({ roles: ["facade"] }, undefined)).toBe(false);
    expect(takesArt({}, tex("floor"))).toBe(true);
  });
  it("the painted stand-in of a temple, a ruin or a volcano is stone, a jungle's has planks, a town's is as before", () => {
    for (const b of ["temple", "ruins", "volcano", "cave"]) expect(facadeStyles(b), b).toEqual(["stone"]);
    expect(facadeStyles("jungle")).toEqual(["planks", "stone"]);
    expect(facadeStyles("city")).toEqual(["brick", "stucco", "brick", "timber"]);
    expect(facadeStyles("meadow")).toEqual(["stucco", "brick", "timber"]);
  });
});

describe("a place under a roof has no sun, moon or stars (#337)", () => {
  it("by its own look, or by a far picture that belongs only to rooms", () => {
    expect(roofed(biomeLook("alien"), { biomes: ["lab"] })).toBe(true);
    expect(roofed(biomeLook("alien"), { biomes: ["alien"] })).toBe(false);
    expect(roofed(biomeLook("alien"), { biomes: [] })).toBe(false);
    expect(roofed(biomeLook("alien"), undefined)).toBe(false);
    expect(roofed(biomeLook("lab"), undefined)).toBe(true);
  });
});
