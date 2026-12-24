/**
 * Repair mapping for open worlds (docs/OPENWORLD.md): which open-world
 * authoring section an issue implicates, and one repair request per section.
 * repair.ts calls this from one place (repairRound); every other issue goes
 * through its regular mapping.
 *
 * The tables below are the registration point. V1 adds the open-world issue
 * codes in packages/verify/src/codes.ts; CODE_TARGETS maps their prefixes and
 * is meant to be extended as codes land (see the report for what is unmapped).
 */
import type { GameSpec, Issue } from "@gen/spec";
import { CODES, type IssueCode } from "@gen/verify";
import { briefOpenSchema, craftingSchema, missionsSchema, sandboxSchema, type MissionsOut, type OpenSections } from "../authoring/open";
import { orderMissions } from "./story";
import { briefOpenSystem, openPartSystem, repairUser } from "../prompts/stages";
import { pick, type JsonSchema } from "../schema/builder";
import { digest, timed, type Run, type Sections } from "./context";
import { budgetOf } from "../util/budget";
import { streetsSchema, wildSchema, type FleshPlan } from "../authoring/flesh";
import { fleshSystem } from "../prompts/flesh";
import { runFleshPlan } from "./flesh";

export type OpenStage = "briefOpen" | "sandbox" | "crafting" | "missions" | "streets" | "wild";
export interface OpenTarget {
  stage: OpenStage;
  key: string;
}

/** Each section's schema; the fleshed-out ones hold only the systems this game has (authoring/flesh.ts). */
const SCHEMA: Record<OpenStage, (plan: FleshPlan | null) => JsonSchema> = {
  briefOpen: () => briefOpenSchema().json,
  sandbox: () => sandboxSchema().json,
  crafting: () => craftingSchema().json,
  missions: () => missionsSchema().json,
  streets: (plan) => (plan ? streetsSchema(plan).json : { type: "object", properties: {} }),
  wild: (plan) => (plan ? wildSchema(plan).json : { type: "object", properties: {} }),
};

const BRIEF_OPEN_SETTINGS = ["family", "size", "home", "goal", "dayLength", "startHour", "nights", "law", "maxStars", "heat", "arsenal", "startVehicle", "deathCost", "map", "layout"];

/** Spec paths in the open-world tables and fields, and the section each lives in. */
const PATH_TARGETS: [RegExp, OpenTarget[]][] = [
  [/^vehicles/, [{ stage: "sandbox", key: "vehicles" }]],
  [/^factions/, [{ stage: "sandbox", key: "factions" }]],
  [/^peds/, [{ stage: "sandbox", key: "peds" }]],
  [/^weapons\[\d+\]\.(ammo|mag)/, [{ stage: "sandbox", key: "guns" }]],
  [/^(enemies|npcs)\[\d+\]\.faction/, [{ stage: "sandbox", key: "factions" }]],
  [/^blocks/, [{ stage: "crafting", key: "blocks" }]],
  [/^recipes/, [{ stage: "crafting", key: "recipes" }]],
  [/^quests\[\d+\]/, [{ stage: "missions", key: "missions" }]],
  [/^win/, [{ stage: "missions", key: "missions" }]],
  [/^regions\[\d+\]\.district/, [{ stage: "briefOpen", key: "districts" }]],
  [/^regions\[\d+\]\.landmarks\[\d+\]\.(poi|interior)/, [{ stage: "briefOpen", key: "places" }]],
  [/^open\.(home|startVehicle|wanted|clock|size|map|arsenal|deathCost|layout)/, BRIEF_OPEN_SETTINGS.map((key) => ({ stage: "briefOpen" as const, key }))],
  // Fleshed-out tables (docs/FLESHOUT.md). Companions are the streets section's (the wild's in a survival game).
  [/^creatures/, [{ stage: "wild", key: "creatures" }]],
  [/^jobs/, [{ stage: "streets", key: "jobs" }]],
  [/^properties/, [{ stage: "streets", key: "properties" }]],
  [/^open\.life\.companions/, [{ stage: "streets", key: "companions" }]],
  [/^peds\[\d+\]\.(lines|nerve)/, [{ stage: "streets", key: "talk" }]],
];

/**
 * Issue code prefixes (V1's open-world codes, and existing codes that mean a
 * mission in an open world) and the sections they usually need changed.
 * Extend as codes land in @gen/verify.
 */
export const CODE_TARGETS: [RegExp, OpenTarget[]][] = [
  // V1's open-world codes (packages/verify/src/codes.ts). Mechanical ones are also repaired in compile
  // (compile/open/missions.ts, seals.ts): a second finale, mission cycles, timers off routes, seal kinds,
  // rep gates at home, one crossing per seal, short supply. What reaches a model here is what code could not settle.
  [/^open\.(settings_missing|outside_open|start_not_district|district_missing|home)$/, [...BRIEF_OPEN_SETTINGS.map((key) => ({ stage: "briefOpen" as const, key })), { stage: "briefOpen", key: "districts" }, { stage: "briefOpen", key: "places" }]],
  // open.seal_kind, seal_leak, seal_multiple live on region connections: the regular mapping sends them to the
  // skeleton's regions part. text.limit belongs to the content review (M1).
  [/^open\.(mission_place|mission_cycle|finale|mission_locked|giver_unreachable|stage_invalid|timer_not_route|fail_invalid)$/, [{ stage: "missions", key: "missions" }]],
  [/^open\.(recipe_input|station_invalid|tool_uncraftable|supply_short)$/, [{ stage: "crafting", key: "blocks" }, { stage: "crafting", key: "recipes" }, { stage: "crafting", key: "tools" }]],
  [/^open\.(unaffordable|plan_unsourced)$/, [{ stage: "missions", key: "missions" }]],
  // A gun's ammo (verify/src/open/arsenal.ts): compile merges split ammo and sources it (compile/open/ammo.ts).
  [/^open\.ammo_unsourced$/, [{ stage: "sandbox", key: "guns" }, { stage: "missions", key: "missions" }]],
  // Fleshing out (docs/FLESHOUT.md): acts, calls and tails are written with the missions, and a discover stage
  // is a mission stage. Endings and the exploration settings are settled in compile, not by a section.
  [/^open\.(story_act|story_act_order|story_ref|story_tail|explore_discover)$/, [{ stage: "missions", key: "missions" }]],
  // K1 consistency (verify/src/open/consistency.ts). open.dialogue_promise is the narrative's (dialogue paths).
  [/^open\.(count_unmet|choice_unset)$/, [{ stage: "missions", key: "missions" }]],
  [/^open\.drop_tool$/, [{ stage: "crafting", key: "blocks" }]],
  [/^open\.wanted_ranks$/, [{ stage: "sandbox", key: "factions" }, { stage: "briefOpen", key: "law" }, { stage: "briefOpen", key: "maxStars" }]],
  // Fleshed-out systems (docs/FLESHOUT.md). Compile settles most of them (compile/open/flesh/settle.ts, see
  // SETTLED_ELSEWHERE); what reaches a model is content only it can change.
  // #115: a tame stage naming no animal is the mission's to fix (a warning: no repair round is spent on it alone).
  [/^wild\.tame_any$/, [{ stage: "missions", key: "missions" }]],
  [/^wild\.(ref|food|unused)$/, [{ stage: "wild", key: "creatures" }, { stage: "wild", key: "foods" }, { stage: "wild", key: "crops" }, { stage: "wild", key: "rod" }]],
  [/^city\.job_invalid$/, [{ stage: "streets", key: "jobs" }]],
  [/^city\.property_invalid$/, [{ stage: "streets", key: "properties" }]],
  [/^city\.buy_unaffordable$/, [{ stage: "missions", key: "missions" }, { stage: "streets", key: "properties" }]],
  [/^life\.ref$/, [{ stage: "streets", key: "companions" }, { stage: "missions", key: "missions" }]],
  // Missions are the open world's quests.
  [/^(quest|win)\./, [{ stage: "missions", key: "missions" }]],
];

/**
 * Codes no open-world section repairs, each with where it is settled instead. The repair test checks that every
 * open-world, wild, life and city code is either in CODE_TARGETS or here.
 */
export const SETTLED_ELSEWHERE: Readonly<Record<string, string>> = {
  "open.finale_open": "compile/open/seals.ts (sealFinale shuts the way in) and stages/repair.ts (gateFix, before any model round)",
  "open.key_opens_nothing": "compile/open/seals.ts (sealFinale: the key gates the finale's region or becomes a plain item) and stages/repair.ts (gateFix)",
  "open.win_not_finale": "compile.ts (an open world's win is its finale) and stages/repair.ts (winFix, before any model round)",
  "open.islands_joined": "the world generator's (worldgen/src/open/islands.ts), not the spec's: the open ladder tries another world seed (stuckOnWorld), then islandsFix in stages/repair.ts puts the districts on one stretch of land and says so",
  "open.discover_shut": "compile/open/newplaces.ts (settleNewPlaces lowers the count or drops the stage); a warning in a stored game",
  "open.district_not_open": "a warning; no section change",
  "open.special_unanchored": "a warning; no section change",
  "open.seal_kind": "region connections: the skeleton's regions part (regular mapping) and compile/open/seals.ts",
  "open.sky_boat": "compile/open/seals.ts (fixSeals: the gate asks for a hover vehicle, else the crossing becomes a bridge shut behind the mission that gave the boat)",
  "open.seal_leak": "region connections: the skeleton's regions part (regular mapping)",
  "open.seal_multiple": "region connections: the skeleton's regions part (regular mapping)",
  "city.job_unnamed": "compile/open/flesh/jobref.ts (resolveJobRefs names the job the mission's words point at); jobRefFix in stages/repair.ts re-runs it in the static fixes, the open ladder's settle rung and reverify",
  "open.companion_early": "compile/open/flesh/cast.ts (settleCompanionTiming moves the join to the first mission that meets them); companionFix in stages/repair.ts re-runs it after a ladder step drops a meeting",
  "open.faction_shared_member": "compile/open/flesh/cast.ts (settleFactionMembers keeps a shared kind with the hostile faction); factionFix in stages/repair.ts",
  "open.law_foe": "compile/open/flesh/cast.ts (settleLawFoes takes a kind the story asks the player to beat out of the law and gives its ranks another officer); factionFix in stages/repair.ts",
  "open.district_waves": "compile/open/waves.ts (settleDistrictWaves removes a district's waves); wavesFix in stages/repair.ts",
  "open.key_early": "compile/open/keysource.ts (settleKeySources shuts an object holding a story key until the mission that gives it; shops and drops stop offering it); keySourceFix in stages/repair.ts",
  "open.ending_unreachable": "compile/open/endings.ts (settleEndingChoices puts the choice an ending reads into a story mission before the end); endingFix in stages/repair.ts, which drops an ending no mission has room for and tells the creator",
  "open.ending_overridden": "compile/open/endings.ts (settleForcedEndings removes a set_ending that runs in every playthrough when a choice decides the ending); endingOrderFix in stages/repair.ts",
  "open.story_ending": "compile/open/story.ts (endings, the last unconditional, set_ending)",
  "open.story_no_sneak": "compile/open/flesh/settle.ts (the player starts able to sneak)",
  "open.explore_ref": "compile/open/flesh/settle.ts (collectible, loot, notes, entered_building)",
  "open.explore_climb": "compile/open/flesh/settle.ts (the player starts able to climb)",
  "open.dialogue_promise": "dialogue paths: the narrative (regular mapping)",
  "open.ammo_split": "compile/open/ammo.ts (ammo items naming one gun are merged into the one the player can get)",
  "open.gate_promise": "compile/open/seals.ts (sealPromised gates the district) and text/stale.ts (dropUnkeptPromises drops the sentence)",
  "life.event_unfit": "compile/open/flesh/settle.ts (only kinds the engine can run; events off without kinds)",
  "open.vehicle_given_before_sale": "compile/open/bought.ts (settleBoughtVehicles takes the gift out of every mission that can be played before the one that buys the vehicle, and prices it above the first prize); a warning, so no rung answers it",
  "open.race_not_raced": "stages/consistency.ts (raceWords writes the stage line and the description from what the stages ask); raceWordsFix in stages/repair.ts re-runs it in the static fixes, the open ladder's settle rung and reverify",
  "open.source_runs_dry": "compile/open/rundry.ts (settleRunsDry: the natural block that drops the material where the story starts is mined by hand); runsDryFix in stages/repair.ts re-runs it in the static fixes, the open ladder's settle rung and reverify",
  "open.teleport_into_seal": "compile/open/sealed-teleport.ts (settleSealedTeleports: the way into the district opens with the earliest mission that teleports the player there, and a door mirroring the gate follows); sealedTeleportFix in stages/repair.ts re-runs it in the static fixes, the open ladder's settle rung and reverify",
  "open.source_loop": "compile/open/closure.ts (breakToolCycles reads what the story has given by each stage: the block a loop needs is mined by hand) and compile/open/sources.ts (handOverClosed: the stage hands over what it needs at its start); sourceFix in stages/repair.ts before any model round, and the open ladder's stage rung",
  "open.tool_tier_skipped": "compile/open/rungs.ts (settleToolTiers: a tool for the rung below, the skipping recipe takes the rung's material or goes, a recipe that makes the rung's material from lower ones goes), run by codeConsistency in stages/consistency.ts; toolTierFix in stages/repair.ts in the static fixes, the open ladder's settle rung and reverify",
  "open.stage_unmineable": "compile/open/tables.ts (recipeOutput: a recipe written for a tool makes that tool, never a near-named item) and compile/open/rungs.ts (settleStageTools: the stage's block is lowered to the best tool the player can make there, or mined by hand), run by compile after breakStageCycles; a warning, so no rung answers it and stored games keep their verdict",
  "open.craft_repeated":"a warning; stages/consistency.ts walks the tool tiers (walkToolTiers) and drops a craft still repeated (dropRepeatedCrafts)",
};

/** How many acts a missions section is written in (0: one section without acts). */
export function actsOf(m: MissionsOut): number {
  return Math.max(0, ...m.missions.map((x) => x.act ?? 0));
}

/** The act a mission issue belongs to: its quest's act, else the finale's (the last act). */
export function actOfIssue(spec: GameSpec, issue: Issue, acts: number): number {
  for (const src of [issue.path, issue.message]) {
    const m = /quests\[(\d+)\]/.exec(src);
    const act = m ? spec.quests[Number(m[1])]?.mission?.act : undefined;
    if (act) return Math.min(acts, act);
  }
  return acts;
}

const issueLines = (issues: Issue[]) => issues.map((i) => `- [${i.code}: ${CODES[i.code as IssueCode]?.desc ?? ""}] at ${i.path}: ${i.message}${i.hint ? ` Fix: ${i.hint}` : ""}`).join("\n");

const SPEC_PATH =/\b((?:quests|vehicles|factions|blocks|recipes|peds|regions)\[\d+\][\w.[\]]*)/g;

/** The open-world sections an issue implicates (empty when none). */
export function openTargetsFor(issue: Issue, family?: string): OpenTarget[] {
  const out: OpenTarget[] = [];
  const byPath = (p: string) => {
    for (const [re, ts] of PATH_TARGETS) if (re.test(p)) out.push(...ts);
  };
  byPath(issue.path);
  for (const [re, ts] of CODE_TARGETS) if (re.test(issue.code)) out.push(...ts);
  for (const m of issue.message.matchAll(SPEC_PATH)) byPath(m[1]!);
  // A survival game writes its companions in the wild section.
  const routed = family === "survival" ? out.map((t) => (t.stage === "streets" && t.key === "companions" ? { stage: "wild" as const, key: "companions" } : t)) : out;
  const seen = new Set<string>();
  return routed.filter((t) => (seen.has(`${t.stage}.${t.key}`) ? false : (seen.add(`${t.stage}.${t.key}`), true)));
}

export interface OpenRepair {
  /** Issues not claimed by an open-world section; repair.ts maps these as usual. */
  rest: Issue[];
  /** True when there is at least one open-world repair request. */
  any: boolean;
  /** Run the requests and merge their replacements into `next.open`. */
  run(next: Sections): Promise<void>;
}

/** Split an issue list into open-world repair requests and the rest. */
export function openRepair(run: Run, sections: Sections, spec: GameSpec, errors: Issue[]): OpenRepair {
  const open = sections.open;
  if (!open) return { rest: errors, any: false, run: async () => {} };
  const plan = runFleshPlan(run);
  /** A fleshed-out section is repaired only for the systems this game has. */
  const has = (t: OpenTarget) => !!SCHEMA[t.stage](plan).properties?.[t.key];
  const byStage = new Map<OpenStage, { keys: Set<string>; issues: Issue[] }>();
  const rest: Issue[] = [];
  for (const e of errors) {
    const ts = openTargetsFor(e, open.family).filter((t) => (t.stage !== "streets" && t.stage !== "wild") || has(t)).filter((t) => t.stage !== "sandbox" || open.sandbox || open.family !== "survival").filter((t) => t.stage !== "crafting" || open.crafting || open.family === "survival" || open.family === "both");
    // An issue whose own path or code is open-world belongs to the open sections only; one that merely
    // cites an open-world path in its message also goes through the regular mapping.
    const own = PATH_TARGETS.some(([re]) => re.test(e.path)) || CODE_TARGETS.some(([re]) => re.test(e.code));
    if (!own) rest.push(e);
    if (!ts.length) continue;
    for (const t of ts) {
      const g = byStage.get(t.stage) ?? { keys: new Set(), issues: [] };
      g.keys.add(t.key);
      if (!g.issues.includes(e)) g.issues.push(e);
      byStage.set(t.stage, g);
    }
  }
  return {
    rest,
    any: byStage.size > 0,
    async run(next: Sections) {
      const briefJson = JSON.stringify(sections.brief);
      const dg = digest(spec);
      const timeout = run.deadline.callTimeout(budgetOf(run).repairMs);
      const merged: OpenSections = { ...open, ...(next.open ?? {}) };
      // A story in acts: mission issues are repaired one act at a time, and the other acts' missions are kept as written.
      const missions = byStage.get("missions");
      const acts = missions && open.missions ? actsOf(open.missions) : 0;
      if (missions && acts) {
        byStage.delete("missions");
        const byAct = new Map<number, Issue[]>();
        for (const i of missions.issues) {
          const a = actOfIssue(spec, i, acts);
          byAct.set(a, [...(byAct.get(a) ?? []), i]);
        }
        let current = open.missions!.missions;
        await Promise.all([...byAct].map(async ([act, issues]) => {
          const schema = pick(missionsSchema({ act, acts }).json, ["missions"]);
          const cur = { missions: current.filter((m) => (m.act ?? 1) === act) };
          try {
            const out = await timed(run, `repair_missions_act${act}`, () =>
              run.models.json<MissionsOut>({
                role: "mid", label: `repair_missions_act${act}`, system: openPartSystem("missions"), user: repairUser(briefJson, JSON.stringify(cur), issueLines(issues), dg),
                schema, schemaName: "repair_missions", effort: "low", maxTokens: 20000, timeoutMs: timeout,
              }),
            );
            const fixed = (out.missions ?? []).map((m) => ({ ...m, act }));
            if (fixed.length) current = orderMissions([...current.filter((m) => (m.act ?? 1) !== act), ...fixed]);
          } catch (err) {
            run.log(`[repair_missions_act${act}] failed: ${String((err as Error).message).slice(0, 200)}`);
          }
        }));
        merged.missions = { missions: current };
      }
      await Promise.all(
        [...byStage].map(async ([stage, g]) => {
          const schema = pick(SCHEMA[stage](plan), [...g.keys]);
          const current = (open[stage] ?? {}) as Record<string, unknown>;
          const cur = Object.fromEntries([...g.keys].map((k) => [k, current[k] ?? (schema.properties![k]!.type === "array" ? [] : "")]));
          const issues = g.issues.map((i) => `- [${i.code}: ${CODES[i.code as IssueCode]?.desc ?? ""}] at ${i.path}: ${i.message}${i.hint ? ` Fix: ${i.hint}` : ""}`).join("\n");
          const system = stage === "briefOpen" ? briefOpenSystem() : stage === "streets" || stage === "wild" ? fleshSystem(stage) : openPartSystem(stage);
          try {
            const out = await timed(run, `repair_${stage}`, () =>
              run.models.json<Record<string, unknown>>({
                role: "mid", label: `repair_${stage}`, system, user: repairUser(briefJson, JSON.stringify(cur), issues, dg),
                schema, schemaName: `repair_${stage}`, effort: "low", maxTokens: 20000, timeoutMs: timeout,
              }),
            );
            (merged as unknown as Record<string, unknown>)[stage] = { ...current, ...out };
          } catch (err) {
            run.log(`[repair_${stage}] failed: ${String((err as Error).message).slice(0, 200)}`);
          }
        }),
      );
      next.open = merged;
    },
  };
}
