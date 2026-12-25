import { cutPath, toD, type Path } from "./path";

export interface Ramp {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r?: number;
  stops: readonly (readonly [number, string, number])[];
}
export type Paint = string | Ramp;

export interface Op {
  p: Path;
  dx?: number;
  dy?: number;
  fill?: Paint;
  a?: number;
  stroke?: string;
  w?: number;
  clip?: Path;
  cut?: boolean;
}

export interface Pic {
  w: number;
  h: number;
  ops: Op[];
}

const n1 = (n: number) => Math.round(n * 100) / 100;

export class SvgWriter {
  private defs: string[] = [];
  private body: string[] = [];
  private clips = new Map<Path, string>();
  private n = 0;

  constructor(private readonly prefix = "d") {}

  private id(): string {
    return `${this.prefix}${this.n++}`;
  }

  define(make: (id: string) => string): string {
    const id = this.id();
    this.defs.push(make(id));
    return id;
  }

  private paint(p: Paint): string {
    if (typeof p === "string") return p;
    const stops = p.stops.map(([o, c, a]) => `<stop offset="${n1(o)}" stop-color="${c}"${a < 1 ? ` stop-opacity="${n1(a)}"` : ""}/>`).join("");
    const id = this.define((i) => p.r !== undefined
      ? `<radialGradient id="${i}" gradientUnits="userSpaceOnUse" cx="${n1(p.x0)}" cy="${n1(p.y0)}" r="${n1(p.r)}">${stops}</radialGradient>`
      : `<linearGradient id="${i}" gradientUnits="userSpaceOnUse" x1="${n1(p.x0)}" y1="${n1(p.y0)}" x2="${n1(p.x1)}" y2="${n1(p.y1)}">${stops}</linearGradient>`);
    return `url(#${id})`;
  }

  op(o: Op): void {
    let clip = "";
    if (o.clip) {
      let id = this.clips.get(o.clip);
      if (!id) {
        const d = toD(o.clip);
        id = this.define((i) => `<clipPath id="${i}"><path d="${d}"/></clipPath>`);
        this.clips.set(o.clip, id);
      }
      clip = ` clip-path="url(#${id})"`;
    }
    const move = !o.cut && (o.dx || o.dy) ? ` transform="translate(${n1(o.dx ?? 0)} ${n1(o.dy ?? 0)})"` : "";
    const fill = o.fill ? this.paint(o.fill) : "none";
    const stroke = o.stroke ? ` stroke="${o.stroke}" stroke-width="${n1(o.w ?? 1)}" stroke-linejoin="round" stroke-linecap="round"` : "";
    const alpha = o.a !== undefined && o.a < 1 ? ` opacity="${n1(o.a)}"` : "";
    const path = `<path d="${toD(o.cut ? cutPath(o.p, o.dx ?? 0, o.dy ?? 0) : o.p)}" fill="${fill}"${o.cut ? ' fill-rule="evenodd"' : ""}${stroke}${alpha}${move}/>`;
    this.body.push(clip ? `<g${clip}>${path}</g>` : path);
  }

  raw(s: string): void {
    this.body.push(s);
  }

  group(attrs: string, draw: () => void): void {
    this.body.push(`<g ${attrs}>`);
    draw();
    this.body.push("</g>");
  }

  inner(): string {
    return `${this.defs.length ? `<defs>${this.defs.join("")}</defs>` : ""}${this.body.join("")}`;
  }
}

export function picSvg(pic: Pic, view: { x: number; y: number; w: number; h: number } = { x: 0, y: 0, w: pic.w, h: pic.h }, scale = 1): string {
  const w = new SvgWriter();
  for (const o of pic.ops) w.op(o);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n1(view.x)} ${n1(view.y)} ${n1(view.w)} ${n1(view.h)}" width="${Math.round(view.w * scale)}" height="${Math.round(view.h * scale)}">${w.inner()}</svg>`;
}
