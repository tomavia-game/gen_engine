/**
 * Stages 5-6: compile, verify, repair.
 *
 * 1. compile() the sections (code repairs) and rename protected names.
 * 2. verify (real @gen/verify, or the static fallback); verify applies its own code fixes.
 * 3. On errors, ask the mid model for replacements of only the affected
 *    authoring sections, with the issue list. At most two rounds, each only
 *    if the deadline allows.
 * 4. If errors remain, degrade: remove the offending optional content (side
 *    quests, rules, custom behaviours, unopenable gates) rather than fail.
 */
import type { GameSpec, Issue, VerifyOptions, VerifyReport } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { PipelineError } from "../errors";
import { blocking, bossFix, classify, countFix, lastResortFix, regionFix, regionOf, seedFix, verdict, type Fix } from "./fixes";
import { CODES, type IssueCode } from "@gen/verify";
import { SKELETON_PARTS, encountersSchema, narrativeSchema, skeletonSchema, tablesSchema } from "../authoring/schemas";
import { compile } from "../compile/compile";
import { pruneDangling } from "../compile/prune";
import { pick, type JsonSchema } from "../schema/builder";
import { renameProtected } from "../protected";
import { applyTextFixes } from "../text/keys";
import { enforcePlainText } from "../text/templates";
import { repairSystem, repairUser } from "../prompts/stages";
import { parseSpec } from "@gen/spec";
import { digest, timed, type Run, type Sections } from "./context";
import { openRepair } from "./open-repair";

type Stage = "skeleton" | "narrative" | "encounters" | "tables";
type Target = { stage: Stage; key: string };

export interface Built {
  spec: GameSpec;
  repairs: string[];
  renamed: number;
}

/**
 * Compile the sections, apply the stored text rewrites, rewrite from templates
 * whatever text still fails the plain-text checks (unless measuring, or
 * enforce is false), and rename protected names.
 */
export function build(run: Pick<Run, "seed" | "axes"> & Partial<Pick<Run, "textMode">>, s: Sections, opts: { enforce?: boolean } = {}): Built {
  const { spec, repairs } = compile({ seed: run.seed, axes: run.axes, brief: s.brief, skeleton: s.skeleton, narrative: s.narrative, encounters: s.encounters, tables: s.tables, open: s.open });
  applyTextFixes(spec, s.textFixes);
  const textRewrites = (opts.enforce ?? run.textMode !== "measure") ? enforcePlainText(spec).rewrites : [];
  const r = renameProtected(parseSpec(spec));
  return { spec: r.spec, repairs: [...repairs, ...textRewrites.map((t) => `text template: ${t}`)], renamed: r.renamed.length };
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

/** Sections a spec path lives in. */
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

/** Sections an issue code usually needs changed, beyond the one its path points at. */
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

/**
 * Which authoring sections an issue lives in: its path, its code, and every
 * spec path its message cites (verify's causal chains, e.g. a win blocked by
 * a dialogue node that is never reached, name the real culprit).
 */
export function targetsFor(issue: Issue, spec: GameSpec): Target[] {
  const out: Target[] = [...targetsForPath(issue.path, spec)];
  for (const [re, ts] of CODE_TARGETS) if (re.test(issue.code)) out.push(...ts);
  for (const m of issue.message.matchAll(/\b((?:dialogues|quests|rules|regions|objects|npcs|items|bosses|enemies)\[\d+\][\w.\[\]]*)/g)) out.push(...targetsForPath(m[1]!, spec));
  if (issue.code.startsWith("softlock") || issue.code.startsWith("world.")) out.push({ stage: "skeleton", key: "regions" });
  const seen = new Set<string>();
  return out.filter((t) => (seen.has(`${t.stage}.${t.key}`) ? false : (seen.add(`${t.stage}.${t.key}`), true)));
}

const STAGE_SCHEMA: Record<Stage, (run: Run) => JsonSchema> = {
  skeleton: (run) => skeletonSchema(run.axes.view, !!run.open).json,
  narrative: () => narrativeSchema().json,
  encounters: (run) => encountersSchema(!!run.open).json,
  tables: () => tablesSchema().json,
};

function blockingErrors(report: VerifyReport): Issue[] {
  return report.issues.filter((i) => i.severity === "error" && !i.fixed);
}

async function verifyStatic(run: Run, spec: GameSpec) {
  return timed(run, "verify_static", () => runVerify(spec, { staticOnly: true }));
}

/** Rough wall-clock cost of one full verification (static, playtests, injection, balance), with margin. */
export const FULL_VERIFY_MS = 20_000;

async function verifyFull(run: Run, spec: GameSpec, log: Ladder) {
  log.fullRuns++;
  const r = await timed(run, "verify_full", () => runVerify(spec, {}));
  for (const i of r.report.issues) if (i.severity !== "info") log.codes.add(i.code);
  return r;
}

export type LadderPath = "first" | "code" | "model" | "last_resort" | "unplayed" | "failed";

export interface Ladder {
  path: LadderPath;
  fullRuns: number;
  seeds: number[];
  fixes: string[];
  codes: Set<string>;
}

export interface RepairResult {
  spec: GameSpec;
  report: VerifyReport;
  sections: Sections;
  rounds: number;
  degraded: string[];
  compileRepairs: string[];
  ladder: Omit<Ladder, "codes"> & { codes: string[] };
}

/**
 * The repair ladder.
 *
 * Static phase (cheap, staticOnly): compile, static checks, model repair of
 * static errors, static degradation. Then full verification, and on failure,
 * cheapest first:
 *   1. code: another world seed for geometry and navigation faults (up to
 *      three), simplifying a region that fails across seeds; counts lowered to
 *      what the built world holds; softer bosses. Auto-balance does the rest.
 *   2. model: one repair round with verify's issue hints, code fixes re-applied.
 *   3. last resort: main path only, gates open, linear layouts, softer bosses.
 * A bundle whose main path the mid-skill bot could not complete is never
 * returned; if the last resort fails too the job fails with a friendly message.
 * Only when there was no time to play at all does a bundle ship statically
 * verified, and the job's cost notes say so.
 */
export async function verifyAndRepair(run: Run, initial: Sections): Promise<RepairResult> {
  const ladder: Ladder = { path: "first", fullRuns: 0, seeds: [], fixes: [], codes: new Set() };
  let sections = initial;
  let built = build(run, sections);
  await run.progress("verify", "running", 80, { note: "Checking the game" });

  /* ------------------------------------------------ static phase */
  let v = await verifyStatic(run, built.spec);
  let rounds = 0;
  for (const minMs of [FULL_VERIFY_MS + 35_000, FULL_VERIFY_MS + 50_000]) {
    const errors = blockingErrors(v.report);
    if (!errors.length) break;
    if (!run.deadline.has(minMs)) {
      run.notes.push(`static repair round ${rounds + 1} skipped: behind schedule`);
      break;
    }
    rounds++;
    await run.progress("repair", "running", 82 + rounds * 2, { note: `Fixing ${errors.length} problems (round ${rounds})` });
    const next = await repairRound(run, sections, v.spec, errors);
    if (!next) break;
    try {
      const b = build(run, next);
      sections = next;
      built = b;
    } catch (err) {
      run.log(`[repair] compile failed after round ${rounds}: ${(err as Error).message.slice(0, 200)}`);
      break;
    }
    v = await verifyStatic(run, built.spec);
  }
  const degraded: string[] = [];
  for (let pass = 0; pass < 3 && blockingErrors(v.report).some((i) => i.code !== "checklist.fail"); pass++) {
    const d = degrade(v.spec, v.report);
    if (!d.removed.length) break;
    degraded.push(...d.removed);
    v = await verifyStatic(run, d.spec);
  }
  let spec = v.spec;

  /* ------------------------------------------------ full verification */
  if (!run.deadline.has(FULL_VERIFY_MS)) {
    ladder.path = "unplayed";
    run.notes.push("playtests skipped for time: verified with static checks only");
    run.meter.note("verification: static only (no time to play)");
    return finishResult(run, v, sections, rounds, degraded, built, ladder);
  }
  await run.progress("verify", "running", 86, { note: "Playing the game" });
  v = await verifyFull(run, spec, ladder);
  if (!v.report.playtests.length) run.notes.push("no playtest stage ran in @gen/verify; static checks decided");
  const applied: Fix[] = [];
  const failingRegions = new Map<string, number>();

  // Rung 1: code fixes, each followed by one full run, while they change something and time allows.
  for (let attempt = 0; !verdict(v.report).pass && attempt < 4 && run.deadline.has(FULL_VERIFY_MS + 5_000); attempt++) {
    const issues = blocking(v.report);
    const classes = new Set(issues.map(classify));
    const fixes: Fix[] = [];
    if (classes.has("nav")) {
      for (const i of issues) if (classify(i) === "nav") {
        const r = regionOf(spec, i);
        if (r) failingRegions.set(r, (failingRegions.get(r) ?? 0) + 1);
      }
      const stubborn = [...failingRegions].filter(([, n]) => n >= 2).map(([r]) => r);
      if (stubborn.length && !applied.some((f) => f.name === `simplify:${stubborn.join(",")}`)) fixes.push(regionFix(stubborn));
      else if (ladder.seeds.length < 3) fixes.push(seedFix(ladder.seeds.length + 1));
    }
    if (classes.has("count") && !applied.some((f) => f.name === "counts")) fixes.push(countFix);
    if (classes.has("boss")) {
      const ids = [...new Set(issues.filter((i) => classify(i) === "boss").map((i) => /bosses\[(\d+)\]/.exec(i.path)?.[1]).filter(Boolean).map((n) => spec.bosses[Number(n)]?.id).filter((x): x is string => !!x))];
      if (applied.filter((f) => f.name.startsWith("bosses")).length < 2) fixes.push(bossFix(ids.length ? ids : undefined));
    }
    if (!fixes.length) break;
    let next = spec;
    for (const f of fixes) {
      const r = f.apply(next);
      next = r.spec;
      ladder.fixes.push(`${f.name}: ${r.changes.join("; ") || "no change"}`);
      if (f.name.startsWith("seed")) ladder.seeds.push(next.meta.seed);
      applied.push(f);
    }
    await run.progress("repair", "running", 88, { note: `Adjusting the game (${fixes.map((f) => f.name.split(":")[0]).join(", ")})` });
    spec = next;
    v = await verifyFull(run, spec, ladder);
    spec = v.spec;
    ladder.path = "code";
  }

  // Rung 2: one model repair with verify's hints, then the code fixes again on the rebuilt spec.
  if (!verdict(v.report).pass && run.deadline.has(FULL_VERIFY_MS + 40_000)) {
    rounds++;
    await run.progress("repair", "running", 90, { note: "Reworking what the playtest found" });
    const next = await repairRound(run, sections, spec, blocking(v.report));
    if (next) {
      try {
        let b = build(run, next).spec;
        const st = await verifyStatic(run, b);
        b = st.spec;
        for (const f of applied) b = f.apply(b).spec;
        sections = next;
        v = await verifyFull(run, b, ladder);
        spec = v.spec;
        ladder.path = "model";
      } catch (err) {
        run.log(`[repair] model rung failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    }
  }

  // Rung 3: last resort, played even when late (the guarantee outranks the deadline).
  if (!verdict(v.report).pass) {
    await run.progress("repair", "running", 92, { note: "Simplifying to a sure path" });
    const r = lastResortFix.apply(spec);
    ladder.fixes.push(`last_resort: ${r.changes.join("; ")}`);
    v = await verifyFull(run, r.spec, ladder);
    ladder.path = "last_resort";
    // What still fails on the simplified game is usually one generated world: try two more.
    for (let k = 1; k <= 2 && !verdict(v.report).pass && v.report.playtests.length; k++) {
      const s = seedFix(10 + k).apply(r.spec).spec;
      ladder.seeds.push(s.meta.seed);
      v = await verifyFull(run, s, ladder);
    }
    spec = v.spec;
    if (!verdict(v.report).pass && v.report.playtests.length) {
      ladder.path = "failed";
      run.meter.note(`verification: failed after last resort (${blocking(v.report).map((i) => i.code).join(", ")})`);
      const e = new PipelineError("We couldn't make that game playable this time. Please try again, or try a slightly different idea.");
      e.detail = { spec: v.spec };
      throw e;
    }
  }
  await run.progress("repair", "done", 93, { note: "Playtested" });
  run.meter.note(`verification: ${ladder.path === "first" ? "passed full verification first time" : `passed after ${ladder.path.replace("_", " ")} repair`} (${ladder.fullRuns} full runs${ladder.seeds.length ? `, seeds ${ladder.seeds.join("/")}` : ""})`);
  return finishResult(run, v, sections, rounds, degraded, built, ladder);
}

function finishResult(run: Run, v: { spec: GameSpec; report: VerifyReport }, sections: Sections, rounds: number, degraded: string[], built: Built, ladder: Ladder): RepairResult {
  const report = v.report;
  for (const i of report.issues) if (i.severity === "error" && i.code === "checklist.fail") i.severity = "warn";
  report.ok = verdict(report).pass;
  for (const r of built.repairs) report.issues.push({ code: "compile.repair", severity: "info", path: "", message: r, fixed: true });
  for (const r of degraded) report.issues.push({ code: "degraded", severity: "warn", path: "", message: r, fixed: true });
  for (const f of ladder.fixes) report.issues.push({ code: "repair.code", severity: "info", path: "", message: f, fixed: true });
  if (built.renamed) report.issues.push({ code: "names.protected", severity: "info", path: "", message: `${built.renamed} protected names renamed`, fixed: true });
  void run;
  return { spec: v.spec, report, sections, rounds, degraded, compileRepairs: built.repairs, ladder: { ...ladder, codes: [...ladder.codes].sort() } };
}

async function repairRound(run: Run, sections: Sections, spec: GameSpec, allErrors: Issue[]): Promise<Sections | null> {
  // Open worlds (docs/OPENWORLD.md): issues in open-world tables and missions go to their own sections (stages/open-repair.ts).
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
  const timeout = run.deadline.callTimeout(45_000);
  // One request per stage, and per skeleton part, so each schema stays small enough for strict decoding.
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
      const full = STAGE_SCHEMA[stage](run);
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
        (next as unknown as Record<string, unknown>)[stage] = { ...((next as unknown as Record<string, object>)[stage] ?? current), ...out };
      } catch (err) {
        run.log(`[repair_${stage}] failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    }).concat(open.run(next)),
  );
  return next;
}

/** Remove optional content implicated by remaining errors. Returns what was removed. */
export function degrade(spec: GameSpec, report: VerifyReport): { spec: GameSpec; removed: string[] } {
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  const removed: string[] = [];
  const dropQuests = new Set<string>();
  const dropRules = new Set<string>();
  const dropObjects = new Set<string>();
  // Dead ends where "an earlier step uses up what it needs" are usually a consumed key: keys stop being consumed.
  if (blockingErrors(report).some((i) => /^(win\.unreachable|quest\.stage_unreachable|progress\.softlock)/.test(i.code))) {
    let n = 0;
    for (const g of [...s.regions.flatMap((r) => r.connections), ...s.objects].map((x) => x.gate)) {
      if (g?.kind === "key") (g.kind = "items"), (g.n = 1), n++;
    }
    if (n) removed.push(`${n} key gates no longer consume their key`);
  }
  for (const i of blockingErrors(report)) {
    let m: RegExpMatchArray | null;
    if ((m = i.path.match(/^quests\[(\d+)\]/))) {
      const q = s.quests[Number(m[1])];
      if (q && !q.main && s.win.ref !== q.id) dropQuests.add(q.id);
    } else if ((m = i.path.match(/^rules\[(\d+)\]/))) {
      const r = s.rules[Number(m[1])];
      if (r) dropRules.add(r.id);
    } else if (/^behaviors|^enemies\[\d+\]\.behavior/.test(i.path) || i.code.startsWith("behavior")) {
      if (s.behaviors.length) {
        s.behaviors = [];
        for (const e of s.enemies) e.behavior = "";
        removed.push("custom behaviours removed");
      }
    } else if ((m = i.path.match(/^regions\[(\d+)\]\.connections\[(\d+)\]\.gate/))) {
      const c = s.regions[Number(m[1])]?.connections[Number(m[2])];
      if (c?.gate) (delete c.gate, removed.push(`gate on ${s.regions[Number(m[1])]!.id} -> ${c.to} removed`));
    } else if ((m = i.path.match(/^objects\[(\d+)\]/))) {
      const o = s.objects[Number(m[1])];
      if (o) dropObjects.add(o.id);
    } else if (i.code === "softlock" || i.code.startsWith("playtest")) {
      // A bot got stuck: custom behaviours are the usual suspect.
      if (s.behaviors.length) (s.behaviors = [], s.enemies.forEach((e) => (e.behavior = "")), removed.push("custom behaviours removed after a softlock"));
    }
  }
  if (dropQuests.size) (s.quests = s.quests.filter((q) => !dropQuests.has(q.id)), removed.push(`side quests removed: ${[...dropQuests].join(", ")}`));
  if (dropRules.size) (s.rules = s.rules.filter((r) => !dropRules.has(r.id)), removed.push(`rules removed: ${[...dropRules].join(", ")}`));
  if (dropObjects.size) (s.objects = s.objects.filter((o) => !dropObjects.has(o.id)), removed.push(`objects removed: ${[...dropObjects].join(", ")}`));
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), removed };
}
