import { describe, expect, it } from "vitest";
import { DAMAGE_STAGES, damageStage } from "./destruction";
import { Flag } from "./sim";
import { VEHICLE } from "./tuning";
import { slot } from "./slots";
import { FX_NAMES, VEHICLE_VISUAL, VISUAL_STATES, VISUAL_STATE_WORDS, WRECK_CLASSES, WRECK_CLASS_OF, vehicleVisualState } from "./visuals";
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

  it("has one derivation of a vehicle's damage: the old name is damageStage, with no thresholds of its own", () => {
    const views = [200, 121, 120, 61, 60, 1, 0].map((hp) => ({ hp, maxHp: 200, flags: 0 }));
    for (const v of views) expect(vehicleVisualState(v)).toBe(damageStage(v));
    expect(vehicleVisualState({ hp: 0, maxHp: 200, flags: Flag.Wrecking })).toBe("burning");
    expect(vehicleVisualState({ hp: 0, maxHp: 200, flags: Flag.Wrecked })).toBe("wreck");
    expect(VEHICLE_VISUAL.smokeAt).toBe(VEHICLE.stage.dented);
    expect(VEHICLE_VISUAL.fireAt).toBe(VEHICLE.stage.smoking);
  });

  it("gives every state plain words for the creator's page, and nothing else", () => {
    expect(Object.keys(VISUAL_STATE_WORDS).sort()).toEqual(VISUAL_STATES.map((s) => s.id).sort());
    for (const w of Object.values(VISUAL_STATE_WORDS)) {
      expect(w.plain).not.toMatch(/\{name\}/);
      expect(w.plain.length).toBeLessThan(40);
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
