/**
 * Static checks of C1 city depth (docs/FLESHOUT.md): side jobs, property and armour.
 *
 * - `checkCity` (before the search, from checkOpen): in a game without open settings the
 *   job and property tables, objectives, triggers, the owns condition, the give_property
 *   action and armour items are flagged (the engine runs none of them there). In an open
 *   world every job and property is checked: ids resolve, places are landmarks of the
 *   right point-of-interest kind in a district, a taxi has a vehicle and a vehicle job
 *   without a place uses a vehicle the player can get, a vigilante job works for the law
 *   faction, a rampage names a faction with members, the kind is implemented.
 * - `checkCityPlan` (after the plan, from checkOpenProgress): a property a main mission
 *   asks the player to buy is affordable from the story money paid before it, or from
 *   side jobs the player can do by then (a warning naming how many it takes).
 */
import { JOBS, JOB_KINDS, PROPERTY, available, type GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import { forEachActionList } from "../view";
import type { MissionPlan } from "./plan";
import { isDistrict } from "./model";

const HUNTS = new Set(["vigilante", "bounty", "rampage"]);

function landmark(spec: GameSpec, id: string): { region: string; poi: string; open: boolean } | null {
  for (const r of spec.regions) {
    const l = r.landmarks.find((x) => x.id === id);
    if (l) return { region: r.id, poi: l.poi ?? "", open: isDistrict(r) };
  }
  return null;
}

/** Vehicles the player can come to own without hotwiring: the start vehicle, give/spawn actions, ownership items, property. */
function obtainableVehicles(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  if (spec.open?.startVehicle) out.add(spec.open.startVehicle);
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "give_vehicle" || a.do === "spawn_vehicle") out.add(a.ref); }));
  for (const it of spec.items) if (it.kind === "vehicle" && it.ref) out.add(it.ref);
  for (const p of spec.properties ?? []) if (p.vehicle) out.add(p.vehicle);
  return out;
}

export function checkCity(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return checkOutsideCity(ctx);
  const enemies = new Set(spec.enemies.map((e) => e.id));
  const vehicles = new Set((spec.vehicles ?? []).map((v) => v.id));
  const regions = new Set(spec.regions.map((r) => r.id));
  const kinds = new Set<string>(available(JOB_KINDS));
  const owned = obtainableVehicles(spec);
  const law = spec.open.wanted?.faction ?? "";
  const bad = (path: string, msg: string, fix: string, sev?: "warn") => ctx.add("city.job_invalid", path, msg, fix, sev);

  (spec.jobs ?? []).forEach((j, ji) => {
    const p = `jobs[${ji}]`;
    if (!kinds.has(j.kind)) bad(`${p}.kind`, `Job ${j.id} is a ${j.kind} job, which the engine does not run yet.`, `Use one of: ${[...kinds].join(", ")}.`);
    if (j.vehicle && !vehicles.has(j.vehicle)) bad(`${p}.vehicle`, `Job ${j.id} names vehicle ${j.vehicle}, which is not in the vehicles table.`, `Use a vehicle id from the vehicles table, or "".`);
    if (j.kind === "taxi" && !j.vehicle) bad(`${p}.vehicle`, `Taxi job ${j.id} names no vehicle to carry fares in.`, `Set its vehicle to a car from the vehicles table.`);
    if (j.vehicle && vehicles.has(j.vehicle) && !j.at && !owned.has(j.vehicle)) {
      bad(`${p}.at`, `Job ${j.id} starts from its vehicle ${j.vehicle}, but nothing gives the player one and it has no place to start from.`,
        `Give it a place (a landmark of poi kind job: its vehicle waits there), or give the player a ${j.vehicle} (give_vehicle, an ownership item, a property's vehicle).`);
    }
    if (j.at) {
      const l = landmark(spec, j.at);
      if (!l) bad(`${p}.at`, `Job ${j.id} starts at ${j.at}, which is not a landmark.`, `Use a landmark id of a district.`);
      else if (!l.open) bad(`${p}.at`, `Job ${j.id} starts at ${j.at}, which is not in a top_open district.`, `Move the job's place to a district landmark.`);
      else if (l.poi !== "job") bad(`${p}.at`, `Job ${j.id} starts at ${j.at}, a ${l.poi || "plain"} landmark; job places are landmarks of poi kind job.`, `Set poi: "job" on landmark ${j.at}, or start the job elsewhere.`, "warn");
    }
    if (!j.at && !j.vehicle) bad(`${p}.at`, `Job ${j.id} has neither a place nor a vehicle, so it can never be started.`, `Give it a place (a landmark of poi kind job).`);
    if (j.target && !enemies.has(j.target)) bad(`${p}.target`, `Job ${j.id} targets ${j.target}, which is not an enemy.`, `Use an enemy id, or "".`);
    if (j.kind === "vigilante") {
      if (!law) bad(`${p}.faction`, `Vigilante job ${j.id} works for the law, but the game has no wanted faction.`, `Use another job kind, or set open.wanted.faction.`);
      else if (j.faction && j.faction !== law) bad(`${p}.faction`, `Vigilante job ${j.id} works for ${j.faction}, which is not the law faction ${law}.`, `Set its faction to ${law}.`);
      if (j.target && spec.enemies.find((e) => e.id === j.target)?.faction === law) bad(`${p}.target`, `Vigilante job ${j.id} hunts ${j.target}, a member of the law itself.`, `Target a member of a gang or crew.`);
    }
    if (j.kind === "rampage") {
      const f = spec.factions?.find((x) => x.id === j.faction);
      if (!f) bad(`${p}.faction`, `Rampage job ${j.id} names faction ${j.faction || "(none)"}, which is not in the factions table.`, `Name the faction whose members the rampage is against.`);
      else if (!f.members.length) bad(`${p}.faction`, `Rampage job ${j.id} is against ${f.id}, which has no members to fight.`, `Give ${f.id} members, or use another faction.`);
    }
    if (j.kind === "bounty" && !j.target) bad(`${p}.target`, `Bounty job ${j.id} names no target; the engine picks a gang member.`, `Set its target to the enemy the bounty is on.`, "warn");
    if (j.item && !spec.items.some((i) => i.id === j.item)) bad(`${p}.item`, `Job ${j.id} carries ${j.item}, which is not an item.`, `Use an item id, or "".`);
    j.regions.forEach((r, ri) => { if (!regions.has(r)) bad(`${p}.regions[${ri}]`, `Job ${j.id} runs in ${r}, which is not a region.`, `Use district ids.`); });
    if (HUNTS.has(j.kind) && !spec.enemies.length) bad(`${p}.kind`, `Job ${j.id} hunts targets, but the game has no enemies.`, `Add enemies, or use a taxi or courier job.`);
  });

  (spec.properties ?? []).forEach((pr, pi) => {
    const p = `properties[${pi}]`;
    const l = landmark(spec, pr.at);
    if (!l) ctx.add("city.property_invalid", `${p}.at`, `Property ${pr.id} is at ${pr.at}, which is not a landmark.`, `Use a landmark id of a district.`);
    else if (!l.open) ctx.add("city.property_invalid", `${p}.at`, `Property ${pr.id} is at ${pr.at}, which is not in a top_open district.`, `Move it to a district landmark.`);
    else if (l.poi !== "property") ctx.add("city.property_invalid", `${p}.at`, `Property ${pr.id} is at ${pr.at}, a ${l.poi || "plain"} landmark; places for sale are landmarks of poi kind property.`, `Set poi: "property" on landmark ${pr.at}.`, "warn");
    if (pr.vehicle && !vehicles.has(pr.vehicle)) ctx.add("city.property_invalid", `${p}.vehicle`, `Property ${pr.id} parks vehicle ${pr.vehicle}, which is not in the vehicles table.`, `Use a vehicle id, or "".`);
  });

  const jobIds = new Set((spec.jobs ?? []).map((j) => j.id));
  const propIds = new Set((spec.properties ?? []).map((x) => x.id));
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    const path = `quests[${qi}].stages[${si}].objective.ref`;
    if (o.type === "job" && (o.ref ? !jobIds.has(o.ref) : !jobIds.size)) ctx.add("ref.missing", path, `Stage ${si} of ${q.id} asks for side job ${o.ref || "(any)"}, which is not in the jobs table.`, `Use a job id from the jobs table.`);
    // Any job at all (issue #77): the line promised deliveries and the sim sent the player to drive fares.
    else if (o.type === "job" && !o.ref && q.mission) ctx.add("city.job_unnamed", path, `Stage ${si} of ${q.id} asks for a run of any side job, so the job the player is sent to need not be the one its line describes ("${st.text}").`, `Set ref to the job the stage means (${[...jobIds].join(", ")}).`);
    if (o.type === "buy" && !propIds.has(o.ref)) ctx.add("ref.missing", path, `Stage ${si} of ${q.id} asks to buy ${o.ref || "(nothing)"}, which is not in the properties table.`, `Use a property id from the properties table.`);
  }));
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => {
    if (a.do === "give_property" && !propIds.has(a.ref)) ctx.add("ref.missing", `${path}[${i}].ref`, `give_property names ${a.ref}, which is not in the properties table.`, `Use a property id.`);
  }));
  spec.rules.forEach((r, ri) => r.if.forEach((c, ci) => {
    if (c.test === "owns" && !propIds.has(c.ref)) ctx.add("ref.missing", `rules[${ri}].if[${ci}].ref`, `The owns condition names ${c.ref}, which is not in the properties table.`, `Use a property id.`);
  }));
}

/** C1 data in a game without open settings: the engine runs none of it there. */
function checkOutsideCity(ctx: Ctx): void {
  const spec = ctx.spec;
  const flag = (path: string, what: string) => ctx.add("open.outside_open", path, `${what} only works in an open world, and this game has no open settings.`,
    `Remove it, or make the game an open world (open settings and top_open districts).`);
  for (const key of ["jobs", "properties"] as const) if (spec[key]?.length) flag(key, `The ${key} table`);
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    if (st.objective.type === "job" || st.objective.type === "buy") flag(`quests[${qi}].stages[${si}].objective.type`, `The ${st.objective.type} objective`);
  }));
  spec.items.forEach((it, ii) => { if (it.kind === "armor") flag(`items[${ii}].kind`, `An armor item`); });
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => { if (a.do === "give_property") flag(`${path}[${i}].do`, `The give_property action`); }));
  spec.rules.forEach((r, ri) => {
    if (r.on === "job_done" || r.on === "property_bought") flag(`rules[${ri}].on`, `The ${r.on} trigger`);
    r.if.forEach((c, ci) => { if (c.test === "owns") flag(`rules[${ri}].if[${ci}].test`, `The owns condition`); });
  });
}

/** Money a property costs, in currency units. */
const priceOf = (tier: number) => PROPERTY.price[Math.max(1, Math.min(5, Math.round(tier))) - 1]!;
const payOf = (tier: number) => JOBS.pay[Math.max(1, Math.min(5, Math.round(tier))) - 1]!;

/** A buy stage of a main mission is affordable from the money the story paid before it, or (warning) with side jobs. */
export function checkCityPlan(ctx: Ctx, plan: MissionPlan): void {
  const spec = ctx.spec;
  if (!spec.open || !plan.won || !spec.properties?.length) return;
  for (const start of plan.missions) {
    const qi = spec.quests.findIndex((q) => q.id === start.quest);
    const q = spec.quests[qi];
    if (!q) continue;
    const main = q.main || start.kind === "story" || start.kind === "finale";
    q.stages.forEach((st, si) => {
      if (st.objective.type !== "buy") return;
      const pr = spec.properties!.find((x) => x.id === st.objective.ref);
      if (!pr) return;
      const price = priceOf(pr.price);
      if (price <= start.money) return;
      const short = price - start.money;
      const jobs = (spec.jobs ?? []).filter((j) => available(JOB_KINDS).includes(j.kind as never) && (!j.at || start.regions.includes(landmark(spec, j.at)?.region ?? "")));
      const path = `quests[${qi}].stages[${si}].objective.ref`;
      if (!jobs.length) {
        ctx.add("city.buy_unaffordable", path, `Mission ${q.id} asks the player to buy ${pr.id} for ${price}, but the story pays ${start.money} by then and no side job is open to earn the rest.`,
          `Lower the property's price tier, raise the reward tier of a mission before ${q.id}, or add a side job in a district the player has reached.`, main ? "error" : "warn");
        return;
      }
      const best = Math.max(...jobs.map((j) => payOf(j.pay)));
      const n = Math.ceil(short / best);
      ctx.add("city.buy_unaffordable", path, `Mission ${q.id} asks the player to buy ${pr.id} for ${price}; the story pays ${start.money} by then, so the player needs about ${n} side-job runs first.`,
        `Lower the price tier or raise an earlier mission's reward if the grind is not meant.`, n > 6 ? "warn" : "info");
    });
  }
}
