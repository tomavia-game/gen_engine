/**
 * An ability the world never needs (#105). In top-view games the generator lays terrain for an
 * ability only where a gate asks for it (a river for `swim`, a chasm for `dash`:
 * packages/worldgen/src/top/overworld.ts); a `teach` beat or an item that grants the ability
 * makes none. A game that hands out the ability with no such gate has a world with nothing to
 * use it on (The Drowned Archive's Cork Vest "so you can swim there", in a dungeon with no water).
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";

/** Abilities the top-view generator turns into terrain only behind a gate. */
const GATED_TERRAIN = ["swim", "dash"] as const;

export function unneededAbilities(spec: GameSpec): { ability: string; item?: string }[] {
  if (spec.open || spec.meta.view !== "top") return [];
  const gated = new Set([...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)]
    .filter((g) => g?.kind === "ability").map((g) => g!.ref));
  const out: { ability: string; item?: string }[] = [];
  for (const a of GATED_TERRAIN) {
    if (gated.has(a)) continue;
    const item = spec.items.find((i) => i.kind === "ability" && i.ref === a);
    // Dash is also the dodge roll in top view: only an item that promises it is worth a warning.
    if (item) out.push({ ability: a, item: item.id });
    else if (a === "swim" && spec.player.abilities.includes(a)) out.push({ ability: a });
  }
  return out;
}

export function checkUnneededAbilities(ctx: Ctx): void {
  for (const u of unneededAbilities(ctx.spec)) {
    const i = u.item ? ctx.spec.items.findIndex((x) => x.id === u.item) : -1;
    ctx.add("ability.unneeded", i >= 0 ? `items[${i}]` : "player.abilities",
      `${u.item ?? "The player"} grants ${u.ability}, but no gate asks for it, so the world has nothing to ${u.ability} across.`,
      `Gate a connection with { kind: "ability", ref: "${u.ability}" } where the ability should matter, or drop the ability.`);
  }
}
