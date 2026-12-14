/**
 * How engine-written and template text speaks about travelling in a vehicle, by
 * VEHICLE_KINDS id: a car is driven and got into, an animal is ridden and got on, a
 * boat is sailed. Every line that tells the player to drive, get in, get out or stay in
 * something takes its words from here (the simulation's guide, missions, side jobs and
 * tutorial, the pipeline's stage templates and the HUD's prompt), so a game whose
 * player rides a goat never reads "Drive to the mill. Get in a vehicle first."
 *
 * Words for a named vehicle (or kind) come from `vehicleWords`; when a line names none
 * ("Drive to the bridge" with any ride), `gameVehicleWords` picks the words of what the
 * player is in, else of what the game has.
 */
import type { VehicleKind } from "./vocab";

export interface VehicleWords {
  /** The verb for travelling in it, lower case: "drive", "ride", "sail". */
  go: string;
  /** The same at the start of a sentence: "Drive", "Ride", "Sail". */
  Go: string;
  /** Its -ing form: "driving", "riding", "sailing". */
  going: string;
  /** A journey in it, as a noun: "the drive", "the ride", "the trip". */
  trip: string;
  /** The preposition of being aboard: "in" a car, "on" a horse. "Get in", "Stay on", "Get back in". */
  on: "in" | "on";
  /** Getting in: "get in" or "get on". */
  getIn: string;
  /** Getting out: "get out" or "get off". */
  getOut: string;
  /** What one of these is called when no name is given: "vehicle", "mount", "boat". */
  noun: string;
  /** Wrecking it: "wreck" for a machine, "" for an animal, which is hurt, not wrecked. */
  wreck: string;
}

const IN = { on: "in", getIn: "get in", getOut: "get out" } as const;
const ON = { on: "on", getIn: "get on", getOut: "get off" } as const;
const DRIVE = { go: "drive", Go: "Drive", going: "driving", trip: "drive" } as const;
const RIDE = { go: "ride", Go: "Ride", going: "riding", trip: "ride" } as const;
const CAR: VehicleWords = { ...DRIVE, ...IN, noun: "vehicle", wreck: "wreck" };

/** The words of each vehicle kind. Every VEHICLE_KINDS id has an entry (spec tests check). */
export const VEHICLE_WORDS: Record<VehicleKind, VehicleWords> = {
  car: CAR,
  fast_car: CAR,
  heavy: CAR,
  bike: { ...RIDE, ...ON, noun: "bike", wreck: "wreck" },
  mount: { ...RIDE, ...ON, noun: "mount", wreck: "" },
  cart: { ...DRIVE, ...ON, noun: "cart", wreck: "wreck" },
  boat: { go: "sail", Go: "Sail", going: "sailing", trip: "trip", ...IN, noun: "boat", wreck: "wreck" },
  hover: { ...RIDE, ...ON, noun: "vehicle", wreck: "wreck" },
};

/** The words of a vehicle kind; car words for an unknown or empty kind. */
export function vehicleWords(kind?: string): VehicleWords {
  return (kind && VEHICLE_WORDS[kind as VehicleKind]) || CAR;
}

/** The parts of a spec these words read (a whole GameSpec fits). */
export interface VehicleWordsSpec {
  vehicles?: readonly { id: string; kind: string }[] | undefined;
  open?: { startVehicle?: string } | null | undefined;
}

/** The kind a vehicle reference names: a vehicle id of the spec, else the kind itself, else "". */
export function vehicleKindOf(spec: VehicleWordsSpec, ref: string): string {
  if (!ref) return "";
  const v = spec.vehicles?.find((x) => x.id === ref);
  if (v) return v.kind;
  return ref in VEHICLE_WORDS ? ref : "";
}

/**
 * The words for a line about a ride that names none: of `current` (the kind the player is
 * in) when given; else of every vehicle of the game when they all travel the same way (all
 * animals: "ride"; all boats: "sail"); else of its land vehicles when those agree; else of
 * a mount the player starts on (a game that hands the player an animal speaks of riding,
 * though it has a cart too); else car words ("drive" in a city of cars, bikes and boats).
 */
export function gameVehicleWords(spec: VehicleWordsSpec, current = ""): VehicleWords {
  if (current) return vehicleWords(current);
  const kinds = (spec.vehicles ?? []).map((v) => v.kind);
  // Kinds agree when they are travelled the same way and boarded the same way (a mount and a hover-bike: "ride", "get on").
  const same = (ks: string[]) => ks.length > 0 && ks.every((k) => vehicleWords(k).go === vehicleWords(ks[0]).go && vehicleWords(k).on === vehicleWords(ks[0]).on);
  if (same(kinds)) return vehicleWords(kinds[0]);
  const land = kinds.filter((k) => k !== "boat");
  if (same(land)) return vehicleWords(land[0]);
  if (vehicleKindOf(spec, spec.open?.startVehicle ?? "") === "mount") return VEHICLE_WORDS.mount;
  return CAR;
}
