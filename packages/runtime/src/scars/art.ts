import { artFamilyOf, type Area, type Drawing, type GameSpec, type ScarKind } from "@gen/spec";
import { drawFallback, gradeOf, inkDrawing, lift, sink, type Tones } from "@gen/design";
import { hash2, hashStr } from "../assets/hash";
import type { PlaceholderArt } from "../assets/placeholders";
import { makeCanvas } from "../assets/procedural";
import { areaTones } from "../drawn/look";
import { finish, paintOps } from "../drawn/paint";
import { SCAR_TINTS } from "./tints";

const HOUSED = new Set(["village", "forest", "meadow", "autumn_woods", "farm", "city", "snow", "beach", "desert", "mountain", "swamp", "jungle", "haunted", "sky_islands"]);
const BARE: ReadonlySet<ScarKind> = new Set(["burned", "frozen"]);
const VARIANTS = 4;
const OUTLINE = 2.6;
const FAINT = /:(?:tracks|ash|dust)$/;

export function scarKey(key: string, kinds: readonly ScarKind[], biome: string): string | null {
  if (key.startsWith("scar:")) return key;
  const kind = kinds[kinds.length - 1];
  if (!kind) return null;
  const [slot, , cat = ""] = key.split(":");
  if (slot === "landmark" || (slot === "prop" && cat === "structure")) return HOUSED.has(biome) ? `scar:${kind}:house` : null;
  if (slot !== "prop" || !HOUSED.has(biome)) return null;
  if (cat === "tall" && BARE.has(kind)) return `scar:${kind}:tree`;
  if (cat === "bush" && kind === "burned") return "scar:burned:stump";
  if (cat === "bush" && kind === "frozen") return "scar:frozen:snowpile";
  if (cat === "small" && kind === "burned") return "scar:burned:stump";
  return null;
}

export const multiply = (a: number, b: number): number => {
  const ch = (s: number) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255) << s;
  return ch(16) | ch(8) | ch(0);
};

export const decorTint = (area: Pick<Area, "scarred">): number => (area.scarred ?? []).reduce((c, k) => multiply(c, SCAR_TINTS[k].decor), 0xffffff);

const hexShade = (c: string, by: number): string => (by >= 0 ? lift(c, by) : sink(c, -by));

export class ScarArt {
  private readonly tones: Tones;
  private readonly plain: boolean;
  constructor(private readonly spec: GameSpec, private readonly area: Area, readonly kinds: readonly ScarKind[]) {
    this.tones = areaTones(spec, area);
    this.plain = artFamilyOf(spec) === "storybook";
  }

  resolve(key: string, x = 0, y = 0): { id: string; make: () => PlaceholderArt } | null {
    const to = scarKey(key, this.kinds, this.area.biome);
    if (!to) return null;
    const v = hash2(Math.floor(x * 4), Math.floor(y * 4), hashStr(to)) % VARIANTS;
    return { id: `${to}#${v}|${this.tones.ground}${this.tones.key}`, make: () => this.art(to, v) };
  }

  drawing(key: string, variant: number): Drawing {
    return drawFallback(`${key}#${variant}`, this.spec)!;
  }

  paint(g: CanvasRenderingContext2D, key: string, variant: number, cx: number, cy: number, pxPerTile: number, flip: boolean): void {
    const d = this.drawing(key, variant), k = (d.tiles * pxPerTile) / d.h;
    g.save();
    g.globalAlpha = FAINT.test(key) ? 0.45 : 0.85;
    g.translate(cx, cy);
    g.scale(flip ? -k : k, k);
    g.translate(-d.w / 2, -d.h / 2);
    for (const s of d.parts.flatMap((q) => q.shapes)) {
      g.fillStyle = this.plain && s.fill !== "glow" ? hexShade(d.colors[s.fill] ?? "#6b6258", s.shade) : gradeOf(this.tones, d.colors[s.fill] ?? "#6b6258", s.fill, s.shade);
      g.fill(new Path2D(s.d));
    }
    g.restore();
  }

  private art(key: string, variant: number): PlaceholderArt {
    const d = this.drawing(key, variant);
    const pic = inkDrawing(d, this.tones, "idle", 0, {}, this.plain ? { outline: OUTLINE } : {});
    const b = pic.posed.box, pad = 6;
    const x0 = Math.min(0, b.x0) - pad, y0 = Math.min(0, b.y0) - pad, w = Math.max(d.w, b.x1) + pad - x0, h = Math.max(d.h, b.y1) + pad - y0;
    const k = ((d.tiles > 2.7 ? 72 : 92) * d.tiles) / d.h;
    const [canvas, g] = makeCanvas(Math.ceil(w * k), Math.ceil(h * k));
    g.scale(k, k);
    g.translate(-x0, -y0);
    paintOps(g, pic.ops);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.plain) finish(g, 0, 0, canvas.width, canvas.height, this.tones, 1);
    return { canvas, frames: { idle: [{ x: 0, y: 0, w: canvas.width, h: canvas.height, px: (d.w / 2 - x0) * k, py: (d.h - y0) * k }] }, tiles: (d.tiles * h) / d.h, facing: "none" };
  }
}
