import type { Area } from "@gen/spec";
import type { LayoutCtx } from "../layout";
import { buildSideLinear } from "./linear";

export function buildSideArena(ctx: LayoutCtx): Area {
  return buildSideLinear(ctx);
}
