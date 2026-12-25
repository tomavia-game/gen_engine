import { isDrawn, type Area, type GameSpec } from "@gen/spec";
import { atLuma, blend, drawnPalette, hexOf, lumaOf, mute, paletteById, tonesOf, type Palette, type Tones } from "@gen/design";
import { placeLook, type BiomeLook } from "../assets/biomes";
import { hex } from "../assets/color";
import { scarredLook } from "../scars/tints";

type Place = Pick<Area, "biome" | "palette" | "lighting" | "layout"> & Pick<Partial<Area>, "scarred">;

export const css = (n: number): string => hexOf((n >> 16) & 255, (n >> 8) & 255, n & 255);

export const areaTones = (spec: GameSpec, area: Pick<Area, "biome" | "palette" | "lighting">): Tones => tonesOf(spec, { palette: area.palette, lighting: area.lighting, biome: area.biome });

export function areaPalette(spec: GameSpec, area: Place): Palette {
  const base = paletteById(area.palette);
  return isDrawn(spec) ? drawnPalette(areaTones(spec, area), base, area.lighting) : base;
}

export function areaLook(spec: GameSpec, area: Place): BiomeLook {
  const look = scarredLook(placeLook(area), area.scarred);
  return isDrawn(spec) ? drawnLook(areaTones(spec, area), look) : look;
}

const memo = new Map<string, BiomeLook>();

export function drawnLook(t: Tones, look: BiomeLook): BiomeLook {
  const key = [t.family, t.ground, t.dark, t.light, look.ground, look.floor, look.wall, look.wallTop, look.water, look.cap, look.path, look.capKind, look.floorStyle, look.foliage, look.wood, look.rock].join("|");
  const have = memo.get(key);
  if (have) return have;
  const at = (n: number, keep: number, lo: number, hi: number, lean = 0.4) => {
    const c = css(n), l = lumaOf(c);
    return hex(atLuma(mute(blend(c, atLuma(t.ground, l), lean), keep), lo + (hi - lo) * Math.min(1, l * 1.15)));
  };
  const f = t.family;
  const keep = f === "grit" ? 0.55 : f === "ink" ? 0.55 : 0.8;
  const lean = f === "minimal" ? 0.62 : f === "ink" ? 0.55 : 0.4;
  const out: BiomeLook = {
    ...look,
    ground: at(look.ground, keep, f === "ink" ? 0.1 : 0.14, f === "minimal" ? 0.42 : 0.34, lean),
    cap: at(look.cap, keep * 1.15, 0.24, f === "ink" ? 0.72 : 0.6, lean * 0.7),
    floor: at(look.floor, keep, f === "ink" ? 0.36 : 0.26, f === "minimal" ? 0.78 : f === "ink" ? 0.62 : 0.5, lean),
    path: at(look.path, keep, f === "ink" ? 0.5 : 0.38, f === "minimal" ? 0.88 : 0.68, lean),
    wall: at(look.wall, keep, 0.12, f === "minimal" ? 0.44 : 0.32, lean),
    wallTop: at(look.wallTop, keep, f === "ink" ? 0.08 : 0.2, f === "minimal" ? 0.5 : f === "ink" ? 0.2 : 0.36, lean),
    water: at(look.water, keep * 1.1, 0.16, f === "minimal" ? 0.62 : 0.42, lean * 0.6),
    wood: at(look.wood, keep, 0.14, 0.42, lean * 0.6),
    foliage: at(look.foliage, keep, 0.14, 0.44, lean * 0.6),
    rock: at(look.rock, keep, 0.18, 0.5, lean),
  };
  if (look.hazard === "lava") out.water = hex(blend("#e0571c", t.accent, 0.35));
  if (memo.size > 200) memo.clear();
  memo.set(key, out);
  return out;
}
