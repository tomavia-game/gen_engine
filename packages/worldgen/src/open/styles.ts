import type { District } from "./gen";

export interface UrbanStyle {
  block: [number, number];
  depth: [number, number];
  width: [number, number];
  gap: number;
  yard: number;
  floors: [number, number];
  lanes: boolean;
  fence: boolean;
}

export interface StyleInfo {
  amp: number;
  terrace: number;
  urban?: UrbanStyle;
}

export const STYLES: Record<string, StyleInfo> = {
  downtown: { amp: 0.4, terrace: 0, urban: { block: [16, 20], depth: [6, 9], width: [6, 11], gap: 0, yard: 0, floors: [4, 12], lanes: false, fence: false } },
  residential: { amp: 1.6, terrace: 0, urban: { block: [22, 28], depth: [4, 6], width: [5, 7], gap: 2, yard: 2, floors: [1, 2], lanes: false, fence: false } },
  industrial: { amp: 0.5, terrace: 0, urban: { block: [24, 32], depth: [8, 12], width: [10, 16], gap: 3, yard: 2, floors: [1, 3], lanes: false, fence: true } },
  harbor: { amp: 0.5, terrace: 0, urban: { block: [18, 26], depth: [6, 9], width: [8, 14], gap: 2, yard: 1, floors: [1, 2], lanes: false, fence: false } },
  oldtown: { amp: 1.2, terrace: 0, urban: { block: [10, 18], depth: [4, 6], width: [4, 6], gap: 0, yard: 0, floors: [2, 4], lanes: true, fence: false } },
  village: { amp: 1.4, terrace: 0, urban: { block: [14, 20], depth: [4, 5], width: [4, 6], gap: 3, yard: 1, floors: [1, 2], lanes: false, fence: false } },
  park: { amp: 1.5, terrace: 0 },
  farmland: { amp: 1.0, terrace: 0 },
  wilds: { amp: 3.2, terrace: 0 },
  highlands: { amp: 10, terrace: 1 },
  wasteland: { amp: 2.5, terrace: 0.35 },
  shore: { amp: 1.0, terrace: 0 },
};

export const styleOf = (d: District): StyleInfo => STYLES[d.style] ?? STYLES.wilds!;

const SEA = new Set(["beach", "underwater", "harbor"]);
const ROCK = new Set(["mountain", "snow", "cave", "crystal_cave", "volcano", "desert"]);

export function borderKind(d: District): "sea" | "cliff" | "forest" | "wall" {
  const water = d.region.district?.water;
  if (SEA.has(d.region.biome) || d.style === "harbor" || d.style === "shore" || water === "coast") return "sea";
  if (ROCK.has(d.region.biome) || d.style === "highlands" || d.style === "wasteland") return "cliff";
  if (d.urban) return "wall";
  return "forest";
}

export function barrierKind(d: District, canSwim: boolean, gateKinds: string[]): "river" | "cliff" | "wall" {
  if (gateKinds.includes("tool")) return d.urban ? "wall" : "cliff";
  const water = d.region.district?.water ?? "none";
  if (!canSwim && (water !== "none" || gateKinds.includes("vehicle"))) return "river";
  if (ROCK.has(d.region.biome) || d.style === "highlands" || d.style === "wasteland") return "cliff";
  if (d.urban) return "wall";
  return canSwim ? "cliff" : "river";
}
