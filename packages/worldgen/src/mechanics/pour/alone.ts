import type { BuiltWorld, GameSpec, SiteRole } from "@gen/spec";
import { Rng, hashSeed } from "../../rng";
import { slabArea } from "../sites/finale";
import { pieceOfStamp, stampFor } from "./piece";
import type { SiteKind } from "./table";

export function pourLab(spec: GameSpec, k: SiteKind, seed: number, role: SiteRole = "test", region = spec.regions[0]!): BuiltWorld | null {
  const stamp = stampFor(spec, k, { region: region.id, role, rng: new Rng(hashSeed(seed, "pour", k.kind)) });
  if (!stamp) return null;
  const area = slabArea({
    regionId: region.id, view: spec.meta.view, layout: region.layout, biome: region.biome, palette: region.palette ?? "", lighting: region.lighting, weather: region.weather, backdrop: [],
  }, [pieceOfStamp(spec, stamp, { role, twist: "" })], region.id);
  return { seed, areas: { [area.id]: area }, startArea: area.id, startAnchor: "start" };
}
