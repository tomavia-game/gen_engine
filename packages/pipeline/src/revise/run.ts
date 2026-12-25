import {
  REVISION_LIMITS, TEST_PLAYER, bossInSentence, capChangeLines, isDrawn, parseSpec, placeInSentence, writtenTextStyle, type GameBundle, type GameSpec, type PipelineHost, type RevisionArea, type RevisionInput, type RevisionOutput, type VerifyReport,
} from "@gen/spec";
import { decompile } from "../compile/decompile";
import { keepHud } from "../compile/hud";
import { CostMeter } from "../providers/cost";
import { createModels, timeProfile } from "../providers/router";
import { markMature, normaliseThemes, themesFromKeywords, withContentPolicy, type ContentPolicy } from "../prompts/mature";
import { withTextStyle } from "../prompts/voice";
import { contentReview } from "../stages/review";
import { finishGame } from "../finish";
import { build, verifyAndRepair, type RepairResult } from "../stages/repair";
import { runVerify } from "../adapters/verify";
import { blocking } from "../stages/fixes";
import type { Run, Sections } from "../stages/context";
import { collectText, contentLimitHits } from "@gen/verify";
import { timed } from "../stages/context";
import { openWorldsEnabled } from "../stages/open";
import { PipelineError } from "../errors";
import { ENGINE_FAULT } from "../stages/engine-fault";
import { Deadline, realClock } from "../util/clock";
import { budgetOf } from "../util/budget";
import type { RunDeps } from "../run";
import { acceptRevision } from "./accept";
import { reviseAssets } from "./assets";
import { diffSpecs, type DiffOptions } from "./diff";
import { changesOf, coverParts } from "./cover";
import { foldNeverCut, keptLine } from "./fold";
import { holdDirection, wrongWay } from "./direction";
import { alreadyLines } from "./already";
import { areasOfPath, confineCheck, diffById, type DiffEntry } from "./confine";
import { keepsOf, type Keep } from "./keep";
import { holdPublished } from "./never-harder";
import { noSettle, settleStored } from "./settle";
import { getText, pathForKey, setText } from "../text/keys";
import { applyBalanceOps, backOffBias, biasBalance, biasFor, carriedBias, combineBias, resolveOps, type BossBias } from "./balance";
import { checkBossFight, confirmBalance, fits, type BossCheck, type CheckBossFight } from "./confirm";
import { COULD_NOT_FINISH, NO_FIT, OUT_OF_TIME, TOO_HARD, isDirect, reviseDirect } from "./direct";
import { carryOver, pinText } from "./pin";
import { editSections, type EditInput, type EditResult } from "./edit";
import { addedIds, cutAdded, cutStored, feedbackParagraph, playtestFinding, type SecondAttempt } from "./again";
import { carriedPaths, tellsTruth } from "./truth";
import { namedIds, namedThings, triage, type Triage } from "./triage";
import { requestLines, trueSuggestions } from "./answer";
import { GUARD_UNPROVEN, guardLines, wantsGuard } from "./guard";
import { askedAgainstMade } from "./asked";
import { leftOutForPeace } from "./peace";

export interface RevisionDeps extends RunDeps {
  verify?: (run: Run, sections: Sections) => Promise<RepairResult>;
  confirm?: typeof confirmBalance;
  check?: CheckBossFight;
  storedFails?: (stored: GameSpec) => Promise<boolean>;
  maxKeeps?: number;
}

export interface RevisionDebug {
  timings: Record<string, number>;
  notes: string[];
  crashes?: Run["crashes"];
  triage?: Triage;
  edit?: Pick<EditResult, "calls" | "failed" | "removed" | "renamed" | "labels" | "ignored" | "sizes">;
  path?: "direct" | "sections";
  direct?: { rewritten: string[]; renamed: [string, string][]; look: string[] };
  engine?: string[];
  playtest?: string[];
  keep?: { paths: string[]; ok: boolean };
  outside?: { path: string; areas: RevisionArea[] }[];
  balance: { notes: string[]; bias: BossBias; confirm?: string[]; keptAsPublished?: string[] };
  ladder?: string;
  second?: SecondAttempt;
  breakdown: ReturnType<CostMeter["breakdown"]>;
  totalMs: number;
}

const SUGGEST = {
  smaller: ["Ask for one smaller change at a time.", "Change a name or a line of dialogue.", "Make the game a little easier or harder."],
  unchanged: ["Name the character, place or thing you want changed.", "Say what should be different, such as \"make the final boss easier\"."],
} as const;

function prepare(input: RevisionInput, host: PipelineHost, deps: RunDeps) {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const log = deps.log ?? (() => {});
  const spec = input.bundle.spec;
  const d = decompile(spec);
  const family = spec.open && openWorldsEnabled(host.env) ? spec.open.family : undefined;
  let axes = family ? { ...d.axes, view: "top" as const } : d.axes;
  const budget = budgetOf(family ? { open: family } : {});
  const pace = timeProfile(host.env);
  const deadline = new Deadline(clock, deps.deadlineMs ?? (Number(host.env.PIPELINE_DEADLINE_MS) || Math.round(budget.deadlineMs * pace.deadlineScale)), pace.callScale);
  const baseModels = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => deadline.has(25_000), log });
  const had = normaliseThemes(spec.meta.themes ?? []);
  const asked = themesFromKeywords(input.prompt).filter((t) => !had.includes(t));
  const themes = normaliseThemes([...had, ...asked]);
  const policy: ContentPolicy = { themes, mature: !!input.mature && themes.length > 0 };
  if (policy.mature) axes = { ...axes, mature: true };
  const models = withTextStyle(withContentPolicy(baseModels, policy), writtenTextStyle(spec));
  const earlier = (input.earlier ?? []).map((e) => e.trim()).filter(Boolean);
  let lastPct = 0;
  const run: Run = {
    host, models, meter, clock, deadline, log, axes, preferences: [],
    textMode: host.env.PIPELINE_TEXT_PASS === "measure" ? "measure" : "fix",
    prompt: input.prompt, gameId: input.gameId, seed: spec.meta.seed, drawn: isDrawn(spec),
    timings: {}, notes: [],
    ...(family ? { open: family } : {}),
    creatorNotes: [...earlier, input.prompt].map((c) => `Change asked for: ${c}`).join("\n"),
    async progress(stage, status, pct, extra = {}) {
      pct = lastPct = Math.max(lastPct, Math.min(100, pct));
      try {
        await host.progress({ stage, status, pct, ...(extra.note ? { note: extra.note } : {}), ...(extra.reveal ? { reveal: extra.reveal } : {}), cost: meter.total() });
      } catch (err) {
        log(`[progress] host.progress threw: ${String((err as Error).message).slice(0, 120)}`);
      }
    },
  };
  return { run, meter, deadline, policy, asked, earlier, models };
}

export function sectionsOf(spec: GameSpec): Sections {
  const d = decompile(spec);
  return {
    brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}),
    sim: d.sim, runs: d.runs, feel: d.feel, hud: d.hud, text: d.text, ...(d.idea ? { idea: d.idea } : {}),
  };
}

function capLines(ordinary: string[], always: string[] = []): string[] {
  return capChangeLines(ordinary, { always });
}

const KEPT_LINE = /kept at (its|their) earlier strength/;
const MAP_LINE = /laid out again|new seed|rebuilt/i;

function valueAtPath(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const seg of path.split(".")) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)(?:\[(\d+)\]|\{([a-z0-9_]+)\})?$/.exec(seg);
    if (!m || cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[m[1]!];
    if (m[2] !== undefined) cur = Array.isArray(cur) ? cur[Number(m[2])] : undefined;
    else if (m[3] !== undefined) cur = Array.isArray(cur) ? cur.find((x) => (x as { id?: string } | undefined)?.id === m[3]) : undefined;
  }
  return cur;
}

function changeList(before: GameSpec, after: GameSpec, l: { said: string[]; always: string[]; own: string[]; tail: string[]; settled?: string[]; notDone?: string[] }, balance: { before: Record<string, number>; after: Record<string, number> }): { changes: string[] } {
  const cover = coverParts(before, after, [...l.said, ...l.always, ...l.own, ...l.tail], { balanceBefore: balance.before, balanceAfter: balance.after });
  const map = l.own.filter((x) => MAP_LINE.test(x));
  const kept = l.tail.filter((x) => KEPT_LINE.test(x));
  const ordinary = [...l.own.filter((x) => !MAP_LINE.test(x)), ...cover.other, ...l.tail.filter((x) => !KEPT_LINE.test(x))];
  const always = [...l.always, ...map, ...kept];
  if (!ordinary.length && !always.length && !cover.balance.length) return { changes: [] };
  return { changes: capLines(ordinary, foldNeverCut([...(l.notDone ?? []), ...l.said, ...always, ...(l.settled ?? [])], cover.balance)) };
}

export function cutGates(stored: GameSpec, edited: GameSpec): string[] {
  const out: string[] = [];
  for (const r of stored.regions) {
    const now = edited.regions.find((x) => x.id === r.id);
    if (!now) continue;
    for (const c of r.connections) {
      if (!c.gate || !edited.regions.some((x) => x.id === c.to)) continue;
      const still = now.connections.find((x) => x.to === c.to);
      if (still && !still.gate) out.push(`regions{${r.id}}.connections{${c.to}}.gate`);
    }
  }
  for (const o of stored.objects) {
    const now = edited.objects.find((x) => x.id === o.id);
    if (o.gate && now && !now.gate) out.push(`objects{${o.id}}.gate`);
  }
  return out;
}

const OPEN_WORDS = /\b(open|opened|unlock|unlocked|unlocks|no gate|without (a |the )?(gate|lock|key)|remove (the |a )?(gate|lock))\b/i;
const REMOVE_WORDS = /\b(remove|delete|get rid of|cut|drop|take out|without)\b/i;

export function winTarget(spec: GameSpec): { ids: string[]; name: string } | null {
  const w = spec.win;
  if (w.kind === "boss" && w.ref) {
    const b = spec.bosses.find((x) => x.id === w.ref);
    const arena = spec.regions.find((r) => r.boss === w.ref);
    return b ? { ids: [b.id, ...(arena ? [arena.id] : [])], name: b.name } : null;
  }
  const q = (w.kind === "quest" ? spec.quests.find((x) => x.id === w.ref) : undefined) ?? spec.quests.find((x) => x.mission?.kind === "finale");
  if (!q) return null;
  const boss = [...q.stages].reverse().find((st) => st.objective.type === "defeat" && spec.bosses.some((b) => b.id === st.objective.ref))?.objective.ref;
  const arena = boss ? spec.regions.find((r) => r.boss === boss)?.id : undefined;
  return { ids: [q.id, ...(boss ? [boss] : []), ...(arena ? [arena] : [])], name: q.title };
}

const nameOf = (spec: GameSpec, id: string) => namedThings(spec).find((x) => x.id === id)?.name ?? id;

function cannotRemoveWin(name: string): Omit<RevisionOutput, "cost" | "areas" | "changes"> {
  return {
    outcome: "unsupported",
    reason: `${name} is needed to win the game, so it can't be removed. Your game is unchanged.`,
    suggestions: [`Make ${name} easier or harder.`, `Rename ${name} or change how it looks.`, "Change what happens on the way to the end."],
  };
}

function uncovered(e: EditResult): string[] {
  return e.failedLabels.filter((l) => {
    const prefix = l.replace(/_(text|look)$/, "");
    return !e.labels.some((x) => x !== l && !e.failedLabels.includes(x) && x.replace(/_(text|look)$/, "") === prefix && !/_(text|look)$/.test(x));
  });
}

function bossFeel(bias: BossBias, before: BossBias): NonNullable<DiffOptions["bossFeel"]> {
  const out: NonNullable<DiffOptions["bossFeel"]> = {};
  for (const [id, f] of Object.entries(bias)) {
    const b = before[id];
    if (b && b.hp === f.hp && b.damage === f.damage) continue;
    const was = b ? b.hp * b.damage : 1;
    out[id] = f.hp * f.damage < was ? "easier" : "harder";
  }
  for (const id of Object.keys(before)) if (!bias[id]) out[id] = before[id]!.hp * before[id]!.damage < 1 ? "harder" : "easier";
  return out;
}

export async function rebuildsToItself(run: Pick<Run, "seed" | "axes">, before: GameSpec, original: Sections): Promise<{ ok: boolean; paths: string[]; had?: string[]; diffs?: DiffEntry[] }> {
  try {
    const first = build(run, original).spec;
    const baseline = carryOver(before, build(run, pinText(before, original, first)).spec);
    const diffs = diffById(before, baseline).filter((d) => areasOfPath(d.path) !== "any");
    const paths = diffs.map((d) => d.path);
    const [was, now] = await Promise.all([runVerify(before, { staticOnly: true }), runVerify(baseline, { staticOnly: true })]);
    const had = new Set(blocking(was.report).map((i) => `${i.code}|${i.path}`));
    const broken = blocking(now.report).filter((i) => !had.has(`${i.code}|${i.path}`)).map((i) => `static ${i.code} ${i.path}`);
    return { ok: !paths.length && !broken.length, paths: [...paths, ...broken], had: [...new Set(blocking(was.report).map((i) => i.code))], ...(broken.length ? {} : { diffs }) };
  } catch (err) {
    return { ok: false, paths: [`build: ${String((err as Error).message).slice(0, 120)}`] };
  }
}

export async function rebuildGate(run: Pick<Run, "seed" | "axes">, before: GameSpec, original: Sections, maxKeeps = MAX_KEEPS): Promise<{ ok: boolean; paths: string[]; had?: string[]; keep?: Keep[] }> {
  const plain = await rebuildsToItself(run, before, original);
  if (plain.ok || !plain.diffs?.length || plain.diffs.length > maxKeeps) return plain;
  const keep = keepsOf(before, plain.diffs);
  const kept = await rebuildsToItself(run, before, { ...original, keep });
  return kept.ok ? { ...kept, keep } : { ...plain, keep };
}

const OLDER_GAME = "We can't add or remove things in this game yet. You can still change its text, its difficulty and how it looks.";

const NOT_REBUILT = "Only the difficulty was changed: adding, removing or reworking things can't be done in this game yet.";

const NOTHING_TO_CHANGE = "We did not find a change to make for that request, so nothing was changed.";

const MAX_KEEPS = 80;

export async function runRevisionDetailed(input: RevisionInput, host: PipelineHost, deps: RevisionDeps = {}): Promise<{ output: RevisionOutput; debug: RevisionDebug }> {
  const { run, meter, deadline, policy, asked } = prepare(input, host, deps);
  const before = parseSpec(structuredClone(input.bundle.spec));
  input = { ...input, bundle: { ...input.bundle, spec: before } };
  const reviewPaths = new Set<string>();
  const noteReview = (pre: GameSpec, post: GameSpec): GameSpec => {
    for (const d of diffById(pre, post)) if (typeof d.before === "string" && typeof d.after === "string") reviewPaths.add(d.path);
    return post;
  };
  const reviewLine = () => (reviewPaths.size ? [`Rewrote ${reviewPaths.size === 1 ? "1 line" : `${reviewPaths.size} lines`} to keep the game inside the content rules.`] : []);
  const debug: RevisionDebug = { timings: run.timings, notes: run.notes, balance: { notes: [], bias: {} }, breakdown: [] as unknown as RevisionDebug["breakdown"], totalMs: 0 };
  let editCalls = 0;
  let areas: RevisionArea[] = [];
  let tri: Triage | undefined;
  const done = async (o: Omit<RevisionOutput, "cost" | "areas" | "changes"> & { changes?: string[] }, extra: { ladder?: string; newSlots?: number } = {}) => {
    if (tri && (o.outcome === "unsupported" || o.outcome === "refused")) {
      const offers = tri.offers ?? [];
      o = { ...o, suggestions: [...offers, ...trueSuggestions((o.suggestions ?? []).filter((x) => !offers.includes(x)), tri)] };
    }
    const told = tri && o.outcome !== "published" ? requestLines(tri) : undefined;
    if (told && o.reason) for (const l of [...told.first, ...told.last]) if (!o.reason!.includes(l)) o = { ...o, reason: `${o.reason} ${l}` };
    const out: RevisionOutput = {
      ...o, areas, changes: o.changes ?? [], cost: meter.total(),
      worked: editCalls > 0 || extra.ladder !== undefined,
      ...(o.outcome !== "published" ? { uncounted: true } : {}),
      ...(asked.length ? { mature: asked } : {}),
      stats: { ms: deadline.elapsed(), editCalls, ...(extra.ladder ? { ladder: extra.ladder } : {}), ...(extra.newSlots !== undefined ? { newSlots: extra.newSlots } : {}) },
    };
    await run.progress("publish", "done", 100, { note: o.outcome === "published" ? "Your change is ready" : "Nothing was changed" });
    debug.breakdown = meter.breakdown();
    debug.totalMs = deadline.elapsed();
    debug.crashes = run.crashes;
    return { output: out, debug };
  };

  const confirmHeld = async (stored: GameSpec, edited: GameSpec, proven: Record<string, number>): Promise<string | undefined> => {
    const harder = resolveOps(stored, tri?.balance ?? []).filter((o) => o.direction === "harder" && o.aspect !== "speed");
    if (!harder.length) return undefined;
    const miss = wrongWay(stored, edited, harder, input.bundle.balance ?? {}, proven).filter((m) => m.paths.some((p) => p.startsWith("balance.")));
    if (!miss.length) return undefined;
    debug.balance.confirm = [...(debug.balance.confirm ?? []), `not harder than stored after the playtest: ${miss.map((m) => `${m.name} (${m.paths.join(", ")})`).join("; ")}`];
    const whole = harder.some((o) => o.target === "game");
    const m = miss[0]!;
    const who = whole ? "the game" : bossInSentence(m.name, { person: edited.npcs.some((n) => n.name.trim() === m.name.trim()) });
    return `We could not make ${who} harder: our test player could not get through it any stronger than it is now, so we did not publish it. Your game is unchanged.`;
  };

  await run.progress("intake", "running", 5, { note: "Reading your change" });
  tri = await triage(run, before, input.prompt, input.earlier ?? []);
  debug.triage = tri;
  areas = tri.areas;
  if (tri.refused) return done({ outcome: "refused", reason: "That change can't be made here, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
  if (limitHits(before).length) return done({ outcome: "refused", reason: LIMITS_BEFORE, suggestions: [] });
  if (!tri.supported) return done({ outcome: "unsupported", reason: tri.reason, suggestions: tri.suggestions });
  if (!tri.areas.length && tri.missing.length) return done({ outcome: "unsupported", reason: `${requestLines(tri).last.join(" ")} Your game is unchanged.`, suggestions: [...(tri.offers ?? []), ...tri.suggestions] });
  const told = requestLines(tri);
  const nothing = (changes: string[]) => changes.every((l) => told.first.includes(l) || told.last.includes(l) || l.startsWith("Not done: "));
  const already = told.first.length ? [] : alreadyLines(before, input.prompt, tri.renames);
  const nothingChanged = [...told.first, ...already].join(" ") || NOTHING_TO_CHANGE;
  await run.progress("intake", "done", 10);

  const win = winTarget(before);
  const hit = win && REMOVE_WORDS.test(input.prompt) ? namedIds(before, input.prompt).find((id) => win.ids.includes(id)) : undefined;
  if (hit) return done(cannotRemoveWin(nameOf(before, hit)));

  const direct = async (tri: Triage, also: string[] = []) => {
    debug.path = "direct";
    const edit = (from: GameSpec) => reviseDirect(run, { ...input, bundle: { ...input.bundle, spec: from } }, tri, { ...(deps.confirm ? { confirm: deps.confirm } : {}), ...(deps.check ? { check: deps.check } : {}), stored: before, review: async (s) => noteReview(s, markMature((await contentReview(run, s, policy)).spec, policy)), limits: (s) => limitHits(s).length > 0 });
    let mend = before.open ? noSettle(before) : await settleStored(before);
    let d = await edit(mend.spec);
    editCalls = d.editCalls;
    if (mend.codes.length && d.outcome === "unproven" && d.report && run.deadline.has(budgetOf(run).fullVerifyMs)) {
      run.notes.push(`revise: not proved with the stored game's own ${mend.codes.join(", ")} settled; edited as stored`);
      mend = noSettle(before);
      d = await edit(before);
      editCalls += d.editCalls;
    }
    const base = mend.spec;
    if (mend.codes.length) run.notes.push(`revise: settled the stored game's own ${mend.codes.join(", ")} (${mend.paths.length} paths)`);
    debug.direct = { rewritten: d.rewritten, renamed: d.renamed, look: d.look };
    debug.balance.bias = d.bias;
    debug.balance.confirm = d.confirm;
    if (d.outcome === "refused" && d.limits) return done({ outcome: "refused", reason: LIMITS_AFTER, suggestions: [] }, { ladder: "direct" });
    if (d.outcome === "refused") return done({ outcome: "refused", reason: "That change can't be made here, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
    if (d.outcome === "unchanged" && tri.balance.length && nothingChanged === NOTHING_TO_CHANGE) {
      const names = [...new Set(tri.balance.map((b) => (b.ref ? nameOf(base, b.ref) : "")).filter(Boolean))];
      if (names.length) return done({ outcome: "unchanged", reason: `This game has no setting we could move to make that change to ${names.slice(0, 3).join(" and ")}, or the setting is already as far as it goes. Nothing was changed.`, suggestions: [...SUGGEST.unchanged] });
    }
    if (d.outcome === "unchanged") return done({ outcome: "unchanged", reason: nothingChanged, suggestions: [...SUGGEST.unchanged] });
    if (d.outcome === "unproven") return done({ outcome: "unproven", reason: d.reason ?? COULD_NOT_FINISH, suggestions: [...SUGGEST.smaller], ...(d.report ? { report: d.report } : {}) }, { ladder: "direct" });
    await run.progress("assets", "running", 90, { note: "Finding art for anything new" });
    const art = await reviseAssets(run, input.bundle, d.spec);
    await run.progress("assets", "done", 95);
    const edited = parseSpec(art.spec);
    if (limitHits(edited).length) return done({ outcome: "refused", reason: LIMITS_AFTER, suggestions: [] }, { ladder: "direct" });
    const made = await askedAgainstMade(run, tri, input.prompt, base, edited, { before: input.bundle.balance ?? {}, after: d.balance });
    if (made.none) return done({ outcome: "unsupported", reason: made.none, suggestions: [...SUGGEST.smaller] }, { ladder: "direct" });
    const truth = await tellsTruth(base, edited);
    if (truth.stop) return done({ ...truth.stop, outcome: "unsupported" }, { ladder: "direct" });
    const after = truth.spec;
    const fixedByTruth = carriedPaths(edited, after);
    const held = holdDirection(base, after, tri.balance, input.bundle.balance ?? {}, d.balance);
    if (held.reason) return done({ outcome: "unproven", reason: held.reason, suggestions: [...SUGGEST.smaller], ...(d.report ? { report: d.report } : {}) }, { ladder: "direct" });
    const heldDirect = await confirmHeld(base, after, d.balance);
    if (heldDirect) return done({ outcome: "unproven", reason: heldDirect, suggestions: [...SUGGEST.smaller], ...(d.report ? { report: d.report } : {}) }, { ladder: "direct" });
    const { changes } = changeList(base, after, {
      said: [...told.first, ...already], notDone: made.lines, always: [...truth.lines, ...told.last, ...also, ...retunedLines(after, d.retuned), ...reviewLine()],
      own: diffSpecs(base, after, { bossFeel: bossFeel(d.bias, d.carried) }), tail: tri.balance.length ? proofLines(after, d.report, d.checks, held.restored, { before: base, balanceBefore: input.bundle.balance ?? {}, balanceAfter: held.balance }) : [],
      settled: mend.lines.map((l) => d.renamed.reduce((x, [from, to]) => x.replaceAll(from, to), l)),
    }, { before: input.bundle.balance ?? {}, after: held.balance });
    if (!changes.length || nothing(changes)) return done({ outcome: "unchanged", reason: nothingChanged, suggestions: [...SUGGEST.unchanged] }, { ladder: "direct" });
    const outside = confineCheck(base, after, areas).outside.filter((o) => !reviewPaths.has(o.path) && !fixedByTruth.has(o.path));
    if (outside.length) {
      debug.outside = outside.slice(0, 20);
      return done({ outcome: "unproven", reason: OUTSIDE, suggestions: [...SUGGEST.smaller] }, { ladder: "direct" });
    }
    const fin = await finishRevision(run, input, { spec: after, resolved: art.resolved }, shippedReport(d.report!, held.restored), held.balance, tri.balance.length === 0);
    return done({ outcome: "published", bundle: fin.bundle, report: d.report!, changes, ...(fin.reference ? { reference: fin.reference } : {}) }, { ladder: "direct", newSlots: art.newSlots });
  };
  if (isDirect(tri)) return direct(tri);
  debug.path = "sections";

  const settled = await settleStored(before);
  const base = settled.spec;
  if (settled.codes.length) run.notes.push(`revise: settled the stored game's own ${settled.codes.join(", ")} (${settled.paths.length} paths)`);
  const carried = carriedBias(input.bundle.balance, base);
  let spec = base;
  let bias = carried;
  if (tri.balance.length) {
    const b = applyBalanceOps(base, tri.balance);
    spec = b.spec;
    debug.balance.notes = b.notes;
    bias = combineBias(carried, biasFor(base, tri.balance));
  }
  debug.balance.bias = bias;
  const original = sectionsOf(base);
  let sections = spec === base ? structuredClone(original) : sectionsOf(spec);
  const same = await rebuildGate(run, base, original, deps.maxKeeps);
  if (same.keep) {
    debug.keep = { paths: same.keep.map((k) => k.path).slice(0, 40), ok: same.ok };
    if (same.ok) {
      original.keep = same.keep;
      sections.keep = structuredClone(same.keep);
      run.notes.push(`revise: ${same.keep.length} values of the stored game kept through the rebuild`);
    }
  }
  if (!same.ok) {
    debug.engine = same.paths.slice(0, 20);
    const rest: Triage = { ...tri, areas: tri.areas.filter((a) => isDirect({ areas: [a], renameOnly: false })), adds: false };
    if (tri.balance.length && rest.areas.includes("balance")) {
      areas = rest.areas;
      return direct(rest, [NOT_REBUILT]);
    }
    return done({ outcome: "unsupported", preexisting: true, reason: OLDER_GAME, suggestions: ["Change a name or a line of dialogue.", "Make the game or a boss easier or harder.", "Change how a character or a place looks."] });
  }

  const editAreas = tri.areas.filter((a) => a !== "balance");
  let editInput: EditInput | undefined;
  let rewriteMs = 0;
  if (editAreas.length && !run.deadline.has(budgetOf(run).repairMs + budgetOf(run).fullVerifyMs)) {
    run.notes.push("revise: no time left for a rewrite and a full verification; nothing rewritten");
    return done({ outcome: "unproven", reason: NO_TIME_TO_REBUILD, suggestions: ["Try the same request again.", ...SUGGEST.smaller.slice(0, 1)] });
  }
  if (editAreas.length) {
    await run.progress("fill", "running", 15, { note: "Rewriting the parts you asked about" });
    editInput = { request: input.prompt, earlier: input.earlier ?? [], areas: editAreas, rename: tri.rename, spec, concerns: tri.concerns, adds: tri.adds };
    const t0 = run.clock.now();
    const edit = await editSections(run, sections, editInput);
    rewriteMs = run.clock.now() - t0;
    editCalls = edit.calls;
    debug.edit = { calls: edit.calls, failed: edit.failed, removed: edit.removed, renamed: edit.renamed, labels: edit.labels, ignored: edit.ignored, sizes: edit.sizes };
    if (edit.refused) return done({ outcome: "refused", reason: "That change can't be made here, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
    if (uncovered(edit).length) {
      run.log(`[revise] edit calls failed: ${edit.failedLabels.join(", ")}`);
      return done({ outcome: "unproven", reason: COULD_NOT_FINISH, suggestions: ["Try the same request again.", ...SUGGEST.smaller.slice(0, 1)] });
    }
    const win = winTarget(before);
    const gone = win ? edit.removed.find((id) => win.ids.includes(id)) : undefined;
    if (gone) return done(cannotRemoveWin(nameOf(before, gone)));
    sections = original.keep ? { ...edit.sections, keep: structuredClone(original.keep) } : edit.sections;
    await run.progress("fill", "done", 40);
  }
  const biasChanged = JSON.stringify(bias) !== JSON.stringify(carried);
  if (JSON.stringify(sections) === JSON.stringify(original) && !biasChanged && !wantsGuard(base, input.prompt)) {
    return done({ outcome: "unchanged", reason: nothingChanged, suggestions: [...SUGGEST.unchanged] });
  }

  type Done = typeof done;
  type Ended = Awaited<ReturnType<Done>>;
  type Retry = { retry: { o: Parameters<Done>[0]; extra: NonNullable<Parameters<Done>[1]>; finding: string[]; written: GameSpec } };
  type Unfinished = (finding: string[], written: GameSpec, o: Parameters<Done>[0], extra?: Parameters<Done>[1]) => Promise<Ended | Retry>;
  const prove = async (sections: Sections, done: Done, unfinished: Unfinished): Promise<Ended | Retry> => {
  sections = { ...sections, revision: { weapons: base.weapons.map((w) => w.id) } };
  const guard = wantsGuard(base, input.prompt);
  if (guard) {
    sections = { ...sections, guard: true };
    run.notes.push("revise: the request asks to lose when a guarded thing falls: every build defends a pylon and loses on its fall");
  }
  let written: GameSpec;
  try {
    written = build(run, sections).spec;
  } catch (err) {
    run.log(`[revise] compile failed: ${String((err as Error).message).slice(0, 200)}`);
    return done({ outcome: "unproven", reason: "That change didn't fit together into a working game, so your game is unchanged.", suggestions: [...SUGGEST.smaller] });
  }
  const cameBack = (s: GameSpec) => (debug.edit?.removed ?? []).map((id) => namedThings(s).find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x);
  const notRemoved = (back: { name: string }[]) => done({ outcome: "unproven", reason: `We could not remove ${back.map((x) => x.name).join(" and ")}: the rest of the game needs ${back.length > 1 ? "them" : "it"} to hold together. Your game is unchanged.`, suggestions: [`Change ${back[0]!.name} instead of removing it.`, ...SUGGEST.smaller.slice(0, 1)] });
  if (cameBack(written).length) return notRemoved(cameBack(written));
  await run.progress("verify", "running", 45, { note: "Playtesting the new version" });
  const pinned = pinText(base, sections, written);
  let rr: RepairResult;
  try {
    rr = await (deps.verify ?? verifyAndRepair)(run, pinned);
  } catch (err) {
    if (!(err instanceof PipelineError)) throw err;
    run.log(`[revise] verification failed: ${err.message}`);
    if (err.detail?.code === ENGINE_FAULT) return done({ outcome: "unproven", reason: TEST_PLAYER_CRASHED, suggestions: ["Try the same request again later."] }, { ladder: "failed" });
    if (guard) return done({ outcome: "unproven", reason: GUARD_UNPROVEN, suggestions: [...SUGGEST.smaller] }, { ladder: "failed" });
    if (settled.codes.length) return unfinished(playtestFinding({ error: err }), written, { outcome: "unproven", reason: NOT_FINISHED_WITH_IT, suggestions: [...SUGGEST.smaller] }, { ladder: "failed" });
    return unfinished(playtestFinding({ error: err }), written, { outcome: "unproven", reason: "We couldn't keep the game playable with that change, so your game is unchanged.", suggestions: [...SUGGEST.smaller] }, { ladder: "failed" });
  }
  debug.ladder = rr.ladder.path;
  if (guard && (!["first", "code"].includes(rr.ladder.path) || !guardLines(base, rr.spec).length)) {
    debug.playtest = rr.ladder.runs.slice(0, 4);
    return done({ outcome: "unproven", reason: GUARD_UNPROVEN, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
  }
  const ladderWorked = rr.ladder.steps.length > 0 || !["first", "code"].includes(rr.ladder.path);
  if (before.open && settled.codes.length && ladderWorked) {
    run.notes.push(`revise: the settled game needed the ladder (${rr.ladder.path}); not published`);
    const hadIds = new Set([...base.quests, ...base.regions, ...base.enemies, ...base.bosses, ...base.npcs, ...base.items].map((x) => x.id));
    const cutIds = rr.ladder.cut.flatMap((c) => c.match(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g) ?? []);
    if (cutIds.length && cutIds.every((id) => !hadIds.has(id))) {
      return unfinished(playtestFinding({ rr, cutNew: cutIds }), written, { outcome: "unproven", reason: NEW_NOT_FINISHED, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
    }
    return done({ outcome: "unsupported", preexisting: true, reason: ENGINE_REPAIR, suggestions: [...ENGINE_SUGGEST], report: rr.report }, { ladder: rr.ladder.path });
  }
  const cutNew = ladderWorked ? cutAdded(base, written, rr.spec) : [];
  if (cutNew.length) return unfinished(playtestFinding({ rr, cutNew }), written, { outcome: "unproven", reason: NEW_NOT_FINISHED, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
  if (cameBack(rr.spec).length) return notRemoved(cameBack(rr.spec));
  const cutOld = ladderWorked && !tri.parts?.some((x) => x.kind === "remove") ? cutStored(base, written, rr.spec) : [];
  if (cutOld.length) return unfinished(playtestFinding({ rr, cutNew: [] }), written, { outcome: "unproven", reason: `${PLAYTEST_STRAY} Your game is unchanged.`, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });

  rr.spec = carryOver(base, rr.spec);
  const review = await contentReview(run, rr.spec, policy);
  rr.spec = noteReview(rr.spec, markMature(review.spec, policy));

  const heldPublished = holdPublished(rr.report.balance ?? {}, input.bundle.balance, rr.spec, tri.balance);
  if (heldPublished.kept.length) run.notes.push(`revise: kept as published, not raised by the new measurement: ${heldPublished.kept.join(", ")}`);
  debug.balance.keptAsPublished = heldPublished.kept;
  let balance = heldPublished.balance;
  if (Object.keys(bias).length) {
    const confirm = deps.confirm ?? confirmBalance;
    const check = deps.check ?? checkBossFight;
    const moved = (x: BossBias) => Object.keys({ ...x, ...carried }).filter((id) => JSON.stringify(x[id]) !== JSON.stringify(carried[id]));
    const weight = (x: BossBias, id: string) => (x[id]?.hp ?? 1) * (x[id]?.damage ?? 1);
    const asked = moved(bias);
    const harder = asked.some((id) => weight(bias, id) > weight(carried, id));
    const lines: string[] = [];
    let b = bias;
    let settled = false;
    let outOfTime = false;
    for (let tries = 0; tries < 6 && !settled; tries++) {
      if (tries > 0 && !run.deadline.has(budgetOf(run).fullVerifyMs)) {
        outOfTime = true;
        break;
      }
      const candidate = biasBalance(balance, b);
      await run.progress("verify", "running", 85, { note: "Playtesting the new difficulty" });
      const unfit: string[] = [];
      for (const id of moved(b)) {
        const c = await timed(run, "verify_human", async () => check(rr.spec, id, candidate));
        lines.push(`${id} ${JSON.stringify(b[id] ?? {})}: ${c.measured ? `${c.result!.verdict} (${c.result!.tries} tries, ${c.profile})` : "not measured"}`);
        if (!fits(c, weight(b, id) < weight(carried, id) ? "easier" : "harder")) unfit.push(id);
      }
      if (!unfit.length) {
        const c = await timed(run, "verify_confirm", () => confirm(rr.spec, candidate));
        lines.push(`${JSON.stringify(b)}: ${c.won ? "won" : "not won"} (${c.note})`);
        if (c.won) {
          balance = candidate;
          settled = true;
          break;
        }
        unfit.push(...moved(b));
      }
      const next = backOffBias(b, carried, unfit);
      if (JSON.stringify(next) === JSON.stringify(b)) break;
      b = next;
      if (asked.length && !moved(b).length) break;
    }
    debug.balance.bias = b;
    debug.balance.confirm = lines;
    if (!settled) return done({ outcome: "unproven", reason: outOfTime ? OUT_OF_TIME : `${harder ? TOO_HARD : NO_FIT} Your game is unchanged.`, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
    bias = b;
  }

  const verdict = acceptRevision({ before: base, written, after: rr.spec, report: rr.report, ladder: rr.ladder, areas });
  if (!verdict.ok) {
    const o = { outcome: "unproven" as const, reason: verdict.reason, suggestions: verdict.suggestions, report: rr.report };
    if (ladderWorked || verdict.reason.startsWith(COULD_NOT_PLAY)) return unfinished(playtestFinding({ rr, verdict: verdict.reason }), written, o, { ladder: rr.ladder.path });
    return done(o, { ladder: rr.ladder.path });
  }

  await run.progress("assets", "running", 90, { note: "Finding art for anything new" });
  const art = await reviseAssets(run, input.bundle, rr.spec);
  await run.progress("assets", "done", 95);
  const after = parseSpec(art.spec);
  const restored = restoreStrayText(base, after, areas);
  if (restored) run.notes.push(`revise: ${restored} stray text lines put back to their published wording`);
  const made = await askedAgainstMade(run, tri, input.prompt, base, after, { before: input.bundle.balance ?? {}, after: balance });
  const peace = leftOutForPeace(base, sections, after);
  const turnedAway = () => done({ outcome: "unsupported", reason: peace!.reason, suggestions: peace!.suggestions, report: rr.report }, { ladder: rr.ladder.path });
  if (made.none && peace) return turnedAway();
  if (made.none) return done({ outcome: "unsupported", reason: made.none, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
  if (peace) made.lines = [...made.lines.filter((l) => !peace.names.some((n) => l.includes(n))), peace.line];

  const feel = { bossFeel: bossFeel(bias, carried) };
  if (limitHits(after).length) return done({ outcome: "refused", reason: LIMITS_AFTER, suggestions: [] }, { ladder: rr.ladder.path });
  const truth = await tellsTruth(base, after);
  if (truth.stop) return done({ ...truth.stop, outcome: "unsupported" }, { ladder: rr.ladder.path });
  const fixedByTruth = carriedPaths(after, truth.spec);
  Object.assign(after, truth.spec);
  const held = holdDirection(base, after, tri.balance, input.bundle.balance ?? {}, balance);
  if (held.reason) return done({ outcome: "unproven", reason: held.reason, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
  const heldRebuilt = await confirmHeld(base, after, balance);
  if (heldRebuilt) return done({ outcome: "unproven", reason: heldRebuilt, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
  const listed = changeList(base, after, { said: [...told.first, ...already], notDone: made.lines, always: [...truth.lines, ...guardLines(base, after), ...told.last, ...(tri.balance.length ? [] : retuneLines(after, input.bundle.balance ?? {}, held.balance)), ...reviewLine()], own: diffSpecs(base, after, feel), tail: [], settled: settled.lines }, { before: input.bundle.balance ?? {}, after: held.balance });
  const own = listed.changes;
  if (peace && nothing(own.filter((l) => !settled.lines.includes(l))) && !guardLines(base, after).length) return turnedAway();
  if ((!own.length || nothing(own)) && !guardLines(base, after).length) return done({ outcome: "unchanged", reason: nothingChanged, suggestions: [...SUGGEST.unchanged] }, { ladder: rr.ladder.path });
  const had = new Set(same.had ?? []);
  const ENGINE_FIXES: [string[], RegExp][] = [
    [["open.finale_open", "open.key_opens_nothing"], /^regions\{[^}]+\}\.connections\b|^items\{[^}]+\}\.kind$/],
    [["open.win_not_finale"], /^win\.(kind|ref|n)$/],
    [["quest.activate_invalid"], /^objects\{[^}]+\}\.type$/],
  ];
  const engineFix = (path: string) => ENGINE_FIXES.some(([codes, re]) => codes.some((c) => had.has(c)) && re.test(path));
  const changes = own;
  const waveCounts = new Set(after.regions.filter((r) => r.waves && r.waves.count !== base.regions.find((x) => x.id === r.id)?.waves?.count).map((r) => r.waves!.count));
  const followsWaves = (o: { path: string; after?: unknown }) => /^quests\{[^}]+\}\.stages\[\d+\]\.objective\.n$/.test(o.path) && waveCounts.has(valueAtPath(after, o.path) as number);
  const followsMissions = (o: { path: string }) => !!base.open && areas.includes("missions") && /^regions\{[^}]+\}\.beats(\[|\.|$)/.test(o.path);
  const outside: { path: string; areas: RevisionArea[] }[] = confineCheck(base, after, areas).outside.filter((o) => !engineFix(o.path) && !reviewPaths.has(o.path) && !fixedByTruth.has(o.path) && !followsWaves(o) && !followsMissions(o) && !(guard && o.path === "meta.gen"));
  if (!OPEN_WORDS.test(input.prompt)) {
    for (const path of cutGates(base, after)) if (!outside.some((o) => o.path === path)) outside.push({ path, areas: ["places"] });
  }
  if (outside.length) {
    debug.outside = outside.slice(0, 20);
    if (rr.ladder.steps.length || !["first", "code"].includes(rr.ladder.path)) {
      const storedFails = deps.storedFails ?? (async (g: GameSpec) => blocking((await timed(run, "verify_full_before", () => runVerify(g, {}))).report).length > 0);
      const old = (same.had?.length ?? 0) > 0 || !run.deadline.has(budgetOf(run).fullVerifyMs) || (await storedFails(base));
      if (!old) {
        debug.playtest = rr.ladder.runs.slice(0, 4);
        return unfinished(playtestFinding({ rr }), written, { outcome: "unproven", reason: `${PLAYTEST_STRAY} Your game is unchanged.`, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
      }
      return done({ outcome: "unsupported", preexisting: true, reason: ENGINE_REPAIR, suggestions: [...ENGINE_SUGGEST], report: rr.report }, { ladder: rr.ladder.path });
    }
    return done({ outcome: "unproven", reason: OUTSIDE, suggestions: [...SUGGEST.smaller], report: rr.report }, { ladder: rr.ladder.path });
  }
  const fin = await finishRevision(run, input, { spec: after, resolved: art.resolved }, shippedReport(rr.report, held.restored), held.balance, !areas.includes("balance") && !held.restored.length);
  return done({ outcome: "published", bundle: fin.bundle, report: rr.report, changes, ...(fin.reference ? { reference: fin.reference } : {}) }, { ladder: rr.ladder.path, newSlots: art.newSlots });
  };

  const first = await prove(sections, done, async (finding, written, o, extra = {}) => {
    if (!editInput) return done(o, extra);
    if (!run.deadline.has(rewriteMs + budgetOf(run).fullVerifyMs)) {
      debug.second = { ran: false, first: o.reason ?? "", finding };
      run.notes.push("revise: no second attempt, no time for another rewrite and a full verification");
      return done(o, extra);
    }
    return { retry: { o, extra, finding, written } };
  });
  if (!("retry" in first)) return first;
  return secondAttempt(first.retry);

  async function secondAttempt(r: Retry["retry"]): Promise<Ended> {
    const second: SecondAttempt = { ran: true, first: r.o.reason ?? "", finding: r.finding };
    debug.second = second;
    run.notes.push(`revise: second attempt after the playtest could not finish the first (${r.finding.length} lines of finding)`);
    const firstEnd = (why: string, reason?: string) => {
      second.outcome = why;
      if (reason) second.reason = reason;
      return done(r.o, r.extra);
    };
    await run.progress("fill", "running", 50, { note: "Trying your change once more" });
    const ein = editInput!;
    const concerns = ein.concerns?.length ? [...new Set([...ein.concerns, ...addedIds(base, r.written)])] : ein.concerns;
    const again = await editSections(run, sections, { ...ein, spec: r.written, ...(concerns ? { concerns } : {}), feedback: feedbackParagraph(r.finding) });
    editCalls += again.calls;
    second.calls = again.calls;
    debug.edit = { calls: editCalls, failed: (debug.edit?.failed ?? 0) + again.failed, removed: [...new Set([...(debug.edit?.removed ?? []), ...again.removed])], renamed: [...(debug.edit?.renamed ?? []), ...again.renamed], labels: [...(debug.edit?.labels ?? []), ...again.labels], ignored: [...(debug.edit?.ignored ?? []), ...again.ignored], sizes: { ...debug.edit?.sizes, ...Object.fromEntries(Object.entries(again.sizes).map(([k, v]) => [`${k}#2`, v])) } };
    if (again.refused) return firstEnd("refused");
    if (uncovered(again).length) return firstEnd("edit calls failed", again.failedLabels.join(", "));
    const win = winTarget(before);
    if (win && again.removed.some((id) => win.ids.includes(id))) return firstEnd("removed the way to win");
    const next = original.keep ? { ...again.sections, keep: structuredClone(original.keep) } : again.sections;
    if (JSON.stringify(next) === JSON.stringify(sections)) return firstEnd("unchanged");
    const end = await prove(next, async (o, extra) => (o.outcome === "published" ? done(o, extra) : firstEnd(o.outcome, o.reason)), async (_f, _w, o) => firstEnd(o.outcome, o.reason));
    if ("retry" in end) return firstEnd("unproven");
    if (end.output.outcome === "published") second.outcome = "published";
    return end;
  }
}

export function limitHits(spec: GameSpec): { path: string; limit: number }[] {
  return collectText(spec).flatMap((t) => (t.text ? contentLimitHits(t.text).map((h) => ({ path: t.path, limit: h.limit })) : []));
}

const LIMITS_BEFORE = "This game has text that breaks the content rules that hold for every game, so it can't be edited. Your game is unchanged.";
const LIMITS_AFTER = "The new version would have text that breaks the content rules that hold for every game, so we did not make it. Your game is unchanged.";

export function restoreStrayText(before: GameSpec, after: GameSpec, areas: readonly RevisionArea[]): number {
  const check = confineCheck(before, after, areas);
  if (check.ok) return 0;
  let n = 0;
  for (const o of check.outside) {
    const pa = pathForKey(after, o.path);
    const pb = pathForKey(before, o.path);
    if (!pa || !pb) continue;
    const old = getText(before, pb);
    if (typeof old !== "string" || typeof getText(after, pa) !== "string") continue;
    if (setText(after, pa, old)) n++;
  }
  return n;
}

const NO_TIME_TO_REBUILD = "There was not enough time left to rebuild and playtest your game with that change, so nothing was changed. This did not use an edit. Your game is unchanged.";

const COULD_NOT_PLAY = "The new version could not be finished by our playtest";

const ENGINE_REPAIR = "To add or remove things in this game we have to rebuild it, and the engine's checks would now also change parts of it you did not ask about, so we did not make the change. This did not use an edit. Your game is unchanged. You can still change its text, its difficulty and how it looks.";
const NEW_NOT_FINISHED = "Our playtest could not finish what you asked to add, so we did not make the change. Your game is unchanged.";
const NOT_FINISHED_WITH_IT = "Our test player could not finish the game with that change in it, so we did not make it. Your game is unchanged.";
const TEST_PLAYER_CRASHED = "Our own test player stopped working while it checked your change, so we could not find out whether the game can still be finished. The fault is ours, not your request's. Your game is unchanged.";
const PLAYTEST_STRAY = "Our playtest could not finish the game with that change, and the repairs it needed would have changed parts of your game you did not ask about, so we did not make it.";
const ENGINE_SUGGEST = ["Change a name or a line of dialogue.", "Make the game or a boss easier or harder.", "Change how a character or a place looks."] as const;
const OUTSIDE = "The new version also changed parts of the game you did not ask about, so we did not publish it. Your game is unchanged.";

async function finishRevision(run: Run, input: RevisionInput, assets: { spec: GameSpec; resolved: GameBundle["assets"] }, report: VerifyReport, balance: Record<string, number>, keepHuman: boolean) {
  keepHud(input.bundle.spec, assets.spec);
  const fin = await finishGame({ run, report, assets, previous: input.bundle, keepHuman, card: { mature: !!input.mature } });
  fin.bundle.balance = balance;
  return fin;
}

function shippedReport(report: VerifyReport, restored: readonly string[]): VerifyReport {
  if (!restored.length || !report.human) return report;
  const { human: _measuredWithOtherNumbers, ...rest } = report;
  return rest as VerifyReport;
}

export function retuneLines(spec: GameSpec, before: Record<string, number>, after: Record<string, number>): string[] {
  const out: string[] = [];
  for (const t of [...spec.bosses, ...spec.enemies]) {
    const known = (k: string) => typeof before[`${t.id}.${k}`] === "number" && typeof after[`${t.id}.${k}`] === "number";
    const moved = (["damage", "hp"] as const).filter((k) => known(k) && Math.abs(after[`${t.id}.${k}`]! - before[`${t.id}.${k}`]!) > 0.004);
    if (!moved.length) continue;
    const say = moved.map((k) => {
      const down = after[`${t.id}.${k}`]! < before[`${t.id}.${k}`]!;
      return k === "damage" ? (down ? "hits softer" : "hits harder") : down ? "has less health" : "has more health";
    });
    const name = /^the /i.test(t.name) ? t.name : `the ${t.name}`;
    out.push(`Our playtest of the new version re-balanced ${name}, which now ${say.join(" and ")}: you did not ask for this, and it keeps the game one our test player can finish.`);
  }
  return out;
}

function retunedLines(spec: GameSpec, ids: readonly string[] | undefined): string[] {
  return (ids ?? []).map((id) => `Our playtest also re-balanced ${spec.bosses.find((b) => b.id === id)?.name ?? id}, so the game can still be finished.`);
}

export function proofLines(spec: GameSpec, report: { human?: { line?: string } } | undefined, checks: Record<string, BossCheck> | undefined, restored: readonly string[] = [], was?: { before: GameSpec; balanceBefore: Record<string, number>; balanceAfter: Record<string, number> }): string[] {
  if (restored.length) {
    const ids = [...new Set(restored.map((k) => k.replace(/\.(hp|damage)$/, "")))];
    const moved = was ? new Set(changesOf(was.before, spec, { balanceBefore: was.balanceBefore, balanceAfter: was.balanceAfter }).map((c) => c.thing.replace(/^(bosses|enemies):/, ""))) : new Set(ids);
    const say = (id: string) => {
      const b = spec.bosses.find((x) => x.id === id);
      const n = b?.name ?? spec.enemies.find((x) => x.id === id)?.name ?? id;
      return bossInSentence(n, { person: spec.npcs.some((p) => p.name.trim() === n.trim()) });
    };
    return keptLine(ids.filter((id) => !moved.has(id)).map(say));
  }
  if (report?.human?.line) return [report.human.line];
  return Object.entries(checks ?? {}).filter(([, c]) => c.measured && c.result).map(([id, c]) => {
    const name = spec.bosses.find((b) => b.id === id)?.name ?? id;
    const t = Math.max(1, Math.round(c.result!.tries));
    return `Our ${TEST_PLAYER[c.profile]} beat ${name} in about ${t} ${t === 1 ? "try" : "tries"}.`;
  });
}

export async function runRevision(input: RevisionInput, host: PipelineHost): Promise<RevisionOutput> {
  const { output, debug } = await runRevisionDetailed(input, host);
  return { ...output, record: revisionRecord(output, debug) };
}

export function revisionRecord(output: RevisionOutput, debug: RevisionDebug): NonNullable<RevisionOutput["record"]> {
  return {
    notes: debug.notes,
    timings: debug.timings,
    totalMs: debug.totalMs,
    breakdown: debug.breakdown,
    ...(output.report ? { report: output.report } : {}),
    ...(debug.crashes?.length ? { crashes: debug.crashes } : {}),
    ...(debug.ladder ? { repair: { ladder: debug.ladder } } : {}),
    revision: {
      outcome: output.outcome,
      ...(output.reason ? { reason: output.reason } : {}),
      areas: output.areas,
      worked: output.worked ?? false,
      ...(output.preexisting ? { preexisting: true } : {}),
      ...(debug.path ? { path: debug.path } : {}),
      ...(debug.triage ? { triage: debug.triage } : {}),
      ...(debug.keep ? { keep: debug.keep } : {}),
      ...(debug.engine ? { rebuildDiffers: debug.engine } : {}),
      ...(debug.outside ? { outside: debug.outside } : {}),
      ...(debug.playtest ? { playtest: debug.playtest } : {}),
      ...(debug.second ? { second: debug.second } : {}),
      ...(debug.edit ? { edit: debug.edit } : {}),
      ...(debug.direct ? { direct: debug.direct } : {}),
      balance: debug.balance,
    },
  };
}
