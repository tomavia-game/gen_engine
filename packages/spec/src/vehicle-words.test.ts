import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "./fixtures";
import { VEHICLE_KINDS } from "./vocab";
import { VEHICLE_WORDS, gameVehicleWords, vehicleKindOf, vehicleWords } from "./vehicle-words";

const v = (id: string, kind: string) => ({ id, kind });

describe("vehicle words (#90)", () => {
  it("every vehicle kind has its words", () => {
    for (const k of Object.keys(VEHICLE_KINDS)) expect(VEHICLE_WORDS[k as keyof typeof VEHICLE_WORDS], k).toBeDefined();
  });

  it("a car is driven and got into, a mount ridden and got on, a boat sailed", () => {
    expect(vehicleWords("car")).toMatchObject({ go: "drive", Go: "Drive", getIn: "get in", getOut: "get out", noun: "vehicle" });
    expect(vehicleWords("mount")).toMatchObject({ go: "ride", Go: "Ride", getIn: "get on", getOut: "get off", noun: "mount", wreck: "" });
    expect(vehicleWords("bike")).toMatchObject({ go: "ride", getIn: "get on" });
    expect(vehicleWords("boat")).toMatchObject({ go: "sail", Go: "Sail", getIn: "get in", noun: "boat" });
    expect(vehicleWords("")).toBe(VEHICLE_WORDS.car);
    expect(vehicleWords("spaceship")).toBe(VEHICLE_WORDS.car);
  });

  it("a reference is a vehicle id or a kind", () => {
    const spec = { vehicles: [v("bramble", "mount")] };
    expect(vehicleKindOf(spec, "bramble")).toBe("mount");
    expect(vehicleKindOf(spec, "boat")).toBe("boat");
    expect(vehicleKindOf(spec, "nothing")).toBe("");
  });

  it("with no vehicle named, the words follow what the player is in, else what the game has", () => {
    // Woolwind: two goats, a cart and a skimmer, and the player starts on a goat.
    const woolwind = { vehicles: [v("bramble", "mount"), v("cloudhorn", "mount"), v("wool_cart", "cart"), v("breeze_skiff", "hover")], open: { startVehicle: "bramble" } };
    expect(gameVehicleWords(woolwind).Go).toBe("Ride");
    expect(gameVehicleWords(woolwind, "cart").Go).toBe("Drive");
    expect(gameVehicleWords({ vehicles: [v("a", "mount"), v("b", "mount")] }).getIn).toBe("get on");
    expect(gameVehicleWords({ vehicles: [v("a", "boat")] }).Go).toBe("Sail");
    // Land vehicles agreeing decide over a boat on the side.
    expect(gameVehicleWords({ vehicles: [v("a", "mount"), v("b", "boat")] }).Go).toBe("Ride");
    // A city of cars, bikes and boats keeps "drive", though the player starts on a scooter.
    expect(gameVehicleWords(OPEN_FIXTURES.open_saltmarrow!).Go).toBe("Drive");
    expect(gameVehicleWords({ vehicles: [] }).Go).toBe("Drive");
    expect(gameVehicleWords({}).noun).toBe("vehicle");
  });
});
