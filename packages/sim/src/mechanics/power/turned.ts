import { Tile } from "@gen/spec";
import { blocks, type Grid } from "../../world/grid";

class TurnedGrid {
  readonly side = true;
  constructor(private readonly src: Grid) {}
  get w(): number {
    return this.src.w;
  }
  get h(): number {
    return this.src.h;
  }
  get tiles(): Uint8Array {
    return this.src.tiles;
  }
  get ver(): number {
    return this.src.ver;
  }
  at(x: number, y: number): number {
    const t = this.src.at(x, this.src.h - 1 - y);
    return t === Tile.OneWay || t === Tile.Ladder ? Tile.Empty : t;
  }
  atf(x: number, y: number): number {
    return this.at(Math.floor(x), Math.floor(y));
  }
  blocked(x: number, y: number, m: number): boolean {
    return blocks(this.at(x, y), m);
  }
}

const TURNED = new WeakMap<Grid, Grid>();

export function turnedGrid(g: Grid): Grid {
  let t = TURNED.get(g);
  if (!t) TURNED.set(g, (t = new TurnedGrid(g) as unknown as Grid));
  return t;
}
