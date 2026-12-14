/**
 * A small strict XML reader for the SVG a model writes, the allow-list check the briefs ask for,
 * and colour and size counts. Dependency-free on purpose: what is measured must not depend on a
 * lenient parser quietly repairing the model's output.
 */

export interface SvgNode {
  name: string;
  attrs: Record<string, string>;
  children: SvgNode[];
  /** Non-whitespace character data directly inside this element. */
  text: string;
}

export class SvgParseError extends Error {}

const NAME = /^[A-Za-z_][\w.:-]*/;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decode(s: string, at: number): string {
  return s.replace(/&([^;\s&]*);?/g, (m, e: string) => {
    if (!m.endsWith(";")) throw new SvgParseError(`bare "&" near character ${at}`);
    if (e in ENTITIES) return ENTITIES[e]!;
    const n = /^#x([0-9a-f]+)$/i.exec(e) ? parseInt(e.slice(2), 16) : /^#(\d+)$/.exec(e) ? Number(e.slice(1)) : NaN;
    if (!Number.isFinite(n)) throw new SvgParseError(`unknown entity "&${e};"`);
    return String.fromCodePoint(n);
  });
}

/** Parses one XML document whose root is a single element. Throws SvgParseError on anything malformed. */
export function parseXml(src: string): SvgNode {
  let i = 0;
  const fail = (why: string): never => {
    throw new SvgParseError(`${why} at character ${i}`);
  };
  const skipMisc = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i]!)) i++;
      if (src.startsWith("<!--", i)) {
        const end = src.indexOf("-->", i + 4);
        if (end < 0) fail("unclosed comment");
        i = end + 3;
      } else if (src.startsWith("<?", i)) {
        const end = src.indexOf("?>", i + 2);
        if (end < 0) fail("unclosed processing instruction");
        i = end + 2;
      } else if (src.startsWith("<!", i)) {
        fail("DOCTYPE or CDATA is not allowed");
      } else return;
    }
  };
  const element = (): SvgNode => {
    if (src[i] !== "<") fail("expected an element");
    i++;
    const m = NAME.exec(src.slice(i));
    if (!m) return fail("bad element name");
    const name = m[0];
    i += name.length;
    const attrs: Record<string, string> = {};
    for (;;) {
      const ws = i;
      while (i < src.length && /\s/.test(src[i]!)) i++;
      if (src.startsWith("/>", i)) {
        i += 2;
        return { name, attrs, children: [], text: "" };
      }
      if (src[i] === ">") {
        i++;
        break;
      }
      if (i === ws) fail("expected whitespace between attributes");
      const an = NAME.exec(src.slice(i));
      if (!an) fail("bad attribute name");
      i += an![0].length;
      while (/\s/.test(src[i] ?? "")) i++;
      if (src[i] !== "=") fail(`attribute "${an![0]}" has no value`);
      i++;
      while (/\s/.test(src[i] ?? "")) i++;
      const q = src[i];
      if (q !== '"' && q !== "'") fail("attribute value must be quoted");
      const end = src.indexOf(q!, i + 1);
      if (end < 0) fail("unclosed attribute value");
      const raw = src.slice(i + 1, end);
      if (raw.includes("<")) fail('"<" inside an attribute value');
      if (an![0] in attrs) fail(`duplicate attribute "${an![0]}"`);
      attrs[an![0]] = decode(raw, i);
      i = end + 1;
    }
    const children: SvgNode[] = [];
    let text = "";
    for (;;) {
      const lt = src.indexOf("<", i);
      if (lt < 0) fail(`unclosed <${name}>`);
      text += decode(src.slice(i, lt), i);
      i = lt;
      if (src.startsWith("<!--", i)) {
        const end = src.indexOf("-->", i + 4);
        if (end < 0) fail("unclosed comment");
        i = end + 3;
      } else if (src.startsWith("</", i)) {
        i += 2;
        const close = NAME.exec(src.slice(i));
        if (!close || close[0] !== name) fail(`</${close?.[0] ?? "?"}> closes <${name}>`);
        i += name.length;
        while (/\s/.test(src[i] ?? "")) i++;
        if (src[i] !== ">") fail("bad closing tag");
        i++;
        return { name, attrs, children, text: text.trim() };
      } else if (src.startsWith("<!", i) || src.startsWith("<?", i)) {
        fail("CDATA, DOCTYPE or processing instruction inside an element");
      } else children.push(element());
    }
  };
  skipMisc();
  const root = element();
  skipMisc();
  if (i < src.length) fail("content after the root element");
  return root;
}

export const ALLOWED_ELEMENTS = new Set(["svg", "g", "path", "rect", "circle", "ellipse", "polygon", "polyline", "line", "linearGradient", "radialGradient", "stop", "defs"]);

/** Geometry and paint attributes; no style, no events, no links. */
export const ALLOWED_ATTRIBUTES = new Set([
  "xmlns", "version", "viewBox", "width", "height", "preserveAspectRatio", "id",
  "d", "x", "y", "cx", "cy", "r", "rx", "ry", "x1", "y1", "x2", "y2", "points", "transform",
  "fill", "fill-opacity", "fill-rule", "clip-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "opacity",
  "offset", "stop-color", "stop-opacity", "gradientUnits", "gradientTransform", "fx", "fy", "fr", "spreadMethod",
]);

const PAINT_ATTRS = ["fill", "stroke", "stop-color"];

export function walk(node: SvgNode, visit: (n: SvgNode) => void): void {
  visit(node);
  for (const c of node.children) walk(c, visit);
}

/** Why the drawing breaks the brief's rules; empty when it keeps them. */
export function svgProblems(root: SvgNode): string[] {
  const out: string[] = [];
  if (root.name !== "svg") out.push(`root is <${root.name}>, not <svg>`);
  if (root.attrs.xmlns !== undefined && root.attrs.xmlns !== "http://www.w3.org/2000/svg") out.push("xmlns is not the SVG namespace");
  const ids = new Set<string>();
  walk(root, (n) => n.attrs.id && ids.add(n.attrs.id));
  walk(root, (n) => {
    if (!ALLOWED_ELEMENTS.has(n.name)) out.push(`element <${n.name}> is not allowed`);
    if (n.text) out.push(`text inside <${n.name}>`);
    for (const [k, v] of Object.entries(n.attrs)) {
      if (!ALLOWED_ATTRIBUTES.has(k)) out.push(`attribute ${k} on <${n.name}> is not allowed`);
      // Paint servers may only point inside the drawing.
      for (const ref of v.matchAll(/url\(\s*['"]?([^'")\s]*)/g)) {
        const target = ref[1]!;
        if (!target.startsWith("#") || !ids.has(target.slice(1))) out.push(`${k} on <${n.name}> refers to ${target || "nothing"}, not a gradient in the drawing`);
      }
    }
  });
  return [...new Set(out)];
}

export interface SvgCounts {
  /** Every element, the root included. */
  elements: number;
  /** Drawing commands in path data plus the points of polygons and polylines. */
  pathCommands: number;
  /** Distinct colours named in fill, stroke and stop-color (ignoring none and references). */
  colours: string[];
}

export function svgCounts(root: SvgNode): SvgCounts {
  let elements = 0;
  let pathCommands = 0;
  const colours = new Set<string>();
  walk(root, (n) => {
    elements++;
    if (n.attrs.d) pathCommands += (n.attrs.d.match(/[MmLlHhVvCcSsQqTtAaZz]/g) ?? []).length;
    if (n.attrs.points) pathCommands += Math.floor((n.attrs.points.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).length / 2);
    for (const k of PAINT_ATTRS) {
      const c = n.attrs[k] !== undefined ? parseColour(n.attrs[k]!) : undefined;
      if (c) colours.add(c);
    }
  });
  return { elements, pathCommands, colours: [...colours].sort() };
}

const NAMED: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500",
  purple: "#800080", brown: "#a52a2a", gray: "#808080", grey: "#808080", pink: "#ffc0cb", gold: "#ffd700", silver: "#c0c0c0",
  navy: "#000080", teal: "#008080", lime: "#00ff00", maroon: "#800000", olive: "#808000", cyan: "#00ffff", magenta: "#ff00ff",
};

/** A paint value as #rrggbb, or undefined for none, transparent, currentColor, references and what cannot be read. */
export function parseColour(v: string): string | undefined {
  const s = v.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,8})$/.exec(s);
  if (hex) {
    const h = hex[1]!;
    if (h.length === 3 || h.length === 4) return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
    if (h.length === 6 || h.length === 8) return `#${h.slice(0, 6)}`;
    return undefined;
  }
  const rgb = /^rgba?\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)/.exec(s);
  if (rgb) {
    const ch = (x: string) => Math.max(0, Math.min(255, Math.round(x.endsWith("%") ? (parseFloat(x) * 255) / 100 : parseFloat(x))));
    return `#${[rgb[1]!, rgb[2]!, rgb[3]!].map((x) => ch(x).toString(16).padStart(2, "0")).join("")}`;
  }
  return NAMED[s];
}

/** CIE L*a*b* of a #rrggbb colour (D65): distances in it roughly follow what people see. */
export function lab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = lin(n >> 16), g = lin((n >> 8) & 255), b = lin(n & 255);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** Mean distance (CIE76 delta E) from each colour used to its nearest palette colour; 0 when no colour was read. */
export function paletteDistance(used: string[], palette: string[]): number {
  if (!used.length || !palette.length) return 0;
  const pal = palette.map(lab);
  let sum = 0;
  for (const c of used) {
    const [l, a, b] = lab(c);
    sum += Math.min(...pal.map(([pl, pa, pb]) => Math.sqrt((l - pl) ** 2 + (a - pa) ** 2 + (b - pb) ** 2)));
  }
  return sum / used.length;
}

const escAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Writes a parsed tree back as SVG, with root attributes replaced by `root`. What is rendered is exactly what was checked. */
export function serialise(node: SvgNode, root?: Record<string, string>): string {
  const attrs = root ? { ...node.attrs, ...root } : node.attrs;
  if (root && !attrs.xmlns) attrs.xmlns = "http://www.w3.org/2000/svg";
  const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join("");
  if (!node.children.length) return `<${node.name}${a}/>`;
  return `<${node.name}${a}>${node.children.map((c) => serialise(c)).join("")}</${node.name}>`;
}

/** The root's viewBox as numbers, or undefined when it is missing or unreadable. */
export function viewBoxOf(root: SvgNode): [number, number, number, number] | undefined {
  const v = (root.attrs.viewBox ?? "").trim().split(/[\s,]+/).map(Number);
  return v.length === 4 && v.every(Number.isFinite) && v[2]! > 0 && v[3]! > 0 ? (v as [number, number, number, number]) : undefined;
}
