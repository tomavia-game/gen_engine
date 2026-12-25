import { overLimit, wholeSentences, wordCount, writtenTextStyle, type GameSpec } from "@gen/spec";
import { voiceBlock } from "@gen/design";
import { plainTextIssues, stepsGivenBy, textKinds, writtenLimits, type PlainIssue } from "@gen/verify";
import { S } from "../schema/builder";
import { TEXT_REPAIR_LEGACY_SYSTEM, TEXT_REPAIR_SYSTEM } from "../prompts/stages";
import { build } from "../stages/repair";
import { keepStrongLanguage, leaveOutStrongLanguage } from "./language";
import { timed, type Run, type Sections } from "../stages/context";
import { COMPREHENSION_SYSTEM, comprehensionProblems, comprehensionSchema, firstLook, judge, renderFirstLook, truthOf, writtenProblems, type ComprehensionAnswer, type Judgement } from "./comprehension";
import { comprehendMissions, missionFallbackFixes, missionNote, missionsFailed, withMissionCandidates } from "./comprehension";
import { coldRead, together, writeLines, problemsOf } from "./editor";
import { getText, keyForPath } from "./keys";
import { factsRead, makeTrue, untrueOf, type FactsRead } from "./truth";
import { LONG_FORM, goalTemplate, stepPhrase } from "./templates";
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

export function textFacts(spec: GameSpec): string {
  const regionOf = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  const lines = [
    `Hero: ${spec.player.name}. Start region: ${regionOf(spec.start)}.`,
    `Regions in play order: ${spec.regions.map((r) => `${r.name}${r.landmarks.length ? ` (landmarks: ${r.landmarks.map((l) => l.name).join(", ")})` : ""}${r.boss ? ` [boss: ${spec.bosses.find((b) => b.id === r.boss)?.name ?? r.boss}]` : ""}`).join("; ")}.`,
    `People: ${spec.npcs.map((n) => `${n.name} (${n.role}, in ${regionOf(n.region)}${n.shop.length ? `, sells ${n.shop.map((s) => spec.items.find((i) => i.id === s.item)?.name ?? s.item).join(", ")}` : ""})`).join("; ") || "none"}.`,
    `Items: ${spec.items.map((i) => `${i.name} (${i.kind}${i.ref ? ` ${i.ref}` : ""}${i.desc ? `: ${i.desc}` : ""})`).join("; ") || "none"}.`,
    `Enemies: ${spec.enemies.map((e) => `${e.name} (${e.archetype})`).join("; ") || "none"}. Bosses: ${spec.bosses.map((b) => `${b.name} (${b.phases.flatMap((p) => p.attacks.map((a) => a.pattern)).filter((x, i, a) => a.indexOf(x) === i).join(", ")})`).join("; ") || "none"}.`,
    ...spec.quests.map((q) => `Quest "${q.title}"${q.main ? " (main)" : ""}: ${q.stages.map((s, i) => `${i + 1}. ${stepPhrase(spec, s.objective)}`).join("; ")}.`),
    `Winning requires: ${goalTemplate(spec, LONG_FORM)}`,
  ];
  return lines.join("\n");
}

export interface Candidate {
  path: string;
  text: string;
  problems: string[];
}

const CODE_ONLY: ReadonlySet<string> = new Set(["text.cut_off", "text.xp_promise", "text.run_promise", "text.draft_promise", "text.ending_act", "text.long_talk"]);

export function paidIssues(issues: readonly PlainIssue[], spec?: GameSpec): PlainIssue[] {
  const paid = issues.filter((i) => !CODE_ONLY.has(i.code));
  const limits = spec && writtenLimits(spec);
  if (!limits) return paid;
  const leftOut = new Set(textKinds(spec).filter((k) => !limits.byKind[k.kind].words).map((k) => k.path));
  return paid.filter((i) => i.path !== "text.intro" && !/^regions\[\d+\]\.intro$/.test(i.path) && !leftOut.has(i.path));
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
  if (comp && !comp.pass && writtenTextStyle(spec)) {
    for (const problem of writtenProblems(comp)) add("text.goal", problem);
  } else if (comp && !comp.pass) {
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

export function withPromiseCandidates(spec: GameSpec, cands: Candidate[]): Candidate[] {
  const out = cands.map((c) => ({ ...c, problems: [...c.problems] }));
  for (const p of promiseLines(spec)) {
    const c = out.find((x) => x.path === p.path);
    if (c) c.problems.push(p.problem);
    else out.push({ path: p.path, text: p.text, problems: [p.problem] });
  }
  return out;
}

export function promiseFallbackFixes(spec: GameSpec): Record<string, string> {
  const fixed = promiseFallback(spec).spec;
  const out: Record<string, string> = {};
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    const t = fixed.dialogues[di]?.nodes[ni]?.text;
    if (t !== undefined && t !== n.text) out[keyForPath(spec, `dialogues[${di}].nodes[${ni}].text`)] = t;
  }));
  return out;
}

function keepsToStyle(spec: GameSpec): (path: string, text: string) => boolean {
  const limits = writtenLimits(spec);
  if (!limits) return () => true;
  const kinds = new Map(textKinds(spec).map((k) => [k.path, k.kind]));
  return (path, text) => {
    const kind = kinds.get(path);
    return wordCount(text) <= wordCount(getText(spec, path) ?? "") && (!kind || !overLimit(text, limits.byKind[kind]));
  };
}

const REWRITE = "Rewrite the lines that have problems, and any other listed line that needs to change so the conversation reads well. Keep each speaker's voice in a short final clause at most. Return only the lines you change, with their paths exactly as listed.";
const CUT = "Fix the lines that have problems by cutting. Every fix is a cut: a rewritten line never has more words than the line it replaces, and it stays inside the limit for its kind. Do not add a place, a name or an instruction: the tracker and the marker show those. Hold the game's voice in spoken lines. Return only the lines you change, with their paths exactly as listed.";

function castOf(run: Run, spec: GameSpec): string {
  const cast = run.story?.cast ?? spec.npcs.map((n) => ({ name: n.name, wants: n.bible.wants, relation: n.bible.personality, voice: n.bible.voice }));
  const event = run.story?.rival?.event ?? "";
  return cast.length ? `# The cards\n${cast.map((c) => `- ${c.name}: ${c.wants} ${c.relation} Tends to: ${c.voice}`).join("\n")}${event ? `\n- Between the opponent and the player: ${event}` : ""}` : "";
}

async function secondLook(run: Run, sections: Sections, first: ReadonlyMap<string, readonly string[]>): Promise<{ sections: Sections; edited: number; again: number }> {
  const about = run.story?.premise ?? run.premise ?? "";
  const call = () => ({ models: run.models, timeoutMs: run.deadline.callTimeout(budgetOf(run).textEditorMs), log: run.log, ...(about ? { about } : {}) });
  const keep = (from: Sections, fixes: Record<string, string>): Sections => ({ ...from, textFixes: { ...(from.textFixes ?? {}), ...fixes } });
  const now = (from: Sections) => build(run, from, { enforce: false }).spec;
  const start = now(sections);
  const people = castOf(run, start);
  const empty: FactsRead = { passed: new Set(), failed: new Map() };
  const [read, facts] = await timed(run, "text_editor", () => Promise.all([
    coldRead(call(), start).catch((err: unknown) => { run.log(`[text_editor] failed: ${String((err as Error).message).slice(0, 200)}`); return new Map<string, string[]>(); }),
    factsRead(call(), start, people ? { story: people } : {}).catch(() => empty),
  ]));
  const untrue = new Map(textKinds(start).flatMap((l) => (facts.failed.has(l.text) ? [[l.path, facts.failed.get(l.text)!] as const] : [])));
  const faults = together(first, read, untrue, untrueOf(start), problemsOf(start));
  const fixes = faults.size ? await timed(run, "text_repair", () => writeLines(call(), start, { label: "text_repair", people, problems: faults })) : {};
  let next = keep(sections, fixes);
  const still = new Set(textKinds(now(next)).map((l) => l.text));
  const done = await timed(run, "text_again", () => makeTrue({
    call, spec: () => now(next), put: (more) => { next = keep(next, more); }, rewrites: 1, ...(people ? { story: people } : {}),
    write: (problems) => writeLines(call(), now(next), { label: "text_again", people, problems }),
    time: () => run.deadline.has(budgetOf(run).textEditorMinMs - 15_000),
    start: { passed: facts.passed, failed: new Map([...facts.failed].filter(([text]) => still.has(text))) },
  }));
  run.notes.push(`facts read: ${facts.failed.size + done.wrong} lines false, ${done.dropped} left out or put plainly, ${done.unread} not read, ${done.kept.length} kept`);
  return { sections: next, edited: Object.keys(fixes).length, again: done.rewritten };
}

export async function textRepair(run: Run, spec: GameSpec, cands: Candidate[]): Promise<Record<string, string>> {
  if (!cands.length) return {};
  const style = writtenTextStyle(spec);
  const steps = style ? [] : spec.dialogues.flatMap((d) => stepsGivenBy(spec, d.id).map((st) => `- ${spec.npcs.find((n) => n.dialogue === d.id)?.name ?? d.id} gives: ${stepPhrase(spec, spec.quests.find((q) => q.id === st.quest)!.stages[st.stage]!.objective)}`));
  const user = [
    style ? voiceBlock(style) : "",
    `The game's names and facts (use these exact names):\n${textFacts(spec)}`,
    steps.length ? `What each quest-giver must tell the player:\n${steps.join("\n")}` : "",
    `Lines to rewrite (path: current text; then what is wrong):\n${cands.slice(0, 40).map((c) => `- ${c.path}: ${JSON.stringify(c.text)}${c.problems.length ? `\n  problem: ${c.problems.join(" ")}` : ""}`).join("\n")}`,
    style ? CUT : REWRITE,
  ].filter(Boolean).join("\n\n");
  type Out = { lines?: { path?: string; text?: string }[] };
  const out = await timed(run, "text_repair", () =>
    run.models.json<Out>({
      role: "mid", label: "text_repair", system: style ? TEXT_REPAIR_SYSTEM : TEXT_REPAIR_LEGACY_SYSTEM, user, schema: textRepairSchema().json, schemaName: "text_repair",
      effort: "low", maxTokens: 12000, timeoutMs: run.deadline.callTimeout(budgetOf(run).textRepairMs),
    }),
  );
  const allowed = new Set(cands.map((c) => c.path));
  const inStyle = keepsToStyle(spec);
  const fixes: Record<string, string> = {};
  for (const l of out.lines ?? []) {
    const p = String(l.path ?? "").trim();
    const t = String(l.text ?? "").trim();
    if (allowed.has(p) && t && inStyle(p, t)) fixes[keyForPath(spec, p)] = t;
  }
  return fixes;
}

export function comprehensionFallback(spec: GameSpec, sections: Sections): Sections {
  const goal = goalTemplate(spec);
  const limits = writtenLimits(spec);
  if (limits) return withOpening(sections, goal, spec.text.intro.slice(0, limits.introLines));
  const t = truthOf(spec);
  const intro = [`Your goal: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}`, t.firstStep ? `First, ${t.firstStep.charAt(0).toLowerCase()}${t.firstStep.slice(1)}.` : ""].filter(Boolean);
  const rest = spec.text.intro.filter((l) => !intro.includes(l)).slice(0, Math.max(0, 4 - intro.length - 1));
  return withOpening(sections, goal, [...intro, ...rest.slice(-1)]);
}

function withOpening(sections: Sections, goal: string, intro: string[]): Sections {
  const fixes = { ...(sections.textFixes ?? {}) };
  delete fixes["text.goal"];
  for (const k of Object.keys(fixes)) if (k.startsWith("text.intro")) delete fixes[k];
  const tables = { ...(sections.tables ?? ({} as NonNullable<Sections["tables"]>)), goal, intro };
  return { ...sections, tables: tables as Sections["tables"], textFixes: fixes };
}

export async function textPass(run: Run, initial: Sections): Promise<TextPassResult> {
  const measure = run.textMode === "measure";
  const MIN_MS_FOR_REPAIR = budgetOf(run).textRepairMinMs;
  let sections = initial;
  const raw = build(run, sections, { enforce: false }).spec;
  const before = plainTextIssues(raw);
  const res: TextPassResult = { sections, issuesBefore: before.map(describe), issuesAfter: [], comprehension: [], rewritten: 0, fallback: false };
  const first = await comprehend(run, raw);
  if (first) res.comprehension.push(record("first", first));
  const missions = await comprehendMissions(run, raw);
  const missionsBad = missionsFailed(missions?.judged ?? null);
  run.notes.push(missionNote("first", missions?.judged ?? null));
  const promises = promiseLines(raw).length;
  if (promises) run.notes.push(`consistency: ${promises} giver lines promise what their missions do not have`);

  if (!measure) {
    const paid = paidIssues(before, raw);
    if (wholeSentences(raw.meta.text) && !run.deadline.has(budgetOf(run).textEditorMinMs)) run.notes.push("text editor: skipped, too little time left");
    else if (wholeSentences(raw.meta.text)) {
      try {
        const listed = withPromiseCandidates(raw, withMissionCandidates(raw, candidates(raw, [], first), missions?.looks ?? [], missions?.judged ?? null));
        const look = await secondLook(run, sections, new Map(listed.filter((c) => c.problems.length).map((c) => [c.path, c.problems])));
        res.rewritten = look.edited + look.again;
        sections = look.sections;
        run.notes.push(`text editor: ${look.edited} lines rewritten or left out, ${look.again} written once more`);
      } catch (err) {
        run.log(`[text_editor] failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    } else if ((paid.length || (first && !first.pass) || missionsBad || promises) && run.deadline.has(MIN_MS_FOR_REPAIR)) {
      try {
        const fixes = await textRepair(run, raw, withPromiseCandidates(raw, withMissionCandidates(raw, candidates(raw, paid, first), missions?.looks ?? [], missions?.judged ?? null)));
        res.rewritten = Object.keys(fixes).length;
        sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...fixes } };
      } catch (err) {
        run.log(`[text_repair] failed: ${String((err as Error).message).slice(0, 200)}`);
      }
    } else if (paid.length || (first && !first.pass) || missionsBad || promises) res.skipped = "text repair skipped: behind schedule";
    let final = build(run, sections).spec;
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
    if (run.themes?.includes("language")) {
      const kept = keepStrongLanguage(raw, final);
      if (Object.keys(kept).length) {
        sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...kept } };
        final = build(run, sections).spec;
        run.notes.push(`mature: ${Object.keys(kept).length} lines keep the strong language the creator asked for`);
      }
    } else {
      const mild = leaveOutStrongLanguage(final);
      if (Object.keys(mild).length) {
        sections = { ...sections, textFixes: { ...(sections.textFixes ?? {}), ...mild } };
        final = build(run, sections).spec;
        run.notes.push(`text: ${Object.keys(mild).length} lines lost strong language nobody asked for`);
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
