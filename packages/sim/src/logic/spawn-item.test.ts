import { describe, expect, it } from "vitest";
import type { Action } from "@gen/spec";
import type { Entity } from "../entity";
import { runActions } from "./index";
import { MASK } from "../world/grid";
import { city } from "../open/crime/test-helpers";
import { run } from "../testing";

describe("spawn_item in front of a wall (open world)", () => {
  it("lands where the player can reach it", () => {
    const g = city();
    run(g, 1);
    let spot: { x: number; y: number } | null = null;
    for (let y = 2; y < g.area.h - 2 && !spot; y++)
      for (let x = 2; x < g.area.w - 2 && !spot; x++)
        if (!g.grid.blocked(x, y, MASK.player) && !g.grid.blocked(x - 1, y, MASK.player) && g.grid.blocked(x + 1, y, MASK.player)) spot = { x, y };
    expect(spot).not.toBeNull();
    g.player.x = spot!.x + 0.4;
    g.player.y = spot!.y + 0.5;
    g.player.facing = 1;
    const item = g.spec.items.find((i) => i.kind === "quest") ?? g.spec.items[0]!;
    runActions(g, [{ do: "spawn_item", ref: item.id, n: 1, at: "", text: "" } as Action]);
    const e = (g.state.entities as Entity[]).find((x) => x.kind === "pickup" && x.ref === item.id)!;
    expect(e).toBeDefined();
    expect(g.grid.blocked(Math.floor(e.x), Math.floor(e.y), MASK.player)).toBe(false);
  });
});
