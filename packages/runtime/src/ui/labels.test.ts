/**
 * The "!" bubble over what the player can use: over characters and the world's objects,
 * never over a bed (or any block object) the player placed themselves. Played on the
 * survival reference game's generated world, with a real placed bed.
 */
import { describe, expect, it, vi } from "vitest";
import { Flag, NO_INPUT, type EntityView, type GameSpec, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim";
import { placeBlock } from "@gen/sim/open/survival/build";
import { interactBubble, interactTarget } from "./labels";

describe("interactBubble", () => {
  it("floats over the giver, not over the bed the player just placed beside them", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const spec = structuredClone(OPEN_FIXTURES.open_sundered_vale!);
    const g = new Game({ spec, world: buildWorld(spec, 1), seed: 1, autostart: true });
    g.step({ ...NO_INPUT, ui: { type: "start" } });
    for (let i = 0; i < 3; i++) g.step(NO_INPUT);
    while (g.state.mode !== "playing") g.step({ ...NO_INPUT, ui: { type: "start" } });
    g.inject({ items: { bed_item: 1 } });
    const p = g.player;
    // Two tiles off the player on the first free side.
    let placed = false;
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
      if (placeBlock(g, "bed_item", Math.floor(p.x) + dx, Math.floor(p.y) + dy).ok) { placed = true; break; }
    }
    expect(placed).toBe(true);
    g.step(NO_INPUT);
    const bed = g.state.entities.find((e) => e.kind === "object" && e.ref === "bed") as EntityView;
    expect(bed).toBeTruthy();
    // Walk onto the bed so it is the nearest usable thing: the prompt names it, the bubble stays off.
    g.inject({ pos: { x: bed.x + 0.6, y: bed.y } });
    for (let i = 0; i < 3; i++) g.step(NO_INPUT);
    expect(bed.flags & Flag.Interactable).toBeTruthy();
    expect(interactTarget(g.state, spec)?.phrase).toMatch(/bed/i);
    expect(interactBubble(bed, spec)).toBe(false);
    // A giver with a mission to offer now (the sim's Flag.Offering) keeps the bubble.
    const giver = g.state.entities.find((e) => e.kind === "npc" && (e.flags & Flag.Offering) !== 0) as EntityView;
    expect(giver).toBeTruthy();
    expect(interactBubble({ ...giver, flags: giver.flags | Flag.Interactable }, spec)).toBe(true);
    // Issue #156: in an open world a person with nothing to offer gets no "!", though the player can talk to them.
    expect(interactBubble({ ...giver, flags: (giver.flags | Flag.Interactable) & ~Flag.Offering }, spec)).toBe(false);
    // Outside open worlds the bubble still follows Interactable alone.
    const regional = { ...spec, open: undefined };
    expect(interactBubble({ ...giver, flags: (giver.flags | Flag.Interactable) & ~Flag.Offering }, regional)).toBe(true);
    // Nothing usable: no bubble.
    expect(interactBubble({ ...giver, flags: giver.flags & ~Flag.Interactable }, spec)).toBe(false);
    warn.mockRestore();
  });
});

describe("interactTarget for vehicles (#90)", () => {
  // The prompt uses the guide's verb: in a car, on an animal, a bike or a cart (VEHICLE_WORDS).
  const prompt = (kind: string) => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    spec.vehicles = [{ ...spec.vehicles![0]!, id: "ride", name: "Bramble", kind: kind as "car" }];
    const v = { id: 7, kind: "vehicle", ref: "ride", flags: Flag.Interactable } as unknown as EntityView;
    return interactTarget({ entities: [v] } as unknown as Parameters<typeof interactTarget>[0], spec)?.phrase;
  };
  it("says Get in for a car and a boat, Get on for a mount, a bike and a cart", () => {
    expect(prompt("car")).toBe("Get in the Bramble");
    expect(prompt("boat")).toBe("Get in the Bramble");
    expect(prompt("mount")).toBe("Get on the Bramble");
    expect(prompt("bike")).toBe("Get on the Bramble");
    expect(prompt("cart")).toBe("Get on the Bramble");
  });
});

describe("interactTarget for a chest the world generator placed (#133)", () => {
  it("reads as a plain chest, never its internal id", () => {
    const spec = { objects: [], npcs: [], items: [], regions: [], vehicles: [] } as unknown as GameSpec;
    const state = { entities: [{ id: 5, kind: "object", ref: "pumpkin_field_chest_o5", variant: "chest", flags: Flag.Interactable, x: 0, y: 0 }] } as unknown as SimState;
    const t = interactTarget(state, spec)!;
    expect(t.phrase).not.toMatch(/o5|pumpkin field/i);
    expect(t.phrase).toBe("Open chest");
  });
});
