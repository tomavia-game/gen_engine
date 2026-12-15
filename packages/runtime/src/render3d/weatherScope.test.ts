/**
 * MJ2 of the visuals review: #143's faint fog banks are for open worlds only (they draw the fog as
 * distance haze). The regional diorama has no haze and keeps the fog it had before #143: the same
 * rate, size, alpha and spawn volume. The 2D side is render2d/weather.test.ts.
 */
import { describe, expect, it } from "vitest";
import { PALETTES } from "@gen/design";
import { biomeLook } from "../assets/biomes";
import { hex } from "../assets/color";
import { FOG_BANK_RING, Weather3 } from "./weather";
import type { Particles } from "./particles";

const palette = PALETTES[0]!;
const look = biomeLook("downtown");

/** A stand-in for the particle pool that records what Weather3 emits. */
function recorder() {
  const out: Record<string, number | boolean>[] = [];
  const ps = { clear() {}, update() {}, make: () => ({}), emit: (o: Record<string, number | boolean>) => out.push({ ...o }) };
  return { ps: ps as unknown as Particles, out };
}

function emitFog(open: boolean, seconds: number) {
  const { ps, out } = recorder();
  const w = new Weather3(ps, palette, look, "high", open);
  w.set("fog");
  for (let i = 0; i < seconds * 60; i++) w.update(1 / 60, 50, 50);
  return out;
}

describe("3D fog by game kind", () => {
  it("the regional diorama keeps its rolling fog through the view: nine a second, upright, 0.13 alpha", () => {
    const out = emitFog(false, 10);
    expect(out.length).toBeGreaterThanOrEqual(89);
    expect(out.length).toBeLessThanOrEqual(90);
    // The diorama shows about 24 by 13.5 tiles around the focus: a good share of the fog spawns inside it.
    let inView = 0;
    for (const p of out) {
      expect(p.flat).toBe(false);
      expect(p.alpha).toBe(0.13);
      expect(p.size as number).toBeGreaterThanOrEqual(3);
      expect(p.size as number).toBeLessThanOrEqual(6);
      expect(p.z as number).toBeGreaterThanOrEqual(0.3);
      expect(p.color).toBe(hex(palette.haze));
      const dx = (p.x as number) - 50, dy = (p.y as number) - 50;
      expect(Math.abs(dx)).toBeLessThanOrEqual(17);
      expect(dy).toBeGreaterThanOrEqual(-16);
      expect(dy).toBeLessThanOrEqual(10);
      if (Math.abs(dx) < 12 && Math.abs(dy) < 6.75) inView++;
    }
    expect(inView / out.length).toBeGreaterThan(0.25);
  });

  it("an open world gets the faint flat banks in a ring away from the player (#143)", () => {
    const out = emitFog(true, 10);
    expect(out.length).toBeGreaterThanOrEqual(49);
    expect(out.length).toBeLessThanOrEqual(50);
    for (const p of out) {
      expect(p.flat).toBe(true);
      expect(p.alpha).toBe(0.07);
      const r = Math.hypot((p.x as number) - 50, (p.y as number) - 50);
      expect(r).toBeGreaterThanOrEqual(FOG_BANK_RING[0] - 1e-9);
      expect(r).toBeLessThanOrEqual(FOG_BANK_RING[1] + 1e-9);
    }
  });
});
