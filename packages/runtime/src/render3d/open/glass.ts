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
  // A punched window is one opening: what the colour rule found of it (a pane beside a curtain, half a porthole
  // under a highlight, the glass between glazing bars) is made whole, so it lights as a window and not as shards.
  if (!curtain) m = wholeWindows(m);
  let share = 0;
  for (let i = 0; i < G * G; i++) share += m[i]!;
  share /= G * G;
  if (share < 0.03 || share > 0.75) return null;
  // Glass over half the wall is a curtain wall too, whichever way it was found.
  return { mask: m, curtain: curtain || share > 0.5 };
}

/** Largest share of the grid one window may span, each way: beyond it the cells are a glass wall, left as found. */
const WINDOW_SPAN = 0.6;

/**
 * Each group of glass cells that lie within six cells of each other is filled in to one opening, when it is
 * window-sized and the found glass covers at least a quarter of the rectangle around it. Groups of fewer than four
 * cells are speckle and go. The grid does not wrap here: a window cut by the tile's edge stays two pieces.
 */
function wholeWindows(m: Uint8Array): Uint8Array {
  const near = new Uint8Array(G * G);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      if (!m[y * G + x]) continue;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < G && ny < G) near[ny * G + nx] = 1;
        }
    }
  const seen = new Uint8Array(G * G);
  const out = new Uint8Array(G * G);
  const stack: number[] = [];
  for (let start = 0; start < G * G; start++) {
    if (!near[start] || seen[start]) continue;
    let x0 = G, y0 = G, x1 = -1, y1 = -1, glass = 0;
    const cells: number[] = [];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % G, y = (i - x) / G;
      if (m[i]) {
        glass++;
        cells.push(i);
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= G || ny >= G) continue;
        const j = ny * G + nx;
        if (near[j] && !seen[j]) (seen[j] = 1), stack.push(j);
      }
    }
    if (glass < 4) continue;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w <= G * WINDOW_SPAN && h <= G * WINDOW_SPAN && glass >= w * h * 0.25) {
      // The whole opening lights: a rectangle, even where a curtain, a blind or a diagonal reflection hid part of
      // the glass from the colour rule. When all four corners of it are wall (a porthole, a round window) it is
      // the ellipse inside that rectangle instead, so no square of hull glows around a round pane.
      const has = new Uint8Array(G * G);
      for (const i of cells) has[i] = 1;
      // One cell in from each corner: the majority filter rounds a pane's own corner cell away.
      const ix = Math.min(2, (x1 - x0) >> 2), iy = Math.min(2, (y1 - y0) >> 2);
      const cornerGlass = (cx: number, cy: number, sx: number, sy: number) => {
        for (let dy = 0; dy <= iy; dy++) for (let dx = 0; dx <= ix; dx++) if (has[(cy + sy * dy) * G + cx + sx * dx]) return true;
        return false;
      };
      const round = !cornerGlass(x0, y0, 1, 1) && !cornerGlass(x1, y0, -1, 1) && !cornerGlass(x0, y1, 1, -1) && !cornerGlass(x1, y1, -1, -1);
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rx = w / 2, ry = h / 2;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          if (round && ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2 > 1) continue;
          out[y * G + x] = 1;
        }
    } else for (const i of cells) out[i] = 1;
  }
  return out;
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

/**
 * Write the mask into an RGBA image's alpha: ALPHA_GLASS on windows (ALPHA_CURTAIN on a curtain
 * wall), ALPHA_WALL elsewhere; ALPHA_PLAIN everywhere when there is no mask.
 */
export function writeGlassAlpha(px: Uint8ClampedArray | Uint8Array, size: number, mask: Uint8Array | null, curtain = false): void {
  const cell = size / G;
  for (let y = 0; y < size; y++) {
    const row = Math.min(G - 1, Math.floor(y / cell)) * G;
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4 + 3;
      const glass = mask ? mask[row + Math.min(G - 1, Math.floor(x / cell))]! : 0;
      px[k] = Math.min(px[k]!, !mask ? ALPHA_PLAIN : glass ? (curtain ? ALPHA_CURTAIN : ALPHA_GLASS) : ALPHA_WALL);
    }
  }
}
