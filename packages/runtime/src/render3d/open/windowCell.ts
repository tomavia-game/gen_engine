/**
 * Which lit-window decision a facade pixel belongs to at night (worldMaterial.ts).
 *
 * A library facade's colour is sampled at `facadeTexU(u)`, and the same u must decide which window a pixel's light
 * belongs to. The shader used to decide per bay of one tile (`floor(u * FACADE_W)`, two bays per copy of the art),
 * which suits art with two windows per image; the street art draws one window in the middle of the image, so the
 * bay boundary ran through it and each half lit on its own throw. Upper storeys, where fewer windows are lit,
 * showed a lit half window with its half of the lintel and sill: a window-sized light beside the drawn window.
 *
 * Now the window is the one glass.ts found: punched glass carries its window's id in alpha (`windowIds`), read here
 * unfiltered at the fragment's mask cell (or the nearest glass cell next to it, for the soft edge the filtered alpha
 * gives a window), and a decision is per copy of the art, window and storey. `litCell` is the TypeScript mirror of
 * `WINDOW_CELL_GLSL`, so tests can check it on real masks; keep the two in step.
 */
import { FACADE_W } from "./fallbackArt";
import { ALPHA_GLASS, GLASS_GRID, WINDOW_IDS } from "./glass";

/** Library facades fill their layer with one copy: the shader samples them at u times this. */
export const FACADE_TEX_PER_U = FACADE_W / 2;

/** Texture u at which a library facade's colour (and its glass alpha) is sampled, for the geometry's u. */
export const facadeTexU = (u: number): number => u * FACADE_TEX_PER_U;

/** Mask cells around the fragment's own, in the order they are tried. */
const SNAP: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

const fract = (t: number) => t - Math.floor(t);

/**
 * Lit cell of a library facade pixel with punched glass at geometry (u, v): one value per window per storey. Pixels
 * with the same cell light together. `alphaAt(texU, texV)` reads the layer's alpha (0 to 255) at full resolution,
 * unfiltered, as the shader's texelFetch does.
 */
export function litCell(alphaAt: (texU: number, texV: number) => number, u: number, v: number): string {
  const storey = Math.floor(-v);
  const tu = facadeTexU(u);
  const c = Math.floor(tu * GLASS_GRID), r = Math.floor(fract(v) * GLASS_GRID);
  for (const [dc, dr] of SNAP) {
    const d = ALPHA_GLASS - alphaAt((c + dc + 0.5) / GLASS_GRID, (r + dr + 0.5) / GLASS_GRID);
    if (d < 0 || d >= 2 * WINDOW_IDS) continue;
    const copy = Math.floor((c + dc) / GLASS_GRID) - (d >= WINDOW_IDS ? 1 : 0);
    return `w${copy * WINDOW_IDS + (d % WINDOW_IDS)}:${storey}`;
  }
  // No glass next to it (a soft edge seen from far off): the bay, as before.
  return `b${Math.floor(u * FACADE_W)}:${storey}`;
}

/**
 * GLSL of `litCell`: `float winCell(float layer, float u, float v)`, a window's number (copy times WINDOW_IDS plus
 * its id, plus 0.5) or minus one minus the bay when no glass is next to the fragment. Needs `uLayers`.
 */
export const WINDOW_CELL_GLSL = `
float winCell(float layer, float u, float v) {
  int cs = textureSize(uLayers, 0).x / ${GLASS_GRID};
  float c = floor(u * ${(FACADE_TEX_PER_U * GLASS_GRID).toFixed(1)});
  float r = floor(fract(v) * ${GLASS_GRID.toFixed(1)});
  ${SNAP.map(([dc, dr]) => `{
    float cc = c + ${dc.toFixed(1)};
    ivec3 at = ivec3(int(mod(cc, ${GLASS_GRID.toFixed(1)})) * cs + cs / 2, int(mod(r + ${dr.toFixed(1)}, ${GLASS_GRID.toFixed(1)})) * cs + cs / 2, int(layer));
    float d = ${ALPHA_GLASS.toFixed(1)} - floor(texelFetch(uLayers, at, 0).a * 255.0 + 0.5);
    if (d >= 0.0 && d < ${(2 * WINDOW_IDS).toFixed(1)}) return (floor(cc / ${GLASS_GRID.toFixed(1)}) - step(${WINDOW_IDS.toFixed(1)}, d)) * ${WINDOW_IDS.toFixed(1)} + mod(d, ${WINDOW_IDS.toFixed(1)}) + 0.5;
  }`).join("")}
  return -1.0 - floor(u * ${FACADE_W.toFixed(1)});
}
`;
