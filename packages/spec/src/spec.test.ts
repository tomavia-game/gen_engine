import { describe, expect, it } from "vitest";
import { FIXTURES } from "./fixtures";
import { ABILITIES, BEATS, LAYOUTS, available, describe as describeVocab } from "./vocab";
import { sideEnvelope } from "./tuning";

describe("spec fixtures", () => {
  for (const [name, spec] of Object.entries(FIXTURES)) {
    it(`${name} parses and references resolve`, () => {
      expect(spec.version).toBe(1);
      const regionIds = new Set(spec.regions.map((r) => r.id));
      expect(regionIds.has(spec.start)).toBe(true);
      const enemyIds = new Set(spec.enemies.map((e) => e.id));
      for (const r of spec.regions) {
        for (const e of r.enemies) expect(enemyIds.has(e.enemy), `${r.id} enemy ${e.enemy}`).toBe(true);
        for (const c of r.connections) expect(regionIds.has(c.to), `${r.id} -> ${c.to}`).toBe(true);
        for (const b of r.beats) {
          const entry = BEATS[b.beat];
          expect(!entry.views || entry.views.includes(spec.meta.view), `${r.id} beat ${b.beat}`).toBe(true);
        }
        const layout = LAYOUTS[r.layout];
        expect(!layout.views || layout.views.includes(spec.meta.view)).toBe(true);
      }
    });
  }
});

describe("vocab", () => {
  it("filters by view", () => {
    expect(available(ABILITIES, "top")).not.toContain("double_jump");
    expect(available(ABILITIES, "side")).toContain("double_jump");
    expect(describeVocab(LAYOUTS, "top")).toContain("top_dungeon");
  });
});

describe("tuning", () => {
  it("jump envelope is sane", () => {
    const e = sideEnvelope({ speed: 3, jump: 3 }, []);
    expect(e.jumpHeight).toBeCloseTo(3.6);
    expect(e.jumpDistance).toBeGreaterThan(4);
    expect(e.jumpDistance).toBeLessThan(8);
    expect(sideEnvelope({ speed: 3, jump: 3 }, ["double_jump", "dash"]).maxGap).toBeGreaterThan(e.maxGap);
  });
});
