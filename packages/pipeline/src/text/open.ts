import { gameVehicleWords, inPlace, personInSentence, placeInSentence, vehicleKindOf, vehicleWords, type GameSpec, type Objective, type Quest } from "@gen/spec";
import { looksPlural, several } from "@gen/verify";

type Spec = GameSpec;

const landmark = (spec: Spec, id: string) => {
  for (const r of spec.regions) {
    const l = r.landmarks.find((x) => x.id === id);
    if (l) return { name: l.name, region: r.name };
  }
  return undefined;
};
const placeName = (spec: Spec, id: string) => {
  const l = landmark(spec, id);
  if (l) return `${placeInSentence(l.name)} ${inPlace(l.region)}`;
  const r = spec.regions.find((x) => x.id === id);
  return r ? placeInSentence(r.name) : "";
};
const namedPlace = (spec: Spec, id: string, name: string) => {
  const l = landmark(spec, id);
  if (!l) return "";
  return l.name.toLowerCase().replace(/^the /, "") === name.toLowerCase().replace(/^the /, "") ? ` ${inPlace(l.region)}` : ` at ${placeName(spec, id)}`;
};
const the = (name: string) => (/^(the|a|an)\s/i.test(name) ? name : `the ${name}`);
const many = (n: number, name: string, siblings: readonly string[] = []) => (n === 1 ? `${n} ${name}` : `${n} ${several(name, siblings)}`);

const nameOf = (spec: Spec, id: string) => {
  const l = landmark(spec, id);
  return placeInSentence(l?.name ?? spec.regions.find((r) => r.id === id)?.name ?? "");
};

export function openStepName(spec: Spec, o: Objective): string {
  const n = Math.max(1, o.n || 1);
  const vehicle = (spec.vehicles ?? []).find((v) => v.id === o.ref);
  const npc = spec.npcs.find((x) => x.id === o.ref);
  const who = npc ? personInSentence(npc.name) : "them";
  switch (o.type) {
    case "chase": return `Catch ${the(vehicle?.name ?? spec.enemies.find((e) => e.id === o.ref)?.name ?? "target")}`;
    case "race": return `Race to ${nameOf(spec, o.to) || "the finish line"}`;
    case "escort": return `Escort ${who}`;
    case "steal": return `Steal ${the(vehicle?.name ?? "vehicle")}`;
    case "destroy": {
      const name = spec.objects.find((x) => x.id === o.ref || x.id.startsWith(`${o.ref}_`))?.name || vehicle?.name || "targets";
      return `Destroy ${n > 1 ? many(n, name, spec.objects.map((x) => x.name ?? "")) : the(name)}`;
    }
    case "gather": return `Gather ${many(n, spec.items.find((i) => i.id === o.ref)?.name ?? "material")}`;
    case "craft": {
      const name = spec.items.find((i) => i.id === o.ref)?.name ?? "item";
      return `Make ${n > 1 ? many(n, name) : the(name)}`;
    }
    case "build": {
      const name = (spec.blocks ?? []).find((b) => b.id === o.ref)?.name ?? "block";
      return `Build ${n > 1 ? many(n, name) : the(name)}`;
    }
    case "drive": {
      const kind = vehicleKindOf(spec, o.ref);
      return `${(kind ? vehicleWords(kind) : gameVehicleWords(spec)).Go} to ${nameOf(spec, o.to) || "the destination"}`;
    }
    case "tail": return `Follow ${who} unseen`;
    case "discover": return openStepPhrase(spec, o).replace(/ (?:in a building or on a roof|on the map)$/, "");
    case "tame": {
      const name = (spec.creatures ?? []).find((x) => x.id === o.ref)?.name ?? "animal";
      return `Tame ${n > 1 ? many(n, name) : indefinite(name)}`;
    }
    case "job": {
      const job = (spec.jobs ?? []).find((x) => x.id === o.ref);
      const unit = JOB_UNIT[job?.kind ?? ""] ?? ["job", "jobs"];
      return job ? `Finish ${n > 1 ? `${n} ${unit[1]}` : indefinite(unit[0])} for ${job.name}` : "";
    }
    case "buy": {
      const prop = (spec.properties ?? []).find((x) => x.id === o.ref);
      return prop ? `Buy ${the(prop.name)}` : "";
    }
    default: return openStepPhrase(spec, o);
  }
}

export function openStepPhrase(spec: Spec, o: Objective): string {
  const n = Math.max(1, o.n || 1);
  const to = o.to ? placeName(spec, o.to) : "";
  const vehicle = (spec.vehicles ?? []).find((v) => v.id === o.ref);
  const item = spec.items.find((i) => i.id === o.ref);
  switch (o.type) {
    case "escape": {
      const f = (spec.factions ?? []).find((x) => x.id === (o.ref || spec.open?.wanted.faction));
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
      const kind = vehicleKindOf(spec, o.ref);
      return `${(kind ? vehicleWords(kind) : gameVehicleWords(spec)).Go} to ${to || "the destination"}`;
    }
    case "tail": {
      const npc = spec.npcs.find((x) => x.id === o.ref);
      return `Follow ${npc ? personInSentence(npc.name) : "them"}${to ? ` to ${to}` : ""} without being seen`;
    }
    case "discover": {
      if (o.ref === "collectible") {
        const it = spec.items.find((i) => i.id === spec.open?.explore?.collectible);
        const name = it?.name ?? "hidden find";
        return `Find ${n > 1 ? `${n} ${several(name)}` : indefinite(single(name))}`;
      }
      const what = o.ref === "secret" ? ["hidden stash", "hidden stashes"] : o.ref ? [o.ref.replace(/_/g, " "), several(o.ref.replace(/_/g, " "))] : ["new place", "new places"];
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

const JOB_UNIT: Record<string, [string, string]> = {
  taxi: ["fare", "fares"], courier: ["delivery", "deliveries"], supply: ["delivery", "deliveries"],
  vigilante: ["target", "targets"], bounty: ["target", "targets"], rampage: ["target", "targets"], hunt: ["hunt", "hunts"],
};
const single = (name: string) => (looksPlural(name) ? name.replace(/ies$/, "y").replace(/(ch|sh|x)es$/, "$1").replace(/([^y])s$/, "$1") : name);
const indefinite = (name: string) => (/^(the|a|an)\s/i.test(name) ? name : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`);

export function missionGiver(spec: Spec, q: Quest): Spec["npcs"][number] | undefined {
  return q.mission?.giver ? spec.npcs.find((n) => n.id === q.mission!.giver) : undefined;
}

export function firstMission(spec: Spec): Quest | undefined {
  const ms = spec.quests.filter((q) => q.mission);
  return ms.find((q) => q.main && !q.mission!.requires.length) ?? ms.find((q) => !q.mission!.requires.length) ?? ms[0];
}
