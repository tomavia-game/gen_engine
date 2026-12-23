import type { VehicleKind } from "./vocab";

export interface VehicleWords {
  go: string;
  Go: string;
  going: string;
  trip: string;
  on: "in" | "on";
  getIn: string;
  getOut: string;
  noun: string;
  wreck: string;
}

const IN = { on: "in", getIn: "get in", getOut: "get out" } as const;
const ON = { on: "on", getIn: "get on", getOut: "get off" } as const;
const DRIVE = { go: "drive", Go: "Drive", going: "driving", trip: "drive" } as const;
const RIDE = { go: "ride", Go: "Ride", going: "riding", trip: "ride" } as const;
const CAR: VehicleWords = { ...DRIVE, ...IN, noun: "vehicle", wreck: "wreck" };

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

export function vehicleWords(kind?: string): VehicleWords {
  return (kind && VEHICLE_WORDS[kind as VehicleKind]) || CAR;
}

export interface VehicleWordsSpec {
  vehicles?: readonly { id: string; kind: string }[] | undefined;
  open?: { startVehicle?: string } | null | undefined;
}

export function vehicleKindOf(spec: VehicleWordsSpec, ref: string): string {
  if (!ref) return "";
  const v = spec.vehicles?.find((x) => x.id === ref);
  if (v) return v.kind;
  return ref in VEHICLE_WORDS ? ref : "";
}

export function gameVehicleWords(spec: VehicleWordsSpec, current = ""): VehicleWords {
  if (current) return vehicleWords(current);
  const kinds = (spec.vehicles ?? []).map((v) => v.kind);
  const same = (ks: string[]) => ks.length > 0 && ks.every((k) => vehicleWords(k).go === vehicleWords(ks[0]).go && vehicleWords(k).on === vehicleWords(ks[0]).on);
  if (same(kinds)) return vehicleWords(kinds[0]);
  const land = kinds.filter((k) => k !== "boat");
  if (same(land)) return vehicleWords(land[0]);
  if (vehicleKindOf(spec, spec.open?.startVehicle ?? "") === "mount") return VEHICLE_WORDS.mount;
  return CAR;
}
