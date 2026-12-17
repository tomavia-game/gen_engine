/**
 * The text pass, between fill and verification.
 *
 * 1. Build the spec as the models wrote it and run the plain-text checks
 *    (@gen/verify plainTextIssues) and the comprehension check (one small call).
 * 2. If either fails and time allows, one text repair call: the mid model
 *    rewrites only the failing strings (and, for a comprehension failure, the
 *    opening: goal, intro, first conversation, first quest lines). Rewrites
 *    are stored by stable key in sections.textFixes, so every later rebuild
 *    keeps them.
 * 3. Whatever still fails is rewritten from templates in every build
 *    (templates.ts). If a new player still cannot tell the goal and the first
 *    step, the goal and an intro line are replaced from templates as well.
 *
 * Results go into the job notes. In "measure" mode nothing is changed.
 */
import type { GameSpec } from "@gen/spec";
import { plainTextIssues, stepsGivenBy, type PlainIssue } from "@gen/verify";
import { S } from "../schema/builder";
import { TEXT_REPAIR_SYSTEM } from "../prompts/stages";
import { build } from "../stages/repair";
import { keepStrongLanguage } from "./language";
import { timed, type Run, type Sections } from "../stages/context";
import { COMPREHENSION_SYSTEM, comprehensionProblems, comprehensionSchema, firstLook, judge, renderFirstLook, truthOf, type ComprehensionAnswer, type Judgement } from "./comprehension";
import { comprehendMissions, missionFallbackFixes, missionNote, missionsFailed, withMissionCandidates } from "./comprehension";
import { getText, keyForPath } from "./keys";
import { goalTemplate, stepPhrase } from "./templates";
import { budgetOf } from "../util/budget";
import { promiseFallback, promiseLines } from "../stages/consistency";

export interface ComprehensionRecord {
  label: "first" | "after_repair" | "after_fallback";
  pass: boolean;
  goal: boolean;
  step: boolean;
  place: boolean;
  answer: ComprehensionAnswer;
}

export interface TextPassResult {
  sections: Sections;
  issuesBefore: string[];
  issuesAfter: string[];
  comprehension: ComprehensionRecord[];
  rewritten: number;
  fallback: boolean;
  skipped?: string;
}


export async function comprehend(run: Run, spec: GameSpec): Promise<Judgement | null> {
  try {
    const answer = await timed(run, "comprehension", () =>
      run.models.json<ComprehensionAnswer>({
        role: "small", label: "comprehension", system: COMPREHENSION_SYSTEM, user: renderFirstLook(firstLook(spec)),
        schema: comprehensionSchema().json, schemaName: "comprehension", effort: "low", maxTokens: 2000, timeoutMs: run.deadline.callTimeout(budgetOf(run).comprehensionMs),
      }),
    );
    return judge(answer, truthOf(spec));
  } catch (err) {
    run.log(`[comprehension] failed: ${String((err as Error).message).slice(0, 200)}`);
    return null;
  }
}

const record = (label: ComprehensionRecord["label"], j: Judgement): ComprehensionRecord => ({ label, pass: j.pass, goal: j.goal, step: j.step, place: j.place, answer: j.answer });
const describe = (i: PlainIssue) => `${i.code} ${i.path}`;

/** The names a rewrite may use, with where each thing is: the facts a writer needs. */
export function textFacts(spec: GameSpec): string {
  const regionOf = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  const lines = [
    `Hero: ${spec.player.name}. Start region: ${regionOf(spec.start)}.`,
    `Regions in play order: ${spec.regions.map((r) => `${r.name}${r.landmarks.length ? ` (landmarks: ${r.landmarks.map((l) => l.name).join(", ")})` : ""}${r.boss ? ` [boss: ${spec.bosses.find((b) => b.id === r.boss)?.name ?? r.boss}]` : ""}`).join("; ")}.`,
    `People: ${spec.npcs.map((n) => `${n.name} (${n.role}, in ${regionOf(n.region)}${n.shop.length ? `, sells ${n.shop.map((s) => spec.items.find((i) => i.id === s.item)?.name ?? s.item).join(", ")}` : ""})`).join("; ") || "none"}.`,
    `Items: ${spec.items.map((i) => `${i.name} (${i.kind}${i.ref ? ` ${i.ref}` : ""}${i.desc ? `: ${i.desc}` : ""})`).join("; ") || "none"}.`,
    `Enemies: ${spec.enemies.map((e) => `${e.name} (${e.archetype})`).join("; ") || "none"}. Bosses: ${spec.bosses.map((b) => `${b.name} (${b.phases.flatMap((p) => p.attacks.map((a) => a.pattern)).filter((x, i, a) => a.indexOf(x) === i).join(", ")})`).join("; ") || "none"}.`,
    ...spec.quests.map((q) => `Quest "${q.title}"${q.main ? " (main)" : ""}: ${q.stages.map((s, i) => `${i + 1}. ${stepPhrase(spec, s.objective)}`).join("; ")}.`),
    `Winning requires: ${goalTemplate(spec)}`,
  ];
  return lines.join("\n");
}

export interface Candidate {
  path: string;
  text: string;
  problems: string[];
}

/** Strings the repair may rewrite: each failing string, and the whole conversation for conversation-level issues. */
/**
 * Plain-text codes that never send a line to the paid model repair: `text.cut_off` is repaired in
 * code for the goal and quest titles (templates) and stays a warning on other lines.
 */
const CODE_ONLY: ReadonlySet<string> = new Set(["text.cut_off", "text.xp_promise", "text.run_promise", "text.draft_promise", "text.ending_act"]);

/** The plain-text issues worth a paid model repair. */
export function paidIssues(issues: readonly PlainIssue[]): PlainIssue[] {
  return issues.filter((i) => !CODE_ONLY.has(i.code));
}

function candidates(spec: GameSpec, issues: PlainIssue[], comp: Judgement | null): Candidate[] {
  const out = new Map<string, Candidate>();
  const add = (path: string, problem?: string) => {
    const text = getText(spec, path);
    if (text === undefined) return;
    const c = out.get(path) ?? { path, text, problems: [] };
    if (problem && !c.problems.includes(problem)) c.problems.push(problem);
    out.set(path, c);
  };
  for (const i of issues) {
    const m = i.path.match(/^dialogues\[(\d+)\]$/);
    const msg = `${i.message} ${i.hint}`;
    if (m) spec.dialogues[Number(m[1])]?.nodes.forEach((_, ni) => add(`dialogues[${m[1]}].nodes[${ni}].text`, ni === 0 ? msg : undefined));
    else add(i.path, msg);
  }
  if (comp && !comp.pass) {
    const problems = comprehensionProblems(comp).join(" ");
    add("text.goal", problems);
    spec.text.intro.forEach((_, k) => add(`text.intro[${k}]`, k === 0 ? problems : undefined));
    const look = firstLook(spec);
    const npc = spec.npcs.find((n) => n.name === look.conversation?.who);
    const di = npc ? spec.dialogues.findIndex((d) => d.id === npc.dialogue) : -1;
    if (di >= 0) spec.dialogues[di]!.nodes.forEach((n, ni) => n.who !== "player" && add(`dialogues[${di}].nodes[${ni}].text`));
  }
  return [...out.values()];
}

const textRepairSchema = () =>
  S.obj({
    lines: S.arr(S.obj({
      path: S.str("The path of a line from the list, exactly as given."),
      text: S.str("The rewritten line."),
    }), "One entry per line you rewrite. Leave out lines that are already fine."),
  });

/**
 * Q2: dialogue promises (open.dialogue_promise, @gen/verify's consistency checks) join the
 * rewrite: a giver's line promising a step, place or item none of their missions has, with
 * the reason. Lines already listed get the reason added.
 */
export function withPromiseCandidates(spec: GameSpec, cands: Candidate[]): Candidate[] {
  const out = cands.map((c) => ({ ...c, problems: [...c.problems] }));
  for (const p of promiseLines(spec)) {
    const c = out.find((x) => x.path === p.path);
    if (c) c.problems.push(p.problem);
    else out.push({ path: p.path, text: p.text, problems: [p.problem] });
  }
  return out;
}

/**
 * Rewrites stored by stable key for the dialogue promises still in a spec: the helper's own
 * rewrite of each line (its promise sentences dropped). The fallback after the model's try.
 */
export function promiseFallbackFixes(spec: GameSpec): Record<string, string> {
  const fixed = promiseFallback(spec).spec;
  const out: Record<string, string> = {};
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    const t = fixed.dialogues[di]?.nodes[ni]?.text;
    if (t !== undefined && t !== n.text) out[keyForPath(spec, `dialogues[${di}].nodes[${ni}].text`)] = t;
  }));
  return out;
}

/** One mid-model call that rewrites failing strings. Returns rewrites keyed by stable key. */
export async function textRepair(run: Run, spec: GameSpec, cands: Candidate[]): Promise<Record<string, string>> {
  if (!cands.length) return {};
  const steps = spec.dialogues.flatMap((d) => stepsGivenBy(spec, d.id).map((st) => `- ${spec.npcs.find((n) => n.dialogue === d.id)?.name ?? d.id} gives: ${stepPhrase(spec, spec.quests.find((q) => q.id === st.quest)!.stages[st.stage]!.objective)}`));
  const user = [
    `The game's names and facts (use these exact names):\n${textFacts(spec)}`,
    steps.length ? `What each quest-giver must tell the player:\n${steps.join("\n")}` : "",
    `Lines to rewrite (path: current text; then what is wrong):\n${cands.slice(0, 40).map((c) => `- ${c.path}: ${JSON.stringify(c.text)}${c.problems.length ? `\n  problem: ${c.problems.join(" ")}` : ""}`).join("\n")}`,
    "Rewrite the lines that have problems, and any other listed line that needs to change so the conversation reads well. Keep each speaker's voice in a short final clause at most. Return only the lines you change, with their paths exactly as listed.",
  ].filter(Boolean).join("\n\n");
  type Out = { lines?: { path?: string; text?: string }[] };
  const out = await timed(run, "text_repair", () =>
    run.models.json<Out>({
      role: "mid", label: "text_repair", system: TEXT_REPAIR_SYSTEM, user, schema: textRepairSchema().json, schemaName: "text_repair",
      effort: "low", maxTokens: 12000, timeoutMs: run.deadline.callTimeout(budgetOf(run).textRepairMs),
    }),
  );
  const allowed = new Set(cands.map((c) => c.path));
  const fixes: Record<string, string> = {};
  for (const l of out.lines ?? []) {
    const p = String(l.path ?? "").trim();
    const t = String(l.text ?? "").trim();
    if (allowed.has(p) && t) fixes[keyForPath(spec, p)] = t;
  }
  return fixes;
}

/** Last resort for a failed comprehension check: the goal and the first intro lines from templates. */
function comprehensionFallback(spec: GameSpec, sections: Sections): Sections {
  const t = truthOf(spec);
  const goal = goalTemplate(spec);
  const intro = [`Your goal: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}`, t.firstStep ? `First, ${t.firstStep.charAt(0).toLowerCase()}${t.firstStep.slice(1)}.` : ""].filter(Boolean);
  const rest = spec.text.intro.filter((l) => !intro.includes(l)).slice(0, Math.max(0, 4 - intro.length - 1));
  const fixes = { ...(sections.textFixes ?? {}) };
  delete fixes["text.goal"];
  for (const k of Object.keys(fixes)) if (k.startsWith("text.intro")) delete fixes[k];
  const tables = { ...(sections.tables ?? ({} as NonNullable<Sections["tables"]>)), goal, intro: [...intro, ...rest.slice(-1)] };
  return { ...sections, tables: tables as Sections["tables"], textFixes: fixes };
}

export async function textPass(run: Run, initial: Sections): Promise<TextPassResult> {
  const measure = run.textMode === "measure";
  // Repair, a second look and a template fallback, each only with enough time left for verification after it.
  const MIN_MS_FOR_REPAIR = budgetOf(run).textRepairMinMs;
  let sections = initial;
  const raw = build(run, sections, { enforce: false }).spec;
  const before = plainTextIssues(raw);
  const res: TextPassResult = { sections, issuesBefore: before.map(describe), issuesAfter: [], comprehension: [], rewritten: 0, fallback: false };
  const first = await comprehend(run, raw);
  if (first) res.comprehension.push(record("first", first));
  // K1: open worlds also ask about each story mission (one call); failures join the same repair.
  const missions = await comprehendMissions(run, raw);
  const missionsBad = missionsFailed(missions?.judged ?? null);
  run.notes.push(missionNote("first", missions?.judged ?? null));
  const promises = promiseLines(raw).length;
  if (promises) run.notes.push(`consistency: ${promises} giver lines promise what their missions do not have`);

  if (!measure) {
    // Issues the template step repairs in code (or leaves as a warning) never by themselves buy a model call.
    const paid = paidIssues(before);
    if ((paid.length || (first && !first.pass) || missionsBad || promises) && run.deadline.has(MIN_MS_FOR_REPAIR)) {
      try {
        const fixes = await textRepair(run, raw, withPromiseCandidates(raw, withMissionCandidates(raw, candidates(raw, paid, first), missions?.looks ?? [], missions?.judged ?? null)));
        res.rewritten = Object.keys(fixes).length;
        sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...fixes } };
      } catch (err) {
        run.log(`[text_repair] failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    } else if (paid.length || (first && !first.pass) || missionsBad || promises) res.skipped = "text repair skipped: behind schedule";
    let final = build(run, sections).spec;
    // Promises the model did not fix (or had no time for): the helper's rewrite, stored like any other.
    const left = promiseFallbackFixes(final);
    if (Object.keys(left).length) {
      sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...left } };
      final = build(run, sections).spec;
      run.notes.push(`consistency: ${Object.keys(left).length} giver lines rewritten by code (their promise dropped)`);
    }
    if (missionsBad && run.deadline.has(MIN_MS_FOR_REPAIR - 20_000)) {
      const again = await comprehendMissions(run, final);
      run.notes.push(missionNote("after_repair", again?.judged ?? null));
      const fixes = missionFallbackFixes(final, again?.judged ?? null);
      if (Object.keys(fixes).length) {
        sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...fixes } };
        final = build(run, sections).spec;
      }
    }
    if (first && !first.pass && run.deadline.has(MIN_MS_FOR_REPAIR - 20_000)) {
      const again = await comprehend(run, final);
      if (again) res.comprehension.push(record("after_repair", again));
      if (again && !again.pass) {
        sections = comprehensionFallback(final, sections);
        res.fallback = true;
        final = build(run, sections).spec;
        const last = run.deadline.has(MIN_MS_FOR_REPAIR - 25_000) ? await comprehend(run, final) : null;
        if (last) res.comprehension.push(record("after_fallback", last));
      }
    }
    // Confirmed strong language survives the rewrites above (#95): a dialogue line that lost its swear word gets that sentence back.
    if (run.themes?.includes("language")) {
      const kept = keepStrongLanguage(raw, final);
      if (Object.keys(kept).length) {
        sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...kept } };
        final = build(run, sections).spec;
        run.notes.push(`mature: ${Object.keys(kept).length} lines keep the strong language the creator asked for`);
      }
    }
    res.issuesAfter = plainTextIssues(final).map(describe);
  } else res.issuesAfter = res.issuesBefore;

  res.sections = sections;
  const c = res.comprehension;
  const fmt = (r: ComprehensionRecord) => `${r.label} ${r.pass ? "pass" : "FAIL"} (goal ${r.goal ? "ok" : "no"}, first step ${r.step ? "ok" : "no"}, place ${r.place ? "ok" : "no"})`;
  run.notes.push(`comprehension: ${c.length ? c.map(fmt).join("; ") : "not run"}`);
  run.notes.push(`text checks: ${before.length} problems before${measure ? " (measure only)" : `, ${res.rewritten} lines rewritten by the model, ${res.issuesAfter.length} left after rewrite and templates${res.fallback ? ", opening rebuilt from templates" : ""}`}`);
  if (res.skipped) run.notes.push(res.skipped);
  run.meter.note(`comprehension: ${c.length ? (c[c.length - 1]!.pass ? "pass" : "fail") : "not run"}${c.length > 1 ? ` (first look ${c[0]!.pass ? "pass" : "fail"})` : ""}`);
  return res;
}
