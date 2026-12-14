/**
 * GameSpec -> open-world authoring sections: the inverse of the open-world
 * part of compile() for well-formed specs (round trips over the reference
 * games, the fake model layer, repair-prompt context).
 */
import type { GameSpec } from "@gen/spec";
import type { BriefOpenOut, CraftingOut, MissionsOut, OpenSections, SandboxOut } from "../../authoring/open";
import type { StoryOut } from "../../authoring/story";
import { decompileFlesh } from "./flesh/decompile";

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
    layout: open.layout === "islands" ? "islands" : "land",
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
        reward: m.reward, repeat: m.repeat, rep: m.rep, ...(m.act ? { act: m.act } : {}),
        stages: q.stages.map((s) => {
          const world = (s.begin ?? []).filter((a) => a.do !== "call");
          const call = (s.begin ?? []).find((a) => a.do === "call");
          return {
            text: s.text, type: s.objective.type, ref: s.objective.ref, to: s.objective.to, n: s.objective.n,
            timer: s.timer ?? 0, fail: s.fail?.[0]?.kind ?? "", failRef: s.fail?.[0]?.ref ?? "",
            begin: world[0] ? { do: world[0].do, ref: world[0].ref, n: world[0].n, at: world[0].at, text: world[0].text } : { do: "", ref: "", n: 0, at: "", text: "" },
            then: s.then.map((a) => ({ do: a.do, ref: a.ref, n: a.n, at: a.at })),
            ...(call ? { call: { from: call.ref, text: call.text } } : {}),
          };
        }),
        rewards: q.rewards.filter((a) => a.do !== "call").map((a) => ({ do: a.do, ref: a.ref, n: a.n })),
        ...((call) => (call ? { call: { from: call.ref, text: call.text } } : {}))(q.rewards.find((a) => a.do === "call")),
      } as MissionsOut["missions"][number];
    }),
  };
  const flesh = decompileFlesh(spec);
  return { family: open.family, briefOpen, sandbox, crafting, missions, ...(open.story ? { story: decompileStory(spec) } : {}), streets: flesh.streets, wild: flesh.wild, settings: flesh.settings };
}

/**
 * The bible as far as the spec keeps it: acts with their missions, endings, the rival. The
 * cast's wants and relations live on the NPCs' bibles; premise and choices are not kept.
 */
export function decompileStory(spec: GameSpec): StoryOut {
  const story = spec.open?.story ?? { acts: [], endings: [], rival: "" };
  const npc = (id: string) => spec.npcs.find((n) => n.id === id);
  const missions = spec.quests.filter((q) => q.mission);
  const finale = missions.find((q) => q.mission!.kind === "finale");
  const rival = npc(story.rival);
  return {
    premise: spec.brief.fantasy,
    player: { name: spec.player.name, want: spec.text.goal, flaw: "" },
    rival: { name: rival?.name ?? "", want: rival?.bible.wants ?? "", method: "" },
    cast: spec.npcs.map((n) => ({ name: n.name, role: n.role, wants: n.bible.wants, relation: "", voice: n.bible.voice, region: spec.regions.find((r) => r.id === n.region)?.name ?? n.region })),
    acts: story.acts.map((a, i) => ({
      title: a.title, intro: a.intro, turn: "",
      missions: missions.filter((q) => q.mission!.kind === "story" && (q.mission!.act ?? 1) === i + 1).map((q) => ({ title: q.title, giver: npc(q.mission!.giver)?.name ?? "", beat: q.desc })),
      side: missions.filter((q) => (q.mission!.kind === "side" || q.mission!.kind === "activity") && (q.mission!.act ?? 1) === i + 1).map((q) => q.title),
    })),
    finale: { title: finale?.title ?? "", beat: finale?.desc ?? "" },
    choices: [],
    endings: story.endings.map((e) => {
      const c = e.if.find((x) => x.test === "flag");
      return { id: e.id, title: e.title, text: e.text, flag: c?.ref ?? "", set: c ? c.op !== "not" : true };
    }),
  };
}
