import sharp from "sharp";
import { insideShare, rasterStats, type Rgba } from "../../metrics/raster-lite";
import { BOX } from "./briefs";
import { paletteDistance, parseXml, serialise, svgCounts, svgProblems, viewBoxOf, type SvgNode } from "./svg";

export const SAMPLE_PX = 128;
export const GAME_PX = 32;
export const NON_EMPTY: [number, number] = [0.03, 0.98];

export interface VectorMeasure {
  metrics: Record<string, number>;
  problems: string[];
  sample?: Uint8Array;
}

async function render(root: SvgNode, px: number, viewBox?: string): Promise<Rgba> {
  const svg = serialise(root, { width: String(px), height: String(px), ...(viewBox ? { viewBox } : {}) });
  const { data, info } = await sharp(Buffer.from(svg)).resize(px, px, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const norm = (v: number, cap: number) => Math.min(1, v / cap);
const logNorm = (v: number, cap: number) => Math.min(1, Math.log2(1 + v) / Math.log2(1 + cap));

export function complexityScore(m: { elements: number; pathCommands: number; colours: number; edgeDensity: number; entropy: number }): number {
  return (logNorm(m.elements, 60) + logNorm(m.pathCommands, 300) + logNorm(m.colours, 12) + norm(m.edgeDensity, 0.8) + norm(m.entropy, 6)) / 5;
}

export async function measureSvg(text: string, palette: string[]): Promise<VectorMeasure> {
  const bytes = Buffer.byteLength(text, "utf8");
  let root: SvgNode;
  try {
    root = parseXml(text.trim());
  } catch (err) {
    return { metrics: { parses: 0, valid: 0, renders: 0, validRenders: 0, bytes }, problems: [`does not parse: ${(err as Error).message}`] };
  }
  const problems = svgProblems(root);
  const vb = viewBoxOf(root);
  if (!vb) problems.push("the root has no usable viewBox");
  else if (vb.join(" ") !== `0 0 ${BOX} ${BOX}`) problems.push(`viewBox is "${root.attrs.viewBox}", not "0 0 ${BOX} ${BOX}"`);
  const counts = svgCounts(root);
  const base = {
    parses: 1, valid: problems.length ? 0 : 1, bytes, elements: counts.elements, pathCommands: counts.pathCommands,
    colours: counts.colours.length, paletteDistance: r4(paletteDistance(counts.colours, palette)),
  };
  if (problems.length || !vb) return { metrics: { ...base, renders: 0, validRenders: 0 }, problems };
  try {
    const big = await render(root, SAMPLE_PX);
    const game = await render(root, GAME_PX);
    const [x, y, w, h] = vb;
    const margin = await render(root, SAMPLE_PX * 2, `${x - w / 2} ${y - h / 2} ${w * 2} ${h * 2}`);
    const s = rasterStats(big);
    const g = rasterStats(game);
    const inside = insideShare(margin, SAMPLE_PX / 2, SAMPLE_PX / 2, SAMPLE_PX * 1.5, SAMPLE_PX * 1.5);
    const sample = await sharp(Buffer.from(big.data), { raw: { width: big.width, height: big.height, channels: 4 } }).webp({ quality: 80 }).toBuffer();
    const nonEmpty = s.opaqueShare >= NON_EMPTY[0] && s.opaqueShare <= NON_EMPTY[1] ? 1 : 0;
    const metrics = {
      ...base, renders: 1, validRenders: 1, insideShare: r4(inside), opaqueShare: r4(s.opaqueShare), nonEmpty,
      edgeDensity: r4(g.edgeDensity), entropy: r4(g.entropy), renderColours: g.colours,
    };
    return { metrics: { ...metrics, complexity: r4(complexityScore({ ...counts, colours: counts.colours.length, edgeDensity: g.edgeDensity, entropy: g.entropy })) }, problems, sample: new Uint8Array(sample) };
  } catch (err) {
    return { metrics: { ...base, renders: 0, validRenders: 0 }, problems: [`does not render: ${String((err as Error).message).slice(0, 200)}`] };
  }
}
