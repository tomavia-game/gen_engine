import { describe, expect, it } from "vitest";
import { DAMAGE_STAGES } from "./destruction";
import { slot } from "./slots";
import { FX_NAMES, VISUAL_STATES, WRECK_CLASSES, WRECK_CLASS_OF } from "./visuals";
import { VEHICLE_KINDS } from "./vocab";

describe("visual states", () => {
  it("gives every vehicle kind but the mount a wreck class that exists", () => {
    for (const kind of Object.keys(VEHICLE_KINDS)) {
      const w = WRECK_CLASS_OF[kind];
      if (kind === "mount") expect(w).toBeUndefined();
      else expect(WRECK_CLASSES).toContain(w!.cls);
    }
  });

  it("names the vehicle rows after the damage stages", () => {
    const states = VISUAL_STATES.filter((s) => s.family === "vehicle").map((s) => s.state);
    for (const st of DAMAGE_STAGES) if (st !== "intact") expect(states).toContain(st);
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
