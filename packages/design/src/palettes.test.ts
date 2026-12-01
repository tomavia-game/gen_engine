import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { PALETTES, PALETTE_IDS, paletteById } from "./palettes";

const HEX = /^#[0-9a-f]{6}$/i;

describe("palettes", () => {
  it("ids are unique and colours are hex", () => {
    expect(new Set(PALETTE_IDS).size).toBe(PALETTE_IDS.length);
    for (const p of PALETTES) {
      for (const c of [...p.sky, p.haze, p.far, p.mid, p.near, p.ambient, p.key, p.shadow, p.accent]) expect(c, p.id).toMatch(HEX);
      expect(p.saturation).toBeGreaterThan(0);
      expect(p.contrast).toBeGreaterThan(0);
    }
  });

  it("covers every palette the fixtures use and falls back for unknown ids", () => {
    for (const spec of Object.values(FIXTURES)) for (const r of spec.regions) expect(PALETTE_IDS).toContain(r.palette);
    expect(paletteById("nope").id).toBe(PALETTES[0]!.id);
  });
});
