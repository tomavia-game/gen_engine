import type { GameSpec } from "@gen/spec";

/** Will the human stage run for this verify call? (The balance stage leaves boss steering to it then.) */
export function humanOn(ctx: { spec: GameSpec; options: { human?: { off?: boolean }; noBalance?: boolean } }): boolean {
  return !ctx.options.human?.off && !ctx.options.noBalance && !ctx.spec.open;
}
