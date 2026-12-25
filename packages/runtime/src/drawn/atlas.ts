import { Rectangle, Texture } from "pixi.js";
import { makeCanvas } from "../assets/procedural";
import { CELL, PAD } from "./cells";

const SIDE = 2048;
const PER = Math.floor(SIDE / CELL);

interface Page {
  g: CanvasRenderingContext2D;
  tex: Texture;
  n: number;
}

export class CellAtlas {
  private pages: Page[] = [];
  private cells = new Map<string, Texture>();
  private stale = new Set<Page>();

  get(key: string, paint: (g: CanvasRenderingContext2D) => void): Texture {
    const have = this.cells.get(key);
    if (have) return have;
    let p = this.pages[this.pages.length - 1];
    if (!p || p.n >= PER * PER) {
      const [c, g] = makeCanvas(SIDE, SIDE);
      const tex = Texture.from({ resource: c, autoGenerateMipmaps: true }, true);
      this.pages.push((p = { g, tex, n: 0 }));
    }
    const x = (p.n % PER) * CELL, y = Math.floor(p.n / PER) * CELL;
    p.n++;
    const g = p.g;
    g.save();
    g.beginPath();
    g.rect(x, y, CELL, CELL);
    g.clip();
    g.translate(x + PAD, y + PAD);
    paint(g);
    g.restore();
    this.stale.add(p);
    const t = new Texture({ source: p.tex.source, frame: new Rectangle(x, y, CELL, CELL) });
    this.cells.set(key, t);
    return t;
  }

  flush(): void {
    for (const p of this.stale) p.tex.source.update();
    this.stale.clear();
  }

  get size(): number {
    return this.cells.size;
  }

  destroy(): void {
    for (const t of this.cells.values()) t.destroy(false);
    for (const p of this.pages) p.tex.destroy(true);
    this.cells.clear();
    this.pages = [];
  }
}
