import { signatureFits, twistIn, twistsFor, type Area, type GameSpec, type PowerId, type SiteRole } from "@gen/spec";
import { registerWorldMechanic, type AreaPassContext } from "../systems";
import type { Cut } from "./cut";
import { buildFinale, lastRegion } from "./finale";
import { buildSite, KINDS } from "./pick";
import { insertArrival, insertMid } from "./place";

export const hasSites = (spec: GameSpec): boolean =>
  !!spec.signature && !spec.open && spec.signature.power !== "pour" && signatureFits(spec.signature, spec.meta.view);

export function siteRoles(order: number, regions: number, twisted: boolean): SiteRole[] {
  if (order === 0) return regions === 1 ? ["teach", "test", "test"] : ["teach", "test"];
  const role: SiteRole = twisted ? "twist" : "test";
  return regions <= 3 || order % 2 === 1 ? [role, "test"] : [role];
}

export const powerOf = (spec: GameSpec, region: string): PowerId => {
  const s = spec.signature!;
  return s.second && s.second.region === region && KINDS.some((k) => k.power === s.second!.power && k.views.includes(spec.meta.view)) ? s.second.power : s.power;
};

function layIn(area: Area, ctx: AreaPassContext): Area {
  const { spec, plan, rng, world } = ctx;
  const region = plan.region.id;
  const power = powerOf(spec, region);
  const twist = twistIn(spec.signature!, region);
  const roles = siteRoles(plan.order, world.ordered.length, !!twist && twistsFor(power).includes(twist));
  if (power !== spec.signature!.power) roles[0] = "teach";
  const used = new Set<string>();
  const cuts: Cut[] = [];
  roles.forEach((role, k) => {
    const cut = buildSite(spec, { power, region, role, rng: rng.fork("site", k), turn: spec.meta.seed + plan.order * 2 + k, not: used });
    if (!cut) return;
    used.add(cut.kind);
    cuts.push(cut);
  });
  const backs = new Set(plan.exits.filter((e) => e.back).map((e) => e.to));
  const ids = cuts.map((_, k) => `${region}_site${k + 1}`);
  const spread = area.layout === "side_linear" && cuts.length > 1;
  const first = spread ? cuts.slice(0, 1) : cuts;
  if (spread) cuts.slice(1).forEach((cut, k) => {
    const share = (k + 1) / cuts.length + 0.05;
    if (!insertMid(area, spec, cut, share, ids[k + 1]!)) first.push(cut);
  });
  if (first.length) insertArrival(area, spec, first, backs, first.map((c) => ids[cuts.indexOf(c)]!));
  return area;
}

registerWorldMechanic({
  id: "sites",
  order: 20,
  on: hasSites,
  area: layIn,
  world(built, spec, seed) {
    const order = Object.keys(built.areas);
    const region = lastRegion(spec, order);
    const area = buildFinale(built, spec, seed, region);
    if (area) built.areas[area.id] = area;
  },
});

export { KINDS } from "./pick";
export { siteEnv, everAbilities } from "./env";
export { FINALE } from "./finale";
export { siteLab, type LabAsk } from "./lab";
