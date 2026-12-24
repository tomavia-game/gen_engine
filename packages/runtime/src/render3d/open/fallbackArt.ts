/**
 * Procedural surfaces for open worlds, used until (or instead of) library art
 * for a slot: asphalt, sidewalk pavers, lane paint and zebra crossings, facades
 * in several building styles with a window grid the night shader lights, flat
 * roofs, cliff rock and block faces (stone, ore, planks, cobble, seal stone,
 * soil, leaves). They are drawn to look deliberate, never like a missing
 * texture, and are seeded so a world always looks the same.
 *
 * Facade layout contract (shared with worldMaterial.ts): one image is one
 * storey tall and FACADE_W tiles wide, with WINDOWS_PER windows across at
 * u in [k/WINDOWS_PER + WIN_U0, k/WINDOWS_PER + WIN_U1] and v (from the bottom)
 * in [WIN_V0, WIN_V1]. Library facades light the windows found in their art
 * instead (glass.ts, windowCell.ts), however many there are and wherever they
 * stand; the shader also weighs lit windows by how dark the pixel is.
 */
import { makeCanvas, surfaceCanvas } from "../../assets/procedural";
import { biomeLook, type BiomeLook } from "../../assets/biomes";
import { css, darken, hex, lighten, mix } from "../../assets/color";
import { hashStr, rng } from "../../assets/hash";

export const FACADE_W = 4;
export const WINDOWS_PER = 2;
export const WIN_U0 = 0.12;
export const WIN_U1 = 0.38;
export const WIN_V0 = 0.28;
export const WIN_V1 = 0.78;

/** Biomes added for open worlds borrow an existing look until they have their own. */
export function openLook(biome: string): BiomeLook {
  const alias: Record<string, string> = { downtown: "city", harbor: "beach", suburbs: "village" };
  return biomeLook(alias[biome] ?? biome);
}

/** Colour named in look tags ("mint green city scooter"), or null. */
export function tagColor(tags: string): number | null {
  const t = ` ${tags.toLowerCase()} `;
  const named: [RegExp, number][] = [
    [/mint green/, 0x8fe0b8], [/navy/, 0x24345e], [/dark green|forest green/, 0x2f6a3a], [/light blue|sky blue/, 0x8ac4ec],
    [/\bred\b|crimson|scarlet/, 0xc8352e], [/orange/, 0xe8782a], [/yellow|gold/, 0xe8c23a], [/\bgreen\b/, 0x4a9a4a],
    [/\bblue\b/, 0x3a6ac8], [/purple|violet/, 0x7a3ab0], [/pink/, 0xe88ab0], [/white/, 0xeeeeea], [/black/, 0x26262c],
    [/silver|grey|gray/, 0x9aa0a8], [/brown|wooden|wood/, 0x8a5a34], [/teal/, 0x2a9a9a], [/cream|beige/, 0xe8dcc0],
  ];
  for (const [re, c] of named) if (re.test(t)) return c;
  return null;
}

const noiseDots = (g: CanvasRenderingContext2D, size: number, r: () => number, n: number, colors: string[], rmax = 1.6): void => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)]!;
    const s = 0.5 + r() * rmax;
    g.fillRect(r() * size, r() * size, s, s);
  }
};

export function asphaltCanvas(size: number, seed: string, base = 0x3c3d42): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  const r = rng(hashStr(seed));
  g.fillStyle = css(base);
  g.fillRect(0, 0, size, size);
  // Soft patches, then grit, then a few repaired seams.
  for (let i = 0; i < 14; i++) {
    const x = r() * size, y = r() * size, rad = size * (0.08 + r() * 0.2);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, css(r() < 0.5 ? lighten(base, 0.07) : darken(base, 0.12), 0.5));
    gr.addColorStop(1, css(base, 0));
    g.fillStyle = gr;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) g.fillRect(x - rad + dx, y - rad + dy, rad * 2, rad * 2);
  }
  noiseDots(g, size, r, size * size * 0.06, [css(lighten(base, 0.18)), css(darken(base, 0.3)), css(lighten(base, 0.08))], 1.4 * (size / 256));
  g.strokeStyle = css(darken(base, 0.35), 0.6);
  g.lineWidth = Math.max(1, size / 200);
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    let x = r() * size, y = r() * size;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) g.lineTo((x += (r() - 0.5) * size * 0.15), (y += (r() - 0.3) * size * 0.12));
    g.stroke();
  }
  return c;
}

/** Pavers: 2 x 2 slabs per image (the image covers 2 tiles). */
export function sidewalkCanvas(size: number, seed: string, base = 0xa7a39a): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  const r = rng(hashStr(seed));
  const n = 4;
  const s = size / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      g.fillStyle = css(mix(base, r() < 0.5 ? 0xffffff : 0x000000, r() * 0.08));
      g.fillRect(x * s, y * s, s, s);
    }
  noiseDots(g, size, r, size * size * 0.03, [css(darken(base, 0.15)), css(lighten(base, 0.12))], size / 256);
  g.strokeStyle = css(darken(base, 0.32));
  g.lineWidth = Math.max(1, size / 128);
  for (let k = 0; k <= n; k++) {
    g.beginPath();
    g.moveTo(k * s, 0);
    g.lineTo(k * s, size);
    g.moveTo(0, k * s);
    g.lineTo(size, k * s);
    g.stroke();
  }
  return c;
}

/** Lane paint along u: dashes (alpha cut) or a solid line. */
export function markingCanvas(size: number, color: number, dashed: boolean): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  const r = rng(hashStr(`mark${color}${dashed}`));
  g.clearRect(0, 0, size, size);
  g.fillStyle = css(color);
  if (dashed) g.fillRect(0, 0, size * 0.5, size);
  else g.fillRect(0, 0, size, size);
  // Worn paint.
  g.globalCompositeOperation = "destination-out";
  noiseDots(g, size, r, size * 6, ["rgba(0,0,0,0.9)"], size / 64);
  g.globalCompositeOperation = "source-over";
  return c;
}

/** Zebra crossing: bars along u, image covers the crossing's width. */
export function zebraCanvas(size: number): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  g.clearRect(0, 0, size, size);
  g.fillStyle = "#ecebe4";
  for (let k = 0; k < 4; k++) g.fillRect(k * (size / 4) + size * 0.05, 0, size * 0.15, size);
  return c;
}

type FacadeStyle = "brick" | "stucco" | "concrete" | "glass" | "metal" | "timber" | "shopfront" | "stone" | "planks";

/** Building styles by district biome: downtown leans to glass and concrete, the old town to brick and timber. */
export function facadeStyles(biome: string): FacadeStyle[] {
  switch (biome) {
    case "downtown":
      return ["glass", "concrete", "glass", "brick"];
    case "harbor":
    case "factory":
      return ["metal", "brick", "concrete"];
    case "suburbs":
    case "village":
    case "farm":
      return ["stucco", "timber", "stucco"];
    case "city":
      return ["brick", "stucco", "brick", "timber"];
    case "temple":
    case "ruins":
    case "crypt":
    case "dungeon":
    case "volcano":
    case "cave":
    case "crystal_cave":
      return ["stone"];
    case "jungle":
    case "swamp":
      return ["planks", "stone"];
    default:
      return ["stucco", "brick", "timber"];
  }
}

const WALLS: Record<FacadeStyle, number[]> = {
  brick: [0x9a4f3c, 0x8a5a48, 0xa8664a, 0x7a4438],
  stucco: [0xe0cfa8, 0xd8b8a0, 0xc8d0b8, 0xe8d8c0, 0xb8c8d8],
  concrete: [0xa8a8a2, 0x8f9496, 0xb8b2a6],
  glass: [0x4a6a86, 0x3a5a70, 0x5a7a8a],
  metal: [0x6a8a8e, 0x8a6a5a, 0x7a8288, 0x9a8a5a],
  timber: [0xe8dcc0, 0xd8c8a8],
  shopfront: [0x8a3a3a, 0x3a5a3a, 0x3a4a6a],
  stone: [0x8a8a72, 0x7e8468, 0x96907a],
  planks: [0x7a5a3a, 0x86643f, 0x6e5238],
};

/**
 * One storey of a facade, FACADE_W tiles wide (image x) by one storey (image y,
 * top to bottom). Windows follow the shared layout above.
 */
export function facadeCanvas(w: number, h: number, biome: string, variant: number, seed: string): HTMLCanvasElement {
  const styles = facadeStyles(biome);
  const style = styles[variant % styles.length]!;
  const r = rng(hashStr(seed + style + variant));
  const walls = WALLS[style];
  const drawn = walls[Math.floor(r() * walls.length)]!;
  const wall = style === "stone" ? mix(drawn, openLook(biome).rock, 0.6) : drawn;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = css(wall);
  g.fillRect(0, 0, w, h);
  const winTop = h * (1 - WIN_V1), winBot = h * (1 - WIN_V0);
  if (style === "brick") {
    const bh = h / 22, bw = w / 18;
    for (let y = 0; y < 22; y++)
      for (let x = -1; x < 19; x++) {
        g.fillStyle = css(mix(wall, r() < 0.5 ? 0x000000 : 0xffffff, r() * 0.12));
        g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + 1, y * bh + 1, bw - 2, bh - 2);
      }
  } else if (style === "stone") {
    g.fillStyle = css(darken(wall, 0.35));
    g.fillRect(0, 0, w, h);
    const rows = 7, bh = h / rows;
    for (let y = 0; y < rows; y++) {
      let x = -r() * w * 0.12;
      while (x < w) {
        const bw = w * (0.09 + r() * 0.09);
        g.fillStyle = css(mix(wall, r() < 0.5 ? 0x000000 : 0xffffff, r() * 0.16));
        g.fillRect(x + 2, y * bh + 2, bw - 3, bh - 3);
        x += bw;
      }
    }
    noiseDots(g, Math.max(w, h), r, w * h * 0.01, [css(darken(wall, 0.15)), css(mix(wall, 0x5a7a3a, 0.4))], w / 200);
  } else if (style === "planks") {
    for (let x = 0; x < w; x += w / 24) {
      g.fillStyle = css(mix(wall, r() < 0.5 ? 0x000000 : 0xffffff, r() * 0.14));
      g.fillRect(x, 0, w / 24 - 2, h);
    }
  } else if (style === "metal") {
    for (let x = 0; x < w; x += w / 32) {
      g.fillStyle = css(darken(wall, 0.18));
      g.fillRect(x, 0, w / 96, h);
    }
  } else if (style === "timber") {
    g.fillStyle = css(0x5a3a26);
    g.fillRect(0, 0, w, h * 0.05);
    g.fillRect(0, h * 0.95, w, h * 0.05);
    for (let k = 0; k <= 4; k++) g.fillRect((k * w) / 4 - w * 0.012, 0, w * 0.024, h);
  } else {
    noiseDots(g, Math.max(w, h), r, w * h * 0.02, [css(darken(wall, 0.08)), css(lighten(wall, 0.06))], w / 256);
  }
  // Floor slab line and a ledge under the windows.
  g.fillStyle = css(darken(wall, 0.35));
  g.fillRect(0, h - h * 0.05, w, h * 0.05);
  g.fillStyle = css(lighten(wall, 0.25));
  g.fillRect(0, winBot + h * 0.01, w, h * 0.035);
  const glass = style === "glass";
  for (let k = 0; k < WINDOWS_PER; k++) {
    const u0 = (k / WINDOWS_PER + WIN_U0) * w, u1 = (k / WINDOWS_PER + WIN_U1) * w;
    const x0 = glass ? (k / WINDOWS_PER) * w + w * 0.02 : u0, x1 = glass ? ((k + 1) / WINDOWS_PER) * w - w * 0.02 : u1;
    const y0 = glass ? h * 0.08 : winTop, y1 = glass ? h * 0.9 : winBot;
    // Frame, then dark glass with a sky reflection gradient.
    g.fillStyle = css(glass ? 0x2a3440 : lighten(wall, 0.35));
    g.fillRect(x0 - w * 0.012, y0 - h * 0.02, x1 - x0 + w * 0.024, y1 - y0 + h * 0.04);
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, css(glass ? 0x7aa8c8 : 0x5a7088));
    gr.addColorStop(0.5, css(glass ? 0x34506a : 0x2a3444));
    gr.addColorStop(1, css(glass ? 0x22324a : 0x1c2430));
    g.fillStyle = gr;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Mullion.
    g.fillStyle = css(glass ? 0x2a3440 : lighten(wall, 0.35));
    g.fillRect((x0 + x1) / 2 - w * 0.005, y0, w * 0.01, y1 - y0);
    if (!glass && style !== "concrete" && style !== "stone" && r() < 0.6) {
      // Shutters or an awning stub.
      g.fillStyle = css(mix(0x3a6a4a, wall, 0.3));
      g.fillRect(x0 - w * 0.05, y0, w * 0.035, y1 - y0);
      g.fillRect(x1 + w * 0.015, y0, w * 0.035, y1 - y0);
    }
  }
  return c;
}

/** Flat roof: tar or gravel with a few vents and seams. */
export function roofCanvas(size: number, seed: string, base = 0x5a5856): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  const r = rng(hashStr(seed));
  g.fillStyle = css(base);
  g.fillRect(0, 0, size, size);
  noiseDots(g, size, r, size * size * 0.08, [css(lighten(base, 0.15)), css(darken(base, 0.2)), css(lighten(base, 0.3))], size / 200);
  g.strokeStyle = css(darken(base, 0.25), 0.7);
  g.lineWidth = Math.max(1, size / 160);
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(0, (k * size) / 4);
    g.lineTo(size, (k * size) / 4);
    g.stroke();
  }
  return c;
}

/** Plain trim (cornices, roof boxes, kerbs). */
export function trimCanvas(size: number, base = 0x9a9186): HTMLCanvasElement {
  const [c, g] = makeCanvas(size, size);
  const r = rng(77);
  g.fillStyle = css(base);
  g.fillRect(0, 0, size, size);
  noiseDots(g, size, r, size * size * 0.04, [css(darken(base, 0.1)), css(lighten(base, 0.1))], size / 200);
  return c;
}

/** Ground surfaces from the biome look (floor, path, ground, wall). */
export function groundCanvas(part: string, biome: string, size: number): HTMLCanvasElement {
  const look = openLook(biome);
  switch (part) {
    case "road":
      return asphaltCanvas(size, `road:${biome}`, biome === "harbor" || biome === "factory" ? 0x45464a : 0x3a3b40);
    case "sidewalk":
      return sidewalkCanvas(size, `walk:${biome}`, biome === "downtown" ? 0xb0aca4 : biome === "harbor" ? 0x9a968c : 0xa8a094);
    case "path":
      return surfaceCanvas(look.pathStyle, look.path, `path:${biome}`, size);
    case "wall":
    case "ground":
      return surfaceCanvas("rock", look.rock, `rock:${biome}`, size);
    case "floor":
    default:
      if (biome === "downtown" || biome === "city") return sidewalkCanvas(size, `plaza:${biome}`, 0xb4ab9c);
      if (biome === "harbor") return asphaltCanvas(size, `yard:${biome}`, 0x6a6a66);
      return surfaceCanvas(look.floorStyle, look.floor, `floor:${biome}`, size);
  }
}

/** A block face by block kind and look colour. */
export function blockCanvas(kind: string, tags: string, size: number, seed: string): HTMLCanvasElement {
  const t = tags.toLowerCase();
  const tc = tagColor(tags);
  const r = rng(hashStr(seed));
  const [c, g] = makeCanvas(size, size);
  const stoneBase = /black|basalt|ash/.test(t) ? 0x3a363a : /dark/.test(t) ? 0x5e5a58 : 0x8a8884;
  const edge = () => {
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = size / 24;
    g.strokeRect(0, 0, size, size);
  };
  if (/plank|wood|bench|bed/.test(t) || (kind === "built" && !/cobble|stone|brick/.test(t))) {
    const base = 0xa8743e;
    for (let k = 0; k < 4; k++) {
      g.fillStyle = css(mix(base, k % 2 ? 0x000000 : 0xffffff, 0.06 + r() * 0.06));
      g.fillRect(0, (k * size) / 4, size, size / 4);
      g.fillStyle = css(darken(base, 0.4));
      g.fillRect(0, ((k + 1) * size) / 4 - size / 64, size, size / 64);
      g.fillRect(((k % 2 ? 0.3 : 0.7) * size), (k * size) / 4, size / 64, size / 4);
    }
    noiseDots(g, size, r, size * 12, [css(darken(base, 0.2))], size / 128);
    edge();
    return c;
  }
  if (/cobble|brick/.test(t)) {
    g.fillStyle = css(0x55524e);
    g.fillRect(0, 0, size, size);
    for (let k = 0; k < 14; k++) {
      g.fillStyle = css(mix(stoneBase, r() < 0.5 ? 0xffffff : 0x000000, r() * 0.18));
      g.beginPath();
      g.ellipse(r() * size, r() * size, size * (0.12 + r() * 0.08), size * (0.1 + r() * 0.06), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    edge();
    return c;
  }
  if (kind === "soil") {
    return surfaceCanvas("soil", tc ?? 0x7a5536, seed, size);
  }
  // Stone, ore and seals.
  const base = kind === "seal" ? darken(stoneBase, 0.15) : stoneBase;
  g.drawImage(surfaceCanvas("rock", base, seed, size), 0, 0);
  g.strokeStyle = css(darken(base, 0.45), 0.8);
  g.lineWidth = size / 90;
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    let x = r() * size, y = r() * size;
    g.moveTo(x, y);
    for (let j = 0; j < 4; j++) g.lineTo((x += (r() - 0.5) * size * 0.3), (y += (r() - 0.5) * size * 0.3));
    g.stroke();
  }
  if (kind === "ore") {
    const vein = /coal/.test(t) ? 0x1a1a1e : /iron|rust/.test(t) ? 0xb0522e : /sun|glow|orange/.test(t) ? 0xffa030 : /gold/.test(t) ? 0xe8c040 : /crystal/.test(t) ? 0x8ae0ff : tc ?? 0xc06a3a;
    for (let k = 0; k < 9; k++) {
      g.fillStyle = css(mix(vein, 0xffffff, r() * 0.25));
      g.beginPath();
      g.ellipse(r() * size, r() * size, size * (0.04 + r() * 0.05), size * (0.03 + r() * 0.04), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (kind === "seal") {
    const root = /root/.test(t) ? 0x6a4a2a : 0x2a2030;
    g.strokeStyle = css(root);
    g.lineWidth = size / 28;
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      let x = r() * size, y = 0;
      g.moveTo(x, y);
      for (let j = 0; j < 6; j++) g.lineTo((x += (r() - 0.5) * size * 0.3), (y += size / 5));
      g.stroke();
    }
  }
  edge();
  return c;
}

/** Leaf canopy colour for fallback trees by look tags. */
export const leafColor = (tags: string): number => {
  const t = tags.toLowerCase();
  return /pine|fir|dark/.test(t) ? 0x2f5a3a : /autumn|orange/.test(t) ? 0xc8782a : tagColor(tags) ?? 0x4f8a3a;
};

export { hex };
