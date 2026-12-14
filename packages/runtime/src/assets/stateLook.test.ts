import { describe, expect, it } from "vitest";
import { Flag, type AnimName } from "@gen/spec";
import { isStunned, itemIconRef, objectStandIn, walks } from "./stateLook";

const none = () => false;
const only = (...names: AnimName[]) => (n: AnimName) => names.includes(n);

describe("isStunned", () => {
  it("reads the stun anim of foes and the Stunned flag of the player", () => {
    expect(isStunned({ anim: "stun", flags: 0 })).toBe(true);
    expect(isStunned({ anim: "hurt", flags: Flag.Stunned })).toBe(true);
    expect(isStunned({ anim: "idle", flags: Flag.Burning })).toBe(false);
  });
});

describe("walks", () => {
  it("advances the walk cycle for animals and passers-by as for people and foes", () => {
    for (const k of ["player", "enemy", "boss", "npc", "creature", "ped"]) expect(walks(k), k).toBe(true);
    for (const k of ["object", "pickup", "projectile", "zone", "vehicle"]) expect(walks(k), k).toBe(false);
  });
});

describe("objectStandIn", () => {
  it("draws a door without an open frame ajar, not faded", () => {
    const s = objectStandIn("door", "open", none)!;
    expect(s.narrow).toBeLessThan(0.5);
    expect(s.shiftX).not.toBe(0);
    expect(objectStandIn("iron_gate", "open", none)!.narrow).toBeLessThan(0.5);
  });

  it("darkens an open chest and lights it from inside", () => {
    const s = objectStandIn("chest", "open", none)!;
    expect(s.dim).toBeLessThan(1);
    expect(s.glow).toBeGreaterThan(0.3);
    expect(s.glowWarm).toBe(true);
  });

  it("leaves art that carries the state alone, and the shut look is the base picture", () => {
    expect(objectStandIn("chest", "open", only("open"))).toBeNull();
    expect(objectStandIn("chest", "closed", none)).toBeNull();
    expect(objectStandIn("door", "closed", none)).toBeNull();
    expect(objectStandIn("switch", "on", only("on"))).toBeNull();
  });

  it("presses a plate, lights a switch, and puts out a light that is off", () => {
    expect(objectStandIn("pressure_plate", "on", none)!.squashY).toBeLessThan(1);
    expect(objectStandIn("switch", "on", none)!.lit).toBeGreaterThan(0);
    expect(objectStandIn("torch", "off", none)!.dim).toBeLessThan(1);
    expect(objectStandIn("switch", "off", none)).toBeNull();
  });
});

describe("itemIconRef", () => {
  const spec = {
    items: [
      { id: "bench_item", kind: "block", ref: "workbench" },
      { id: "pistol_item", kind: "weapon", ref: "pistol" },
      { id: "glim", kind: "collectible" },
    ],
  } as unknown as Parameters<typeof itemIconRef>[0];

  it("draws a block item with its block's art, a gun with its weapon, the rest with their own slot", () => {
    expect(itemIconRef(spec, "bench_item")).toEqual({ kind: "block", ref: "workbench", slots: ["block:workbench", "item:bench_item"] });
    expect(itemIconRef(spec, "pistol_item").slots).toEqual(["weapon:pistol", "item:pistol_item"]);
    expect(itemIconRef(spec, "glim").slots).toEqual(["item:glim"]);
    expect(itemIconRef(spec, "unknown").slots).toEqual(["item:unknown"]);
  });
});
