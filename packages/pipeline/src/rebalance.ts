import { HAZARD_EASE, parseSpec, SIM_CLOCK_ANY_CAR, SIM_HAZARD_EASE, SIM_BOSS_BODY, SIM_BOSS_ROOM, SIM_DEFEND, SIM_DRIVE_FLOOR, SIM_ESCAPE_ALIVE, SIM_GUARD_VIEW, SIM_GUIDE_REACH, SIM_PICKUP_GATE, SIM_FOES_POSTED, SIM_STEP_PRESS, SIM_PLATE_BLOCK, SIM_SENT_REACH, SIM_VERSION, SIM_ACTIVATE_FRESH, SIM_ALTAR_AGAIN, SIM_DEFEAT_LEFT, SIM_SWITCH_STAYS, type Difficulty, type GameBundle, type GameSpec, type HumanOptions, type HumanReport, type Issue, type PipelineHost, type VerifyReport } from "@gen/spec";
import { runVerify } from "./adapters/verify";
import { playCalibration } from "./calibration";
import { budgetOf } from "./util/budget";
import { blocking, verdict } from "./stages/fixes";
import { openVerdict } from "./stages/open-ladder";
import { gateFix, KNOWN_IN_STORED, pylonFix, settleByCode, settleStoredRegional, SOURCE_CODES, sourceFix, winFix } from "./stages/repair";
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
  for?: (spec: GameSpec, balance: Record<string, number>) => boolean;
}

const drivesOnLand = (spec: GameSpec): boolean => !!spec.open && (spec.vehicles ?? []).length > 0;
const bossOnFloors = (spec: GameSpec): boolean => spec.regions.some((r) => !!r.boss && (r.layout === "side_hub" || r.layout === "side_vertical"));
const hasDefendStep = (spec: GameSpec): boolean => spec.quests.some((q) => q.stages.some((st) => st.objective.type === "defend"));

const hasPushBlock = (spec: GameSpec): boolean => spec.objects.some((o) => o.type === "push_block") || (!spec.open && spec.meta.view === "top" && spec.regions.some((r) => r.beats.some((b) => b.beat === "puzzle")));
const altarTakesTwice = (spec: GameSpec): boolean => spec.objects.some((o) => o.type === "altar" && spec.quests.flatMap((q) => q.stages).filter((st) => st.objective.type === "deliver" && st.objective.to === o.id).length > 1);
const usesAltar = (spec: GameSpec): boolean => {
  const altars = new Set(["altar", ...spec.objects.filter((o) => o.type === "altar").map((o) => o.id)]);
  return !!spec.open && spec.quests.some((q) => q.stages.some((st) => st.objective.type === "activate" && altars.has(st.objective.ref)));
};
const hasSwitchDoors = (spec: GameSpec): boolean => !spec.open && spec.regions.some((r) => r.layout === "side_hub" || r.beats.some((b) => b.beat === "puzzle" || b.beat === "key_door"));
const huntsFoes = (spec: GameSpec): boolean => !spec.open && spec.quests.some((q) => q.stages.some((st) => st.objective.type === "defeat" && spec.enemies.some((e) => e.id === st.objective.ref)));
const hasGatedPickup = (spec: GameSpec): boolean => spec.objects.some((o) => o.type === "pickup" && !!o.gate);
const FOE_STEPS = new Set(["defeat", "clear"]);
const sendsFoes = (spec: GameSpec): boolean => !!spec.open && spec.quests.some((q) => !!q.mission && q.stages.some((st, i) => i > 0 && FOE_STEPS.has(st.objective.type)));
const timesDrives = (spec: GameSpec): boolean => !!spec.open && (spec.vehicles ?? []).length > 0 && spec.quests.some((q) => q.stages.some((st) => (st.timer ?? 0) > 0 && !(st.begin ?? []).some((a) => a.do === "give_vehicle")));
const hasBlocks = (spec: GameSpec): boolean => !!spec.open && (spec.blocks ?? []).length > 0;
const sendsAgain = (spec: GameSpec): boolean => !spec.open && spec.rules.some((r) => !r.once && r.do.some((a) => a.do === "spawn_enemy"));
const hasLooseItems = (spec: GameSpec): boolean => !spec.open && spec.quests.some((q) => q.stages.some((st) => st.objective.type === "collect"));

export const SIM_CHANGES: SimChange[] = [
  { v: SIM_BOSS_BODY, for: (spec) => (spec.bosses ?? []).length > 0, line: "Bosses now hurt you only when they attack: touching a boss while it rests or gets ready does no damage." },
  { v: SIM_DRIVE_FLOOR, for: drivesOnLand, line: "Every land vehicle you drive is now faster than running, and the vehicle your next step names is the one the Interact key takes." },
  { v: SIM_ESCAPE_ALIVE, for: (spec) => !!spec.open?.wanted, line: "Getting knocked out or arrested while losing the law no longer counts as getting away: the step starts again with the stars you had." },
  { v: SIM_DEFEND, for: hasDefendStep, line: "What a defend step has you guard is now sturdier, and attackers head for it until you come close." },
  { v: SIM_GUARD_VIEW, for: (spec) => !spec.open && spec.enemies.some((e) => e.archetype === "guard"), line: "Guards now see only where they look, and turn: the light on the floor shows their view, and you can pass behind them." },
  { v: SIM_PLATE_BLOCK, for: hasPushBlock, line: "When a block has to hold a pressure plate, the marker is on the block until it lies on the plate, and the step says which way to push it." },
  { v: SIM_GUIDE_REACH, for: hasLooseItems, line: "The marker no longer points at an item walled in by blocks you cannot break: it shows the nearest one you can get." },
  { v: SIM_BOSS_ROOM, for: bossOnFloors, line: "A boss with a room of its own now wakes when you walk into that room, not when you pass above or below it." },
  { v: SIM_ALTAR_AGAIN, for: altarTakesTwice, line: "When a later step brings more to an altar you have already used, the marker and the step now point at it." },
  { v: SIM_ACTIVATE_FRESH, for: usesAltar, line: "A step that asks you to use something you have used before is now a step you play: use it again." },
  { v: SIM_SWITCH_STAYS, for: hasSwitchDoors, line: "A switch that opened a door stays on: a second press or a stray shot no longer shuts the door again." },
  { v: SIM_DEFEAT_LEFT, for: huntsFoes, line: "A step that asks you to defeat more of a foe than are left now counts the ones you beat before it." },
  { v: SIM_PICKUP_GATE, for: hasGatedPickup, line: "An item that needs something first (an ability, a key, a finished step) now stays where it lies until you have it, and says what it needs." },
  { v: SIM_GUIDE_REACH, for: (spec) => hasBlocks(spec) && !sendsFoes(spec), line: "The marker shows the nearest rock, tree or item you can walk to now; when there is none, the step says what opens the way." },
  { v: SIM_FOES_POSTED, for: (spec) => hasBlocks(spec) && sendsFoes(spec), line: "The marker shows the nearest rock, tree or item you can walk to now, and the enemies a mission step names wait at that place when you arrive." },
  { v: SIM_FOES_POSTED, for: (spec) => !hasBlocks(spec) && sendsFoes(spec) && !timesDrives(spec), line: "The enemies a mission step names now wait at that place when you arrive, and the person or thing your next step names is the one the Interact key takes." },
  { v: SIM_STEP_PRESS, for: (spec) => !spec.open && spec.meta.view === "top" && spec.npcs.length > 0, line: "When the person or thing your next step names is within reach, the Interact key takes it before anything nearer." },
  { v: SIM_SENT_REACH, for: sendsAgain, line: "Enemies the game sends again and again now arrive where they can reach you, only a few at a time, and they no longer keep a door shut." },
  { v: SIM_FOES_POSTED, for: (spec) => !hasBlocks(spec) && sendsFoes(spec) && timesDrives(spec), line: "The enemies a mission step names now wait at that place, the Interact key takes what your next step names, and a timed step leaves enough time for any car you find on the street." },
  { v: SIM_CLOCK_ANY_CAR, for: (spec) => timesDrives(spec) && (hasBlocks(spec) || !sendsFoes(spec)), line: "A timed mission step that gives you no vehicle now leaves enough time for any car you find on the street, not only for a fast one." },
  { v: SIM_HAZARD_EASE, for: (_spec, balance) => (balance[HAZARD_EASE.key] ?? 1) < 1, line: "Spikes, pits and traps now hurt less in this game: our playtest found them too hard." },
];

export const simChangesOf = (v: number): string[] => SIM_CHANGES.filter((c) => c.v === v).map((c) => c.line);

export function atCurrentSim(spec: GameSpec, balance: Record<string, number> = {}): { spec: GameSpec; lines: string[] } {
  const from = spec.meta.sim ?? 1;
  if (from >= SIM_VERSION) return { spec, lines: [] };
  const lines = SIM_CHANGES.filter((c) => c.v > from && c.v <= SIM_VERSION && (c.for?.(spec, balance) ?? true)).map((c) => c.line);
  return { spec: { ...spec, meta: { ...spec.meta, sim: SIM_VERSION } }, lines };
}

export async function reverify(bundle: GameBundle, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">, opts: ReverifyOptions = {}): Promise<ReverifyResult> {
  const sim = opts.sim === "current" ? atCurrentSim(bundle.spec) : { spec: bundle.spec, lines: [] };
  if (sim.spec !== bundle.spec) {
    const res = await reverifyAt({ ...bundle, spec: sim.spec }, env, play);
    if (res.ok) {
      const { lines } = atCurrentSim(bundle.spec, res.bundle?.balance);
      res.simChanged = lines;
      res.notes.unshift(`Now plays by simulation version ${SIM_VERSION} (was ${bundle.spec.meta.sim ?? 1})${lines.length ? `: ${lines.join(" ")}` : "."}`);
    }
    return res;
  }
  return reverifyAt(bundle, env, play);
}

export async function broughtForward(stored: GameSpec): Promise<{ base: GameSpec; forward: GameSpec }> {
  const gated = gateFix.apply(stored);
  const base = pylonFix.apply(winFix.apply(gated.spec).spec).spec;
  let forward = base;
  if (base.open) {
    const codes = new Set(blocking((await runVerify(base, { staticOnly: true })).report).map((i) => i.code));
    forward = settleByCode(base, codes).spec;
    if ([...codes].some((c) => SOURCE_CODES.has(c))) forward = sourceFix.apply(forward).spec;
  } else {
    const parsed = parseSpec(base);
    const settled = settleStoredRegional(parsed, (await runVerify(parsed, { staticOnly: true })).report);
    if (settled.changes.length) forward = settled.spec;
  }
  return { base, forward };
}

export async function reverifyStatic(spec: GameSpec): Promise<{ errors: Issue[]; known: Issue[]; repaired: boolean }> {
  const { forward } = await broughtForward(spec);
  const issues = blocking((await runVerify(forward, { staticOnly: true })).report);
  const isKnown = (i: Issue) => !!forward.open && KNOWN_IN_STORED.has(i.code);
  return { errors: issues.filter((i) => !isKnown(i)), known: issues.filter(isKnown), repaired: forward !== spec };
}

async function reverifyAt(bundle: GameBundle, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<ReverifyResult> {
  const { base, forward } = await broughtForward(bundle.spec);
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

export function repairLines(before: GameSpec, after: GameSpec, report: Pick<VerifyReport, "issues">): string[] {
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
