/**
 * Open-world static verification (V1, docs/OPENWORLD.md "Static checks" and
 * "Progression solver").
 *
 * Three passes join static.ts's list:
 * - `checkOpen` (before the search): open data outside an open world, districts and
 *   seals, missions, survival (recipes, stations, the tool ladder), the supply estimate,
 *   and the wanted system's ranks. Games without `open` only get the outside check.
 * - `checkContentLimits` (every game): the four content limits in all text.
 * - `checkOpenProgress` (after progress.ts): missions never offered, purchases the
 *   story cannot pay for, guns that can never be loaded (arsenal.ts), and the mission
 *   plan for V2 (ctx.notes "open").
 */
import type { Ctx } from "../context";
import type { ProgressNotes } from "../progress";
import { Explainer, formatWhy } from "../solver/explain";
import { forEachActionList } from "../view";
import { checkDistricts } from "./districts";
import { checkMissions } from "./missions";
import { checkStory } from "./story";
import { checkSurvival } from "./survival";
import { checkSourceLoops } from "./held";
import { checkUnmineableStages } from "./mineable";
import { checkWild } from "./wild";
import { checkConsistency } from "./consistency";
import { checkRaceLines } from "./raceline";
import { checkRunsDry } from "./rundry";
import { checkBoughtVehicles } from "./bought";
import { checkSealedTeleports } from "./sealed-teleport";
import { checkOpenings } from "./openings";
import { checkFinaleSeal } from "./finale";
import { supplyEstimate } from "./supply";
import { checkPlanSources } from "./sources";
import { checkEconomy } from "./economy";
import { checkCity, checkCityPlan } from "./city";
import { planFor, type MissionPlan } from "./plan";
import { isDistrict } from "./model";
import { checkExplore } from "./explore";
import { checkNewPlaces } from "./newplaces";
import { checkLife } from "./life";
import { checkArsenal, checkArsenalPlan } from "./arsenal";

export { checkContentLimits, contentLimitHits, type LimitHit } from "./limits";
export { supplyEstimate, naturalSupply, supplyDemand, districtFreeTiles, SUPPLY_FACTOR, type SupplyRow } from "./supply";
export { missionPlan, missionPlanFrom, planFor, storyMoney, PLAN_HOUR, type MissionPlan, type MissionStart } from "./plan";
export { ladderItems, skippedTiers, type SkippedTier } from "./survival";
export { givenAt, reachAt, questsBefore, sourceLoops, MAX_HANDED, type HeldSpec, type StoryPoint, type SourceLoop } from "./held";
export { unmineableStages, stageBlocks, byHand, type UnmineableStage } from "./mineable";
export { openingDistricts, sealedDistricts, dropUnkeptOpenings, unkeptOpenings, type UnkeptOpening } from "./openings";
export { finaleSeal, finaleRegion, idleKeys, type FinaleSeal } from "./finale";
export { winDisagrees } from "./missions";
export { strayPlaces, type PlaceHit } from "./stageplace";
export { earlyKeys, fromMission, type EarlyKey } from "./keys";
export { forcedEndings, unreachableEndings, metChoiceNodes, choiceSetters, talkReaches, type EndingReach, type ForcedEnding, type ChoiceSite } from "./endings";
export { boughtVehicles, earlyVehicleGifts, missionsAfter, type BoughtVehicle, type EarlyGift } from "./bought";
export { runsDry, lastingBlocks, type RunsDry } from "./rundry";
export { newPlacesAt, shutPlaces, PlaceReach, type NewPlaces } from "./newplaces";
export { sealedTeleports, type SealedTeleport } from "./sealed-teleport";
export { findRacesNotRaced, saysRace, type RaceLine } from "./raceline";
export { consistencyFindings, fixFor, applyFix, splitToolMaterial, moneyHandOvers, activateTwins, type ConsistencyFinding, type SpecFix } from "./consistency";

export interface OpenNotes {
  plan: MissionPlan;
}

export function checkOpen(ctx: Ctx): void {
  const spec = ctx.spec;
  checkCity(ctx);
  if (!spec.open) { checkOutside(ctx); return; }
  checkDistricts(ctx);
  checkMissions(ctx);
  checkStory(ctx);
  checkSurvival(ctx);
  checkSourceLoops(ctx);
  checkUnmineableStages(ctx);
  checkWild(ctx);
  checkWanted(ctx);
  checkExplore(ctx);
  checkNewPlaces(ctx);
  checkLife(ctx);
  checkConsistency(ctx);
  checkRaceLines(ctx);
  checkRunsDry(ctx);
  checkBoughtVehicles(ctx);
  checkSealedTeleports(ctx);
  checkOpenings(ctx);
  checkFinaleSeal(ctx);
  for (const row of supplyEstimate(spec)) {
    if (!row.short) continue;
    const bi = (spec.blocks ?? []).findIndex((b) => b.id === row.blocks[0]);
    ctx.add("open.supply_short", `blocks[${bi}].abundance`,
      `About ${row.supply} ${row.item} grow in the world, but the game needs about ${row.demand}; supply should be at least three times that.`,
      `Raise the abundance of ${row.blocks.join(" or ")}, add districts it grows in, or lower the counts the missions and recipes need.`);
  }
}

function checkWanted(ctx: Ctx): void {
  const spec = ctx.spec;
  const w = spec.open!.wanted;
  if (!w.faction) return;
  const fi = (spec.factions ?? []).findIndex((f) => f.id === w.faction);
  const f = spec.factions?.[fi];
  if (!f) return; // ref.missing
  if (f.kind !== "law") {
    ctx.add("open.wanted_ranks", "open.wanted.faction", `The wanted system's faction ${f.id} is a ${f.kind}, not a law faction, so nobody answers a crime.`,
      `Point open.wanted.faction at a faction of kind "law", or set its kind to "law".`);
    return;
  }
  const stars = new Set(f.ranks.map((r) => r.stars));
  if (!f.ranks.length) {
    ctx.add("open.wanted_ranks", `factions[${fi}].ranks`, `Law faction ${f.id} has no ranks, so no one is sent at any wanted level.`,
      `Add ranks for 1 to ${w.max} stars, weakest member first: { stars: 1, enemy: "${f.members[0] ?? "<member>"}" }.`);
  } else if (!stars.has(1)) {
    ctx.add("open.wanted_ranks", `factions[${fi}].ranks`, `Law faction ${f.id}'s ranks start at ${Math.min(...stars)} stars, so nobody answers 1 star.`,
      `Add a rank for 1 star (each star level sends the highest rank at or below it).`);
  }
  f.ranks.forEach((r, ri) => {
    if (r.stars > w.max) {
      ctx.add("open.wanted_ranks", `factions[${fi}].ranks[${ri}].stars`, `A rank of ${f.id} answers ${r.stars} stars, above the wanted maximum of ${w.max}; it never appears.`,
        `Lower its stars to ${w.max} or raise open.wanted.max.`, "warn");
    }
  });
}

/** Open-world vocabulary ids in the shared tables (the engine runs them only in open worlds). */
export const OPEN_IDS = {
  objectives: new Set(["escape", "chase", "race", "escort", "steal", "destroy", "gather", "craft", "build", "drive", "tame", "discover", "tail"]),
  gates: new Set(["tool", "rep", "vehicle"]),
  items: new Set(["tool", "block", "material", "ammo", "vehicle", "blueprint"]),
  actions: new Set(["add_wanted", "clear_wanted", "add_rep", "give_money", "give_vehicle", "spawn_vehicle", "set_time", "unlock_recipe", "fail_quest", "mark", "unmark", "call", "set_ending"]),
  conditions: new Set(["wanted", "in_vehicle", "hour", "night", "rep", "knows_recipe", "act"]),
  triggers: new Set(["vehicle_entered", "vehicle_wrecked", "wanted_changed", "crime", "time_of_day", "night_began", "day_began", "crafted", "block_mined", "block_placed", "mission_failed", "rep_reached", "tamed", "discovered", "entered_building", "act_began"]),
};

/** Open-world data in a game without `open`: the engine runs none of it there. */
function checkOutside(ctx: Ctx): void {
  const spec = ctx.spec;
  const flag = (path: string, what: string) => ctx.add("open.outside_open", path, `${what} only works in an open world, and this game has no open settings.`,
    `Remove it, or make the game an open world (open settings and top_open districts).`);
  spec.regions.forEach((r, ri) => {
    if (isDistrict(r)) ctx.add("open.settings_missing", `regions[${ri}].layout`, `${r.id} is a top_open district, but the game has no open settings.`,
      `Add open: { family, size, home } to the game, or use another layout for ${r.id}.`);
  });
  for (const key of ["vehicles", "factions", "peds", "blocks", "recipes"] as const) if (spec[key]?.length) flag(key, `The ${key} table`);
  spec.quests.forEach((q, qi) => {
    if (q.mission) flag(`quests[${qi}].mission`, `Mission settings on ${q.id}`);
    q.stages.forEach((st, si) => {
      if (OPEN_IDS.objectives.has(st.objective.type)) flag(`quests[${qi}].stages[${si}].objective.type`, `The ${st.objective.type} objective`);
      if (st.begin?.length || st.timer || st.fail?.length) flag(`quests[${qi}].stages[${si}]`, `Stage begin actions, timers and fail conditions`);
    });
  });
  const gate = (g: { kind: string } | undefined, path: string) => { if (g && OPEN_IDS.gates.has(g.kind)) flag(`${path}.kind`, `A ${g.kind} gate`); };
  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => gate(c.gate, `regions[${ri}].connections[${ci}].gate`)));
  spec.objects.forEach((o, oi) => gate(o.gate, `objects[${oi}].gate`));
  spec.items.forEach((it, ii) => { if (OPEN_IDS.items.has(it.kind)) flag(`items[${ii}].kind`, `A ${it.kind} item`); });
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => { if (OPEN_IDS.actions.has(a.do)) flag(`${path}[${i}].do`, `The ${a.do} action`); }));
  spec.rules.forEach((r, ri) => {
    if (OPEN_IDS.triggers.has(r.on)) flag(`rules[${ri}].on`, `The ${r.on} trigger`);
    r.if.forEach((c, ci) => { if (OPEN_IDS.conditions.has(c.test)) flag(`rules[${ri}].if[${ci}].test`, `The ${c.test} condition`); });
  });
}

/** After the search: missions never offered, unaffordable purchases, and the plan. */
export function checkOpenProgress(ctx: Ctx): void {
  const spec = ctx.spec;
  const notes = ctx.notes.get("progress") as ProgressNotes | undefined;
  if (!spec.open || !notes?.model.open) return;
  const { model, result } = notes;
  checkArsenal(ctx, model);
  const u = result.union;
  const ex = new Explainer(model, u);
  const severity = (qi: number) => (spec.quests[qi]!.main || spec.quests[qi]!.mission?.kind === "story" || spec.quests[qi]!.mission?.kind === "finale" ? "error" : "warn");
  for (const info of model.open!.missions.values()) {
    if (u.quests.has(info.quest) || notes.paced?.union.quests.has(info.quest)) continue;
    const q = spec.quests[info.index]!;
    const m = info.mission;
    if (!m.giver && !m.at) continue; // open.mission_place
    const locked = m.requires.map((g) => ({ g, why: ex.requirement(g) })).find((x) => x.why);
    // Waiting on another quest that never completes: that quest's own finding names the cause.
    if (locked && locked.g.kind === "quest" && model.ix.quests.has(locked.g.ref)) continue;
    if (locked) {
      ctx.add("open.mission_locked", `quests[${info.index}].mission.requires`,
        `Mission ${q.id} is never offered: its requirement ${locked.g.kind} ${locked.g.ref} never holds: ${formatWhy(locked.why!)}.`,
        `Make the requirement reachable (fix the first broken link), or require an earlier mission instead.`, severity(info.index));
      continue;
    }
    const why = ex.mission(q.id);
    const where = m.giver ? `its giver ${m.giver}` : `its place ${m.at}`;
    ctx.add("open.giver_unreachable", `quests[${info.index}].mission.${m.giver ? "giver" : "at"}`,
      `Mission ${q.id} becomes available but ${where} can never be reached${why ? `: ${formatWhy(why)}` : ""}${why?.cycle ? " (the way there needs this mission itself)" : ""}.`,
      `Give the mission to someone the player can reach once its requirements hold${m.giver ? ` (or move ${m.giver} to a district open by then)` : ""}.`, severity(info.index));
  }
  const plan = planFor(model, result, ctx.options.maxStates, notes.paced);
  ctx.notes.set("open", { plan } satisfies OpenNotes);
  checkEconomy(ctx, model, plan);
  checkCityPlan(ctx, plan);
  checkPlanSources(ctx, spec, plan);
  checkArsenalPlan(ctx, model, plan);
}
