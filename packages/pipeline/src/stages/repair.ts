import type { FeelSpec, GameSpec, Gate, Issue, VerifyOptions, VerifyReport } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { fullVerifyOptions } from "./verify-options";
import { PipelineError } from "../errors";
import { sealFinale, settleFinale } from "../compile/open/seals";
import { lightPylons } from "../compile/prune";
import { bareRegionsFix, blocking, bossFirst, bossFix, bossRound, classify, countFix, easeFix, finalBoss, layoutFix, openAbilitiesFix, openFix, plainFix, plainHandlingFix, puzzleKindFix, regionFix, regionOf, seedFix, spineFix, summonFix, trimFix, trimFixKeeping, verdict, weaponFix, whereItFailed, type Fix } from "./fixes";
import { ENGINE_FAULT, ENGINE_FAULT_REASON, engineFault } from "./engine-fault";
import { refreshText, notReported } from "../text/stale";
import { ABILITIES_GONE, coreFailureReason, coreLost, coreOf, hasCore, LOCKS_GONE, PUZZLES_GONE, STORY_LOSS, storyFailureReason } from "./core";
import { creatorChanges, endingCut } from "./changes";
import { paceShort } from "./pace";
import { balanceLines, namedRenames, type NameChange } from "./changes-lost";
import { dedupeShops, tidyAfterCut } from "./tidy";
import { loosenObject, neededFor, questNeeded, ruleNeeded } from "./needed";
import { stageRemoved } from "../compile/open/stagedrop";
import { leakingDoorOf, leakingDoorsToOpen, openLeakingDoorsFix, openRegionsFix } from "./locks";
import { choiceNodes, CODES, finaleRegion, winDisagrees, type IssueCode } from "@gen/verify";
import { staticSupply } from "@gen/verify/supply";
import { SKELETON_PARTS, encountersSchema, narrativeSchema, skeletonSchema, tablesSchema } from "../authoring/schemas";
import { compile } from "../compile/compile";
import { elementsOn } from "../elements/switch";
import { isLibraryBehavior } from "../compile/elements";
import { pruneDangling } from "../compile/prune";
import { DECIDING_LINE, decideChoices } from "../compile/deciding";
import { logicFix, logicOnly } from "./logic";
import { CALM_LINE, GUARD_LINE } from "./calm";
import { SPENT_LINE } from "../compile/spent";
import { loopLines } from "../text/loops";
import { STORY_DOOR_LINE } from "../compile/storydoors";
import { COUNT_LINE, countLineHolds, retitled } from "../compile/counts";
import { CLUE_LINE } from "../compile/clues";
import { BOAT_LINE } from "../compile/open/boats";
import { ACCUSATION_LINE } from "../compile/accusation";
import { ADOPT_LINE } from "../compile/adopt";
import { joinChoiceFlags, settleBossChoice } from "../compile/bosschoice";
import { settleChoiceAfterWin } from "../compile/winchoice";
import { mendFinalFate } from "../compile/fates";
import { QUESTION_LINE } from "../compile/questioning";

export const CREATOR_LINES = [ACCUSATION_LINE, ADOPT_LINE, QUESTION_LINE, DECIDING_LINE, STORY_DOOR_LINE, CLUE_LINE, CALM_LINE, BOAT_LINE, COUNT_LINE, OPENINGS_LINE];
import { pick, type JsonSchema } from "../schema/builder";
import { renameProtected } from "../protected";
import { applyTextFixes } from "../text/keys";
import { applyKeep } from "../revise/keep";
import { applyGuard } from "../revise/guard";
import { enforcePlainText } from "../text/templates";
import { repairSystem, repairUser } from "../prompts/stages";
import { parseSpec } from "@gen/spec";
import { digest, timed, type Run, type Sections } from "./context";
import { openRepair } from "./open-repair";
import { finaleBlocked, finaleHome, finaleStuckOnWay, missionFaults, OPEN_UNPROVEN, openFailureReason, openStep, openVerdict, openWayStep, PLAIN, provenMissions, stageStep, stripStep, stuckOnWorld, surePath } from "./open-ladder";
import { settleSources } from "../compile/open/sources";
import { dropUnreachableEndings, settleEndingChoices, settleForcedEndings } from "../compile/open/endings";
import { OPENINGS_LINE } from "../compile/openings";
import { settleChoiceEffects } from "../compile/open/choicefx";
import { settleCompanionTiming, settleFactionMembers } from "../compile/open/flesh/cast";
import { settleKeySources } from "../compile/open/keysource";
import { settleDistrictWaves } from "../compile/open/waves";
import { settleRunsDry } from "../compile/open/rundry";
import { settleSealedTeleports } from "../compile/open/sealed-teleport";
import { resolveJobRefs } from "../compile/open/flesh/jobref";
import { carryPlaytestIssues, cutFailedSide, cutOptional, optionalCuts, plainFinale, quietWorld } from "./open-optional";
import { REGIONAL_BUDGET, budgetOf } from "../util/budget";
import { codeConsistency, consistencyFix, raceWords, settleConsistency, toolTiers } from "./consistency";
import { ideaSteps, keepIdea, orderIdeaSteps } from "./idea-ladder";
import { rewordPower } from "./reword";
import { livingIds } from "../idea/living";
import { readyVocab } from "../idea/switch";
import { textRepair } from "../text/pass";
import { openCards } from "../text/cards";
import { settleVisits } from "../text/visits";
import { makingLine } from "./making";
import { readingLine } from "./reading";
import { verbLines } from "./verbs";
import { animalsLine } from "./animals";
import { brokenPromises, coreFailureMessage, coreFailures, factsLine, keepAbilities, peaceBase, peaceFix, promisedNoFighting, restructured, uncheckedLines } from "./promises";

type Stage = "skeleton" | "narrative" | "encounters" | "tables";
type Target = { stage: Stage; key: string };

export interface Built {
  spec: GameSpec;
  repairs: string[];
  renamed: number;
  names: NameChange[];
}

function feelOf(run: Partial<Pick<Run, "host">>, s: Sections): FeelSpec | null | undefined {
  if (s.feel !== undefined) return s.feel;
  return run.host?.env.PIPELINE_FEEL === "0" ? null : undefined;
}

export function build(run: Pick<Run, "seed" | "axes"> & Partial<Pick<Run, "textMode" | "host">>, s: Sections, opts: { enforce?: boolean } = {}): Built {
  const elements = !!run.host && elementsOn(run.host.env);
  const feel = feelOf(run, s);
  const { spec, repairs } = compile({
    seed: run.seed, axes: run.axes, brief: s.brief, skeleton: s.skeleton, narrative: s.narrative, encounters: s.encounters, tables: s.tables, open: s.open,
    ...(elements ? { elements } : {}), ...(s.sim !== undefined ? { sim: s.sim } : {}), ...(s.runs !== undefined ? { runs: s.runs } : {}),
    ...(feel !== undefined ? { feel } : {}), ...(s.hud !== undefined ? { hud: s.hud } : {}), ...(s.text !== undefined ? { text: s.text } : {}), ...(s.idea ? { idea: s.idea } : {}),
  });
  if (!s.revision) {
    settleVisits(spec);
    openCards(spec);
  }
  applyTextFixes(spec, s.textFixes);
  const textRewrites = (opts.enforce ?? run.textMode !== "measure") ? enforcePlainText(spec).rewrites : [];
  const parsed = parseSpec(spec);
  const r = renameProtected(parsed);
  if (s.keep?.length) applyKeep(r.spec, s.keep);
  if (s.guard) applyGuard(r.spec);
  if (typeof s.revision === "object") {
    const had = new Set(s.revision.weapons);
    const rest = JSON.stringify({ ...r.spec, weapons: [] });
    r.spec.weapons = r.spec.weapons.filter((w) => had.has(w.id) || rest.includes(`"${w.id}"`));
  }
  return { spec: r.spec, repairs: [...repairs, ...textRewrites.map((t) => `text template: ${t}`)], renamed: r.renamed.length, names: namedRenames(parsed, r.spec, r.renamed) };
}

const CHECK_TARGETS: Record<string, Target[]> = {
  has_ability: [{ stage: "skeleton", key: "items" }, { stage: "skeleton", key: "regions" }],
  min_regions: [{ stage: "skeleton", key: "regions" }],
  min_enemies: [{ stage: "skeleton", key: "enemies" }],
  has_boss: [{ stage: "skeleton", key: "bosses" }, { stage: "skeleton", key: "regions" }],
  boss_min_phases: [{ stage: "encounters", key: "bosses" }],
  min_npcs: [{ stage: "skeleton", key: "npcs" }],
  has_objective: [{ stage: "skeleton", key: "quests" }],
  min_quests: [{ stage: "skeleton", key: "quests" }],
  has_choice: [{ stage: "narrative", key: "dialogues" }],
  min_dialogue_nodes: [{ stage: "narrative", key: "dialogues" }],
  has_shop: [{ stage: "skeleton", key: "npcs" }, { stage: "skeleton", key: "items" }],
  has_upgrades: [{ stage: "skeleton", key: "upgrades" }],
  uses_archetype: [{ stage: "skeleton", key: "enemies" }],
  uses_layout: [{ stage: "skeleton", key: "regions" }],
  uses_weapon_kind: [{ stage: "skeleton", key: "weapons" }],
  has_item_kind: [{ stage: "skeleton", key: "items" }],
  has_waves: [{ stage: "skeleton", key: "regions" }, { stage: "encounters", key: "regions" }],
};

function targetsForPath(p: string, spec: GameSpec): Target[] {
  const m = p.match(/^brief\.checklist\[(\d+)\]/);
  if (m) return CHECK_TARGETS[spec.brief.checklist[Number(m[1])]?.check ?? ""] ?? [];
  if (/^regions\[\d+\]\.(enemies|waves)/.test(p)) return [{ stage: "encounters", key: "regions" }];
  if (/^bosses\[\d+\]\.(phases|intro|defeat|drops)/.test(p)) return [{ stage: "encounters", key: "bosses" }];
  if (/^enemies\[\d+\]\.behavior|^behaviors/.test(p)) return [{ stage: "encounters", key: "behaviors" }];
  if (/^npcs\[\d+\]\.dialogue|^dialogues/.test(p)) return [{ stage: "narrative", key: "dialogues" }];
  if (/^(meta|text|look)/.test(p)) return [{ stage: "tables", key: "intro" }];
  if (/^win/.test(p)) return [{ stage: "skeleton", key: "win" }, { stage: "skeleton", key: "quests" }];
  const head = p.match(/^([a-z]+)/)?.[1] ?? "";
  const skeletonKeys = ["player", "weapons", "enemies", "bosses", "npcs", "items", "upgrades", "objects", "regions", "start", "quests", "rules", "progression", "win", "lose"];
  return skeletonKeys.includes(head) ? [{ stage: "skeleton", key: head }] : [];
}

const CODE_TARGETS: [RegExp, Target[]][] = [
  [/^dialogue\./, [{ stage: "narrative", key: "dialogues" }]],
  [/^flag\./, [{ stage: "narrative", key: "dialogues" }, { stage: "skeleton", key: "rules" }]],
  [/^rule\./, [{ stage: "skeleton", key: "rules" }]],
  [/^quest\./, [{ stage: "skeleton", key: "quests" }]],
  [/^progress\./, [{ stage: "skeleton", key: "regions" }, { stage: "skeleton", key: "objects" }]],
  [/^win\./, [{ stage: "skeleton", key: "win" }, { stage: "skeleton", key: "quests" }]],
  [/^boss\.(phase|minion|too_tough)/, [{ stage: "encounters", key: "bosses" }]],
  [/^enemy\./, [{ stage: "skeleton", key: "enemies" }]],
  [/^item\./, [{ stage: "skeleton", key: "items" }, { stage: "skeleton", key: "regions" }]],
];

export function targetsFor(issue: Issue, spec: GameSpec): Target[] {
  const out: Target[] = [...targetsForPath(issue.path, spec)];
  for (const [re, ts] of CODE_TARGETS) if (re.test(issue.code)) out.push(...ts);
  for (const m of issue.message.matchAll(/\b((?:dialogues|quests|rules|regions|objects|npcs|items|bosses|enemies)\[\d+\][\w.\[\]]*)/g)) out.push(...targetsForPath(m[1]!, spec));
  if (issue.code.startsWith("softlock") || issue.code.startsWith("world.")) out.push({ stage: "skeleton", key: "regions" });
  const seen = new Set<string>();
  return out.filter((t) => (seen.has(`${t.stage}.${t.key}`) ? false : (seen.add(`${t.stage}.${t.key}`), true)));
}

const STAGE_SCHEMA: Record<Stage, (run: Run, living: string[]) => JsonSchema> = {
  skeleton: (run, living) => skeletonSchema(run.axes.view, !!run.open, living).json,
  narrative: (_, living) => narrativeSchema(false, living).json,
  encounters: (run) => encountersSchema(!!run.open).json,
  tables: () => tablesSchema().json,
};

function blockingErrors(report: VerifyReport): Issue[] {
  return report.issues.filter((i) => i.severity === "error" && !i.fixed);
}

async function verifyStatic(run: Run, spec: GameSpec) {
  return timed(run, "verify_static", () => runVerify(spec, { staticOnly: true }));
}

export const FULL_VERIFY_MS = REGIONAL_BUDGET.fullVerifyMs;
export const STATIC_ONLY_MS = 20_000;
async function verifyFull(run: Run, spec: GameSpec, log: Ladder, after: string, options: VerifyOptions = {}) {
  log.fullRuns++;
  const t0 = run.clock.now();
  const opts = await fullVerifyOptions(run, options);
  const r = await timed(run, "verify_full", () => runVerify(spec, opts));
  for (const i of r.report.issues) if (i.severity !== "info") log.codes.add(i.code);
  if (r.report.crashes?.length) (run.crashes ??= []).push(...r.report.crashes);
  const errs = blocking(r.report);
  if (r.report.checklist.some((c) => c.id === "inject")) {
    (log.played ??= new Set()).add(spec.meta.seed);
    for (const i of errs) {
      const door = i.code === "inject.gate_leaks" ? leakingDoorOf(i.message) : undefined;
      if (door) { const m = (log.leaks ??= new Map()); m.set(door, (m.get(door) ?? new Set()).add(spec.meta.seed)); }
    }
  }
  log.runs.push(`${after}: ${Math.round((run.clock.now() - t0) / 100) / 10}s, playtests ${r.report.playtests.map((p) => p.outcome).join("/") || "none"}, ${verdict(r.report).pass ? "pass" : "fail"}${errs.length ? `: ${errs.slice(0, 3).map((i) => `${i.code} ${i.message.slice(0, 140)}`).join(" | ")}` : ""}`);
  return r;
}

function engineStop(run: Run, log: Ladder, v: { spec: GameSpec; report: VerifyReport }): PipelineError {
  log.path = "failed";
  if (!run.crashes?.length && v.report.crashes) run.crashes = [...v.report.crashes];
  const left = blocking(v.report);
  run.meter.note(`verification: stopped, the test player or the simulation crashed (${left.map((i) => i.code).join(", ")})`);
  const e = new PipelineError(ENGINE_FAULT_REASON);
  e.detail = {
    spec: v.spec, ladder: { ...log, codes: [...log.codes] }, code: ENGINE_FAULT, reason: ENGINE_FAULT_REASON, tried: [...log.steps],
    issues: left.map((i) => `${i.code} ${i.path}: ${i.message}`),
  };
  return e;
}

const CRASH_SEED = 20;

async function playFull(run: Run, spec: GameSpec, log: Ladder, after: string) {
  const r = await verifyFull(run, spec, log, after);
  if (!engineFault(r.report)) return r;
  if (run.deadline.elapsed() > run.deadline.totalMs + LADDER_GRACE_MS) throw engineStop(run, log, r);
  const other = seedFix(CRASH_SEED).apply(spec);
  log.seeds.push(other.spec.meta.seed);
  log.fixes.push(`crash: ${other.changes.join("; ")}`);
  if (log.path === "first") log.path = "code";
  await run.progress("repair", "running", 88, { note: "Trying another world" });
  const again = await verifyFull(run, other.spec, log, `${after}, another seed after a crash`);
  if (engineFault(again.report)) throw engineStop(run, log, again);
  return again;
}

export type LadderPath = "first" | "code" | "model" | "simplified" | "last_resort" | "unplayed" | "failed";

export interface Ladder {
  path: LadderPath;
  fullRuns: number;
  seeds: number[];
  fixes: string[];
  codes: Set<string>;
  runs: string[];
  steps: string[];
  cut: string[];
  authoredRegions: number;
  played?: Set<number>;
  leaks?: Map<string, Set<number>>;
}

export interface RepairResult {
  spec: GameSpec;
  report: VerifyReport;
  sections: Sections;
  rounds: number;
  degraded: string[];
  compileRepairs: string[];
  ladder: Omit<Ladder, "codes"> & { codes: string[] };
  changes: string[];
}

export async function verifyAndRepair(run: Run, initial: Sections): Promise<RepairResult> {
  const ladder: Ladder = { path: "first", fullRuns: 0, seeds: [], fixes: [], codes: new Set(), runs: [], steps: [], cut: [], authoredRegions: 0 };
  let sections = initial;
  let built = build(run, sections);
  const authored = built.spec;
  ladder.authoredRegions = authored.regions.length;
  await run.progress("verify", "running", 80, { note: "Checking the game" });

  let v = await verifyStatic(run, built.spec);
  let rounds = 0;
  const staticFixes: Fix[] = [];
  const reapply = (sp: GameSpec) => staticFixes.reduce((x, f) => f.apply(x).spec, sp);
  if (promisedNoFighting(v.spec)) {
    const peace = peaceFix(false);
    staticFixes.push(peace);
    const p = peace.apply(v.spec);
    if (p.changes.length) {
      ladder.fixes.push(...p.changes.map((x) => `peace: ${x}`));
      v = await verifyStatic(run, p.spec);
    }
  }
  if (v.spec.open) {
    staticFixes.push(consistencyFix);
    const c = consistencyFix.apply(v.spec);
    if (c.changes.length) {
      ladder.fixes.push(...c.changes.map((x) => `consistency: ${x}`));
      v = await verifyStatic(run, c.spec);
    }
  }
  for (let round = 0; round < 4; round++) {
    const errors = blockingErrors(v.report);
    if (!errors.length || engineFault(v.report)) break;
    if (!errors.some((i) => i.code !== "checklist.fail") && rounds > 0) break;
    if (sections.revision && !errors.some((i) => i.code !== "checklist.fail")) break;
    const coded = staticCodeFix(v.spec, errors);
    if (coded) {
      staticFixes.push(coded.fix);
      ladder.fixes.push(...coded.changes.map((c) => `static: ${c}`));
      v = await verifyStatic(run, coded.spec);
      continue;
    }
    if (rounds >= 2) break;
    const minMs = rounds === 0 ? budgetOf(run).fullVerifyMs + 35_000 : budgetOf(run).fullVerifyMs + 50_000;
    if (!run.deadline.has(minMs)) {
      run.notes.push(`static repair round ${rounds + 1} skipped: behind schedule`);
      break;
    }
    rounds++;
    await run.progress("repair", "running", 82 + rounds * 2, { note: `Fixing ${errors.length} problems (round ${rounds})` });
    run.log(`[repair] round ${rounds} for: ${errors.slice(0, 4).map((i) => `${i.code} ${i.path}`).join(" | ")}`);
    const next = await repairRound(run, sections, v.spec, errors);
    if (!next || next === sections) break;
    try {
      const b = build(run, next);
      sections = next;
      built = { ...b, spec: reapply(b.spec) };
    } catch (err) {
      run.log(`[repair] compile failed after round ${rounds}: ${(err as Error).message.slice(0, 200)}`);
      break;
    }
    v = await verifyStatic(run, built.spec);
  }
  const degraded: string[] = [];
  for (let pass = 0; pass < 3 && blockingErrors(v.report).some((i) => i.code !== "checklist.fail"); pass++) {
    const d = settleThenDegrade(v.spec, v.report);
    if (!d.removed.length) break;
    degraded.push(...d.removed);
    v = await verifyStatic(run, d.spec);
  }
  const kept = keepAbilities(authored, v.spec);
  if (kept.changes.length) {
    degraded.push(...kept.changes);
    v = await verifyStatic(run, kept.spec);
  }
  const whole = degraded.length ? keepIdea(v.spec) : null;
  if (whole && whole.spec !== v.spec) {
    degraded.push(...whole.changes);
    v = await verifyStatic(run, whole.spec);
  }
  let spec = v.spec;

  if (!spec.open && !run.deadline.has(STATIC_ONLY_MS)) {
    if (engineFault(v.report)) throw engineStop(run, ladder, v);
    if (blockingErrors(v.report).some((i) => i.code !== "checklist.fail")) {
      ladder.path = "failed";
      const e = new PipelineError("We couldn't make that game playable this time. Please try again, or try a slightly different idea.");
      e.detail = { spec: v.spec, ladder: { ...ladder, codes: [...ladder.codes] }, issues: blocking(v.report).map((i) => `${i.code} ${i.path}: ${i.message}`) };
      throw e;
    }
    ladder.path = "unplayed";
    run.notes.push("playtests skipped for time: verified with static checks only");
    run.meter.note("verification: static only (no time to play)");
    return finishResult(run, v, sections, rounds, degraded, built, ladder, authored);
  }
  await run.progress("verify", "running", 86, { note: "Playing the game" });
  if (spec.open) return openLadder(run, await verifyFull(run, spec, ladder, "first"), sections, rounds, degraded, built, ladder, authored);
  v = await playFull(run, spec, ladder, "first");
  if (v.spec.meta.seed !== spec.meta.seed) spec = v.spec;
  if (!v.report.playtests.length) run.notes.push("no playtest stage ran in @gen/verify; static checks decided");
  const applied: Fix[] = [];
  const failingRegions = new Map<string, number>();
  const coreBase = peaceBase(authored);
  const core = coreOf(coreBase, run.axes);

  for (let attempt = 0; !verdict(v.report).pass && attempt < 5 && run.deadline.has(FULL_VERIFY_MS + 5_000); attempt++) {
    const issues = blocking(v.report);
    const classes = new Set(issues.map(classify));
    const fixes: Fix[] = [];
    if (logicOnly(issues)) {
      if (applied.includes(logicFix) || !logicFix.apply(spec).changes.length) break;
      fixes.push(logicFix);
    } else if (classes.has("nav")) {
      for (const i of issues) if (classify(i) === "nav") {
        const r = regionOf(spec, i);
        if (r) failingRegions.set(r, (failingRegions.get(r) ?? 0) + 1);
      }
      const stubborn = [...failingRegions].filter(([, n]) => n >= 2).map(([r]) => r);
      if (stubborn.length && !applied.some((f) => f.name === `simplify:${stubborn.join(",")}`)) fixes.push(regionFix(stubborn));
      else if (ladder.seeds.length < 3) fixes.push(seedFix(ladder.seeds.length + 1));
    }
    if (classes.has("count") && !logicOnly(issues) && !applied.some((f) => f.name === "counts")) fixes.push(countFix);
    if (classes.has("room")) {
      const places = [...new Set(issues.filter((i) => classify(i) === "room").map((i) => regionOf(spec, i)).filter((x): x is string => !!x))];
      const ease = easeFix(places);
      if (places.length && applied.filter((f) => f.name === ease.name).length < 2 && ease.apply(spec).changes.length) fixes.push(ease);
    }
    if (classes.has("boss")) {
      fixes.push(...bossRound(spec, issues, applied));
      if (!applied.includes(weaponFix) && weaponFix.apply(spec).changes.length) fixes.push(weaponFix);
    }
    if (!fixes.length) break;
    let next = spec;
    for (const f of fixes) {
      const r = f.apply(next);
      const before = coreLost(core, next);
      const gone = coreLost(core, r.spec).find((l) => (l === ABILITIES_GONE || l === PUZZLES_GONE) && !before.includes(l));
      if (gone) {
        ladder.fixes.push(`${f.name}: not applied, structure.core_lost (${gone})`);
        applied.push(f);
        continue;
      }
      next = r.spec;
      ladder.fixes.push(`${f.name}: ${r.changes.join("; ") || "no change"}`);
      if (f.name.startsWith("seed")) ladder.seeds.push(next.meta.seed);
      applied.push(f);
    }
    await run.progress("repair", "running", 88, { note: `Adjusting the game (${fixes.map((f) => f.name.split(":")[0]).join(", ")})` });
    const clean = await cleanStatic(run, next);
    if (clean.removed.length) ladder.fixes.push(`clean: ${clean.removed.join("; ")}`);
    spec = clean.spec;
    v = await playFull(run, spec, ladder, fixes.map((f) => f.name).join("+"));
    spec = v.spec;
    ladder.path = "code";
  }

  const modelWorth = blocking(v.report).some((i) => !["nav", "engine"].includes(classify(i)));
  if (!verdict(v.report).pass && modelWorth && run.deadline.has(FULL_VERIFY_MS + 40_000)) {
    rounds++;
    await run.progress("repair", "running", 90, { note: "Reworking what the playtest found" });
    const next = await repairRound(run, sections, spec, blocking(v.report));
    if (next) {
      try {
        let b = reapply(build(run, next).spec);
        const st = await verifyStatic(run, b);
        b = st.spec;
        for (const f of applied) b = f.apply(b).spec;
        const m = await playFull(run, b, ladder, "model repair");
        if (!coreLost(core, m.spec).includes(PUZZLES_GONE) && (verdict(m.report).pass || blocking(m.report).length <= blocking(v.report).length)) {
          sections = next;
          v = m;
          spec = v.spec;
          ladder.path = "model";
        }
      } catch (err) {
        run.log(`[repair] model rung failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    }
  }

  if (!verdict(v.report).pass) {
    const failingNow = () => [...new Set([...blocking(v.report).map((i) => regionOf(v.spec, i)), ...v.report.playtests.map((p) => p.stuck?.area)])].filter((x): x is string => !!x && v.spec.regions.some((r) => r.id === x));
    const rebuilt = new Set<string>();
    const untried = () => failingNow().filter((id) => !rebuilt.has(id) && !!rebuilt.add(id));
    const stuck = [...new Set(blocking(v.report).map((i) => regionOf(spec, i)).filter((x): x is string => !!x))];
    const stuckHere = [...new Set([...stuck, ...v.report.playtests.map((p) => p.stuck?.area ?? "").filter((a) => spec.regions.some((r) => r.id === a))])];
    const elements = elementsOn(run.host.env);
    const coreRefused: string[] = [];
    let abilityLast: { name: string; spec: GameSpec; changes: string[]; seeds: number } | null = null;
    let storyPlaces: number | null = null;
    const leaking = leakingDoorsToOpen(ladder.leaks ?? new Map(), ladder.played ?? new Set());
    const steps: { fix: Fix; seeds: number; note: string }[] = [
      ...(leaking.length ? [{ fix: openLeakingDoorsFix(leaking), seeds: 2, note: "Opening a door the level lets you walk round" }] : []),
      { fix: elements ? trimFixKeeping(isLibraryBehavior, core) : hasCore(core) ? trimFixKeeping(undefined, core) : trimFix, seeds: 2, note: "Leaving out optional extras" },
      ...(core.puzzles
        ? [0, 1].flatMap(() => [{ fix: puzzleKindFix(untried), seeds: 2, note: "Trying another kind of puzzle" }, { fix: { name: "open_here", apply: (s: GameSpec) => openRegionsFix(failingNow()).apply(s) }, seeds: 2, note: "Opening the locked ways where the test player got stuck" }])
        : stuckHere.length ? [{ fix: openRegionsFix(stuckHere), seeds: 2, note: "Opening the locked ways where the test player got stuck" }] : []),
      { fix: openFix, seeds: 2, note: "Opening locked ways" },
      ...(elements ? [{ fix: plainFix, seeds: 1, note: "Giving enemies their plain behaviour" }] : []),
      ...(logicOnly(blocking(v.report)) ? [] : [{ fix: layoutFix, seeds: 2, note: "Simplifying the levels" }]),
      ...(stuckHere.length ? [{ fix: easeFix(stuckHere), seeds: 2, note: "Making the hard places easier" }, { fix: easeFix(stuckHere), seeds: 2, note: "Making the hard places easier" }] : []),
      { fix: softerFix, seeds: 2, note: "Softening the fights" },
      ...(blocking(v.report).some((i) => classify(i) === "boss") ? [{ fix: summonFix(), seeds: 1, note: "Fewer summons in the fights" }] : []),
      { fix: bareRegionsFix(stuck.length ? stuck : spec.regions.map((r) => r.id), core), seeds: 2, note: "Clearing the stuck spots" },
      { fix: spineFix(false, core), seeds: 3, note: "Keeping the main path only" },
      { fix: spineFix(true, core), seeds: 4, note: "Making a sure path" },
    ];
    let cur = spec;
    let done = false;
    const plain = sections.feel === undefined && run.deadline.has(1) ? plainHandlingFix.apply(spec) : { spec, changes: [] };
    if (plain.changes.length) {
      await run.progress("repair", "running", 92, { note: "Trying the standard handling" });
      const w = await playFull(run, plain.spec, ladder, "handling");
      if (verdict(w.report).pass) {
        v = w;
        done = true;
        ladder.steps.push("handling");
        ladder.fixes.push(`handling: ${plain.changes.join("; ")}`);
        ladder.cut.push(...plain.changes);
        ladder.path = "simplified";
      }
    }
    const idea = ideaSteps(spec, () => run.ready ?? readyVocab(run.host.env, spec.meta.view, false), blocking(v.report));
    for (const step of done ? [] : orderIdeaSteps(bossFirst(steps, blocking(v.report)), idea, blocking(v.report))) {
      if (done) break;
      const final = step.fix.name === "spine" || step.fix.name === "single" || step.fix.name === "no_power";
      if (!final && !run.deadline.has(1)) continue;
      const r = step.fix.apply(cur);
      if (!r.changes.length) {
        if (step.fix.name === "single" && hasCore(core)) coreRefused.push("single: not offered, the game needs more than its final place");
        continue;
      }
      for (const c of brokenPromises(cur, r.spec)) ladder.fixes.push(`promise: ${step.fix.name.split(":")[0]} breaks "${c.text}"`);
      const tidy = tidyAfterCut(cur, r.spec);
      r.spec = tidy.spec;
      r.changes.push(...tidy.changes);
      const whole = keepIdea(r.spec);
      r.spec = whole.spec;
      r.changes.push(...whole.changes);
      const clean = await cleanStatic(run, r.spec);
      const lost = coreLost(core, clean.spec).filter((l) => !(step.fix.name.startsWith("open_leak") && l === LOCKS_GONE));
      if (lost.length) {
        if (lost.length === 1 && lost[0] === ABILITIES_GONE && !abilityLast) abilityLast = { name: step.fix.name, spec: clean.spec, changes: [...r.changes, ...clean.removed], seeds: step.seeds };
        else if (!abilityLast && lost.includes(ABILITIES_GONE) && lost.every((l) => l === ABILITIES_GONE || l === LOCKS_GONE || l === PUZZLES_GONE)) {
          const o = openAbilitiesFix(failingNow(), core).apply(cur);
          const t = tidyAfterCut(cur, o.spec);
          const c = await cleanStatic(run, t.spec);
          const gone = coreLost(core, c.spec);
          if (o.changes.length && gone.length === 1 && gone[0] === ABILITIES_GONE) abilityLast = { name: "open_abilities", spec: c.spec, changes: [...o.changes, ...t.changes, ...c.removed], seeds: 2 };
        }
        coreRefused.push(`${step.fix.name.split(":")[0]}: ${lost.join("; ")}`);
        if (lost.some((l) => STORY_LOSS.test(l))) storyPlaces = clean.spec.regions.length;
        ladder.fixes.push(`${step.fix.name}: not played, structure.core_lost (${lost.join("; ")})`);
        continue;
      }
      cur = clean.spec;
      r.changes.push(...clean.removed);
      ladder.steps.push(step.fix.name.split(":")[0]!);
      ladder.cut.push(...r.changes);
      ladder.fixes.push(`${step.fix.name}: ${r.changes.join("; ")}`);
      ladder.path = step.fix.name.startsWith("spine") || step.fix.name === "single" ? "last_resort" : "simplified";
      await run.progress("repair", "running", 92, { note: step.note });
      for (let k = 0; k < step.seeds; k++) {
        if (run.deadline.elapsed() > run.deadline.totalMs + LADDER_GRACE_MS && k > 0) break;
        const s = k === 0 ? cur : seedFix(10 + k).apply(cur).spec;
        if (k > 0) ladder.seeds.push(s.meta.seed);
        v = await playFull(run, s, ladder, `${step.fix.name.split(":")[0]}${k ? `, seed ${s.meta.seed}` : ""}`);
        if (k === 0 && v.spec.meta.seed !== s.meta.seed) cur = { ...cur, meta: { ...cur.meta, seed: v.spec.meta.seed } };
        if (verdict(v.report).pass || !v.report.playtests.length) {
          done = true;
          break;
        }
      }
      if (run.deadline.elapsed() > run.deadline.totalMs + LADDER_GRACE_MS) break;
    }
    if (!verdict(v.report).pass && abilityLast) {
      const last = abilityLast;
      ladder.steps.push(`${last.name.split(":")[0]}`);
      ladder.cut.push(...last.changes);
      ladder.fixes.push(`${last.name}: played as the last resort, no ability gate left; ${last.changes.join("; ")}`);
      ladder.path = "last_resort";
      for (let k = 0; k < last.seeds; k++) {
        const s = k === 0 ? last.spec : seedFix(10 + k).apply(last.spec).spec;
        if (k > 0) ladder.seeds.push(s.meta.seed);
        v = await playFull(run, s, ladder, `${last.name.split(":")[0]} (no ability gate)${k ? `, seed ${s.meta.seed}` : ""}`);
        if (verdict(v.report).pass || !v.report.playtests.length) break;
      }
      if (verdict(v.report).pass) coreRefused.splice(0, coreRefused.length, ...coreRefused.filter((x) => !x.endsWith(ABILITIES_GONE)));
    }
    spec = v.spec;
    if (!verdict(v.report).pass && coreRefused.length) {
      ladder.path = "failed";
      run.meter.note(`verification: failed keeping the core of the request (${coreRefused.join(" | ")}; ${blocking(v.report).map((i) => i.code).join(", ")})`);
      const left = blocking(v.report);
      const fb = finalBoss(v.spec);
      const bossOnly = left.length > 0 && left.every((i) => classify(i) === "boss");
      const reason = (storyPlaces !== null ? storyFailureReason(core, storyPlaces) : null)
        ?? coreFailureReason(core, coreBase, bossOnly && fb ? (v.spec.bosses.find((b) => b.id === fb)?.name ?? "") : "", whereItFailed(v.spec, left));
      const e = new PipelineError(reason);
      e.detail = {
        spec: v.spec, ladder: { ...ladder, codes: [...ladder.codes] }, code: "structure.core_lost", reason, tried: [...ladder.steps],
        issues: [`structure.core_lost regions: ${coreRefused.join(" | ")}`, ...blocking(v.report).map((i) => `${i.code} ${i.path}: ${i.message}`)],
      };
      throw e;
    }
    if (!verdict(v.report).pass) {
      ladder.path = "failed";
      run.meter.note(`verification: failed after the whole ladder (${blocking(v.report).map((i) => i.code).join(", ")})`);
      const e = new PipelineError("We couldn't make that game playable this time. Please try again, or try a slightly different idea.");
      e.detail = { spec: v.spec, ladder: { ...ladder, codes: [...ladder.codes] }, issues: blocking(v.report).map((i) => `${i.code} ${i.path}: ${i.message}`) };
      throw e;
    }
    if (ladder.cut.length) run.notes.push(`simplified to make it playable: ${ladder.cut.join("; ")}`);
  }
  if (coreLost(core, v.spec).includes(PUZZLES_GONE)) {
    ladder.path = "failed";
    run.meter.note(`verification: failed keeping the core of the request (${PUZZLES_GONE})`);
    const reason = coreFailureReason(core, coreBase);
    const e = new PipelineError(reason);
    e.detail = { spec: v.spec, ladder: { ...ladder, codes: [...ladder.codes] }, code: "structure.core_lost", reason, tried: [...ladder.steps], issues: [`structure.core_lost regions: ${PUZZLES_GONE}`] };
    throw e;
  }
  v = { ...v, spec: await rewordPower(run, authored, v.spec) };
  await run.progress("repair", "done", 93, { note: "Playtested" });
  run.meter.note(`verification: ${ladder.path === "first" ? "passed full verification first time" : `passed after ${ladder.path.replace("_", " ")} repair`} (${ladder.fullRuns} full runs${ladder.seeds.length ? `, seeds ${ladder.seeds.join("/")}` : ""}${ladder.steps.length ? `, ladder ${ladder.steps.join(" > ")}` : ""})`);
  return finishResult(run, v, sections, rounds, degraded, built, ladder, authored);
}

export function sureReserve(leftMs: number, runMs: number): boolean {
  return runMs > 0 && leftMs < 2 * runMs;
}

async function openLadder(run: Run, first: { spec: GameSpec; report: VerifyReport }, sections: Sections, rounds: number, degraded: string[], built: Built, ladder: Ladder, authored: GameSpec): Promise<RepairResult> {
  let v = first;
  let plain = false;
  const sealing = (s: GameSpec, opened = false): { spec: GameSpec; changes: string[] } => {
    const c: GameSpec = JSON.parse(JSON.stringify(s));
    const changes = settleFinale(c, { plain: plain || opened });
    return changes.length ? { spec: parseSpec(c), changes } : { spec: s, changes };
  };
  const played = new Set<string>();
  const hashOf = (s: GameSpec) => specHash(s);
  const seenBefore = (s: GameSpec) => played.has(hashOf(s));
  const take = (s: { spec: GameSpec; changes: string[] }, opened = false): GameSpec => {
    if (opened) plain = true;
    if (s.changes.length) ladder.fixes.push(`finale: ${s.changes.join("; ")}`);
    played.add(hashOf(s.spec));
    return s.spec;
  };
  const sealed = (s: GameSpec, opened = false): GameSpec => take(sealing(s, opened), opened);
  played.add(hashOf(v.spec));
  const grace = budgetOf(run).ladderGraceMs;
  const tried = new Map<string, number>();
  let seeds = 0;
  type Rung = { step: string; spec: GameSpec; changes: string[] };
  let runMs = 0;
  for (let attempt = 0; attempt < budgetOf(run).ladderAttempts && !openVerdict(v.spec, v.report).pass; attempt++) {
    if (run.deadline.elapsed() > run.deadline.totalMs + grace) break;
    if (engineFault(v.report) && seeds >= 1) break;
    if (sureReserve(run.deadline.totalMs + grace - run.deadline.elapsed(), runMs)) {
      run.log(`[repair] open ladder: ${Math.round((run.deadline.totalMs + grace - run.deadline.elapsed()) / 1000)} s left, a full run takes ${Math.round(runMs / 1000)} s; going to the sure path`);
      break;
    }
    const cur = v.spec;
    const report = v.report;
    const rungs: (() => Promise<Rung | null>)[] = [];
    if (blocking(report).some((i) => !i.code.startsWith("playtest.") && i.code !== "checklist.fail" && classify(i) !== "engine")) {
      rungs.push(async () => {
        const st = settleByCode(cur, new Set(blocking(report).map((i) => i.code)));
        return st.changes.length ? { step: "settle", spec: st.spec, changes: st.changes } : null;
      });
      rungs.push(async () => {
        const st = stageStep(cur, report, tried);
        return st.kind === "none" ? null : { step: "stage", spec: st.spec, changes: st.changes };
      });
      rungs.push(async () => {
        let next = cur;
        const changes: string[] = [];
        const w = settleThenDegrade(next, report, (i) => i.code.startsWith("world."));
        if (w.removed.length) (next = w.spec), changes.push(...w.removed);
        const k = codeConsistency(next);
        if (k.changes.length) (next = k.spec), changes.push(...k.changes);
        const c = await cleanStatic(run, next);
        if (c.removed.length) (next = c.spec), changes.push(...c.removed);
        return { step: "clean", spec: next, changes };
      });
      rungs.push(async () => {
        const o = cutOptional(cur, report);
        return o.kind === "none" ? null : { step: "optional", spec: o.spec, changes: o.changes };
      });
      rungs.push(async () => {
        const sp = stripStep(cur, report);
        return sp.kind === "none" ? null : { step: "strip", spec: sp.spec, changes: sp.changes };
      });
      rungs.push(async () => {
        if (!finaleBlocked(cur, report) || tried.has(PLAIN)) return null;
        tried.set(PLAIN, 1);
        const pf = plainFinale(cur);
        return pf.changes.length ? { step: "plain", spec: pf.spec, changes: pf.changes } : null;
      });
    }
    rungs.push(async () => {
      if (!(stuckOnWorld(report) || engineFault(report)) || seeds >= 1) return null;
      const next = seedFix(++seeds).apply(cur).spec;
      ladder.seeds.push(next.meta.seed);
      return { step: "seed", spec: next, changes: [`another world seed (${next.meta.seed})`] };
    });
    rungs.push(async () => {
      if (seeds < 1 || !blocking(report).some((i) => i.code === "open.islands_joined")) return null;
      const r = islandsFix.apply(cur);
      return r.changes.length ? { step: "land", spec: r.spec, changes: r.changes } : null;
    });
    rungs.push(async () => {
      if (seeds < 1) return null;
      const ow = openWayStep(cur, report);
      return ow.kind === "none" ? null : { step: "open", spec: ow.spec, changes: ow.changes };
    });
    for (let k = 0; k < 3; k++) {
      rungs.push(async () => {
        const st = openStep(cur, report, tried);
        return st.kind === "none" ? null : { step: st.kind, spec: st.spec, changes: st.changes };
      });
    }
    let chosen: (Rung & { sealed: { spec: GameSpec; changes: string[] } }) | null = null;
    for (const rung of rungs) {
      const r = await rung();
      if (!r || !r.changes.length) continue;
      const sd = sealing(r.spec, r.step === "open");
      if (seenBefore(sd.spec)) {
        run.log(`[repair] open ladder: ${r.step} leads back to a game already played; next rung`);
        continue;
      }
      chosen = { ...r, sealed: sd };
      break;
    }
    if (!chosen) break;
    const { step, changes } = chosen;
    ladder.steps.push(step);
    if (step !== "seed") ladder.cut.push(...changes);
    ladder.fixes.push(`${step}: ${changes.join("; ")}`);
    ladder.path = "simplified";
    await run.progress("repair", "running", 90, { note: step === "seed" ? "Trying another world" : "Simplifying a mission the playtest could not finish" });
    const t0 = run.deadline.elapsed();
    v = await verifyFull(run, take(chosen.sealed, step === "open"), ladder, step);
    runMs = Math.max(runMs, run.deadline.elapsed() - t0);
  }
  const crashed = engineFault(v.report);
  if (crashed && !(openVerdict(v.spec, v.report).unproven.length && v.report.playtests.some((p) => p.outcome !== "error"))) throw engineStop(run, ladder, v);
  if (!openVerdict(v.spec, v.report).pass && run.deadline.elapsed() <= run.deadline.totalMs + grace) {
    const sp = surePath(v.spec, v.report);
    if (sp.kind !== "none") {
      for (let k = 0; k < 2 && !openVerdict(v.spec, v.report).pass; k++) {
        const s = k === 0 ? sp.spec : seedFix(++seeds).apply(sp.spec).spec;
        if (seenBefore(sealing(s, true).spec)) continue;
        if (k > 0) ladder.seeds.push(s.meta.seed);
        await run.progress("repair", "running", 90, { note: "Keeping the story's start and end" });
        let w = await verifyFull(run, sealed(s, true), ladder, "sure path");
        ladder.steps.push("sure");
        ladder.fixes.push(`sure: ${sp.changes.join("; ")}${k > 0 ? `; world seed ${s.meta.seed}` : ""}`);
        const counts = openVerdict(w.spec, w.report).pass ? { spec: w.spec, changes: [] } : settleCounts(w.spec, w.report);
        if (counts.changes.length && !seenBefore(sealing(counts.spec).spec)) {
          w = await verifyFull(run, sealed(counts.spec), ladder, "sure path counts");
          ladder.fixes.push(`sure: ${counts.changes.join("; ")}`);
          if (openVerdict(w.spec, w.report).pass) ladder.cut.push(...counts.changes);
        }
        if (openVerdict(w.spec, w.report).pass || k === 1) {
          v = w;
          ladder.cut.push(...sp.changes);
          ladder.path = "simplified";
        }
      }
    }
  }
  if (crashed && engineFault(v.report)) throw engineStop(run, ladder, v);
  const fin = v.spec.quests.find((q) => q.mission?.kind === "finale");
  if (!openVerdict(v.spec, v.report).pass && fin && !provenMissions(v.report.playtests).has(fin.id) && !finaleStuckOnWay(v.spec, v.report) && !tried.has(PLAIN) && run.deadline.elapsed() <= run.deadline.totalMs + grace) {
    tried.set(PLAIN, 1);
    const qw = quietWorld(v.spec);
    const pf = plainFinale(qw.spec);
    const changes = [...qw.changes, ...pf.changes];
    if (pf.changes.length && !seenBefore(sealing(pf.spec).spec)) {
      await run.progress("repair", "running", 90, { note: "Making the final mission plain" });
      const w = await verifyFull(run, sealed(pf.spec), ladder, "plain finale");
      ladder.steps.push("plain");
      ladder.fixes.push(`plain: ${changes.join("; ")}`);
      if (openVerdict(w.spec, w.report).pass || openVerdict(w.spec, w.report).unproven.length <= openVerdict(v.spec, v.report).unproven.length) {
        v = w;
        ladder.cut.push(...changes);
        ladder.path = "simplified";
      }
    }
  }
  if (!openVerdict(v.spec, v.report).pass && finaleStuckOnWay(v.spec, v.report) && run.deadline.elapsed() <= run.deadline.totalMs + grace) {
    const fh = finaleHome(v.spec, v.report);
    for (let k = 0; k < 2 && !openVerdict(v.spec, v.report).pass; k++) {
      const s = k === 0 ? fh.spec : seedFix(++seeds).apply(fh.spec).spec;
      if (seenBefore(sealing(s, true).spec)) continue;
      if (k > 0) ladder.seeds.push(s.meta.seed);
      await run.progress("repair", "running", 90, { note: "Bringing the final mission home" });
      const w = await verifyFull(run, sealed(s, true), ladder, "finale home", { finaleFromHome: true });
      ladder.steps.push("home");
      ladder.fixes.push(`home: ${fh.changes.join("; ") || "the finale played from its start at home"}${k > 0 ? `; world seed ${s.meta.seed}` : ""}`);
      if (openVerdict(w.spec, w.report).pass || k === 1) {
        v = w;
        ladder.cut.push(...fh.changes);
        ladder.path = "simplified";
        const restarted = w.report.issues.find((i) => i.code === "playtest.open_finale_home");
        if (restarted) run.notes.push(restarted.message);
      }
    }
  }
  for (let k = 0; k < 3 && !openVerdict(v.spec, v.report).pass && run.deadline.elapsed() <= run.deadline.totalMs + grace; k++) {
    const st = openStep(v.spec, v.report, tried);
    if (st.kind === "none" || !st.changes.length || seenBefore(sealing(st.spec).spec)) break;
    await run.progress("repair", "running", 90, { note: "Simplifying a mission the playtest could not finish" });
    const w = await verifyFull(run, sealed(st.spec), ladder, `last: ${st.kind}`);
    ladder.steps.push(st.kind);
    ladder.fixes.push(`${st.kind}: ${st.changes.join("; ")}`);
    if (!openVerdict(w.spec, w.report).pass && openVerdict(w.spec, w.report).unproven.length > openVerdict(v.spec, v.report).unproven.length) break;
    v = w;
    ladder.cut.push(...st.changes);
    ladder.path = "simplified";
  }
  const ov = openVerdict(v.spec, v.report);
  if (!ov.pass && engineFault(v.report)) throw engineStop(run, ladder, v);
  if (!ov.pass) {
    ladder.path = "failed";
    const why = ov.unproven.length ? `missions not finished by the playtest: ${ov.unproven.join(", ")}` : "blocking errors";
    run.meter.note(`verification: open world failed after the ladder (${why}; ${blocking(v.report).map((i) => i.code).join(", ")})`);
    const reason = openFailureReason(v.spec, v.report, ov.unproven);
    const e = new PipelineError(reason);
    e.detail = {
      spec: v.spec, ladder: { ...ladder, codes: [...ladder.codes] }, code: OPEN_UNPROVEN, reason, tried: [...ladder.steps],
      issues: [...ov.unproven.map((q) => `unproven mission ${q}`), ...blocking(v.report).map((i) => `${i.code} ${i.path}: ${i.message}`)],
    };
    throw e;
  }
  const sideFaults = missionFaults(v.spec, v.report).filter((f) => {
    const k = v.spec.quests.find((q) => q.id === f.quest)?.mission?.kind;
    return k === "side" || k === "activity";
  });
  if (sideFaults.length) {
    const cs = cutFailedSide(v.spec, sideFaults.map((f) => f.quest), provenMissions(v.report.playtests));
    if (cs.changes.length) {
      const st = await verifyStatic(run, cs.spec);
      const report: VerifyReport = { ...st.report, playtests: v.report.playtests, issues: [...st.report.issues, ...carryPlaytestIssues(v.spec, st.spec, v.report.issues)] };
      if (openVerdict(st.spec, report).pass) {
        v = { spec: st.spec, report };
        ladder.steps.push("cut_side");
        ladder.cut.push(...cs.changes);
        ladder.fixes.push(`cut_side: ${cs.changes.join("; ")}`);
      } else run.log(`[repair] failed side content kept: cutting it broke a static check`);
    }
  }
  if (ladder.cut.length) run.notes.push(`changed to make every mission playable: ${ladder.cut.join("; ")}`);
  const settled = await settleConsistency(v, {
    verifyStatic: (sp) => verifyStatic(run, sp),
    rewrite: (sp, lines) => textRepair(run, sp, lines.map((l) => ({ path: l.path, text: l.text, problems: [l.problem] }))),
    canRewrite: () => run.deadline.has(budgetOf(run).reviewFloorMs + 20_000),
    log: (l) => run.log(l),
  });
  if (settled.changes.length) {
    v = { spec: settled.spec, report: settled.report };
    ladder.fixes.push(...settled.changes.map((c) => `consistency: ${c}`));
    run.notes.push(`consistency after the playtests: ${settled.changes.length} changes (${settled.changes.slice(0, 3).join("; ").slice(0, 300)})`);
  }
  const skipped = v.report.issues.find((i) => i.code === "playtest.open_static_only");
  if (skipped) run.notes.push(`checked statically only (not played for lack of time): ${skipped.message.replace(/^Not played for lack of time \(checked statically only\): /, "")}`);
  run.notes.push(`playtested: ${requiredCount(v.spec)} story missions and the finale won by the bot`);
  await run.progress("repair", "done", 93, { note: "Playtested" });
  run.meter.note(`verification: open world ${ladder.path === "first" ? "passed first time" : "passed after mission repairs"} (${ladder.fullRuns} full runs${ladder.steps.length ? `, steps ${ladder.steps.join(" > ")}` : ""})`);
  return finishResult(run, v, sections, rounds, degraded, built, ladder, authored);
}

const requiredCount = (spec: GameSpec) => spec.quests.filter((q) => q.mission?.kind === "story").length;

export function settleCounts(spec: GameSpec, report: VerifyReport): { spec: GameSpec; changes: string[]; settled: Set<Issue> } {
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  const changes: string[] = [];
  const settled = new Set<Issue>();
  const opened: { item: string; region: string; n: number }[] = [];
  for (const i of report.issues) {
    if (i.severity !== "error" || i.fixed) continue;
    const need = /needs (\d+) × ([a-z0-9_]+)/.exec(i.message);
    if (!need) continue;
    const item = need[2]!;
    let m: RegExpMatchArray | null;
    if (i.code === "quest.item_unobtainable" && (m = i.path.match(/^quests\[(\d+)\]\.stages\[(\d+)\]/))) {
      const st = s.quests[Number(m[1])]?.stages[Number(m[2])];
      const have = Number(/guarantees only (\d+)/.exec(i.message)?.[1] ?? NaN);
      if (st && Number.isFinite(have) && have >= 1 && have < st.objective.n) {
        changes.push(`quest ${s.quests[Number(m[1])]!.id}: asked for ${st.objective.n} ${item}, the game gives ${have}; lowered`);
        st.objective.n = have;
        settled.add(i);
      }
    } else if (i.code === "world.count_short") {
      const gated = [...s.regions.flatMap((r, ri) => r.connections.map((c, ci) => ({ on: c as { gate?: Gate }, region: r.id, path: `regions[${ri}].connections[${ci}].gate`, what: `the way from ${r.id} to ${c.to}` }))),
        ...s.objects.map((o, oi) => ({ on: o as { gate?: Gate }, region: o.region, path: `objects[${oi}].gate`, what: `object ${o.id}` }))];
      const exact = gated.find((g) => i.path.startsWith(`${g.path}.`) || i.path === g.path);
      if (exact?.on.gate) opened.push({ item, region: exact.region, n: exact.on.gate.n });
      if (exact && opened.some((x) => x.item === item && x.region === exact.region)) settled.add(i);
      for (const g of gated) {
        if (!g.on.gate || g.on.gate.ref !== item || (g.on.gate.kind !== "items" && g.on.gate.kind !== "key")) continue;
        if (exact && g !== exact && !opened.some((x) => x.item === item && x.region === g.region && x.n === g.on.gate!.n)) continue;
        if (!i.path.startsWith("quests[")) settled.add(i);
        delete g.on.gate;
        changes.push(`${g.what} no longer asks for ${item} (it cannot be held yet at that point)`);
      }
    }
  }
  return changes.length ? { spec: parseSpec(s), changes, settled } : { spec, changes, settled };
}

export function settleThenDegrade(spec: GameSpec, report: VerifyReport, only: (i: Issue) => boolean = () => true): { spec: GameSpec; removed: string[] } {
  const n = settleCounts(spec, report);
  const d = degrade(n.spec, { ...report, issues: report.issues.filter((i) => !n.settled.has(i) && only(i)) });
  return { spec: d.spec, removed: [...n.changes, ...d.removed] };
}

export const LADDER_GRACE_MS = REGIONAL_BUDGET.ladderGraceMs;

async function cleanStatic(run: Run, spec: GameSpec): Promise<{ spec: GameSpec; removed: string[] }> {
  let v = await verifyStatic(run, spec);
  const removed: string[] = [];
  for (let pass = 0; pass < 3 && blockingErrors(v.report).some((i) => i.code !== "checklist.fail"); pass++) {
    const d = settleThenDegrade(v.spec, v.report);
    if (!d.removed.length) break;
    removed.push(...d.removed);
    v = await verifyStatic(run, d.spec);
  }
  if (removed.length) {
    const kept = keepAbilities(spec, v.spec);
    if (kept.changes.length) (removed.push(...kept.changes), (v = await verifyStatic(run, kept.spec)));
    const idea = keepIdea(v.spec);
    if (idea.spec !== v.spec) (removed.push(...idea.changes), (v = await verifyStatic(run, idea.spec)));
  }
  return { spec: v.spec, removed };
}

export function finaleSealHeld(s: GameSpec, from: string, to: string): Gate | undefined {
  if (!s.open) return undefined;
  const region = finaleRegion(s);
  if (!region || to !== region || s.regions.find((r) => r.id === from)?.layout !== "top_open") return undefined;
  const finale = s.quests.find((q) => q.mission?.kind === "finale");
  const pre = (finale?.mission?.requires ?? []).filter((g) => g.kind === "quest" && s.quests.some((q) => q.id === g.ref)).map((g) => g.ref);
  return pre.length ? { kind: "quest", ref: pre[pre.length - 1]!, n: 1 } : undefined;
}

const softerFix: Fix = {
  name: "softer",
  apply(spec) {
    const a = bossFix().apply(spec);
    const b = countFix.apply(a.spec);
    const c = spec.bosses.length ? weaponFix.apply(b.spec) : { spec: b.spec, changes: [] };
    return { spec: c.spec, changes: [...a.changes, ...b.changes, ...c.changes] };
  },
};

export const SOURCE_CODES: ReadonlySet<string> = new Set(["open.source_loop", "open.stage_invalid", "quest.item_unobtainable", "quest.stage_unreachable", "item.unobtainable", "progress.region_unreachable", "progress.gate_unsatisfiable", "win.unreachable"]);

export const TOLD = /^The (ending "|islands were joined)/;

export function specHash(s: GameSpec): string {
  const t = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0;
  return `${h.toString(16)}:${t.length}`;
}

export const sourceFix: Fix = {
  name: "sources",
  apply(spec) {
    if (!spec.open) return { spec, changes: [] };
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const changes: string[] = [];
    settleSources(s, (m) => changes.push(m));
    return changes.length ? { spec: parseSpec(s), changes } : { spec, changes };
  },
};

function staticCodeFix(spec: GameSpec, errors: Issue[]): { spec: GameSpec; changes: string[]; fix: Fix } | null {
  if (errors.some((i) => i.code === "player.cannot_damage")) {
    const r = weaponFix.apply(spec);
    if (r.changes.length) return { ...r, fix: weaponFix };
  }
  if (errors.some((i) => i.code === "choice.decides_nothing")) {
    const r = decidingFix.apply(spec);
    if (r.changes.length) return { ...r, fix: decidingFix };
  }
  if (spec.open && errors.some((i) => SOURCE_CODES.has(i.code))) {
    const r = sourceFix.apply(spec);
    if (r.changes.length) return { ...r, fix: sourceFix };
  }
  if (errors.some((i) => i.code === "open.finale_open" || i.code === "open.key_opens_nothing")) {
    const r = gateFix.apply(spec);
    if (r.changes.length) return { ...r, fix: gateFix };
  }
  if (errors.some((i) => i.code === "quest.activate_invalid")) {
    const r = pylonFix.apply(spec);
    if (r.changes.length) return { ...r, fix: pylonFix };
  }
  if (errors.some((i) => i.code === "open.win_not_finale")) {
    const r = winFix.apply(spec);
    if (r.changes.length) return { ...r, fix: winFix };
  }
  const settled = settleByCode(spec, new Set(errors.map((i) => i.code)));
  if (settled.changes.length) {
    const fixes = settled.fixes;
    return { spec: settled.spec, changes: settled.changes, fix: { name: fixes.map((f) => f.name).join("+"), apply: (sp) => fixes.reduce((acc, f) => { const r = f.apply(acc.spec); return { spec: r.spec, changes: [...acc.changes, ...r.changes] }; }, { spec: sp, changes: [] as string[] }) } };
  }
  const choices = errors.filter((i) => i.code === "quest.choice_flag_unset").map((i) => i.path);
  if (choices.length) {
    const f = choiceFix(choices);
    const r = f.apply(spec);
    if (r.changes.length) return { ...r, fix: f };
  }
  return null;
}

export const decidingFix: Fix = {
  name: "deciding",
  apply(spec) {
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const changes = decideChoices(s);
    return { spec: changes.length ? parseSpec(s) : spec, changes };
  },
};

export const winFix: Fix = {
  name: "win",
  apply(spec) {
    const finale = spec.open ? spec.quests.find((q) => q.mission?.kind === "finale") : undefined;
    if (!finale || !winDisagrees(spec, finale)) return { spec, changes: [] };
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const was = `${s.win.kind}${s.win.ref ? ` ${s.win.ref}` : ""}`;
    s.win = { ...s.win, kind: "quest", ref: finale.id, n: 0 };
    return { spec: s, changes: [`win: ${was} became finishing the finale ${finale.id}`] };
  },
};

export const pylonFix: Fix = {
  name: "pylons",
  apply(spec) {
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const changes: string[] = [];
    lightPylons(s, (m) => changes.push(m));
    return changes.length ? { spec: s, changes } : { spec, changes };
  },
};

export const gateFix: Fix = {
  name: "gates",
  apply(spec) {
    if (!spec.open) return { spec, changes: [] };
    const s: GameSpec = JSON.parse(JSON.stringify(spec));
    const changes: string[] = [];
    sealFinale(s, (m) => changes.push(m), { prove: true });
    return changes.length ? { spec: s, changes } : { spec, changes };
  },
};

function settleFix(name: string, settle: (s: GameSpec, fix: (m: string) => void) => void): Fix {
  return {
    name,
    apply(spec) {
      if (!spec.open) return { spec, changes: [] };
      const s: GameSpec = JSON.parse(JSON.stringify(spec));
      const changes: string[] = [];
      settle(s, (m) => changes.push(m));
      return changes.length ? { spec: parseSpec(s), changes } : { spec, changes };
    },
  };
}

export const endingFix: Fix = settleFix("endings", (s, fix) => {
  settleEndingChoices(s as unknown as Parameters<typeof settleEndingChoices>[0], fix);
  for (const m of dropUnreachableEndings(s)) fix(m);
  settleChoiceEffects(s, fix);
});
export const endingOrderFix: Fix = settleFix("ending-order", (s, fix) => void settleForcedEndings(s, fix));
export const companionFix: Fix = settleFix("companions", settleCompanionTiming);
export const factionFix: Fix = settleFix("factions", (s, fix) => settleFactionMembers(s, fix, false));
export const wavesFix: Fix = settleFix("waves", settleDistrictWaves);
export const keySourceFix: Fix = settleFix("keys", settleKeySources);
export const jobRefFix: Fix = settleFix("jobs", resolveJobRefs);
export const islandsFix: Fix = settleFix("islands", (s, fix) => {
  if (s.open?.layout !== "islands") return;
  s.open.layout = "land";
  fix("The islands were joined into one stretch of land: the world could not be built with every district on its own island.");
});

export const raceWordsFix: Fix = { name: "race-words", apply: (spec) => raceWords(spec) };

export const toolTierFix: Fix = { name: "tool-tiers", apply: (spec) => toolTiers(spec) };

export const runsDryFix: Fix = settleFix("runs-dry", settleRunsDry);

export const sealedTeleportFix: Fix = settleFix("sealed-teleport", settleSealedTeleports);

const SETTLE_FIXES: [string, Fix][] = [
  ["open.ending_unreachable", endingFix],
  ["open.ending_overridden", endingOrderFix],
  ["open.companion_early", companionFix],
  ["open.faction_shared_member", factionFix],
  ["open.law_foe", factionFix],
  ["open.district_waves", wavesFix],
  ["open.key_early", keySourceFix],
  ["city.job_unnamed", jobRefFix],
  ["open.race_not_raced", raceWordsFix],
  ["open.source_runs_dry", runsDryFix],
  ["open.teleport_into_seal", sealedTeleportFix],
  ["open.tool_tier_skipped", toolTierFix],
];

export function settleByCode(spec: GameSpec, codes: Set<string>): { spec: GameSpec; changes: string[]; fixes: Fix[] } {
  let cur = spec;
  const changes: string[] = [];
  const fixes: Fix[] = [];
  for (const [code, f] of SETTLE_FIXES) {
    if (!codes.has(code)) continue;
    const r = f.apply(cur);
    if (!r.changes.length) continue;
    cur = r.spec;
    changes.push(...r.changes);
    fixes.push(f);
  }
  return { spec: cur, changes, fixes };
}

export function choiceFix(paths: string[]): Fix {
  return {
    name: "choices",
    apply(spec) {
      const s: GameSpec = JSON.parse(JSON.stringify(spec));
      const changes: string[] = [];
      for (const p of paths) {
        const m = /^quests\[(\d+)\]\.stages\[(\d+)\]/.exec(p);
        const q = m ? s.quests[Number(m[1])] : undefined;
        const st = q?.stages[Number(m![2])];
        if (!q || !st || st.objective.type !== "choice") continue;
        if ((s.win.kind === "quest" ? s.win.ref === q.id : q.main) && Number(m![2]) === q.stages.length - 1) continue;
        const npc = q.mission?.giver || q.stages.map((x) => x.objective).find((o) => (o.type === "talk" || o.type === "escort") && s.npcs.some((n) => n.id === o.ref))?.ref || "";
        if (!npc) continue;
        st.objective = { type: "talk", ref: npc, to: "", n: 1 };
        changes.push(`quest ${q.id}: a choice nothing offers became a talk with ${npc}`);
      }
      return { spec: parseSpec(s), changes };
    },
  };
}

function finishResult(run: Run, v: { spec: GameSpec; report: VerifyReport }, sections: Sections, rounds: number, degraded: string[], built: Built, ladder: Ladder, authored: GameSpec): RepairResult {
  const report = v.report;
  for (const c of dedupeShops(v.spec)) ladder.fixes.push(`tidy: ${c}`);
  const fresh = refreshText(v.spec, authored, { restructured: ladder.steps.includes("spine") || ladder.steps.includes("single") || restructured(authored, v.spec) || !!endingCut(authored, v.spec) });
  const staleLines = fresh.rewrites.filter((r) => /: dropped |^text\.intro: /.test(r)).length;
  if (fresh.gone.length) run.notes.push(`text: ${fresh.gone.length} names of removed things (${fresh.gone.slice(0, 6).join(", ")}); ${staleLines} lines naming them rewritten`);
  if (fresh.unkept.length) run.notes.push(`text: ${fresh.unkept.length} things the player cannot get any more (${fresh.unkept.slice(0, 6).join(", ")}) are no longer promised`);
  const changes = creatorChanges(authored, v.spec, { renamed: built.names });
  const spent = built.repairs.filter((r) => r.startsWith(SPENT_LINE)).length;
  if (spent) run.notes.push(`compile: ${spent} ${spent > 1 ? "greetings no longer carry" : "greeting no longer carries"} an advance_quest the engine ignored (talking already passes that stage)`);
  for (const raw of [...built.repairs, ...ladder.fixes.map((f) => f.replace(/^(static|peace): /, ""))]) {
    const line = retitled(raw, authored, v.spec);
    if (!(CREATOR_LINES.some((p) => line.startsWith(p)) || line === GUARD_LINE) || changes.includes(line)) continue;
    if (line.startsWith(STORY_DOOR_LINE) && !v.spec.objects.some((o) => o.gate && line === `${STORY_DOOR_LINE}: ${o.name || o.id}.`)) continue;
    if (line.startsWith(COUNT_LINE) && !countLineHolds(line, v.spec)) continue;
    changes.push(line);
  }
  for (const line of loopLines(run.prompt, authored, v.spec)) if (!changes.includes(line)) changes.push(line);
  for (const line of [...ladder.cut, ...degraded]) if (TOLD.test(line) && !changes.includes(line)) changes.push(line);
  for (const line of balanceLines(v.spec, report.balance)) if (!changes.includes(line)) changes.push(line);
  const pace = paceShort(v.spec, report.playtests, report.human?.minutes);
  if (pace) (report.issues.push(pace.issue), changes.push(pace.line));
  changes.push(...uncheckedLines(v.spec), ...factsLine(v.spec), ...makingLine(v.spec), ...readingLine(v.spec), ...animalsLine(v.spec, !!run.axes.features?.includes("animals")), ...verbLines(run.prompt, v.spec));
  if (changes.length) run.notes.push(...changes.map((c) => `changed: ${c}`));
  for (const r of fresh.rewrites) report.issues.push({ code: "text.rewrite", severity: "info", path: "", message: r, fixed: true });
  report.issues.push(...notReported(fresh.left, report.issues));
  const core = coreFailures(v.spec);
  if (core.length) {
    ladder.path = "failed";
    run.meter.note(`verification: a core promise is broken (${core.map((c) => c.id).join(", ")})`);
    const e = new PipelineError(coreFailureMessage(core));
    e.detail = { spec: v.spec, ladder: { ...ladder, codes: [...ladder.codes] }, issues: core.map((c) => `checklist.fail ${c.id}: ${c.text}`) };
    throw e;
  }
  if (report.playtests.some((p) => p.outcome === "won")) for (const i of report.issues) if (i.severity === "error" && i.code === "inject.quest_stage") i.severity = "warn";
  report.ok = v.spec.open ? openVerdict(v.spec, report).pass : verdict(report).pass;
  for (const r of built.repairs) report.issues.push({ code: "compile.repair", severity: "info", path: "", message: r, fixed: true });
  for (const r of degraded) report.issues.push({ code: "degraded", severity: "warn", path: "", message: r, fixed: true });
  for (const f of ladder.fixes) report.issues.push({ code: "repair.code", severity: "info", path: "", message: f, fixed: true });
  if (built.renamed) report.issues.push({ code: "names.protected", severity: "info", path: "", message: `${built.renamed} protected names renamed`, fixed: true });
  void run;
  return { spec: v.spec, report, sections, rounds, degraded, compileRepairs: built.repairs, ladder: { ...ladder, codes: [...ladder.codes].sort() }, changes };
}

async function repairRound(run: Run, sections: Sections, spec: GameSpec, allErrors: Issue[]): Promise<Sections | null> {
  const open = openRepair(run, sections, spec, allErrors.slice(0, 20));
  const errors = open.rest;
  const byStage = new Map<Stage, { keys: Set<string>; issues: Issue[] }>();
  for (const e of errors.slice(0, 20)) {
    for (const t of targetsFor(e, spec)) {
      const g = byStage.get(t.stage) ?? { keys: new Set(), issues: [] };
      g.keys.add(t.key);
      if (!g.issues.includes(e)) g.issues.push(e);
      byStage.set(t.stage, g);
    }
  }
  if (!byStage.size && !open.any) return null;
  const briefJson = JSON.stringify(sections.brief);
  const dg = digest(spec);
  const next: Sections = { ...sections };
  let replies = 0;
  const timeout = run.deadline.callTimeout(budgetOf(run).repairMs);
  const jobs: { stage: Stage; keys: string[]; issues: Issue[] }[] = [];
  for (const [stage, g] of byStage) {
    if (stage !== "skeleton") {
      jobs.push({ stage, keys: [...g.keys], issues: g.issues });
      continue;
    }
    const groups: string[][] = [...Object.values(SKELETON_PARTS).map((p) => [...p] as string[]), ["rules"]];
    for (const grp of groups) {
      const keys = grp.filter((k) => g.keys.has(k));
      if (keys.length) jobs.push({ stage, keys, issues: g.issues.filter((i) => targetsFor(i, spec).some((t) => t.stage === "skeleton" && keys.includes(t.key))) });
    }
  }
  await Promise.all(
    jobs.map(async ({ stage, keys: wanted, issues: jobIssues }) => {
      const g = { issues: jobIssues };
      const full = STAGE_SCHEMA[stage](run, livingIds(spec));
      const keys = stage === "tables" ? Object.keys(full.properties ?? {}) : wanted;
      const schema = pick(full, keys);
      const current = (sections[stage] ?? {}) as Record<string, unknown>;
      const cur = Object.fromEntries(keys.map((k) => [k, current[k] ?? (schema.properties![k]!.type === "array" ? [] : {})]));
      const issues = g.issues.map((i) => `- [${i.code}: ${CODES[i.code as IssueCode]?.desc ?? ""}] at ${i.path}: ${i.message}${i.hint ? ` Fix: ${i.hint}` : ""}`).join("\n");
      try {
        const out = await timed(run, `repair_${stage}`, () =>
          run.models.json<Record<string, unknown>>({
            role: "mid", label: `repair_${stage}`, system: repairSystem(run.axes.view, !!run.open), user: repairUser(briefJson, JSON.stringify(cur), issues, dg),
            schema, schemaName: `repair_${stage}`, effort: "low", maxTokens: 24000, timeoutMs: timeout,
          }),
        );
        replies++;
        (next as unknown as Record<string, unknown>)[stage] = mergeSection((next as unknown as Record<string, Record<string, unknown>>)[stage] ?? current, out);
      } catch (err) {
        run.log(`[repair_${stage}] failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    }).concat(open.run(next)),
  );
  return replies ? next : null;
}

const keyOf = (x: unknown): string | undefined => {
  if (!x || typeof x !== "object") return undefined;
  const r = x as Record<string, unknown>;
  for (const k of ["id", "boss", "region"]) if (typeof r[k] === "string" && r[k]) return `${k}:${r[k]}`;
  return undefined;
};

export function mergeSection(current: Record<string, unknown>, out: Record<string, unknown>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...current };
  for (const [k, v] of Object.entries(out)) {
    const cur = current[k];
    if (Array.isArray(v) && Array.isArray(cur) && cur.length && cur.every((x) => keyOf(x)) && v.every((x) => keyOf(x))) {
      const byKey = new Map(v.map((x) => [keyOf(x)!, x]));
      const arr = cur.map((x) => byKey.get(keyOf(x)!) ?? x);
      for (const x of v) if (!cur.some((c) => keyOf(c) === keyOf(x))) arr.push(x);
      merged[k] = arr;
    } else merged[k] = v;
  }
  return merged;
}

export function degrade(spec: GameSpec, report: VerifyReport): { spec: GameSpec; removed: string[] } {
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  const removed: string[] = [];
  const dropQuests = new Set<string>();
  const dropRules = new Set<string>();
  const faultyObjects = new Map<string, Issue[]>();
  const faultyStages = new Map<string, Set<GameSpec["quests"][number]["stages"][number]>>();
  const wholeQuests = new Set<string>();
  const faultyParts = new Map<string, { conds: Set<unknown>; acts: Set<unknown>; whole: boolean }>();
  const optional = optionalCuts(s, report);
  const deadEnds = blockingErrors(report).filter((i) => /^(win\.unreachable|quest\.stage_unreachable|progress\.softlock)/.test(i.code));
  if (deadEnds.length) {
    const said = deadEnds.map((i) => `${i.message} ${i.hint ?? ""}`).join(" ");
    const named = (ref: string) => new RegExp(`(^|[^a-z0-9_])${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9_]|$)`).test(said);
    const keyGates = [...s.regions.flatMap((r) => r.connections), ...s.objects].map((x) => x.gate).filter((g) => g?.kind === "key");
    const anyNamed = keyGates.some((g) => named(g!.ref));
    const short = (ref: string) => keyGates.filter((g) => g!.ref === ref).length > staticSupply(s, ref).finite;
    let n = 0;
    for (const g of keyGates) {
      if (anyNamed ? named(g!.ref) : short(g!.ref)) (g!.kind = "items"), (g!.n = 1), n++;
    }
    if (n) removed.push(`${n} key gates no longer consume their key`);
  }
  for (const i of blockingErrors(report)) {
    let m: RegExpMatchArray | null;
    if ((m = i.path.match(/^quests\[(\d+)\]/))) {
      const q = s.quests[Number(m[1])];
      if (q && !q.main && s.win.ref !== q.id) {
        dropQuests.add(q.id);
        const st = q.stages[Number(/^quests\[\d+\]\.stages\[(\d+)\]/.exec(i.path)?.[1] ?? -1)];
        if (st) faultyStages.set(q.id, (faultyStages.get(q.id) ?? new Set()).add(st));
        else wholeQuests.add(q.id);
      }
    } else if ((m = i.path.match(/^rules\[(\d+)\]/))) {
      const r = s.rules[Number(m[1])];
      if (r) {
        dropRules.add(r.id);
        const part = faultyParts.get(r.id) ?? { conds: new Set<unknown>(), acts: new Set<unknown>(), whole: false };
        const at = /^rules\[\d+\]\.(if|do)\[(\d+)\]/.exec(i.path);
        const el = at ? r[at[1] as "if" | "do"][Number(at[2])] : undefined;
        if (el) (at![1] === "if" ? part.conds : part.acts).add(el);
        else part.whole = true;
        faultyParts.set(r.id, part);
      }
    } else if (/^behaviors|^enemies\[\d+\]\.behavior/.test(i.path) || i.code.startsWith("behavior")) {
      if (s.behaviors.length) {
        s.behaviors = [];
        for (const e of s.enemies) e.behavior = "";
        removed.push("custom behaviours removed");
      }
    } else if ((m = i.path.match(/^regions\[(\d+)\]\.connections\[(\d+)\]\.gate/))) {
      const c = s.regions[Number(m[1])]?.connections[Number(m[2])];
      const seal = c?.gate ? finaleSealHeld(s, s.regions[Number(m[1])]!.id, c.to) : undefined;
      if (c?.gate && seal) {
        if (c.gate.kind !== seal.kind || c.gate.ref !== seal.ref) {
          removed.push(`the way from ${s.regions[Number(m[1])]!.id} into ${c.to}, where the story ends, asked for ${c.gate.kind} ${c.gate.ref}, which can never be had; it opens once ${seal.ref} is done`);
          c.gate = { ...seal };
        }
      } else if (c?.gate) (delete c.gate, removed.push(`gate on ${s.regions[Number(m[1])]!.id} -> ${c.to} removed`));
    } else if ((m = i.path.match(/^objects\[(\d+)\]/))) {
      const o = s.objects[Number(m[1])];
      if (o) faultyObjects.set(o.id, [...(faultyObjects.get(o.id) ?? []), i]);
    } else if (i.code === "softlock" || i.code.startsWith("playtest")) {
      if (s.behaviors.length) (s.behaviors = [], s.enemies.forEach((e) => (e.behavior = "")), removed.push("custom behaviours removed after a softlock"));
    }
  }
  for (const id of [...dropQuests]) {
    const q = s.quests.find((x) => x.id === id)!;
    const bad = faultyStages.get(id);
    if (wholeQuests.has(id) || !bad || bad.size >= q.stages.length || !questNeeded(s, q)) continue;
    for (const st of bad) {
      const k = q.stages.indexOf(st);
      const to = q.stages[k === 0 ? 1 : k - 1]!;
      to.then = k === 0 ? [...st.then, ...to.then] : [...to.then, ...st.then];
      q.stages.splice(k, 1);
      stageRemoved(s.rules, q.id, k, "before");
      removed.push(`quest ${id}: the step "${st.text}" removed; the quest stays, the story needs what it gives`);
    }
    dropQuests.delete(id);
  }
  for (const id of [...dropRules]) {
    const rule = s.rules.find((x) => x.id === id)!;
    const part = faultyParts.get(id)!;
    if (part.whole || !ruleNeeded(s, { ...rule, do: rule.do.filter((a) => !part.acts.has(a)) })) continue;
    rule.if = rule.if.filter((c) => !part.conds.has(c));
    rule.do = rule.do.filter((a) => !part.acts.has(a));
    removed.push(`rule ${id}: ${part.conds.size} conditions and ${part.acts.size} actions removed; the rule stays, the story needs what it does`);
    dropRules.delete(id);
  }
  if (dropQuests.size) (s.quests = s.quests.filter((q) => !dropQuests.has(q.id)), removed.push(`side quests removed: ${[...dropQuests].join(", ")}`));
  if (dropRules.size) (s.rules = s.rules.filter((r) => !dropRules.has(r.id)), removed.push(`rules removed: ${[...dropRules].join(", ")}`));
  const gone: string[] = [];
  for (const [id, issues] of faultyObjects) {
    const why = neededFor(s, id);
    if (why) {
      const o = s.objects.find((x) => x.id === id)!;
      for (const i of issues) {
        const said = loosenObject(o, i);
        if (said) removed.push(`${said}; it stays, ${why} needs it`);
      }
      continue;
    }
    s.objects = s.objects.filter((o) => o.id !== id);
    gone.push(id);
  }
  if (gone.length) removed.push(`objects removed: ${gone.join(", ")}`);
  removed.push(...optional.apply());
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), removed };
}

export const STORED_SETTLES: readonly { code: string; fix: Fix; line: string }[] = [
  { code: "open.ending_unreachable", fix: endingFix, line: "The choice that decides the ending is now a step of a story mission, so every ending can be reached." },
  { code: "open.ending_overridden", fix: endingOrderFix, line: "The choice you make in the story now decides which ending you see." },
  { code: "open.companion_early", fix: companionFix, line: "A companion now joins after the mission in which you meet them." },
  { code: "open.faction_shared_member", fix: factionFix, line: "Fighters that two groups shared now belong to one group only." },
  { code: "open.law_foe", fix: factionFix, line: "Fighters a mission asks you to beat no longer belong to the law, so beating them is no crime." },
  { code: "open.district_waves", fix: wavesFix, line: "Walking into a building no longer starts waves of enemies." },
  { code: "open.key_early", fix: keySourceFix, line: "A key the story hands out can no longer be found before the mission that gives it." },
  { code: "city.job_unnamed", fix: jobRefFix, line: "A step that asked for jobs now names which job." },
  { code: "open.race_not_raced", fix: raceWordsFix, line: "A step that said to race, in a mission with no race, now says what it really asks." },
  { code: "open.source_runs_dry", fix: runsDryFix, line: "What the first steps are made of can now always be gathered by hand, so you cannot run out of it." },
  { code: "open.teleport_into_seal", fix: sealedTeleportFix, line: "The way into a place the story takes you to now opens with that mission, so you cannot be shut in." },
];

export const KNOWN_IN_STORED: ReadonlySet<string> = new Set(STORED_SETTLES.map((x) => x.code));

export const STORED_FIXES: readonly Fix[] = [gateFix, winFix, pylonFix, endingFix, endingOrderFix, companionFix, factionFix, wavesFix, keySourceFix, jobRefFix, raceWordsFix, runsDryFix, sealedTeleportFix, toolTierFix, sourceFix];

export const fateFix: Fix = { name: "fate", apply: mendFinalFate };

export const bossChoiceFix: Fix = {
  name: "boss-choice",
  apply(spec) {
    if (spec.open) return { spec, changes: [] };
    const s: GameSpec = structuredClone(spec);
    const joined: string[] = [];
    joinChoiceFlags(s, (m) => joined.push(m));
    settleBossChoice(s, () => {});
    const shown = (x: GameSpec) => choiceNodes(x).offered;
    const had = new Set(shown(spec));
    const opened = shown(s).filter((n) => !had.has(n));
    return opened.length ? { spec: parseSpec(s), changes: [...joined, ...opened.map((n) => `the choice in ${n} is offered once its boss is defeated`)] } : { spec, changes: [] };
  },
};

export const choiceAfterWinFix: Fix = {
  name: "choice-after-win",
  apply(spec) {
    const s: GameSpec = structuredClone(spec);
    const had = choiceNodes(spec).offered.length;
    const changes: string[] = [];
    settleChoiceAfterWin(s, (m) => changes.push(m));
    return choiceNodes(s).offered.length > had ? { spec: parseSpec(s), changes } : { spec, changes: [] };
  },
};

export const CHOICE_NOT_SHOWN = "has_choice";

export const REGIONAL_STORED_SETTLES: readonly { finding: string; fix: Fix }[] = [
  { finding: CHOICE_NOT_SHOWN, fix: bossChoiceFix },
  { finding: CHOICE_NOT_SHOWN, fix: choiceAfterWinFix },
  { finding: "choice.option_no_end", fix: fateFix },
];

export function settleStoredRegional(spec: GameSpec, report: VerifyReport): { spec: GameSpec; changes: string[]; codes: string[] } {
  if (spec.open) return { spec, changes: [], codes: [] };
  const found = new Set<string>(blocking(report).map((i) => i.code));
  if (spec.brief.checklist.some((c, i) => c.check === CHOICE_NOT_SHOWN && report.checklist[i]?.pass === false)) found.add(CHOICE_NOT_SHOWN);
  let cur = spec;
  const changes: string[] = [];
  const codes = new Set<string>();
  for (const { finding, fix } of REGIONAL_STORED_SETTLES) {
    if (!found.has(finding)) continue;
    const r = fix.apply(cur);
    cur = r.spec;
    changes.push(...r.changes);
    if (r.changes.length) codes.add(finding);
  }
  return { spec: cur, changes, codes: [...codes] };
}

