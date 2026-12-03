/** Needs (hunger, warmth), food, eating and cooking. */
import { describe, expect, it } from "vitest";
import { Button, NEEDS, type SimEvent } from "@gen/spec";
import { run } from "../../testing";
import { craft, placeBlock } from "../survival/api";
import { wd } from "./data";
import { eat } from "./needs";
import { wildArena, wildVale } from "./test-helpers";

const needEvents = (ev: SimEvent[]) => ev.filter((e) => e.t === "need") as { need: string; state: string }[];

describe("hunger", () => {
  it("drains over NEEDS.hungerSeconds by tier and shows in the view", () => {
    const { g } = wildArena();
    const before = g.state.open!.needs!.hunger!;
    run(g, 600); // ten seconds
    const after = g.state.open!.needs!.hunger!;
    expect(before - after).toBeCloseTo(10 / NEEDS.hungerSeconds[2]!, 2);
    expect(g.state.open!.needs!.warmth).toBeDefined();
  });

  it("warns once at low with what to do, then starves health down to the floor and never further", () => {
    const { g } = wildArena();
    g.inject({ needs: { hunger: NEEDS.low + 0.002 } });
    const ev = run(g, 120);
    expect(needEvents(ev)).toEqual([{ t: "need", need: "hunger", state: "low" }]);
    const hint = ev.find((e) => e.t === "hint" && e.about === "need:hunger") as { text: string };
    expect(hint.text).toMatch(/^You are hungry\. /);
    expect(hint.text).toMatch(/\{item\}/);
    g.inject({ needs: { hunger: 0.0001 } });
    const ev2 = run(g, 60);
    expect(needEvents(ev2).map((e) => e.state)).toEqual(["empty"]);
    // A long time starving: health stops at the floor and the player lives.
    run(g, 60 * 400);
    const p = g.player;
    expect(p.alive).toBe(true);
    expect(g.state.mode).toBe("playing");
    expect(p.hp).toBeCloseTo((p.maxHp * NEEDS.floorPct) / 100, 5);
  });

  it("health comes back slowly while fed", () => {
    const { g } = wildArena();
    g.player.hp = g.player.maxHp / 2;
    run(g, 600);
    expect(g.player.hp).toBeCloseTo(g.player.maxHp / 2 + (g.player.maxHp * NEEDS.fedRegenPct * 10) / 100, 0);
  });
});

describe("food", () => {
  it("eating fills hunger by tier and heals a little; the eat command and the quick slot both work", () => {
    const { g } = wildArena({ items: { roast_venison: 2, wheat: 1 } });
    g.inject({ needs: { hunger: 0.2 } });
    g.player.hp = g.player.maxHp / 2;
    const hp0 = g.player.hp;
    const ev = run(g, 1, { ui: { type: "eat", item: "roast_venison" } });
    expect(ev.some((e) => e.t === "eat" && e.item === "roast_venison")).toBe(true);
    expect(wd(g).hunger).toBeCloseTo(0.2 + NEEDS.food[2]! - 1 / 60 / NEEDS.hungerSeconds[2]!, 3);
    expect(g.player.hp).toBeGreaterThanOrEqual(hp0 + (g.player.maxHp * NEEDS.foodHealPct[2]!) / 100 - 0.01);
    expect(g.state.player.inventory.roast_venison).toBe(1);
    // Food goes to the quick slot; the item button eats it.
    expect(g.state.player.quickItem).not.toBe("");
    const q = g.state.player.quickItem;
    const had = g.state.player.inventory[q]!;
    const ev2 = [...run(g, 1, { buttons: Button.Item }), ...run(g, 2)];
    expect(ev2.some((e) => e.t === "eat" && e.item === q)).toBe(true);
    expect(g.state.player.inventory[q] ?? 0).toBe(had - 1);
  });

  it("refuses when neither hunger nor health would change", () => {
    const { g } = wildArena({ items: { wheat: 1 } });
    expect(eat(g, "wheat")).toBe("full");
    expect(g.state.player.inventory.wheat).toBe(1);
  });

  it("cooking is an ordinary recipe at a station: raw venison becomes roast venison at a campfire", () => {
    const { g, cx, cy } = wildArena({ items: { raw_venison: 1, campfire_item: 1 } });
    expect(placeBlock(g, "campfire_item", cx + 1, cy).ok).toBe(true);
    run(g, 2);
    craft(g, "r_roast", 1);
    expect(g.state.player.inventory.roast_venison).toBe(1);
    expect(g.state.player.inventory.raw_venison ?? 0).toBe(0);
  });
});

describe("warmth", () => {
  it("drains at night away from fire and comes back by a campfire", () => {
    const { g, cx, cy } = wildArena({ items: { campfire_item: 1 } });
    g.inject({ hour: 23 });
    run(g, 2);
    const w0 = wd(g).warmth;
    run(g, 300);
    expect(wd(g).warmth).toBeLessThan(w0 - 0.01);
    const cold = wd(g).warmth;
    expect(placeBlock(g, "campfire_item", cx + 1, cy).ok).toBe(true);
    run(g, 300);
    expect(wd(g).warmth).toBeGreaterThan(cold);
  });

  it("does not drain by day in a mild biome", () => {
    const { g } = wildArena();
    g.inject({ hour: 12 });
    run(g, 600);
    expect(wd(g).warmth).toBe(1);
  });
});

describe("games without needs", () => {
  it("have no needs view and no hunger at all", () => {
    const { g } = wildArena({ spec: wildVale((s) => (s.open!.needs = undefined)) });
    run(g, 600);
    expect(g.state.open!.needs!.hunger).toBeUndefined();
    expect(g.state.open!.needs!.warmth).toBeUndefined();
    expect(wd(g).hunger).toBe(1);
  });
});
