import { describe, expect, it } from "vitest";
import { TEXT_DENSITIES, TEXT_RULES, TEXT_VOICES, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { styleFor } from "./text";
import { build } from "../stages/repair";
import { sectionsOf } from "../revise/run";

const ALL: Record<string, GameSpec> = { ...FIXTURES, ...OPEN_FIXTURES };

const asNew = (spec: GameSpec, axes = decompile(spec).axes) => {
  const { text: _stored, axes: _axes, ...d } = decompile(spec);
  return compile({ seed: spec.meta.seed, axes, ...d }).spec;
};

describe("text style (meta.text)", () => {
  it("the fixtures, stored games, have none", () => {
    for (const [name, s] of Object.entries(ALL)) expect(s.meta.text, name).toBeUndefined();
  });

  it("a new game gets a voice and a density from its genre and tone, the same every time, and never the full density", () => {
    for (const [name, s] of Object.entries(ALL)) {
      const a = asNew(s).meta.text;
      expect(a, name).toEqual(asNew(s).meta.text);
      expect(TEXT_VOICES, name).toContain(a!.voice);
      expect(TEXT_DENSITIES, name).toContain(a!.density);
      expect(a!.density, name).not.toBe("full");
      expect(a, name).toEqual(styleFor(decompile(s).axes));
    }
  });

  it("a stored game is rebuilt with its own style: absent stays absent, a stored style stays", () => {
    for (const [name, s] of Object.entries(ALL)) {
      const d = decompile(s);
      expect(d.text, name).toBeNull();
      expect(compile({ seed: s.meta.seed, ...d }).spec.meta.text, name).toBeUndefined();
      expect(build({ seed: s.meta.seed, axes: d.axes }, sectionsOf(s)).spec.meta.text, name).toBeUndefined();
      const styled = parseSpec({ ...structuredClone(s), meta: { ...s.meta, text: { voice: "gruff", density: "bare" } } });
      expect(build({ seed: s.meta.seed, axes: d.axes }, sectionsOf(styled)).spec.meta.text, name).toEqual({ voice: "gruff", density: "bare" });
    }
  });

  it("a creator's choice wins over the pick, one field at a time", () => {
    const s = FIXTURES.top_lanternfox!;
    const axes = decompile(s).axes;
    const picked = styleFor(axes);
    expect(asNew(s, { ...axes, text: { voice: "dry" } }).meta.text).toEqual({ voice: "dry", density: picked.density, rules: TEXT_RULES });
    expect(asNew(s, { ...axes, text: { density: "bare" } }).meta.text).toEqual({ voice: picked.voice, density: "bare", rules: TEXT_RULES });
  });
});
