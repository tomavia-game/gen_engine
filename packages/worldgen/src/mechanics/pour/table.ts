import type { SiteRole, SubstanceId, View } from "@gen/spec";
import { SIDE_STAMPS } from "./side";
import { TOP_STAMPS } from "./top";
import type { Stamp, StampContext } from "./stamp";

export interface SiteKind {
  kind: string;
  substance: SubstanceId;
  second?: SubstanceId;
  views: readonly View[];
  roles: readonly SiteRole[];
}

const BOTH: readonly View[] = ["side", "top"];

export const POUR_SITES: readonly SiteKind[] = [
  { kind: "brush_wall", substance: "fire", views: BOTH, roles: ["teach", "bonus"] },
  { kind: "ice_gate", substance: "fire", views: BOTH, roles: ["teach", "test", "bonus", "finale"] },
  { kind: "slab_rope", substance: "fire", views: ["side"], roles: ["test", "twist", "finale"] },
  { kind: "tinder_bridge", substance: "fire", views: BOTH, roles: ["test", "twist", "finale"] },
  { kind: "fill_trench", substance: "water", views: BOTH, roles: ["teach", "test", "twist", "finale"] },
  { kind: "hot_bars", substance: "water", views: BOTH, roles: ["teach", "test", "twist", "finale", "bonus"] },
  { kind: "freeze_pool", substance: "cold", views: BOTH, roles: ["teach", "test", "twist", "finale", "bonus"] },
  { kind: "hot_bars", substance: "cold", views: BOTH, roles: ["test", "twist", "finale", "bonus"] },
  { kind: "socket_line", substance: "charge", views: BOTH, roles: ["teach", "bonus"] },
  { kind: "own_floor", substance: "charge", views: BOTH, roles: ["test", "twist", "finale"] },
  { kind: "oil_fuse", substance: "charge", views: BOTH, roles: ["test", "twist", "finale", "bonus"] },
  { kind: "eye_gate", substance: "smoke", views: BOTH, roles: ["teach", "test", "bonus"] },
  { kind: "two_eyes", substance: "smoke", views: BOTH, roles: ["test", "twist", "finale"] },
  { kind: "oil_torch", substance: "oil", views: BOTH, roles: ["teach", "test", "finale", "bonus"] },
  { kind: "oil_on_water", substance: "oil", views: BOTH, roles: ["test", "twist", "finale"] },
  { kind: "flood_and_charge", substance: "water", second: "charge", views: BOTH, roles: ["teach", "test", "twist", "finale"] },
  { kind: "long_fuse", substance: "oil", second: "fire", views: BOTH, roles: ["teach", "test", "twist", "finale"] },
];

export function makeStamp(kind: string, view: View, c: StampContext): Stamp | undefined {
  return (view === "side" ? SIDE_STAMPS : TOP_STAMPS)[kind]?.(c);
}
