import { Tile, type Area } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import type { LayoutCtx } from "../layout";

export function buildTopOverworld(ctx: LayoutCtx): Area {
  const b = new AreaBuilder(ctx.info, 30, 20, Tile.Solid);
  b.fill(1, 1, 28, 18, Tile.Empty, 0);
  b.anchor("start", 3.5, 3.5);
  return b.finish();
}
