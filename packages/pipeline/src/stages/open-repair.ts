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

export type OpenStage = "briefOpen" | "sandbox" | "crafting" | "missions";
export interface OpenTarget {
  stage: OpenStage;
  key: string;
}

const SCHEMA: Record<OpenStage, () => JsonSchema> = {
  briefOpen: () => briefOpenSchema().json,
  sandbox: () => sandboxSchema().json,
  crafting: () => craftingSchema().json,
  missions: () => missionsSchema().json,
};

const BRIEF_OPEN_SETTINGS = ["family", "size", "home", "goal", "dayLength", "startHour", "nights", "law", "maxStars", "heat", "arsenal", "startVehicle", "deathCost", "map"];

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
  [/^open\.(home|startVehicle|wanted|clock|size|map|arsenal|deathCost)/, BRIEF_OPEN_SETTINGS.map((key) => ({ stage: "briefOpen" as const, key }))],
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
  // Fleshing out (docs/FLESHOUT.md): acts, calls and tails are written with the missions, and a discover stage
  // is a mission stage. Endings and the exploration settings are settled in compile, not by a section.
  [/^open\.(story_act|story_act_order|story_ref|story_tail|explore_discover)$/, [{ stage: "missions", key: "missions" }]],
  // K1 consistency (verify/src/open/consistency.ts). open.dialogue_promise is the narrative's (dialogue paths).
  [/^open\.(count_unmet|choice_unset)$/, [{ stage: "missions", key: "missions" }]],
  [/^open\.drop_tool$/, [{ stage: "crafting", key: "blocks" }]],
  [/^open\.wanted_ranks$/, [{ stage: "sandbox", key: "factions" }, { stage: "briefOpen", key: "law" }, { stage: "briefOpen", key: "maxStars" }]],
  // Missions are the open world's quests.
  [/^(quest|win)\./, [{ stage: "missions", key: "missions" }]],
];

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
export function openTargetsFor(issue: Issue): OpenTarget[] {
  const out: OpenTarget[] = [];
  const byPath = (p: string) => {
    for (const [re, ts] of PATH_TARGETS) if (re.test(p)) out.push(...ts);
  };
  byPath(issue.path);
  for (const [re, ts] of CODE_TARGETS) if (re.test(issue.code)) out.push(...ts);
  for (const m of issue.message.matchAll(SPEC_PATH)) byPath(m[1]!);
  const seen = new Set<string>();
  return out.filter((t) => (seen.has(`${t.stage}.${t.key}`) ? false : (seen.add(`${t.stage}.${t.key}`), true)));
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
  const byStage = new Map<OpenStage, { keys: Set<string>; issues: Issue[] }>();
  const rest: Issue[] = [];
  for (const e of errors) {
    const ts = openTargetsFor(e).filter((t) => t.stage !== "sandbox" || open.sandbox || open.family !== "survival").filter((t) => t.stage !== "crafting" || open.crafting || open.family === "survival" || open.family === "both");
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
          const schema = pick(SCHEMA[stage](), [...g.keys]);
          const current = (open[stage] ?? {}) as Record<string, unknown>;
          const cur = Object.fromEntries([...g.keys].map((k) => [k, current[k] ?? (schema.properties![k]!.type === "array" ? [] : "")]));
          const issues = g.issues.map((i) => `- [${i.code}: ${CODES[i.code as IssueCode]?.desc ?? ""}] at ${i.path}: ${i.message}${i.hint ? ` Fix: ${i.hint}` : ""}`).join("\n");
          const system = stage === "briefOpen" ? briefOpenSystem() : openPartSystem(stage);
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
