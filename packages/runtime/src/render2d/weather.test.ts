/**
 * MJ2 of the visuals review: #143's faint fog banks are for open worlds only. A regional 2D game (top
 * or side view) has no distance haze and keeps the fog it had before #143: count, size, alpha, band.
 */
import { describe, expect, it } from "vitest";
import { PALETTES } from "@gen/design";
import { biomeLook } from "../assets/biomes";
import { hex, lighten } from "../assets/color";
import { weatherDef } from "./weather";

const palette = PALETTES[0]!;
const look = biomeLook("downtown");

describe("2D fog by game kind", () => {
  it("a regional game keeps the rolling fog over the lower part of the screen", () => {
    const d = weatherDef("fog", palette, look, false)!;
    expect(d).toMatchObject({ tex: "smoke", count: 16, size: [0.4, 0.7], alpha: [0.22, 0.36], band: [0.55, 1.05], vx: [0.01, 0.03], vy: [-0.003, 0.003] });
    expect(d.colors).toEqual([lighten(hex(palette.haze), 0.3)]);
  });

  it("an open world gets the faint banks along the bottom edge (#143)", () => {
    const d = weatherDef("fog", palette, look, true)!;
    expect(d).toMatchObject({ count: 12, size: [0.18, 0.3], alpha: [0.1, 0.18], band: [0.94, 1.1] });
  });

  it("other weather is the same for both", () => {
    for (const id of ["rain", "snow", "dust", "spores"]) expect(weatherDef(id, palette, look, true)).toEqual(weatherDef(id, palette, look, false));
  });
});
