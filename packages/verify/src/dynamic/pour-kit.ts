import { sideEnvelope, type GameSpec, type SiteRole, type SubstanceId, type View } from "@gen/spec";
import { createSim } from "@gen/sim";
import { makeStamp, siteAlone, type SiteKind } from "@gen/worldgen";
import { Rng } from "../../../worldgen/src/rng";
import { bareSpec } from "../../../sim/src/test-utils";
import { Bot } from "./bot";
import { runPourSite } from "./stuff";

export function pourSpec(view: View, k: Pick<SiteKind, "substance" | "second">, use: "tap" | "hold" = "tap", strength = 3): GameSpec {
  return bareSpec(view, (g) => {
    g.player.abilities = [];
    g.signature = {
      name: "The Jar", rule: "", lesson: "", power: "pour", substance: k.substance, use, limit: "free", strength, price: "none", twists: [], finale: "mastery",
      ...(k.second ? { second: { power: "pour" as const, substance: k.second as SubstanceId, region: g.regions[0]!.id } } : {}),
    };
  });
}

export function pourSiteGame(view: View, k: SiteKind, seed: number) {
  const strength = 1 + (seed % 5);
  const spec = pourSpec(view, k, seed % 4 === 3 ? "hold" : "tap", strength);
  const env = sideEnvelope(spec.player, []);
  const role: SiteRole = k.roles[seed % k.roles.length]!;
  const stamp = makeStamp(k.kind, view, { rng: new Rng(seed * 977), role, substance: k.substance, strength, gap: Math.ceil(env.maxGap), rise: Math.floor(env.maxClimb) });
  if (!stamp) return undefined;
  const world = siteAlone(spec, stamp, role);
  const area = world.areas[world.startArea]!;
  const sim = createSim({ spec, world, seed, autostart: true });
  const bot = new Bot(sim, spec, { seed, maxSeconds: 300 });
  bot.syncArea();
  return { spec, world, area, sim, bot, stamp, site: area.sites![0]! };
}

export function playPourSite(view: View, k: SiteKind, seed: number) {
  const g = pourSiteGame(view, k, seed);
  if (!g) return { ok: true, why: "", tries: 0, hurt: 0 };
  return { ...runPourSite(g.bot, g.site), hurt: g.sim.state.stats.damageTaken };
}
