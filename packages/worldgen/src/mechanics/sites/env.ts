import {
  POWER_SOURCE_REACH, SIDE, SITE_TUNING, TOP, powerNumbers, sideEnvelope, t5, trailTiles, twistIn, usesFor,
  type GameSpec, type PowerId, type PowerUse, type SignatureTwist, type SiteRole,
} from "@gen/spec";
import type { Rng } from "../../rng";

export interface SiteEnv {
  view: "side" | "top";
  power: PowerId;
  use: PowerUse;
  role: SiteRole;
  twist: SignatureTwist | "";
  rng: Rng;
  run: number;
  fastest: number;
  gap: number;
  lowGap: number;
  rise: number;
  hop: number;
  leap: number;
  climbs: boolean;
  away: number;
  trail: number;
  beat: number;
  fights: boolean;
}

export function everAbilities(spec: GameSpec): string[] {
  const out = new Set<string>(spec.player.abilities);
  for (const i of spec.items) if (i.kind === "ability" && i.ref) out.add(i.ref);
  const seen = JSON.stringify([spec.quests, spec.dialogues, spec.rules]);
  for (const m of seen.matchAll(/"do":"grant_ability","ref":"([a-z_]+)"/g)) out.add(m[1]!);
  return [...out].sort();
}

const SPEED_ROOM = 1.12;

export function siteEnv(spec: GameSpec, o: { power: PowerId; region: string; role: SiteRole; rng: Rng }): SiteEnv {
  const s = spec.signature!;
  const side = spec.meta.view === "side";
  const all = everAbilities(spec);
  const has = (a: string) => all.includes(a);
  const twist = twistIn(s, o.region);
  const n = powerNumbers(s, o.power, twist === "faster");
  const run = side ? t5(SIDE.runSpeed, spec.player.speed) : t5(TOP.moveSpeed, spec.player.speed);
  const e = sideEnvelope(spec.player, all);
  const own = sideEnvelope(spec.player, []);
  const dash = has("dash") ? (side ? e.dashDistance : TOP.dashSpeed * TOP.dashTime) : 0;
  const glide = has("glide") ? (e.maxClimb / SIDE.glideFallSpeed) * run : 0;
  const lasts = o.power === "time_stop" && (s.limit === "cooldown" || s.limit === "charges") ? n.seconds : Infinity;
  const margin = SITE_TUNING.blockedMargin;
  return {
    view: spec.meta.view, power: o.power, role: o.role, twist, rng: o.rng, run,
    use: usesFor(o.power).includes(s.use) ? s.use : "tap",
    fastest: (dash ? (run * 0.5 + dash) / 0.7 : run) * (!side && has("sprint") ? TOP.sprintMul : 1) * SPEED_ROOM,
    gap: side ? e.maxGap + dash + glide + margin : (dash ? dash + 1 : 0) + margin,
    lowGap: side ? 0.35 * run + 1 + (has("double_jump") ? 0.25 * run : 0) + (dash ? dash + 0.2 * run : 0) + (glide ? 0.1 * run : 0) + margin : (dash ? dash + 1 : 0) + margin,
    rise: e.maxClimb + margin,
    hop: Math.max(2, Math.floor(own.jumpHeight * 0.8)),
    leap: Math.max(3, Math.floor(own.jumpDistance * 0.72)),
    climbs: has("wall_jump"),
    away: Math.min(lasts, s.limit === "meter" ? n.meter : Infinity),
    trail: trailTiles(n.seconds),
    beat: s.use === "beat" ? n.beat : Infinity,
    fights: [spec.player.primary, spec.player.secondary].some((id) => {
      const w = spec.weapons.find((x) => x.id === id);
      return !!w && (w.kind.startsWith("melee") || w.kind.startsWith("ranged") || w.kind === "auto_shot" || w.kind === "boomerang");
    }),
  };
}

export const SOURCE_STEP = POWER_SOURCE_REACH - 1.5;
