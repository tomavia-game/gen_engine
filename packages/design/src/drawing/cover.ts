import { isDrawn, type Drawing, type GameSpec, type Region } from "@gen/spec";
import { drawingFor } from "./fallback";
import { inkDrawing } from "./inker";
import { paletteById } from "../palettes";
import { SvgWriter, type Op, type Paint } from "./pic";
import { parsePath } from "./path";
import type { PoseName } from "./pose";
import { hashText, seeded } from "./rand";
import { SCENE_H, SCENE_W, makeScene, sceneKind } from "./scene";
import { box, poly, smooth, type Pt } from "./shapes";
import { atLuma, blend, lift, lumaOf, sink } from "./tint";
import { drawnPalette, tonesOf, type Tones } from "./tones";

export interface CoverOptions {
  drawings?: Record<string, Drawing>;
  title?: boolean;
  id?: string;
}

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const all = parsePath(box(0, 0, SCENE_W, SCENE_H));

function put(w: SvgWriter, d: Drawing, t: Tones, pose: PoseName, u: number, at: { x: number; y: number; h: number; flip?: boolean }, wash?: { color: string; a: number }, aim = 0): void {
  const pic = inkDrawing(d, t, pose, u, { aim });
  const k = at.h / d.h, mid = d.kind === "figure" ? 47 : d.w / 2;
  w.group(`transform="translate(${at.x} ${at.y}) scale(${at.flip ? -k : k} ${k}) translate(${-mid} ${-d.h})"`, () => {
    for (const o of pic.ops) w.op(o);
    if (wash) for (const s of pic.posed.shapes) if (s.shape.fill !== "glow") w.op({ p: s.path, fill: wash.color, stroke: wash.color, w: 0.6, a: wash.a });
  });
}

function lines(title: string, most: number): string[] {
  const words = title.trim().split(/\s+/), out: string[] = [];
  for (const x of words) {
    const last = out[out.length - 1];
    if (last && (last + " " + x).length <= most) out[out.length - 1] = `${last} ${x}`;
    else out.push(x);
  }
  return out.slice(0, 4);
}

export function coverRegion(spec: GameSpec): Region {
  const start = spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0]!;
  return start;
}

export function coverSvg(spec: GameSpec, o: CoverOptions = {}): string {
  const region = coverRegion(spec);
  const t = tonesOf(spec, { palette: region.palette, lighting: region.lighting, biome: region.biome });
  const r = seeded(`cover:${spec.meta.seed ?? 0}:${hashText(spec.meta.title)}`);
  const pal = drawnPalette(t, paletteById(region.palette), region.lighting);
  const scene = makeScene(sceneKind(region.biome, `${region.name} ${spec.meta.tone}`), t, pal, region.lighting, `cover:${hashText(spec.meta.title)}`);
  const w = new SvgWriter(o.id ?? `cv${(hashText(spec.meta.title) % 9973).toString(36)}`);
  const ops = (list: readonly Op[]) => list.forEach((x) => w.op(x));
  ops(scene.sky.ops);
  scene.layers.slice(0, 3).forEach((l) => ops(l.pic.ops));
  const hero = drawingFor("player", spec, o.drawings)!;
  const chief = spec.bosses.at(-1);
  const foe = chief ? drawingFor(`boss:${chief.id}`, spec, o.drawings) : spec.enemies[0] ? drawingFor(`enemy:${spec.enemies[0].id}`, spec, o.drawings) : null;
  const armed = hero.hold === "gun" || hero.hold === "long" || hero.hold === "lift";
  const right = r.chance(0.7);
  const fx = right ? 1010 : 640;
  const veil = (x0: number, y0: number, x1: number, y1: number, stops: [number, string, number][]): Paint => ({ x0, y0, x1, y1, stops });
  if (t.family === "ink") {
    const slab: Pt[] = right ? [[760, -20], [1340, -20], [1130, 920], [560, 920]] : [[380, -20], [900, -20], [700, 920], [190, 920]];
    w.op({ p: parsePath(poly(slab)), fill: t.accent });
  }
  if (foe && !spec.open) {
    const flyer = foe.kind === "flyer";
    const H = Math.min(700, (560 * foe.h) / Math.max(foe.h, foe.w * 0.75)) * (foe.kind === "figure" ? 1.18 : 1);
    const tone = t.family === "ink" ? t.dark : blend(pal.mid, t.dark, 0.45);
    put(w, foe, t, foe.kind === "figure" ? "idle" : flyer ? "idle" : "tell", flyer ? 0.2 : 0.5, { x: right ? fx + 330 : fx + 420, y: flyer ? 620 : 830, h: H, flip: true }, { color: tone, a: t.family === "ink" ? 0.86 : t.family === "grit" ? 0.62 : 0.55 });
  }
  if (t.family !== "ink") w.op({ p: all, fill: veil(0, 420, 0, 900, [[0, pal.haze, 0], [1, pal.haze, 0.55]]) });
  const floor: Pt[] = [];
  for (let i = 0; i <= 12; i++) floor.push([(i / 12) * 1700 - 50, 812 + Math.sin(i * 1.3 + r() * 0.8) * (t.family === "minimal" ? 5 : 13)]);
  const land = t.family === "ink" ? t.dark : blend(atLuma(t.ground, Math.min(0.2, lumaOf(t.ground))), t.dark, 0.5);
  w.op({ p: parsePath(`${smooth(floor, 0.5, false)}L1650 920L-50 920Z`), fill: land });
  w.op({ p: parsePath(smooth([...floor.slice(3, 11).map(([x, y]): Pt => [x, y]), ...floor.slice(3, 11).reverse().map(([x, y]): Pt => [x, y + (t.family === "minimal" ? 9 : 5)])], 0.4)), fill: t.family === "ink" ? t.light : blend(land, t.key, 0.5), a: t.family === "ink" ? 1 : 0.8 });
  if (t.family !== "ink") w.op({ p: parsePath(smooth([[fx - 40, 826], [fx - 320, 868], [fx - 540, 880], [fx - 300, 850], [fx + 40, 822]], 0.5)), fill: t.dark, a: 0.5 });
  const H = hero.kind === "figure" ? 640 : 460;
  put(w, hero, t, armed ? "aim" : hero.hold === "none" ? "idle" : "tell", armed ? 1 : 0.4, { x: fx, y: 836, h: H }, undefined, armed ? -0.12 : 0);
  ops((scene.layers[3]?.pic.ops ?? []).filter((_, i) => t.family !== "minimal" && scene.kind === "forest" && i < 2));
  const shadow = t.family === "minimal" ? t.dark : sink(t.dark, 0.2);
  w.op({ p: all, fill: veil(0, 0, 760, 0, [[0, shadow, t.family === "minimal" ? 0.34 : 0.72], [1, shadow, 0]]) });
  w.op({ p: all, fill: veil(0, 640, 0, 900, [[0, shadow, 0], [1, shadow, 0.5]]) });
  if (o.title) {
    const rows = lines(spec.meta.title, 13), long = Math.max(...rows.map((x) => x.length));
    const size = Math.min(132, 800 / Math.max(5, long) * 1.75);
    const font = t.family === "minimal" ? "Helvetica Neue,Arial,sans-serif" : t.family === "ink" ? "Impact,Haettenschweiler,Arial Narrow Bold,sans-serif" : "Georgia,Times New Roman,serif";
    const y = 850 - rows.length * size * 1.02;
    rows.forEach((x, i) => w.raw(`<text x="84" y="${Math.round(y + (i + 1) * size * 1.02)}" font-family="${font}" font-size="${Math.round(size)}" font-weight="${t.family === "minimal" ? 300 : 700}" letter-spacing="${t.family === "minimal" ? 2 : 0}" fill="${i === rows.length - 1 && rows.length > 1 && t.family === "ink" ? lift(t.accent, 0.2) : t.light}">${esc(t.family === "ink" ? x.toUpperCase() : x)}</text>`));
    w.op({ p: parsePath(box(86, Math.round(y - size * 0.12), 110, 8)), fill: t.accent });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SCENE_W} ${SCENE_H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(spec.meta.title).replace(/"/g, "&quot;")}">${w.inner()}</svg>`;
}

export function hasDrawnCover(spec: GameSpec): boolean {
  return isDrawn(spec) && spec.regions.length > 0;
}

export function iconSvg(spec: GameSpec, ref: string, drawings?: Record<string, Drawing>): string | null {
  const d = drawingFor(ref, spec, drawings);
  if (!d) return null;
  const region = coverRegion(spec);
  const t = tonesOf(spec, { palette: region.palette, lighting: "day", biome: region.biome });
  const pic = inkDrawing(d, t, "idle", 0);
  const b = pic.posed.box, pad = 4;
  const w = new SvgWriter(`ic${hashText(ref) % 99991}`);
  for (const o of pic.ops) w.op(o);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((b.x1 - b.x0 + pad * 2) * 2)}" height="${Math.round((b.y1 - b.y0 + pad * 2) * 2)}" viewBox="${[b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2].map((v) => Math.round(v * 10) / 10).join(" ")}">${w.inner()}</svg>`;
}

export function portraitSvg(spec: GameSpec, ref: string, drawings?: Record<string, Drawing>): string | null {
  const d = drawingFor(ref, spec, drawings);
  if (!d) return null;
  const region = coverRegion(spec);
  const t = tonesOf(spec, { palette: region.palette, lighting: "day", biome: region.biome });
  const pic = inkDrawing(d, t, "idle", 0);
  const head = d.parts.find((p) => p.id === "head");
  const w = new SvgWriter(`pt${hashText(ref) % 99991}`);
  const size = d.kind === "figure" ? 46 : Math.max(d.w, d.h) * 1.1;
  const cx = d.kind === "figure" ? (head?.px ?? 48) + 1 : d.w / 2, cy = d.kind === "figure" ? 32 : d.h / 2;
  const back = t.family === "ink" ? t.accent : blend(t.ground, t.dark, 0.35);
  w.op({ p: parsePath(box(cx - size, cy - size, size * 2, size * 2)), fill: { x0: 0, y0: cy - size / 2, x1: 0, y1: cy + size / 2, stops: [[0, lift(back, 0.12), 1], [1, blend(back, t.dark, 0.45), 1]] } });
  for (const o of pic.ops) w.op(o);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="${cx - size / 2} ${cy - size / 2} ${size} ${size}">${w.inner()}</svg>`;
}

export const svgUrl = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;
