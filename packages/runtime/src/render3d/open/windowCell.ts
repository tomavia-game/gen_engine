import { FACADE_W } from "./fallbackArt";
import { ALPHA_GLASS, GLASS_GRID, WINDOW_IDS } from "./glass";

export const FACADE_TEX_PER_U = FACADE_W / 2;

export const facadeTexU = (u: number): number => u * FACADE_TEX_PER_U;

const SNAP: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

const fract = (t: number) => t - Math.floor(t);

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
  return `b${Math.floor(u * FACADE_W)}:${storey}`;
}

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
