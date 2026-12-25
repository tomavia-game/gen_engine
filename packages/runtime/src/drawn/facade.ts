import { artFamilyOf, isDrawn, type Area, type Block, type GameSpec } from "@gen/spec";
import { atLuma, blend, drawnPalette, lift, lumaOf, mute, paletteById, seeded, sink, tonesOf, type Palette, type Tones } from "@gen/design";
import type { BiomeLook } from "../assets/biomes";
import { hex } from "../assets/color";
import { makeCanvas } from "../assets/procedural";
import { WINDOWS_PER, WIN_U0, WIN_U1, WIN_V0, WIN_V1, facadeStyles, facadeWalls, leafColor, openLook, tagColor, type FacadeStyle } from "../render3d/open/fallbackArt";
import { css, drawnLook } from "./look";
import { materialCanvas, type Matter } from "./material";
import { fade } from "./paint";

export interface DrawnWorld {
  tones(biome: string): Tones;
  look(biome: string): BiomeLook;
  palette(id: string, biome: string): Palette;
  ground(part: string, biome: string, n: number): HTMLCanvasElement;
  marking(color: string, dashed: boolean, n: number): HTMLCanvasElement;
  zebra(n: number): HTMLCanvasElement;
  facade(biome: string, variant: number, seed: string, n: number): HTMLCanvasElement;
  roof(seed: string, biome: string, n: number): HTMLCanvasElement;
  trim(n: number): HTMLCanvasElement;
  block(def: Block, n: number): HTMLCanvasElement;
  paint(color: number): number;
}

const MATTER: Record<FacadeStyle, Matter> = { brick: "brick", stucco: "slab", concrete: "slab", glass: "plate", metal: "plate", timber: "slab", shopfront: "slab", stone: "brick", planks: "wood" };

export function drawnWorld(spec: GameSpec, area: Pick<Area, "biome" | "palette" | "lighting" | "open">): DrawnWorld | null {
  if (!isDrawn(spec)) return null;
  const memo = new Map<string, Tones>();
  const family = artFamilyOf(spec);
  const tones = (biome: string): Tones => {
    let t = memo.get(biome);
    const d = area.open?.districts.find((x) => x.biome === biome);
    if (!t) memo.set(biome, (t = tonesOf(spec, { palette: d?.palette ?? area.palette, lighting: "day", biome })));
    return t;
  };
  const look = (biome: string) => drawnLook(tones(biome), openLook(biome));
  const home = tones(area.biome);

  const ground = (part: string, biome: string, n: number): HTMLCanvasElement => {
    const t = tones(biome), l = look(biome);
    const pave = blend(atLuma(t.ground, family === "minimal" ? 0.6 : family === "ink" ? 0.46 : 0.4), t.light, 0.16);
    const road = blend(atLuma(t.ground, family === "minimal" ? 0.4 : family === "ink" ? 0.34 : 0.27), t.dark, 0.18);
    const urban = biome === "downtown" || biome === "city";
    const pick: [Matter, string] = part === "road" ? ["asphalt", road] : part === "sidewalk" ? ["slab", pave] : part === "plaza" ? ["plaza", pave]
      : part === "path" ? [l.pathStyle === "tiles" ? "cobble" : l.pathStyle, css(l.path)]
        : part === "wall" || part === "ground" ? ["rock", css(l.rock)]
          : urban ? ["slab", sink(pave, 0.08)] : biome === "harbor" ? ["asphalt", lift(road, 0.18)] : [l.floorStyle, css(l.floor)];
    return materialCanvas(t, pick[0], pick[1], n, `${part}:${biome}`);
  };

  return {
    tones, look, ground,
    palette: (id, biome) => drawnPalette(tones(biome), paletteById(id), "day"),
    marking(color, dashed, n) {
      const [c, g] = makeCanvas(n, n);
      g.fillStyle = color === "yellow" ? blend(home.accent, "#d8b23c", 0.5) : blend(home.light, home.ground, family === "grit" ? 0.35 : 0.1);
      g.fillRect(0, 0, dashed ? n * 0.5 : n, n);
      if (family === "grit") wearAway(g, n, "marking");
      return c;
    },
    zebra(n) {
      const [c, g] = makeCanvas(n, n);
      g.fillStyle = blend(home.light, home.ground, family === "grit" ? 0.35 : 0.1);
      for (let k = 0; k < 4; k++) g.fillRect(k * (n / 4) + n * 0.05, 0, n * 0.15, n);
      if (family === "grit") wearAway(g, n, "zebra");
      return c;
    },
    facade: (biome, variant, seed, n) => facade(tones(biome), biome, variant, seed, n),
    roof(seed, biome, n) {
      const t = tones(biome), r = seeded(`roof:${seed}`);
      const base = blend(atLuma(t.ground, family === "minimal" ? 0.44 + r() * 0.16 : family === "ink" ? 0.13 + r() * 0.12 : 0.2 + r() * 0.1), t.dark, 0.15);
      const homes = biome === "suburbs" || biome === "village" || biome === "farm";
      return materialCanvas(t, homes ? "roof" : family === "minimal" ? "slab" : "asphalt", homes ? blend(base, r.chance(0.4) ? t.accent : t.second, 0.18) : base, n, seed);
    },
    trim: (n) => materialCanvas(home, "slab", blend(atLuma(home.ground, 0.34), home.light, 0.2), n, "trim"),
    block: (def, n) => block(tones(area.biome), def, n),
    paint(color) {
      const c = css(color), l = lumaOf(c);
      if (family === "grit") return hex(atLuma(mute(blend(c, home.ground, 0.22), 0.62), 0.1 + l * 0.52));
      if (family === "ink") return hex(l > 0.62 ? blend(c, home.light, 0.5) : blend(atLuma(mute(c, 1.05), 0.08 + l * 0.55), home.dark, 0.12));
      return hex(blend(atLuma(mute(c, 0.8), 0.24 + l * 0.6), home.ground, 0.2));
    },
  };
}

type G = CanvasRenderingContext2D;

function wearAway(g: G, n: number, seed: string): void {
  const r = seeded(seed);
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  for (let i = 0; i < 130; i++) {
    g.globalAlpha = 0.4 + r() * 0.6;
    g.fillRect(r() * n, r() * n, (1 + r() * 5) * (n / 256), (1 + r() * 3) * (n / 256));
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

function facade(t: Tones, biome: string, variant: number, seed: string, n: number): HTMLCanvasElement {
  const styles = facadeStyles(biome), style = styles[variant % styles.length]!;
  const r = seeded(`facade:${seed}:${style}:${variant}`);
  const walls = facadeWalls(style), f = t.family, k = n / 256;
  const raw = css(walls[Math.floor(r() * walls.length)]!), l = lumaOf(raw);
  const wall = f === "minimal" ? atLuma(blend(mute(raw, 0.7), t.ground, 0.5), 0.36 + l * 0.42)
    : f === "ink" ? atLuma(blend(mute(raw, 0.8), t.ground, 0.55), 0.27 + l * 0.42)
      : atLuma(mute(blend(raw, t.ground, 0.35), 0.6), 0.23 + l * 0.34);
  const [c, g] = makeCanvas(n, n);
  if (f === "minimal") {
    g.fillStyle = wall;
    g.fillRect(0, 0, n, n);
  } else g.drawImage(materialCanvas(t, MATTER[style], wall, n, `${seed}:${variant}`), 0, 0);
  const pale = blend(wall, t.light, 0.45), deep = blend(sink(wall, 0.5), t.dark, 0.45), glass = blend(f === "minimal" ? sink(t.ground, 0.45) : t.dark, t.second, f === "minimal" ? 0.25 : 0.16);
  const rect = (x: number, y: number, w: number, h: number, color: string, a = 1) => {
    g.fillStyle = a < 1 ? fade(color, a) : color;
    g.fillRect(x, y, w, h);
  };
  const top = n * (1 - WIN_V1), low = n * (1 - WIN_V0), curtain = style === "glass";
  if (f === "grit") {
    const gr = g.createLinearGradient(0, 0, 0, n);
    gr.addColorStop(0, fade(t.dark, 0.32));
    gr.addColorStop(0.2, fade(t.dark, 0));
    gr.addColorStop(1, fade(t.dark, 0.2));
    g.fillStyle = gr;
    g.fillRect(0, 0, n, n);
  }
  if (style === "timber") for (let i = 0; i < 4; i++) rect(i * n / 4 - n * 0.014, 0, n * 0.028, n, deep);
  if (f !== "minimal" || !curtain) {
    rect(0, n * 0.955, n, n * 0.045, f === "ink" ? t.dark : deep);
    rect(0, n * 0.935, n, n * 0.02, f === "ink" ? blend(wall, t.light, 0.6) : pale, f === "minimal" ? 0.4 : 1);
  }
  for (let i = 0; i < WINDOWS_PER; i++) {
    const x0 = curtain ? ((i + 0.05) / WINDOWS_PER) * n : (i / WINDOWS_PER + WIN_U0) * n, x1 = curtain ? ((i + 0.95) / WINDOWS_PER) * n : (i / WINDOWS_PER + WIN_U1) * n;
    const y0 = curtain ? n * 0.09 : top, y1 = curtain ? n * 0.9 : low, w = x1 - x0, h = y1 - y0;
    if (f === "minimal") {
      rect(x0, y0, w, h, curtain ? blend(glass, wall, 0.45) : glass, 0.92);
      if (!curtain && r.chance(0.35)) rect(x0, y0, w, h * r.between(0.25, 0.6), pale, 0.8);
      g.fillStyle = fade(t.light, 0.14);
      g.beginPath();
      g.moveTo(x0 + w * 0.55, y0);
      g.lineTo(x1, y0);
      g.lineTo(x1, y0 + h * 0.7);
      g.closePath();
      g.fill();
      continue;
    }
    const rim = (f === "ink" ? 7 : 5) * k;
    rect(x0 - rim * 1.4, y0 - rim * 1.6, w + rim * 2.8, h + rim * 2.8, f === "ink" ? t.dark : deep);
    if (f === "grit") rect(x0 - rim, y0 - rim, w + rim * 2, h + rim * 2, blend(wall, t.light, 0.24));
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, blend(glass, t.second, 0.2));
    gr.addColorStop(0.5, glass);
    gr.addColorStop(1, blend(glass, t.dark, 0.6));
    g.fillStyle = gr;
    g.fillRect(x0, y0, w, h);
    const blind = r();
    if (!curtain && blind < 0.45) {
      rect(x0, y0, w, h * (0.2 + blind), blend(wall, t.light, 0.3), f === "ink" ? 1 : 0.75);
      for (let q = 0; q < 6; q++) rect(x0, y0 + ((q + 0.6) * h * (0.2 + blind)) / 6, w, 2 * k, deep, 0.7);
    }
    g.fillStyle = fade(t.light, f === "ink" ? 0.5 : 0.14);
    g.beginPath();
    g.moveTo(x0 + w * 0.62, y0);
    g.lineTo(x0 + w * 0.8, y0);
    g.lineTo(x0 + w * 0.36, y1);
    g.lineTo(x0 + w * 0.18, y1);
    g.closePath();
    g.fill();
    rect(x0 + w * 0.5 - 2 * k, y0, 4 * k, h, f === "ink" ? t.dark : blend(wall, t.light, 0.24));
    if (!curtain) rect(x0, y0 + h * 0.46, w, 4 * k, f === "ink" ? t.dark : blend(wall, t.light, 0.24));
    if (!curtain) {
      rect(x0 - rim * 2, y1 + rim, w + rim * 4, 9 * k, f === "ink" ? blend(wall, t.light, 0.7) : pale);
      rect(x0 - rim * 2, y1 + rim + 9 * k, w + rim * 4, 5 * k, t.dark, f === "ink" ? 1 : 0.6);
      if (f === "grit") for (const sx of [x0 - rim, x1 - rim, x0 + w * r.between(0.2, 0.8)]) {
        const st = g.createLinearGradient(0, y1, 0, n * 0.95), sw = (4 + r() * 9) * k;
        st.addColorStop(0, fade(t.dark, 0.42));
        st.addColorStop(1, fade(t.dark, 0));
        g.fillStyle = st;
        g.fillRect(sx, y1 + 12 * k, sw, n * 0.94 - y1);
      }
      if (f === "ink") {
        g.fillStyle = t.dark;
        g.beginPath();
        g.moveTo(x0 - rim * 1.4, y1 + rim + 12 * k);
        g.lineTo(x1 + rim, y1 + rim + 12 * k);
        g.lineTo(x0 + w * 0.6, y1 + rim + 34 * k);
        g.lineTo(x0 - w * 0.1, y1 + rim + 34 * k);
        g.closePath();
        g.fill();
      }
    }
  }
  return c;
}

function block(t: Tones, def: Block, n: number): HTMLCanvasElement {
  const f = t.family, words = `${def.look.tags} ${def.name}`.toLowerCase();
  const wood = /plank|wood|log|bench|bed|crate/.test(words) || (def.kind === "built" && !/cobble|stone|brick/.test(words));
  const own = tagColor(words);
  const base = def.kind === "tree" || def.kind === "plant" ? css(leafColor(words)) : def.kind === "soil" ? "#6b4f36" : wood ? "#8a6038" : /black|basalt|ash/.test(words) ? "#3a363a" : own !== null && def.kind !== "ore" ? css(own) : "#85827c";
  const l = lumaOf(base);
  const col = f === "minimal" ? atLuma(blend(base, t.ground, 0.4), 0.3 + l * 0.6) : atLuma(mute(blend(base, t.ground, 0.25), f === "ink" ? 0.9 : 0.6), 0.12 + l * 0.6);
  const [c, g] = makeCanvas(n, n);
  g.drawImage(materialCanvas(t, wood ? "wood" : def.kind === "soil" ? "soil" : /brick|cobble|built/.test(`${words} ${def.kind}`) ? "brick" : "rock", col, n, def.id), 0, 0);
  const edge = n * (f === "minimal" ? 0.03 : 0.045);
  g.fillStyle = fade(t.key, f === "minimal" ? 0.3 : 0.4);
  g.fillRect(0, 0, n, edge);
  g.fillRect(n - edge, 0, edge, n);
  g.fillStyle = fade(t.dark, f === "ink" ? 0.95 : f === "grit" ? 0.6 : 0.2);
  g.fillRect(0, n - edge, n, edge);
  g.fillRect(0, 0, edge, n);
  if (def.kind !== "ore" && def.kind !== "seal") return c;
  const r = seeded(`ore:${def.id}`);
  const vein = def.kind === "seal" ? t.accent : /coal/.test(words) ? "#17171b" : /iron|rust|copper/.test(words) ? "#a65433" : /gold|sun|glow/.test(words) ? "#d9a63a" : /crystal|ice/.test(words) ? "#7fc4d6" : own !== null ? css(own) : t.accent;
  for (let i = 0; i < 6; i++) {
    const x = n * r.between(0.18, 0.82), y = n * r.between(0.18, 0.82), q = n * r.between(0.06, 0.12);
    for (const [k, dx, color] of [[1.25, -0.02, t.dark], [1, 0, vein], [0.5, 0.02, lift(vein, 0.35)]] as const) {
      g.fillStyle = color;
      g.beginPath();
      for (let a = 0; a < 5; a++) g.lineTo(x + dx * n + Math.cos(a * 1.257 + i) * q * k, y - dx * n + Math.sin(a * 1.257 + i) * q * k * 0.8);
      g.fill();
    }
  }
  return c;
}
