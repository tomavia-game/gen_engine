/**
 * GameSpec -> open-world authoring sections: the inverse of the open-world
 * part of compile() for well-formed specs (round trips over the reference
 * games, the fake model layer, repair-prompt context).
 */
import type { GameSpec } from "@gen/spec";
import type { BriefOpenOut, CraftingOut, MissionsOut, OpenSections, SandboxOut } from "../../authoring/open";

export function decompileOpen(spec: GameSpec): OpenSections | null {
  const open = spec.open;
  if (!open) return null;
  const vehicles = spec.vehicles ?? [];
  const factions = spec.factions ?? [];
  const blocks = spec.blocks ?? [];
  const recipes = spec.recipes ?? [];
  const natural = new Set(["tree", "plant", "rock", "ore", "soil", "seal"]);
  const briefOpen: BriefOpenOut = {
    family: open.family,
    size: open.size,
    home: open.home,
    goal: spec.text.goal,
    dayLength: open.clock.dayLength,
    startHour: open.clock.startHour,
    nights: open.clock.nights,
    law: open.wanted.faction,
    maxStars: open.wanted.max,
    heat: open.wanted.heat,
    arsenal: open.arsenal,
    startVehicle: open.startVehicle,
    deathCost: open.deathCost,
    map: open.map,
    vehicles: vehicles.map((v) => ({ name: v.name, kind: v.kind })),
    factions: factions.map((f) => ({ name: f.name, kind: f.kind })),
    materials: blocks.filter((b) => natural.has(b.kind)).map((b) => ({ name: b.name, kind: b.kind })),
    districts: spec.regions.filter((r) => r.district).map((r) => ({
      region: r.id, style: r.district!.style, density: r.district!.density, traffic: r.district!.traffic, peds: r.district!.peds,
      water: r.district!.water, safe: r.district!.safe, turf: r.district!.turf,
    })),
    places: spec.regions.filter((r) => r.layout === "top_open").flatMap((r) => r.landmarks.map((l) => ({ landmark: l.id, poi: l.poi ?? "", interior: !!l.interior }))),
  };
  const sandbox: SandboxOut | null = vehicles.length || factions.length || (spec.peds ?? []).length || spec.weapons.some((w) => w.ammo)
    ? {
        vehicles: vehicles.map((v) => ({
          id: v.id, name: v.name, kind: v.kind, lookTags: v.look.tags, speed: v.speed, handling: v.handling, toughness: v.toughness,
          traffic: v.traffic, price: v.price, siren: v.siren, regions: v.regions,
        })),
        factions: factions.map((f) => ({
          id: f.id, name: f.name, kind: f.kind, attitude: f.attitude, members: f.members, vehicles: f.vehicles, turf: f.turf, rivals: f.rivals,
          allies: spec.npcs.filter((n) => n.faction === f.id).map((n) => n.id), ranks: f.ranks,
        })),
        peds: (spec.peds ?? []).map((p) => ({ id: p.id, name: p.name, lookTags: p.look.tags, regions: p.regions })),
        guns: spec.weapons.filter((w) => w.ammo).map((w) => ({ weapon: w.id, ammo: w.ammo!, mag: w.mag ?? 2 })),
      }
    : null;
  const crafting: CraftingOut | null = blocks.length || recipes.length
    ? {
        blocks: blocks.map((b) => ({
          id: b.id, name: b.name, kind: b.kind, lookTags: b.look.tags, tool: b.tool, tier: b.tier, hardness: b.hardness,
          drop: b.drops[0]?.item ?? "", dropN: b.drops[0]?.n ?? 1, abundance: b.abundance, regions: b.regions,
          placeable: !!b.item, solid: b.solid, light: b.light, object: (b.object ?? "") as CraftingOut["blocks"][number]["object"],
        })),
        recipes: recipes.map((r) => ({ id: r.id, item: r.item, n: r.n, inputs: r.inputs, station: r.station, known: r.known })),
        tools: [],
        materials: [],
      }
    : null;
  const missions: MissionsOut = {
    missions: spec.quests.filter((q) => q.mission).map((q) => {
      const m = q.mission!;
      return {
        id: q.id, title: q.title, desc: q.desc, kind: m.kind, giver: m.giver, at: m.at,
        requires: m.requires.filter((g) => g.kind === "quest").map((g) => g.ref),
        reward: m.reward, repeat: m.repeat, rep: m.rep,
        stages: q.stages.map((s) => ({
          text: s.text, type: s.objective.type, ref: s.objective.ref, to: s.objective.to, n: s.objective.n,
          timer: s.timer ?? 0, fail: s.fail?.[0]?.kind ?? "", failRef: s.fail?.[0]?.ref ?? "",
          begin: s.begin?.[0] ? { do: s.begin[0].do, ref: s.begin[0].ref, n: s.begin[0].n, at: s.begin[0].at, text: s.begin[0].text } : { do: "", ref: "", n: 0, at: "", text: "" },
          then: s.then.map((a) => ({ do: a.do, ref: a.ref, n: a.n, at: a.at })),
        })),
        rewards: q.rewards.map((a) => ({ do: a.do, ref: a.ref, n: a.n })),
      } as MissionsOut["missions"][number];
    }),
  };
  return { family: open.family, briefOpen, sandbox, crafting, missions };
}
