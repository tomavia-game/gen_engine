import type { ScarKind } from "@gen/spec";
import type { BiomeLook, CapKind } from "../assets/biomes";
import { mix } from "../assets/color";

interface ScarTint {
  ground: [number, number];
  plants: [number, number];
  walls: [number, number];
  cap: CapKind | null;
  decor: number;
  wash: [string, number];
  patches: [string, number][];
  cover: number;
  flats: number;
  uprights: number;
}

export const SCAR_TINTS: { readonly [K in ScarKind]: ScarTint } = {
  burned: { ground: [0x443a34, 0.78], plants: [0x201a17, 0.88], walls: [0x26201d, 0.6], cap: "crust", decor: 0x6b5d54, wash: ["#463b34", 0.82], patches: [["#1a1512", 0.7], ["#978c82", 0.5], ["#1a1512", 0.6]], cover: 0.6, flats: 0.07, uprights: 0.05 },
  flooded: { ground: [0x3f4a44, 0.45], plants: [0x4a6350, 0.35], walls: [0x4a5552, 0.3], cap: null, decor: 0xb3c6c9, wash: ["#2f3a35", 0.42], patches: [["#3f7286", 0.86], ["#4a8094", 0.8], ["#3a687c", 0.84]], cover: 1.25, flats: 0.04, uprights: 0.045 },
  collapsed: { ground: [0x8f8371, 0.45], plants: [0x7d7a5e, 0.35], walls: [0x8a7f70, 0.35], cap: "rock", decor: 0xcfc3b2, wash: ["#94897a", 0.5], patches: [["#b0a594", 0.55], ["#6d6459", 0.4], ["#b0a594", 0.4]], cover: 0.5, flats: 0.12, uprights: 0.07 },
  frozen: { ground: [0xe2ecf3, 0.82], plants: [0x9dbcc8, 0.7], walls: [0xc2d3de, 0.5], cap: "snow", decor: 0xd6e6f0, wash: ["#ccdbe5", 0.84], patches: [["#e9f1f6", 0.75], ["#a9c6d7", 0.5], ["#e9f1f6", 0.65]], cover: 0.7, flats: 0.04, uprights: 0.045 },
  overgrown: { ground: [0x3f6b2e, 0.6], plants: [0x3c7a2c, 0.5], walls: [0x4a6a38, 0.45], cap: "moss", decor: 0xc6dcae, wash: ["#3d6a2c", 0.5], patches: [["#2f5a24", 0.7], ["#5a8c3a", 0.6], ["#33621f", 0.6]], cover: 0.95, flats: 0.1, uprights: 0.09 },
  emptied: { ground: [0x7a7468, 0.5], plants: [0x77704f, 0.6], walls: [0x6f695f, 0.4], cap: null, decor: 0xb5ada0, wash: ["#7b7466", 0.55], patches: [["#5d574c", 0.4], ["#968d7c", 0.45], ["#5d574c", 0.35]], cover: 0.45, flats: 0.09, uprights: 0.035 },
  rebuilt: { ground: [0xd9c79c, 0.1], plants: [0x6fae48, 0.25], walls: [0xe6d5b0, 0.2], cap: null, decor: 0xffffff, wash: ["#f0d9a0", 0.08], patches: [["#8cc258", 0.4]], cover: 0.18, flats: 0.05, uprights: 0.055 },
  occupied: { ground: [0x4a3a2e, 0.55], plants: [0x55512f, 0.5], walls: [0x4a3c34, 0.4], cap: null, decor: 0xc2b2a6, wash: ["#40332a", 0.55], patches: [["#2c231d", 0.55], ["#5d4b3c", 0.5]], cover: 0.55, flats: 0.08, uprights: 0.075 },
};

export function scarredLook(look: BiomeLook, kinds: readonly ScarKind[] | undefined): BiomeLook {
  let out = look;
  for (const kind of kinds ?? []) {
    const s = SCAR_TINTS[kind];
    const g = (n: number, k = 1) => mix(n, s.ground[0], s.ground[1] * k), p = (n: number) => mix(n, s.plants[0], s.plants[1]), w = (n: number) => mix(n, s.walls[0], s.walls[1]);
    out = {
      ...out, ground: w(out.ground), cap: g(out.cap), floor: g(out.floor), path: g(out.path, 0.7), wall: w(out.wall), wallTop: p(out.wallTop), foliage: p(out.foliage), wood: w(out.wood), rock: w(out.rock),
      water: kind === "frozen" ? mix(out.water, 0xb4dbe8, 0.6) : out.water,
      ...(s.cap && !out.indoor && out.capKind !== "none" ? { capKind: s.cap } : {}),
      ...(kind === "frozen" && !out.indoor && out.floorStyle === "grass" ? { floorStyle: "snow" as const } : {}),
      ...((kind === "burned" || kind === "occupied") && !out.indoor && out.floorStyle === "grass" ? { floorStyle: "soil" as const } : {}),
    };
  }
  return out;
}
