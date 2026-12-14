/**
 * Plain instructions for the open-world objectives (docs/OPENWORLD.md,
 * Missions), in the same voice as the engine's instruction composer: a verb,
 * the target's exact name and its place. Used by the text pass (briefings,
 * the first step, templates) so open-world games are described as precisely
 * as regional ones. The live in-game instruction is the sim's (S5).
 */
import { gameVehicleWords, inPlace, personInSentence, placeInSentence, plural, vehicleKindOf, vehicleWords, type GameSpec, type Objective, type Quest } from "@gen/spec";

type Spec = GameSpec;

const landmark = (spec: Spec, id: string) => {
  for (const r of spec.regions) {
    const l = r.landmarks.find((x) => x.id === id);
    if (l) return { name: l.name, region: r.name };
  }
  return undefined;
};
/** A landmark with its district ("Pier Four in Harbor Row", "Lighthouse Point on the Breakwater"), or a region. */
const placeName = (spec: Spec, id: string) => {
  const l = landmark(spec, id);
  if (l) return `${placeInSentence(l.name)} ${inPlace(l.region)}`;
  const r = spec.regions.find((x) => x.id === id);
  return r ? placeInSentence(r.name) : "";
};
/**
 * " at Pier Four in Harbor Row", or only " in Harbor Row" when the landmark carries the thing's own name
 * ("Buy the Quay Loft in the Old Quarter", not "at Quay Loft"); "" for an unknown landmark.
 */
const namedPlace = (spec: Spec, id: string, name: string) => {
  const l = landmark(spec, id);
  if (!l) return "";
  return l.name.toLowerCase().replace(/^the /, "") === name.toLowerCase().replace(/^the /, "") ? ` ${inPlace(l.region)}` : ` at ${placeName(spec, id)}`;
};
const the = (name: string) => (/^(the|a|an)\s/i.test(name) ? name : `the ${name}`);
/** "3 Oak Logs", "1 Stone"; a name already ending in s is kept. */
const many = (n: number, name: string, siblings: readonly string[] = []) => (n === 1 ? `${n} ${name}` : `${n} ${plural(name, siblings)}`);

/** The instruction for an open-world objective, or "" for any other objective type. */
export function openStepPhrase(spec: Spec, o: Objective): string {
  const n = Math.max(1, o.n || 1);
  const to = o.to ? placeName(spec, o.to) : "";
  const vehicle = (spec.vehicles ?? []).find((v) => v.id === o.ref);
  const item = spec.items.find((i) => i.id === o.ref);
  switch (o.type) {
    case "escape": {
      const f = (spec.factions ?? []).find((x) => x.id === (o.ref || spec.open?.wanted.faction));
      // Short: quest titles are rebuilt from this line when a model's title fails the checks.
      return f ? `Escape ${the(f.name)}` : "Escape the pursuit";
    }
    case "chase": {
      const target = vehicle?.name ?? spec.enemies.find((e) => e.id === o.ref)?.name ?? "target";
      return `Catch ${the(target)}${to ? ` before it reaches ${to}` : ""}`;
    }
    case "race":
      return `Race to ${to || "the finish line"}`;
    case "escort": {
      const npc = spec.npcs.find((x) => x.id === o.ref);
      return `Take ${npc ? personInSentence(npc.name) : "them"} to ${to || "safety"}`;
    }
    case "steal":
      return `Steal ${the(vehicle?.name ?? "vehicle")}${to ? ` and ${vehicleWords(vehicle?.kind).go} it to ${to}` : ""}`;
    case "destroy": {
      const obj = spec.objects.find((x) => x.id === o.ref || x.id.startsWith(`${o.ref}_`));
      const name = obj?.name || vehicle?.name || "targets";
      const where = obj ? placeName(spec, obj.at) || spec.regions.find((r) => r.id === obj.region)?.name || "" : "";
      return `Destroy ${n > 1 ? many(n, name, spec.objects.map((x) => x.name ?? "")) : the(name)}${where ? ` at ${where}` : ""}`;
    }
    case "gather": {
      const grows = (spec.blocks ?? []).find((b) => b.drops.some((d) => d.item === o.ref) && b.regions.length);
      const region = grows ? spec.regions.find((r) => r.id === grows.regions[0]) : undefined;
      return `Gather ${many(n, item?.name ?? "material")}${region ? ` ${inPlace(region.name)}` : ""}`;
    }
    case "craft": {
      const r = (spec.recipes ?? []).find((x) => x.item === o.ref);
      const station = r?.station ? (spec.blocks ?? []).find((b) => b.id === r.station)?.name : "";
      return `Make ${n > 1 ? many(n, item?.name ?? "item") : the(item?.name ?? "item")}${station ? ` at ${the(station)}` : ""}`;
    }
    case "build": {
      const block = (spec.blocks ?? []).find((b) => b.id === o.ref);
      const where = to || (spec.open?.home ? placeName(spec, spec.open.home) : "home");
      return `Build ${n > 1 ? many(n, block?.name ?? "block") : the(block?.name ?? "block")} at ${where}`;
    }
    case "drive": {
      // The verb follows the ride (VEHICLE_WORDS): "Ride to" on a mount, "Sail to" in a boat.
      const kind = vehicleKindOf(spec, o.ref);
      return `${(kind ? vehicleWords(kind) : gameVehicleWords(spec)).Go} to ${to || "the destination"}`;
    }
    // The fleshed-out objectives (docs/FLESHOUT.md), in the words of the sim's guide (open/*/guide.ts).
    case "tail": {
      const npc = spec.npcs.find((x) => x.id === o.ref);
      return `Follow ${npc ? personInSentence(npc.name) : "them"}${to ? ` to ${to}` : ""} without being seen`;
    }
    case "discover": {
      if (o.ref === "collectible") {
        const it = spec.items.find((i) => i.id === spec.open?.explore?.collectible);
        const name = it?.name ?? "hidden find";
        return `Find ${n > 1 ? `${n} ${plural(name)}` : indefinite(name)}`;
      }
      const what = o.ref === "secret" ? ["hidden stash", "hidden stashes"] : o.ref ? [o.ref.replace(/_/g, " "), plural(o.ref.replace(/_/g, " "))] : ["new place", "new places"];
      return `Find ${n > 1 ? `${n} ${what[1]}` : indefinite(what[0]!)}${o.ref === "secret" ? " in a building or on a roof" : " on the map"}`;
    }
    case "tame": {
      const c = (spec.creatures ?? []).find((x) => x.id === o.ref);
      const name = c?.name ?? "animal";
      const region = c?.regions[0] ? spec.regions.find((r) => r.id === c.regions[0]) : undefined;
      const food = c?.food ? spec.items.find((i) => i.id === c.food)?.name : "";
      return `Tame ${n > 1 ? many(n, name) : indefinite(name)}${region ? ` ${inPlace(region.name)}` : ""}${food ? `: feed it ${food}` : ""}`;
    }
    case "job": {
      const job = (spec.jobs ?? []).find((x) => x.id === o.ref);
      if (!job) return "";
      const unit = JOB_UNIT[job.kind] ?? ["job", "jobs"];
      const where = job.at ? namedPlace(spec, job.at, job.name) : "";
      const ride = !where && job.vehicle ? (spec.vehicles ?? []).find((v) => v.id === job.vehicle)?.name : "";
      return `Finish ${n > 1 ? `${n} ${unit[1]}` : indefinite(unit[0])} for ${job.name}${where || (ride ? ` in ${indefinite(ride)}` : "")}`;
    }
    case "buy": {
      const prop = (spec.properties ?? []).find((x) => x.id === o.ref);
      if (!prop) return "";
      return `Buy ${the(prop.name)}${namedPlace(spec, prop.at, prop.name)}`;
    }
    default:
      return "";
  }
}

/** What one unit of a side job is called, by kind (one and many). */
const JOB_UNIT: Record<string, [string, string]> = {
  taxi: ["fare", "fares"], courier: ["delivery", "deliveries"], supply: ["delivery", "deliveries"],
  vigilante: ["target", "targets"], bounty: ["target", "targets"], rampage: ["target", "targets"], hunt: ["hunt", "hunts"],
};
const indefinite = (name: string) => (/^(the|a|an)\s/i.test(name) ? name : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`);

/** The npc who offers a mission on the map, if any. */
export function missionGiver(spec: Spec, q: Quest): Spec["npcs"][number] | undefined {
  return q.mission?.giver ? spec.npcs.find((n) => n.id === q.mission!.giver) : undefined;
}

/** The first mission a new player is offered: a main mission with no requirements. */
export function firstMission(spec: Spec): Quest | undefined {
  const ms = spec.quests.filter((q) => q.mission);
  return ms.find((q) => q.main && !q.mission!.requires.length) ?? ms.find((q) => !q.mission!.requires.length) ?? ms[0];
}
