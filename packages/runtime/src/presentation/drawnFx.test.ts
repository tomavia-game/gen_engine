import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DRAWN_FX, FX_NAMES } from "@gen/spec";

/**
 * The visual plan calls an effect "matched" only when a renderer draws its art, and it knows that
 * from DRAWN_FX in @gen/spec. This holds the open-world renderers to the same list: the painted
 * effects their code asks the library for are exactly DRAWN_FX.open, and their preloads read the
 * list itself (code review 5, f2).
 */
const src = (rel: string) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");

/** Effect names a file asks the library for: `fx:<name>` literals and the art sinks' `frames("<name>")` and `slot("<name>")`. */
function asked(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/fx:([a-z_]+)/g)) out.add(m[1]!);
  for (const m of text.matchAll(/\b(?:frames|slot)\(\s*"([a-z_]+)"/g)) out.add(m[1]!);
  for (const m of text.matchAll(/\[((?:\s*"[a-z_]+"\s*,?)+)\]\s*as const\)\.some\(\(k/g)) for (const n of m[1]!.matchAll(/"([a-z_]+)"/g)) out.add(n[1]!);
  return new Set([...out].filter((n) => (FX_NAMES as readonly string[]).includes(n)));
}

describe("painted effects: the renderers draw what DRAWN_FX says, no more and no less", () => {
  const open3d = ["render3d/open/fxArt.ts", "render3d/open/OpenWorld3D.ts", "render3d/open/decals.ts", "render3d/fx.ts"];
  const open2d = ["render2d/open/vehfx.ts", "render2d/open/index.ts", "render2d/open/vehicles.ts"];
  const regional = ["render2d/fx.ts", "render2d/Renderer2D.ts", "render3d/Renderer3D.ts"];

  it("the 3D open world asks for exactly DRAWN_FX.open", () => {
    expect([...asked(open3d.map(src).join("\n"))].sort()).toEqual([...DRAWN_FX.open].sort());
  });
  it("the 2D open-world fallback asks for exactly DRAWN_FX.open", () => {
    expect([...asked(open2d.map(src).join("\n"))].sort()).toEqual([...DRAWN_FX.open].sort());
  });
  it("the regional renderers ask for exactly DRAWN_FX.regional", () => {
    expect([...asked(regional.map(src).join("\n"))].sort()).toEqual([...DRAWN_FX.regional].sort());
  });
  it("both open-world preloads read the list itself", () => {
    expect(src("render3d/open/OpenWorld3D.ts")).toMatch(/DRAWN_FX\.open\.map\(\(f\) => slot\.fx\(f\)\)/);
    expect(src("render2d/open/index.ts")).toMatch(/for \(const f of DRAWN_FX\.open\) k\.add\(slot\.fx\(f\)\)/);
  });
});
