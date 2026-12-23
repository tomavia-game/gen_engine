import type { GameSpec } from "@gen/spec";

export function humanOn(ctx: { spec: GameSpec; options: { human?: { off?: boolean }; noBalance?: boolean } }): boolean {
  return !ctx.options.human?.off && !ctx.options.noBalance && !ctx.spec.open;
}
