import { POWERS, signatureFits, twistIn, twistsFor, type Area, type GameSpec, type PowerId, type SiteRole, type View } from "@gen/spec";
import { registerWorldMechanic, type AreaPassContext } from "../systems";
import type { WorldPlan } from "../../plan";
import { buildFinale, lastRegion } from "./finale";
import { buildSite, siteMaker } from "./pick";
import { insertArrival, insertMid, type Extra, type Piece } from "./place";

export const hasSites = (spec: GameSpec): boolean =>
  !!spec.signature && !spec.open && !!siteMaker(spec.signature.power) && signatureFits(spec.signature, spec.meta.view);

export function siteRoles(order: number, regions: number, twisted: boolean): SiteRole[] {
  if (order === 0) return regions === 1 ? ["teach", "test", "test"] : ["teach", "test"];
  const role: SiteRole = twisted ? "twist" : "test";
  return regions <= 3 || order % 2 === 1 ? [role, "test"] : [role];
}

const fitsView = (p: PowerId, view: View): boolean => !POWERS[p].views || POWERS[p].views!.includes(view);

export const powerOf = (spec: GameSpec, region: string): PowerId => {
  const s = spec.signature!;
  return s.second && s.second.region === region && siteMaker(s.second.power) && fitsView(s.second.power, spec.meta.view) ? s.second.power : s.power;
};

function bonus(ctx: AreaPassContext, power: PowerId, used: ReadonlySet<string>): Extra | undefined {
  const { spec, plan, rng } = ctx;
  const gift = spec.items.find((i) => i.kind === "heal")?.id ?? (spec.progression.currency || undefined);
  if (!gift) return undefined;
  const piece = buildSite(spec, { power, region: plan.region.id, role: "bonus", rng: rng.fork("bonus"), turn: spec.meta.seed + 1, not: used });
  return piece ? { piece, id: `${plan.region.id}_bonus`, gift } : undefined;
}

const SEEN = new WeakMap<WorldPlan, Map<string, number>>();

function seenIn(world: WorldPlan): Map<string, number> {
  const m = SEEN.get(world) ?? new Map<string, number>();
  SEEN.set(world, m);
  return m;
}

function layIn(area: Area, ctx: AreaPassContext): Area {
  const { spec, plan, rng, world } = ctx;
  const region = plan.region.id;
  const power = powerOf(spec, region);
  const twist = twistIn(spec.signature!, region);
  const roles = siteRoles(plan.order, world.ordered.length, !!twist && twistsFor(power).includes(twist));
  if (power !== spec.signature!.power) roles[0] = "teach";
  const used = new Set<string>();
  const seen = seenIn(world);
  const pieces: Piece[] = [];
  roles.forEach((role, k) => {
    const piece = buildSite(spec, { power, region, role, rng: rng.fork("site", k), turn: spec.meta.seed + plan.order * 2 + k, not: used, seen });
    if (!piece) return;
    used.add(piece.kind);
    seen.set(piece.kind, (seen.get(piece.kind) ?? 0) + 1);
    pieces.push(piece);
  });
  const backs = new Set(plan.exits.filter((e) => e.back).map((e) => e.to));
  const ids = pieces.map((_, k) => `${region}_site${k + 1}`);
  const spread = area.layout === "side_linear" && pieces.length > 1;
  const first = spread ? pieces.slice(0, 1) : pieces;
  if (spread) pieces.slice(1).forEach((piece, k) => {
    const share = (k + 1) / pieces.length + 0.05;
    if (!insertMid(area, piece, share, ids[k + 1]!)) first.push(piece);
  });
  if (first.length) insertArrival(area, first, backs, first.map((p) => ids[pieces.indexOf(p)]!), plan.order === 0 ? bonus(ctx, power, used) : undefined);
  area.sites?.sort((a, b) => Number(!a.required) - Number(!b.required) || (a.id < b.id ? -1 : 1));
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

export { KINDS, registerSiteMaker, type Asked, type SiteMaker } from "./pick";
export type { Frame, Piece } from "./place";
export { siteEnv, everAbilities } from "./env";
export { FINALE } from "./finale";
export { siteLab, type LabAsk } from "./lab";
