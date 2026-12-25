import { Graphics, Matrix, Texture, type Container } from "pixi.js";
import type { ScarKind } from "@gen/spec";
import { PATCH, type OpenScars } from "../../scars/open";
import { SCAR_TINTS } from "../../scars/tints";
import { T } from "../context";
import { mergeRects } from "../terrain/contours";
import { Cell } from "./classify";
import type { PaintEnv } from "./paint";

const BARE: ReadonlySet<number> = new Set([Cell.Water, Cell.Sky, Cell.Building]);

export class ScarPatches {
  private textures = new Map<ScarKind, Texture | null>();

  constructor(private scars: OpenScars) {}

  ground(world: Container, env: PaintEnv, rx: number, ry: number, n: number): void {
    const { grid } = env;
    const kinds = new Set<ScarKind>();
    const at = (x: number, y: number): ScarKind | null => (x < 0 || y < 0 || x >= grid.w || y >= grid.h || BARE.has(grid.kind[y * grid.w + x]!) ? null : this.scars.kindAt(x + 0.5, y + 0.5));
    for (let y = ry; y < ry + n; y++) for (let x = rx; x < rx + n; x++) {
      const k = at(x, y);
      if (k) kinds.add(k);
    }
    for (const kind of kinds) {
      const texture = this.texture(kind);
      if (!texture) continue;
      const g = new Graphics();
      const matrix = new Matrix().scale((PATCH * T) / texture.width, (PATCH * T) / texture.height);
      for (const r of mergeRects(n, n, (lx, ly) => at(rx + lx, ry + ly) === kind)) g.rect((rx + r.x) * T, (ry + r.y) * T, r.w * T, r.h * T).fill({ texture, matrix, textureSpace: "global" });
      world.addChild(g);
    }
  }

  roofs(world: Container, env: PaintEnv, near: Iterable<number>): void {
    const g = new Graphics();
    for (const bi of near) {
      const { x, y, w, h } = env.area.open!.buildings[bi]!.rect;
      const kind = this.scars.kindAt(x + w / 2, y + h / 2);
      if (!kind || !w) continue;
      const [color, alpha] = SCAR_TINTS[kind].walls;
      g.rect(x * T, y * T, w * T, h * T).fill({ color, alpha: alpha * 0.9 });
    }
    world.addChild(g);
  }

  private texture(kind: ScarKind): Texture | null {
    if (!this.textures.has(kind)) {
      const ground = this.scars.ground(kind);
      const texture = ground ? Texture.from(ground.canvas, true) : null;
      if (texture) texture.source.addressMode = "mirror-repeat";
      this.textures.set(kind, texture);
    }
    return this.textures.get(kind)!;
  }

  destroy(): void {
    for (const t of this.textures.values()) t?.destroy(true);
    this.textures.clear();
  }
}
