/**
 * The fake image model of a dry run: a deterministic picture per brief, drawn in code and encoded
 * as PNG, laid out the way the brief asks (sprites in their grid cells on a transparent ground, an
 * opaque tileable texture, a backdrop silhouette filled to the bottom). It goes through the same
 * processing and metrics as a real image, so a dry run exercises everything but the network.
 */
import { type Job, type Raster, blank, blit, decode, encodePng, resize, trim } from "@gen/assets";

/** Small integer hash (no floats, no clock): the same inputs give the same colours on any machine. */
function hash(...xs: number[]): number {
  let h = 2166136261;
  for (const x of xs) {
    h ^= x & 0xffff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= x >>> 16;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const strHash = (s: string) => hash(...[...s].map((c) => c.charCodeAt(0)));

function put(img: Raster, x: number, y: number, rgb: [number, number, number], a = 255) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const i = (y * img.w + x) * 4;
  img.data[i] = rgb[0];
  img.data[i + 1] = rgb[1];
  img.data[i + 2] = rgb[2];
  img.data[i + 3] = a;
}

const shade = (c: [number, number, number], k: number): [number, number, number] => [Math.min(255, Math.round(c[0] * k)), Math.min(255, Math.round(c[1] * k)), Math.min(255, Math.round(c[2] * k))];

/** A filled ellipse with a dark outline and a lighter upper-left half, the way the style bible shades. */
function blob(img: Raster, cx: number, cy: number, rx: number, ry: number, rgb: [number, number, number]) {
  const ink: [number, number, number] = [58, 40, 30];
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
      if (d > 1) continue;
      put(img, x, y, d > 0.86 ? ink : dx + dy < -0.4 ? shade(rgb, 1.25) : dx + dy > 0.6 ? shade(rgb, 0.75) : rgb);
    }
}

function palette(seed: number): [number, number, number] {
  const h = hash(seed);
  return [70 + (h & 0x7f), 70 + ((h >> 8) & 0x7f), 70 + ((h >> 16) & 0x7f)];
}

function sprites(img: Raster, job: Job, count: number, cols: number, rows: number, seed: number) {
  const cw = img.w / cols, ch = img.h / rows;
  const same = job.type === "poses" || job.type === "dirs";
  for (let k = 0; k < count; k++) {
    const c = k % cols, r = Math.floor(k / cols);
    const cx = Math.round(cw * (c + 0.5)), cy = Math.round(ch * (r + 0.5));
    // Pose and direction sheets show one subject: one colour, similar size. Other sheets vary.
    const rgb = palette(same ? seed : seed + k * 7919);
    const size = same ? 0.3 : 0.22 + ((hash(seed, k) % 9) / 100);
    const rx = Math.round(cw * size), ry = Math.round(ch * (size + 0.04));
    blob(img, cx, cy + Math.round(ry * 0.25), rx, Math.round(ry * 0.75), rgb);
    blob(img, cx, cy - Math.round(ry * 0.55), Math.round(rx * 0.55), Math.round(ry * 0.4), shade(rgb, 1.1));
  }
}

function texture(img: Raster, seed: number) {
  // Soft diagonal bands whose period divides the image, plus fine per-pixel grain: it wraps without
  // a seam, and the grain gives the seam check an interior to compare the wrap edge with.
  const base = palette(seed);
  const tri = (v: number, p: number) => Math.abs(2 * ((v % p) / p) - 1);
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const k = 0.85 + 0.15 * tri(x + y, 256) + ((hash(seed, x, y) % 9) / 100);
      put(img, x, y, shade(base, k));
    }
}

function backdrop(img: Raster, seed: number) {
  const rgb = palette(seed);
  const period = img.w / 3;
  for (let x = 0; x < img.w; x++) {
    // Triangle-wave hills whose period divides the width, so the layer tiles horizontally.
    const t = (x % period) / period;
    const top = Math.round(img.h * (0.38 + 0.18 * Math.abs(2 * t - 1)));
    for (let y = top; y < img.h; y++) put(img, x, y, y - top < 6 ? shade(rgb, 0.6) : shade(rgb, 0.9 + ((hash(x, y, seed) % 12) / 100)));
  }
}

/** A deterministic stand-in for the image a model would return for `job`, as PNG bytes. */
export async function syntheticImage(job: Job, seedText: string): Promise<Uint8Array> {
  const [w, h] = job.size.split("x").map(Number) as [number, number];
  const img = blank(w, h);
  const seed = strHash(`${job.id}|${seedText}`);
  switch (job.type) {
    case "texture": texture(img, seed); break;
    case "backdrop": case "strip": backdrop(img, seed); break;
    case "dirs": sprites(img, job, 6, 3, 2, seed); break;
    case "poses": sprites(img, job, job.anims!.length, job.cols, job.rows, seed); break;
    case "states": sprites(img, job, job.entries.length * 2, job.entries.length, 2, seed); break;
    case "sheet": sprites(img, job, job.entries.length, job.cols, job.rows, seed); break;
  }
  return encodePng(img);
}

/**
 * The fake image model's answer to a state-picture edit: the input figure leaned back (each row shifted by
 * 18% of its height above the feet), slightly warmer, scaled up and placed bottom-centre with padding on a
 * transparent 1024 square. A pose change in miniature: it goes through the same measures as a real edit and
 * passes them, and the same input always gives the same bytes.
 */
export async function syntheticEdit(input: Uint8Array): Promise<Uint8Array> {
  const src = trim(await decode(input), 0, 16);
  const lean = Math.round(src.h * 0.18);
  const leaned = blank(src.w + lean, src.h);
  for (let y = 0; y < src.h; y++) {
    const dx = Math.round((lean * (src.h - 1 - y)) / Math.max(1, src.h - 1));
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      if (!src.data[i + 3]) continue;
      put(leaned, x + dx, y, [Math.min(255, src.data[i]! + 16), src.data[i + 1]!, Math.max(0, src.data[i + 2]! - 8)], src.data[i + 3]!);
    }
  }
  const k = 800 / Math.max(leaned.w, leaned.h);
  const img = await resize(leaned, leaned.w * k, leaned.h * k);
  const out = blank(1024, 1024);
  blit(out, img, Math.round((1024 - img.w) / 2), 1024 - 64 - img.h);
  return encodePng(out);
}
