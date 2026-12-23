import { parseSpec, SIM_BOSS_BODY, SIM_DEFEND, SIM_DRIVE_FLOOR, SIM_ESCAPE_ALIVE, SIM_VERSION, type Difficulty, type GameBundle, type GameSpec, type HumanOptions, type HumanReport, type PipelineHost, type Issue, type VerifyReport } from "@gen/spec";
import { runVerify } from "./adapters/verify";
import { playCalibration } from "./calibration";
import { budgetOf } from "./util/budget";
import { blocking, verdict } from "./stages/fixes";
import { openVerdict } from "./stages/open-ladder";
import { gateFix, KNOWN_IN_STORED, pylonFix, settleByCode, SOURCE_CODES, sourceFix, winFix } from "./stages/repair";
import { diffSpecs } from "./revise/diff";
import { biasBalance, carriedBias } from "./revise/balance";
import { changedPlaces, storedRepairLines } from "./stored-lines";

export interface RebalanceOptions {
  difficulty?: Difficulty;
  acceptSpecFixes?: boolean;
  known?: string[];
  human?: HumanOptions;
}

export interface RebalanceResult {
  bundle: GameBundle;
  report: VerifyReport;
  kept: string[];
  changed: boolean;
}

export type RebalanceCode = "unplayable" | "not_played" | "boss_hard" | "spec_changed";

export class RebalanceError extends Error {
  constructor(
    readonly code: RebalanceCode,
    message: string,
    readonly report?: VerifyReport,
  ) {
    super(message);
    this.name = "RebalanceError";
  }
}

export async function rebalanceBundle(bundle: GameBundle, options: RebalanceOptions = {}): Promise<RebalanceResult> {
  const raw: GameSpec = options.difficulty && bundle.spec.meta.difficulty !== options.difficulty ? { ...bundle.spec, meta: { ...bundle.spec.meta, difficulty: options.difficulty } } : bundle.spec;
  const input = parseSpec(raw);
  const { spec: verified, report } = await runVerify(input, { ...(options.human ? { human: options.human } : {}), ...(options.known?.length ? { known: options.known } : {}) });

  const specFixed = JSON.stringify(verified) !== JSON.stringify(input);
  if (specFixed && !options.acceptSpecFixes) {
    const fixes = report.issues.filter((i) => i.fixed).map((i) => i.code);
    throw new RebalanceError("spec_changed", `Verification changed the stored spec (${[...new Set(fixes)].join(", ") || "normalised"}); pass acceptSpecFixes to ship the fixed spec.`, report);
  }
  if (!report.playtests.length) throw new RebalanceError("not_played", "No playtests ran, so there is nothing to balance against.", report);
  const pass = verified.open ? openVerdict(verified, report).pass : verdict(report).pass;
  if (!pass) {
    const errs = blocking(report).map((i) => `${i.code}: ${i.message.slice(0, 120)}`);
    throw new RebalanceError("unplayable", `The re-verified game would not ship: ${errs.slice(0, 3).join(" | ") || "the bot did not win"}`, report);
  }
  const hard = report.human?.bosses.filter((b) => b.verdict === "hard") ?? [];
  if (hard.length) {
    throw new RebalanceError("boss_hard", `The ${report.human!.profile} profile still finds ${hard.map((b) => b.ref).join(", ")} too hard after balancing.`, report);
  }

  const spec = specFixed ? verified : raw;
  const harderAsked = !!options.difficulty && RANK[options.difficulty] > RANK[bundle.spec.meta.difficulty ?? "standard"];
  const { balance: fresh, kept } = harderAsked ? { balance: report.balance, kept: [] } : neverHarder(report.balance, bundle.balance, spec);
  const next: GameBundle = { spec, assets: bundle.assets, balance: withCreatorBias(fresh, bundle.balance, spec), ...(report.human ? { human: report.human } : {}) };
  const balanceChanged = !sameBalance(bundle.balance, next.balance);
  const changed = spec !== bundle.spec || balanceChanged || (!sameHuman(bundle.human, next.human) && !(kept.length && !balanceChanged));
  return { bundle: next, report, changed, kept };
}

const RANK: Record<Difficulty, number> = { relaxed: 0, standard: 1, tough: 2 };

export function neverHarder(fresh: Record<string, number>, stored: Record<string, number> | undefined, spec: GameSpec): { balance: Record<string, number>; kept: string[] } {
  const bias = carriedBias(stored, spec);
  const published: Record<string, number> = {};
  for (const [k, v] of Object.entries(stored ?? {})) {
    if (k.startsWith(BIAS_PREFIX)) continue;
    const m = /^(.+)\.(hp|damage)$/.exec(k);
    const b = m ? bias[m[1]!]?.[m[2] as "hp" | "damage"] : undefined;
    published[k] = b ? Math.round((v / b) * 1000) / 1000 : v;
  }
  const out: Record<string, number> = { ...fresh };
  const kept: string[] = [];
  for (const k of new Set([...Object.keys(published), ...Object.keys(fresh)])) {
    const p = published[k] ?? 1;
    const f = fresh[k] ?? 1;
    if (p < f - 1e-3) {
      out[k] = p;
      kept.push(k);
    }
  }
  return { balance: out, kept: kept.sort() };
}

export const BIAS_PREFIX = "bias.";
function creatorBias(balance: Record<string, number> | undefined): Record<string, number> {
  return Object.fromEntries(Object.entries(balance ?? {}).filter(([k]) => k.startsWith(BIAS_PREFIX)));
}

export function withCreatorBias(fresh: Record<string, number>, stored: Record<string, number> | undefined, spec: GameSpec): Record<string, number> {
  const scaled = Object.fromEntries(Object.entries(biasBalance(fresh, carriedBias(stored, spec))).filter(([k]) => !k.startsWith(BIAS_PREFIX)));
  return { ...scaled, ...creatorBias(stored) };
}

export function sameBalance(a: Record<string, number> | undefined, b: Record<string, number> | undefined): boolean {
  const ka = Object.keys(a ?? {}).sort();
  const kb = Object.keys(b ?? {}).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a![k] === b![k]);
}

export function sameHuman(a: HumanReport | undefined, b: HumanReport | undefined): boolean {
  if (!a || !b) return !a && !b;
  const strip = ({ ms: _ms, ...rest }: HumanReport) => rest;
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

export interface ReverifyResult {
  ok: boolean;
  bundle?: GameBundle;
  notes: string[];
  codes?: string[];
  repaired?: string[];
  conditions?: string[];
  repairsNotKept?: boolean;
  simChanged?: string[];
}

export const reverifyClockMs = (spec: GameSpec): number => {
  const b = budgetOf(spec.open ? { open: spec.open.family } : {});
  return b.fullVerifyMs + b.ladderGraceMs / 2;
};

export async function reverifyHuman(spec: GameSpec, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<HumanOptions> {
  if (env.PIPELINE_HUMAN === "0") return { off: true };
  const cal = await playCalibration({ env, ...(play?.playData ? { playData: () => play.playData!() } : {}) });
  return { clockMs: reverifyClockMs(spec), ...(cal ? { calibration: cal } : {}) };
}

export interface ReverifyOptions {
  sim?: "current";
}

export interface SimChange {
  v: number;
  line: string;
  for?: (spec: GameSpec) => boolean;
}

const drivesOnLand = (spec: GameSpec): boolean => !!spec.open && (spec.vehicles ?? []).length > 0;
const hasDefendStep = (spec: GameSpec): boolean => spec.quests.some((q) => q.stages.some((st) => st.objective.type === "defend"));

export const SIM_CHANGES: SimChange[] = [
  { v: SIM_BOSS_BODY, for: (spec) => (spec.bosses ?? []).length > 0, line: "Bosses now hurt you only when they attack: touching a boss while it rests or gets ready does no damage." },
  { v: SIM_DRIVE_FLOOR, for: drivesOnLand, line: "Every land vehicle you drive is now faster than running, and the vehicle your next step names is the one the Interact key takes." },
  { v: SIM_ESCAPE_ALIVE, for: (spec) => !!spec.open?.wanted, line: "Getting knocked out or arrested while losing the law no longer counts as getting away: the step starts again with the stars you had." },
  { v: SIM_DEFEND, for: hasDefendStep, line: "What a defend step has you guard is now sturdier, and attackers head for it until you come close." },
];

export const simChangesOf = (v: number): string[] => SIM_CHANGES.filter((c) => c.v === v).map((c) => c.line);

export function atCurrentSim(spec: GameSpec): { spec: GameSpec; lines: string[] } {
  const from = spec.meta.sim ?? 1;
  if (from >= SIM_VERSION) return { spec, lines: [] };
  const lines = SIM_CHANGES.filter((c) => c.v > from && c.v <= SIM_VERSION && (c.for?.(spec) ?? true)).map((c) => c.line);
  return { spec: { ...spec, meta: { ...spec.meta, sim: SIM_VERSION } }, lines };
}

export async function reverify(bundle: GameBundle, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">, opts: ReverifyOptions = {}): Promise<ReverifyResult> {
  const sim = opts.sim === "current" ? atCurrentSim(bundle.spec) : { spec: bundle.spec, lines: [] };
  if (sim.spec !== bundle.spec) {
    const res = await reverifyAt({ ...bundle, spec: sim.spec }, env, play);
    if (res.ok) {
      res.simChanged = sim.lines;
      res.notes.unshift(`Now plays by simulation version ${SIM_VERSION} (was ${bundle.spec.meta.sim ?? 1})${sim.lines.length ? `: ${sim.lines.join(" ")}` : "."}`);
    }
    return res;
  }
  return reverifyAt(bundle, env, play);
}

export async function storedForward(spec: GameSpec): Promise<{ base: GameSpec; forward: GameSpec }> {
  const gated = gateFix.apply(spec);
  const base = pylonFix.apply(winFix.apply(gated.spec).spec).spec;
  let forward = base;
  if (base.open) {
    const codes = new Set(blocking((await runVerify(base, { staticOnly: true })).report).map((i) => i.code));
    forward = settleByCode(base, codes).spec;
    if ([...codes].some((c) => SOURCE_CODES.has(c))) forward = sourceFix.apply(forward).spec;
  }
  return { base, forward };
}

export async function reverifyStatic(spec: GameSpec): Promise<{ errors: Issue[]; known: Issue[]; repaired: boolean }> {
  const { forward } = await storedForward(spec);
  const issues = blocking((await runVerify(forward, { staticOnly: true })).report);
  const isKnown = (i: Issue) => !!forward.open && KNOWN_IN_STORED.has(i.code);
  return { errors: issues.filter((i) => !isKnown(i)), known: issues.filter(isKnown), repaired: forward !== spec };
}

async function reverifyAt(bundle: GameBundle, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<ReverifyResult> {
  const { base, forward } = await storedForward(bundle.spec);
  const first = await reverifyOne(bundle, forward, env, play);
  if (first.ok || forward === base) return first;
  const kept = await reverifyOne(bundle, base, env, play);
  if (!kept.ok) return first;
  kept.repairsNotKept = true;
  kept.notes.push(`The code repairs of the newer checks were not kept: with them the playtest failed (${(first.codes ?? []).join(", ")}).`);
  return kept;
}

async function reverifyOne(bundle: GameBundle, stored: GameSpec, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<ReverifyResult> {
  try {
    const known = stored.open ? blocking((await runVerify(stored, { staticOnly: true })).report).filter((i) => KNOWN_IN_STORED.has(i.code)) : [];
    const human = await reverifyHuman(stored, env, play);
    const out = await rebalanceBundle(stored === bundle.spec ? bundle : { ...bundle, spec: stored }, { acceptSpecFixes: true, known: known.map((i) => `${i.code}|${i.path}`), human });
    const repaired = out.bundle.spec === bundle.spec ? [] : repairLines(bundle.spec, out.bundle.spec, out.report);
    const notes: string[] = [];
    if (out.bundle.human) notes.push(out.bundle.human.line);
    const cal = out.report.issues.find((i) => i.code === "human.calibrated");
    if (cal) notes.push(cal.message);
    for (const ref of bossRefs(bundle, out.bundle)) {
      const h = out.bundle.human?.bosses.find((b) => b.ref === ref);
      notes.push(`${ref}: before ${multipliers(bundle.balance, ref)}, after ${multipliers(out.bundle.balance, ref)}${h ? ` (${out.bundle.human!.profile} player: ${h.verdict}, usually won at try ${h.tries})` : ""}`);
    }
    if (known.length) notes.push(`Known conditions of this game as published, listed and not repaired: ${[...new Set(known.map((i) => i.code))].join(", ")}.`);
    const keptBy = new Map<string, string[]>();
    for (const k of out.kept) {
      const i = k.lastIndexOf(".");
      const ref = k.slice(0, i);
      keptBy.set(ref, [...(keptBy.get(ref) ?? []), `${k.slice(i + 1)} x${out.bundle.balance[k]}`]);
    }
    for (const [ref, what] of keptBy) notes.push(`${ref}: kept as published: ${what.join(", ")} (the new measurement, at numbers at least as hard, is the record).`);
    if (!out.changed) notes.push("The balance came out the same as before.");
    return { ok: true, bundle: out.bundle, notes, ...(repaired.length ? { repaired } : {}), ...(known.length ? { conditions: [...new Set(known.map((i) => i.code))] } : {}) };
  } catch (err) {
    if (!(err instanceof RebalanceError)) throw err;
    return { ok: false, notes: [err.message], codes: failureCodes(err) };
  }
}

function repairLines(before: GameSpec, after: GameSpec, report: VerifyReport): string[] {
  const own = storedRepairLines(before, after);
  let diff: string[] = [];
  try {
    diff = diffSpecs(before, after);
  } catch {
    diff = [];
  }
  const subject = (l: string) => l.split(" is ")[0]!.replace(/^The (way into )?/, "");
  const told = (l: string) =>
    own.includes(l) ||
    (/^To win, you now finish /.test(l) && own.some((o) => o.startsWith("The game is now won by finishing "))) ||
    (/ is locked now| is open from the start now/.test(l) && own.some((o) => /is locked now|open from the start now|stays shut/.test(o) && subject(o) === subject(l)));
  const lines = [...own, ...diff.filter((l) => !told(l))];
  if (!lines.length) lines.push(...new Set(report.issues.filter((i) => i.fixed).map((i) => i.message.trim()).filter(Boolean)));
  if (lines.length) return [...new Set(lines)].slice(0, 16);
  const n = changedPlaces(before, after);
  return [n ? `The stored game was brought up to the current build's form: ${n} ${n === 1 ? "part" : "parts"} of it changed, and this list has no sentence for ${n === 1 ? "it" : "them"}.` : "The stored game was brought up to the current build's form; nothing a player sees changed."];
}

function failureCodes(err: RebalanceError): string[] {
  const count = new Map<string, number>();
  for (const i of err.report?.issues ?? []) if (i.severity === "error" && !i.fixed && i.code !== "checklist.fail") count.set(i.code, (count.get(i.code) ?? 0) + 1);
  const codes = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return (codes.length ? codes : [`rebalance.${err.code}`]).slice(0, 8);
}

function bossRefs(a: GameBundle, b: GameBundle): string[] {
  const refs = new Set<string>([...(a.spec.bosses ?? []).map((x) => x.id), ...(b.human?.bosses.map((x) => x.ref) ?? [])]);
  return [...refs];
}

function multipliers(balance: Record<string, number> | undefined, ref: string): string {
  const own = Object.entries(balance ?? {}).filter(([k]) => k.startsWith(`${ref}.`)).map(([k, v]) => `${k.slice(ref.length + 1)} x${v}`);
  const bias = Object.entries(balance ?? {}).filter(([k]) => k.startsWith(`${BIAS_PREFIX}${ref}.`)).map(([k, v]) => `creator ${k.slice(BIAS_PREFIX.length + ref.length + 1)} x${v}`);
  return [...own, ...bias].join(", ") || "none";
}
