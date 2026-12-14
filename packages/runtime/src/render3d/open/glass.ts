/**
 * Where the windows are on a library facade, found once when its art loads, so
 * the world shader lights panes at night and nothing else. Painted facades
 * differ (red brick with blue glass, blue siding with green glass, concrete
 * with glass curtain walls, corrugated sheds with none), so a colour rule per
 * pixel (dark and cool) both missed windows and lit stray pixels of wall,
 * which sparkled. Here a facade's wall colour is its median; window cells are
 * the coarse cells far from it that are neither frame white nor shadow black
 * (or, on a curtain wall where glass is the median, the cells that are not the
 * warmer, lighter concrete); a majority filter removes speckle and fills
 * mullions; and a facade whose window share is implausible (under 3% or over
 * 75%) gets no windows at all.
 *
 * The mask is written into the layer's alpha: 250 wall, 205 glass, 225 glass
 * of a curtain wall (lit by floor and pane, not as one window per bay), and 253
 * everywhere on a facade where no windows were found (the shader may light a
 * window rhythm of its own there on houses and shops). Art layers are all below
 * 255, which is how the shader tells art from the procedural fallback.
 * Mipmapping blends it, so panes light softly.
 */

/** Coarse grid the mask is found on. */
const G = 64;
export const ALPHA_WALL = 250;
export const ALPHA_GLASS = 205;
export const ALPHA_CURTAIN = 225;
export const ALPHA_PLAIN = 253;

export interface GlassFacade {
  /** G x G cells, 1 glass. */
  mask: Uint8Array;
  /** Glass is the wall itself (a curtain wall), not windows punched in it. */
  curtain: boolean;
}

/** Glass mask of an RGBA image `size` pixels square, G x G cells (1 glass), or null when it has no windows. */
export function glassMask(px: Uint8ClampedArray | Uint8Array, size: number): Uint8Array | null {
  return glassFacade(px, size)?.mask ?? null;
}

/** The glass of a facade image and whether it is a curtain wall, or null when it has no windows. */
export function glassFacade(px: Uint8ClampedArray | Uint8Array, size: number): GlassFacade | null {
  const cell = size / G;
  const rgb = new Float32Array(G * G * 3);
  for (let cy = 0; cy < G; cy++)
    for (let cx = 0; cx < G; cx++) {
      let r = 0, g = 0, b = 0, n = 0;
      // A few samples per cell are enough for its mean colour.
      for (let sy = 0; sy < 3; sy++)
        for (let sx = 0; sx < 3; sx++) {
          const x = Math.min(size - 1, Math.floor((cx + (sx + 0.5) / 3) * cell)), y = Math.min(size - 1, Math.floor((cy + (sy + 0.5) / 3) * cell));
          const k = (y * size + x) * 4;
          r += px[k]!;
          g += px[k + 1]!;
          b += px[k + 2]!;
          n++;
        }
      const o = (cy * G + cx) * 3;
      rgb[o] = r / n;
      rgb[o + 1] = g / n;
      rgb[o + 2] = b / n;
    }
  const median = (c: number) => {
    const v: number[] = [];
    for (let i = 0; i < G * G; i++) v.push(rgb[i * 3 + c]!);
    v.sort((a, b) => a - b);
    return v[v.length >> 1]!;
  };
  const wr = median(0), wg = median(1), wb = median(2);
  let m: Uint8Array = new Uint8Array(G * G);
  const frame = new Uint8Array(G * G);
  const lumOf = (i: number) => 0.299 * rgb[i * 3]! + 0.587 * rgb[i * 3 + 1]! + 0.114 * rgb[i * 3 + 2]!;
  for (let i = 0; i < G * G; i++) {
    const r = rgb[i * 3]!, g = rgb[i * 3 + 1]!, b = rgb[i * 3 + 2]!;
    const lum = lumOf(i);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const d = Math.hypot(r - wr, g - wg, b - wb);
    // Frames and sills are pale and grey; deep shadow is not glass either.
    frame[i] = lum > 200 && sat < 40 ? 1 : 0;
    m[i] = d > 48 && !frame[i] && lum > 22 ? 1 : 0;
  }
  m = majority(majority(m));
  // A glass curtain wall makes glass the median: what stands out is then the warmer, lighter
  // concrete between the panes, so take the rest instead.
  let ca = 0, cb = 0, la = 0, lb = 0, na = 0;
  for (let i = 0; i < G * G; i++) {
    const cool = rgb[i * 3 + 2]! - rgb[i * 3]!;
    if (m[i]) (ca += cool), (la += lumOf(i)), na++;
    else (cb += cool), (lb += lumOf(i));
  }
  const nb = G * G - na;
  let curtain = false;
  if (na && nb && ca / na < cb / nb - 10 && la / na > lb / nb) {
    curtain = true;
    const inv = new Uint8Array(G * G);
    for (let i = 0; i < G * G; i++) inv[i] = m[i] || frame[i] ? 0 : 1;
    m = majority(majority(inv));
  }
  let share = 0;
  for (let i = 0; i < G * G; i++) share += m[i]!;
  share /= G * G;
  if (share < 0.03 || share > 0.75) return null;
  // Glass over half the wall is a curtain wall too, whichever way it was found.
  return { mask: m, curtain: curtain || share > 0.5 };
}

/** Majority filter on the wrapping grid: speckle goes, mullions between panes fill in. */
function majority(m: Uint8Array): Uint8Array {
  const n = new Uint8Array(G * G);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      let c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += m[((y + dy + G) % G) * G + ((x + dx + G) % G)]!;
      n[y * G + x] = c >= 5 ? 1 : 0;
    }
  return n;
}

/** Cells of the mask grid across (and down) a facade image. */
export const GLASS_GRID = G;
/** Window ids a punched facade's glass alpha tells apart (windowCell.ts). */
export const WINDOW_IDS = 12;
/** Glass more than this far below ALPHA_GLASS is no window id: the shader reads any id as glass all the same. */
export const ALPHA_GLASS_MIN = ALPHA_GLASS - 2 * WINDOW_IDS + 1;

/**
 * Which window each glass cell of a punched facade belongs to, so the world shader lights a window as one
 * (windowCell.ts): cells within two cells of each other are one window (the shards of a pane between glazing
 * bars too), across the image's left and right edges as well, since the image repeats along a wall. Each cell
 * gets `id + WINDOW_IDS * shift`: `id` counts windows (modulo WINDOW_IDS), `shift` is 1 for the part of a window
 * cut by the image's edge that lies in the copy after the one its left part starts in. 255 for wall.
 */
export function windowIds(mask: Uint8Array): Uint8Array {
  const out = new Uint8Array(G * G).fill(255);
  const ux = new Int32Array(G * G);
  let next = 0;
  const stack: number[] = [];
  for (let start = 0; start < G * G; start++) {
    if (!mask[start] || out[start] !== 255) continue;
    // Walk the window on unwrapped columns, so a window cut by the edge knows which part lies one copy on.
    const cells: number[] = [];
    out[start] = 0;
    ux[start] = start % G;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      cells.push(i);
      const y = Math.floor(i / G);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const ny = y + dy;
          if (ny < 0 || ny >= G) continue;
          const nux = ux[i]! + dx;
          const j = ny * G + (((nux % G) + G) % G);
          if (!mask[j] || out[j] !== 255) continue;
          out[j] = 0;
          ux[j] = nux;
          stack.push(j);
        }
    }
    let left = Infinity;
    for (const i of cells) left = Math.min(left, ux[i]!);
    const id = next++ % WINDOW_IDS;
    for (const i of cells) out[i] = id + WINDOW_IDS * Math.min(1, Math.floor(ux[i]! / G) - Math.floor(left / G));
  }
  return out;
}

/**
 * Write the mask into an RGBA image's alpha: glass on windows, ALPHA_WALL elsewhere; ALPHA_PLAIN everywhere when
 * there is no mask. Punched glass is ALPHA_GLASS minus its window id (windowIds), down to ALPHA_GLASS_MIN; a curtain
 * wall's glass is ALPHA_CURTAIN.
 */
export function writeGlassAlpha(px: Uint8ClampedArray | Uint8Array, size: number, mask: Uint8Array | null, curtain = false): void {
  const cell = size / G;
  const ids = mask && !curtain ? windowIds(mask) : null;
  for (let y = 0; y < size; y++) {
    const row = Math.min(G - 1, Math.floor(y / cell)) * G;
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4 + 3;
      const c = row + Math.min(G - 1, Math.floor(x / cell));
      const glass = mask ? mask[c]! : 0;
      px[k] = Math.min(px[k]!, !mask ? ALPHA_PLAIN : glass ? (curtain ? ALPHA_CURTAIN : ALPHA_GLASS - ids![c]!) : ALPHA_WALL);
    }
  }
}
