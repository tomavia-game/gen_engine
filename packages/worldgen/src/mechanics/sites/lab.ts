import type { BuiltWorld, GameSpec, SiteRole } from "@gen/spec";
import { hashSeed, Rng } from "../../rng";
import { siteEnv } from "./env";
import { slabArea } from "./finale";
import { KINDS } from "./pick";
import { pieceOf } from "./place";

export interface LabAsk {
  kind: string;
  seed: number;
  role?: SiteRole;
  region?: string;
}

export function siteLab(spec: GameSpec, o: LabAsk): BuiltWorld | null {
  const kind = KINDS.find((k) => k.id === o.kind && k.power === spec.signature!.power)!;
  const region = spec.regions.find((r) => r.id === o.region) ?? spec.regions[0]!;
  const env = siteEnv(spec, { power: kind.power, region: region.id, role: o.role ?? "test", rng: new Rng(hashSeed(o.seed, "lab", o.kind)) });
  const cut = kind.views.includes(env.view) && kind.uses.includes(env.use) ? kind.build(env) : null;
  if (!cut) return null;
  const area = slabArea({
    regionId: region.id, view: spec.meta.view, layout: region.layout, biome: region.biome, palette: region.palette ?? "", lighting: region.lighting,
    weather: region.weather, backdrop: [],
  }, [pieceOf(cut)], region.id);
  return { seed: o.seed, areas: { [area.id]: area }, startArea: area.id, startAnchor: "start" };
}
