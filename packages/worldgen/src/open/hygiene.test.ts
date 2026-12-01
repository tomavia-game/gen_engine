/**
 * Cross-browser determinism of the open-world generator (docs/OPENWORLD.md,
 * "Determinism across browsers"): nothing in src/open may call a Math function
 * whose result engines are allowed to round differently, use `**` (which is
 * Math.pow), or read the clock or the platform RNG. Integer hashing, + - * /,
 * Math.sqrt, Math.floor, Math.round, Math.fround, Math.imul, Math.abs, Math.min
 * and Math.max are exact everywhere.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const BANNED = /\bMath\.(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log1p|log2|log10|pow|cbrt|hypot|random)\b|\*\*|\bDate\b|performance\.now/;

const sources = readdirSync(__dirname).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

describe("src/open determinism lint", () => {
  it("finds the generator's sources", () => {
    expect(sources.length).toBeGreaterThan(10);
  });
  for (const f of sources) {
    it(`${f} uses only exact arithmetic`, () => {
      // Comments may name what is banned; code may not. Block comments keep their line breaks.
      const code = readFileSync(join(__dirname, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
      const bad = code.split("\n")
        .map((l, i) => ({ l: l.replace(/\/\/.*$/, ""), i }))
        .filter(({ l }) => BANNED.test(l))
        .map(({ l, i }) => `${f}:${i + 1}: ${l.trim()}`);
      expect(bad).toEqual([]);
    });
  }
});
