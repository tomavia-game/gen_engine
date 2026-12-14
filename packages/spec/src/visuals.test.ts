import { describe, expect, it } from "vitest";
import { Flag } from "./sim";
import { slot } from "./slots";
import { FX_NAMES, VEHICLE_VISUAL, VISUAL_STATES, WRECK_CLASSES, WRECK_CLASS_OF, vehicleVisualState } from "./visuals";
import { VEHICLE_KINDS } from "./vocab";

const v = (hp: number, flags = 0, anim: "idle" | "dead" = "idle") => ({ hp, maxHp: 200, flags, anim });

describe("visual states", () => {
  it("reads a vehicle's state from its view, worst first", () => {
    expect(vehicleVisualState(v(200))).toBe("intact");
    expect(vehicleVisualState(v(200 * VEHICLE_VISUAL.dentedAt))).toBe("dented");
    expect(vehicleVisualState(v(200 * VEHICLE_VISUAL.smokingAt))).toBe("smoking");
    expect(vehicleVisualState(v(0, Flag.Wrecking))).toBe("burning");
    expect(vehicleVisualState(v(0, 0, "dead"))).toBe("wreck");
    expect(vehicleVisualState(v(0, Flag.Wrecking, "dead"))).toBe("wreck");
    expect(vehicleVisualState({ hp: 0, maxHp: 0, flags: 0, anim: "idle" })).toBe("intact");
  });

  it("gives every vehicle kind but the mount a wreck class that exists", () => {
    for (const kind of Object.keys(VEHICLE_KINDS)) {
      const w = WRECK_CLASS_OF[kind];
      if (kind === "mount") expect(w).toBeUndefined();
      else expect(WRECK_CLASSES).toContain(w!.cls);
    }
  });

  it("names only known effects and gives every state a stand-in", () => {
    const ids = new Set<string>();
    for (const s of VISUAL_STATES) {
      expect(s.id).toBe(`${s.family}.${s.state}`);
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
      expect(s.standIn).toBeTruthy();
      for (const f of s.fx) expect(FX_NAMES).toContain(f);
    }
  });

  it("keeps the state slot keys apart from every other key", () => {
    expect(slot.state(slot.vehicle("cargo_van"), "wreck")).toBe("vehicle:cargo_van#wreck");
    expect(slot.wreck("car")).toBe("vehicle:_wreck_car");
    expect(slot.fx("explosion")).toBe("fx:explosion");
  });
});
