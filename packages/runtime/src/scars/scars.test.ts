import { describe, expect, it } from "vitest";
import { SCAR_KINDS, Tile, artFamilyOf, scarredArea, type Area, type ArtFamily, type GameSpec, type ScarKind } from "@gen/spec";
import { SCAR_PIECES, drawFallback } from "@gen/design";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { placeLook } from "../assets/biomes";
import { areaLook } from "../drawn/look";
import { decorTint, scarKey } from "./art";
import { dressScars } from "./dress";
import { SCAR_TINTS, scarredLook } from "./tints";

const KINDS = Object.keys(SCAR_KINDS) as ScarKind[];
const FAMILIES: ArtFamily[] = ["storybook", "grit", "ink", "minimal"];

function scarred(game: string, kind: ScarKind): { spec: GameSpec; whole: Area; hurt: Area } {
  const base = FIXTURES[game]!, region = base.regions[0]!;
  const spec = { ...base, scars: [{ id: "s", region: region.id, kind, text: "Something changed." }] } as GameSpec;
  const whole = Object.values(buildWorld(spec, base.meta.seed ?? 1).areas).find((a) => a.scars?.s)!;
  return { spec, whole, hurt: scarredArea(whole, ["s"]) };
}

describe("a place that changed for good", () => {
  it("leaves a place without a change exactly as it was", () => {
    const { spec, whole } = scarred("top_lanternfox", "burned");
    expect(dressScars(whole).area).toBe(whole);
    expect(areaLook(spec, whole)).toBe(placeLook(whole));
    expect(decorTint(whole)).toBe(0xffffff);
    expect(scarKey("prop:village:structure", [], "village")).toBeNull();
  });

  for (const game of ["top_lanternfox", "side_emberwake"]) for (const kind of KINDS) it(`${game}: ${kind} changes the colours, the houses and what lies about, the same way each time`, () => {
    const { hurt } = scarred(game, kind);
    expect(hurt.scarred).toEqual([kind]);
    const a = dressScars(hurt), b = dressScars(hurt);
    expect(a).toEqual(b);
    const added = a.area.decor.filter((d) => d.key.startsWith("scar:"));
    expect(added.length).toBeGreaterThan(0);
    for (const d of added) {
      expect(hurt.tiles[Math.floor(d.y - 0.01) * hurt.w + Math.floor(d.x)]).toBe(Tile.Empty);
      expect(hurt.spawns.some((s) => Math.abs(s.x - d.x) < 0.9 && Math.abs(s.y - d.y) < 0.6)).toBe(false);
    }
    expect(scarredLook(placeLook(hurt), [kind])).not.toEqual(placeLook(hurt));
    expect(SCAR_TINTS[kind].wash[1]).toBeGreaterThan(0);
    if (kind === "burned") expect(a.smoke.length).toBeGreaterThan(0);
  });

  it("has a drawing for every piece in every family", () => {
    for (const family of FAMILIES) {
      const spec = { ...FIXTURES.top_lanternfox!, look: { ...FIXTURES.top_lanternfox!.look, art: { family } } } as GameSpec;
      expect(artFamilyOf(spec)).toBe(family);
      for (const kind of KINDS) for (const p of ["house", "tree", ...SCAR_PIECES[kind].flat, ...SCAR_PIECES[kind].upright]) expect(drawFallback(`scar:${kind}:${p}#1`, spec), `${kind} ${p}`).not.toBeNull();
    }
  });
});
