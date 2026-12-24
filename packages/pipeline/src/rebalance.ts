/**
 * Re-balance a finished game without a model call (stream G, deliverable 7; stream E's
 * "make it easier"). The bundle's spec is verified again by the pipeline's own verify, so
 * the human stage measures its fights with the profile of the game's difficulty, and the
 * bundle comes back with the new `balance` and `human` record and the same assets.
 *
 * The spec is kept byte for byte: verification of a shipped spec normally changes nothing
 * (the pipeline already shipped verify's output), and the browser rebuilds the world from
 * (spec, seed), so a spec that quietly changed would be a different game from the one the
 * assets were resolved for. When verify's code-first fixes do change it, the re-balance is
 * refused (`spec_changed`) unless the caller accepts the fixed spec (`acceptSpecFixes`),
 * which is then shipped, as runPipeline ships verify's spec.
 *
 * A `difficulty` override (stream E: "make it easier") does change the spec: it sets
 * `spec.meta.difficulty` before verifying, so the game is balanced for that difficulty's
 * profile and the play page and card show the new difficulty. Nothing else is touched.
 *
 * It refuses (RebalanceError) a game the pipeline would not ship: blocking errors or a bot
 * that never won (stages/fixes.ts `verdict`; open worlds: `openVerdict`), no playtests at
 * all, or a boss the human profile still finds too hard after balancing.
 *
 * Keys of the old balance that begin with `bias.` (a creator's "make this boss easier or
 * harder", written by stream E's revise as `bias.<boss>.hp` and `bias.<boss>.damage`) are
 * not verify's to set: they are carried over unchanged, and applied again to the fresh
 * numbers (revise/balance.ts `biasBalance`), so a republish never drops a creator's bias.
 * Verification starts from no stored balance, so the bias already multiplied into the
 * stored `<boss>.hp|damage` is not measured twice: the fresh numbers are unbiased, the
 * bias goes back on after, and a second re-balance gives the same balance.
 */
import { HAZARD_EASE, parseSpec, SIM_HAZARD_EASE, SIM_BOSS_BODY, SIM_BOSS_ROOM, SIM_DEFEND, SIM_DRIVE_FLOOR, SIM_ESCAPE_ALIVE, SIM_GUARD_VIEW, SIM_GUIDE_REACH, SIM_PICKUP_GATE, SIM_FOES_POSTED, SIM_STEP_PRESS, SIM_PLATE_BLOCK, SIM_SENT_REACH, SIM_VERSION, SIM_ACTIVATE_FRESH, SIM_ALTAR_AGAIN, SIM_DEFEAT_LEFT, SIM_SWITCH_STAYS, type Difficulty, type GameBundle, type GameSpec, type HumanOptions, type HumanReport, type PipelineHost, type VerifyReport } from "@gen/spec";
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
  /** Balance for this difficulty instead of the one the game was made for (changes spec.meta.difficulty). */
  difficulty?: Difficulty;
  /** Ship verify's fixed spec when its code-first fixes changed the stored one (default: refuse). */
  acceptSpecFixes?: boolean;
  /** Conditions the stored game already had (`code|path`), carried as warnings (VerifyOptions.known). */
  known?: string[];
  /** Passed to the human stage (calibration from real play, budgets). */
  human?: HumanOptions;
}

export interface RebalanceResult {
  bundle: GameBundle;
  report: VerifyReport;
  /**
   * Keys whose published number was kept because the fresh one was harder (R1: a re-balance never ships a boss or an
   * enemy harder than published unless a harder difficulty was asked for), sorted. Empty when nothing was kept.
   */
  kept: string[];
  /**
   * Whether the balance, the human record or the spec differ from the bundle given. A human record that differs only
   * because it was measured at the fresh, harder numbers the re-balance did not ship does not count.
   */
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
  // The human record stays what was measured: at the fresh numbers, which are at least as hard as those shipped.
  const next: GameBundle = { spec, assets: bundle.assets, balance: withCreatorBias(fresh, bundle.balance, spec), ...(report.human ? { human: report.human } : {}) };
  const balanceChanged = !sameBalance(bundle.balance, next.balance);
  const changed = spec !== bundle.spec || balanceChanged || (!sameHuman(bundle.human, next.human) && !(kept.length && !balanceChanged));
  return { bundle: next, report, changed, kept };
}

const RANK: Record<Difficulty, number> = { relaxed: 0, standard: 1, tough: 2 };

/**
 * R1: a re-balance of a published game never ships a number harder than the published one. Every key of the balance
 * is a multiplier where lower is easier (a boss's `.hp`, `.damage` and `.minions`, an enemy's or a group's `.damage`
 * and `.hp`, a region's numbers), so per key the lower of published and fresh is kept; an absent key is x1. The
 * comparison is on numbers without the creator's bias: the published `<boss>.hp|damage` have it multiplied in, so it
 * is divided out here and put back on afterwards (withCreatorBias). Returns the fresh balance with the kept numbers,
 * and the keys kept.
 */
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
    // Equal within rounding (a bias divided out): the fresh number stands.
    if (p < f - 1e-3) {
      out[k] = p;
      kept.push(k);
    }
  }
  return { balance: out, kept: kept.sort() };
}

/** The creator's own adjustments in a balance record, which a re-balance keeps. */
export const BIAS_PREFIX = "bias.";
function creatorBias(balance: Record<string, number> | undefined): Record<string, number> {
  return Object.fromEntries(Object.entries(balance ?? {}).filter(([k]) => k.startsWith(BIAS_PREFIX)));
}

/**
 * Verify's fresh multipliers with the creator's bias of the stored balance applied again: each boss the spec still has
 * gets its `bias.<boss>.hp|damage` multiplied into `<boss>.hp|damage` (as revise does after its own auto-balance), and
 * every `bias.*` key of the stored balance is kept as it was, a removed boss's included.
 */
export function withCreatorBias(fresh: Record<string, number>, stored: Record<string, number> | undefined, spec: GameSpec): Record<string, number> {
  // biasBalance also writes the bias keys (both stats of a boss); only the stored ones are kept, exactly as they were.
  const scaled = Object.fromEntries(Object.entries(biasBalance(fresh, carriedBias(stored, spec))).filter(([k]) => !k.startsWith(BIAS_PREFIX)));
  return { ...scaled, ...creatorBias(stored) };
}

/** Multipliers equal key for key (order does not matter). */
export function sameBalance(a: Record<string, number> | undefined, b: Record<string, number> | undefined): boolean {
  const ka = Object.keys(a ?? {}).sort();
  const kb = Object.keys(b ?? {}).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a![k] === b![k]);
}

/** Human records equal apart from the wall-clock time the runs took. */
export function sameHuman(a: HumanReport | undefined, b: HumanReport | undefined): boolean {
  if (!a || !b) return !a && !b;
  const strip = ({ ms: _ms, ...rest }: HumanReport) => rest;
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

export interface ReverifyResult {
  /** True when the game is playable on this build and no boss is too hard for its difficulty's profile. */
  ok: boolean;
  /** The re-balanced bundle (same spec and assets) when ok. */
  bundle?: GameBundle;
  /** Plain lines: why it failed, or the profile's result and each boss's multipliers before and after. */
  notes: string[];
  /**
   * When not ok: the blocking verification issue codes, most frequent first, at most 8 (the shape of
   * Job.failure.codes), e.g. "human.boss_hard"; "rebalance.spec_changed" when verify's own fixes would
   * change the stored spec.
   */
  codes?: string[];
  /**
   * When ok and the stored spec needed the engine's own deterministic repair to be proven (verification's
   * code-first fixes): one plain line per change, at most 16. The bundle then carries the REPAIRED spec.
   * Absent when the stored spec passed as it was.
   */
  repaired?: string[];
  /**
   * When ok: the codes of the conditions this game already had as published that were listed and NOT repaired
   * (it passes with them known). Absent when there are none. Read this, not the wording of `notes`.
   */
  conditions?: string[];
  /** True when the newer checks' code repairs were tried and not kept (with them the playtest failed), so the stored game is returned as it was. */
  repairsNotKept?: boolean;
  /**
   * With `ReverifyOptions.sim` "current" on a game stored at an older simulation version: what a player will notice
   * now that it plays by the current rules, one plain line per rule (SIM_CHANGES). The bundle then carries
   * meta.sim = SIM_VERSION. Absent when the version did not change.
   */
  simChanged?: string[];
}

/**
 * Static checks added after games were published (an ending whose choice is never offered, a companion who joins
 * before the story meets them, an enemy kind two factions list, a story key reachable early, a job stage that names
 * no job). `reverify` repairs them forward with the compile settle that owns each (STORED_FIXES); this list is only
 * for what that settle could not repair: errors for a game being made, conditions it already had for a published
 * one. The content limits and every other error still refuse. The list is KNOWN_IN_STORED in stages/repair.ts,
 * built from the settles' own codes (a revision's direct path uses it too).
 */

/**
 * The human stage's clock on a republish check, which has no job deadline: what a build's full verification has when
 * it starts with one full verification's worth of time left before its deadline (fullVerifyMs, plus the half of the
 * ladder's grace the build's own clock adds; stages/verify-options.ts). What it cuts is reported, never judged.
 */
export const reverifyClockMs = (spec: GameSpec): number => {
  const b = budgetOf(spec.open ? { open: spec.open.family } : {});
  return b.fullVerifyMs + b.ladderGraceMs / 2;
};

/**
 * The verification options of a republish check: those a build uses (stages/verify-options.ts), from the host's
 * environment and play data rather than a run: the human stage's off switch (PIPELINE_HUMAN), its clock and the play
 * calibration (code review 5, h11: a check without the calibration every build has would report new numbers for
 * every game once the calibration file has data, and applying them would remove it).
 */
export async function reverifyHuman(spec: GameSpec, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<HumanOptions> {
  if (env.PIPELINE_HUMAN === "0") return { off: true };
  const cal = await playCalibration({ env, ...(play?.playData ? { playData: () => play.playData!() } : {}) });
  return { clockMs: reverifyClockMs(spec), ...(cal ? { calibration: cal } : {}) };
}

/** Options of one re-verification. */
export interface ReverifyOptions {
  /**
   * "current": bring the stored game to the current simulation version (meta.sim = SIM_VERSION) and verify it under
   * those rules (balance and the human stage included); the published numbers are still never made harder
   * (neverHarder). Without it a reverify keeps the stored version: it never raises one by itself.
   */
  sim?: "current";
}

/** One thing a player notices from a simulation version on, and the games it is true for (absent: every game). */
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
const hasBlocks = (spec: GameSpec): boolean => !!spec.open && (spec.blocks ?? []).length > 0;
const sendsAgain = (spec: GameSpec): boolean => !spec.open && spec.rules.some((r) => !r.once && r.do.some((a) => a.do === "spawn_enemy"));
const hasLooseItems = (spec: GameSpec): boolean => !spec.open && spec.quests.some((q) => q.stages.some((st) => st.objective.type === "collect"));

/**
 * What a player notices from each simulation version on. A rule that reads on its own has its own line, and a
 * line goes only to the games it is true for: the republish report keeps at most four lines of 200 characters
 * (server republish.ts), and a game without vehicles is told nothing about driving.
 */
export const SIM_CHANGES: SimChange[] = [
  { v: SIM_BOSS_BODY, for: (spec) => (spec.bosses ?? []).length > 0, line: "Bosses now hurt you only when they attack: touching a boss while it rests or gets ready does no damage." },
  // SIM_DRIVE_FLOOR and SIM_STEP_VEHICLE.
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
  { v: SIM_FOES_POSTED, for: (spec) => !hasBlocks(spec) && sendsFoes(spec), line: "The enemies a mission step names now wait at that place when you arrive, and the person or thing your next step names is the one the Interact key takes." },
  { v: SIM_STEP_PRESS, for: (spec) => !spec.open && spec.meta.view === "top" && spec.npcs.length > 0, line: "When the person or thing your next step names is within reach, the Interact key takes it before anything nearer." },
  { v: SIM_SENT_REACH, for: sendsAgain, line: "Enemies the game sends again and again now arrive where they can reach you, only a few at a time, and they no longer keep a door shut." },
  { v: SIM_HAZARD_EASE, for: (_spec, balance) => (balance[HAZARD_EASE.key] ?? 1) < 1, line: "Spikes, pits and traps now hurt less in this game: our playtest found them too hard." },
];

/** The lines of one version, for a report or a test. */
export const simChangesOf = (v: number): string[] => SIM_CHANGES.filter((c) => c.v === v).map((c) => c.line);

/**
 * The stored spec at the current simulation version, and what changed for a player; the spec as it was when
 * already current. A game behind the current version is always moved, also when no line is true for it (it still
 * plays by the new rules; the lines are only what its players can notice).
 */
export function atCurrentSim(spec: GameSpec, balance: Record<string, number> = {}): { spec: GameSpec; lines: string[] } {
  const from = spec.meta.sim ?? 1;
  if (from >= SIM_VERSION) return { spec, lines: [] };
  const lines = SIM_CHANGES.filter((c) => c.v > from && c.v <= SIM_VERSION && (c.for?.(spec, balance) ?? true)).map((c) => c.line);
  return { spec: { ...spec, meta: { ...spec.meta, sim: SIM_VERSION } }, lines };
}

/**
 * The republish action's verification (stream F's server seam `PipelineImpl.reverify`): re-balance a stored
 * bundle on the current build with rebalanceBundle. Never throws for a game that would not ship or a boss
 * that is too hard: those come back as ok:false with the reason. `env` is the host's environment and `play` the
 * host's play data (PipelineHost.playData): the check is verified with the same switch and calibration as a build.
 */
export async function reverify(bundle: GameBundle, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">, opts: ReverifyOptions = {}): Promise<ReverifyResult> {
  // Asked for by name only (the ops request's republishSim): the game is verified, balanced and measured under the
  // current rules, against its published balance (neverHarder compares with bundle.balance, which this keeps).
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
  // A stored spec today's code fixes itself is run on with the fixed spec: proven then, it passes "after a code repair".
  // An open world first gets the model-free static repair of its gates and its win (stages/repair.ts), which
  // verification reports as errors and does not apply by itself.
  const gated = gateFix.apply(stored);
  // Order as the open-world repair applies them: the gates, the win, then an activate stage that points at a pylon.
  const base = pylonFix.apply(winFix.apply(gated.spec).spec).spec;
  // Then, for what the newer open-world checks find in the game as stored, the compile settle that owns each, in
  // the fixed order of STORED_FIXES (stages/repair.ts): endings, companions, factions, keys, jobs, then sources
  // (an item a mission stage asks for that nothing gives). Only what a check reports is touched.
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

async function reverifyAt(bundle: GameBundle, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<ReverifyResult> {
  const { base, forward } = await broughtForward(bundle.spec);
  const first = await reverifyOne(bundle, forward, env, play);
  if (first.ok || forward === base) return first;
  // The game brought forward did not pass where the game as stored may (a settle moves who stands where, and the
  // playtest meets a different world): the stored game is played with what the settles would have repaired carried
  // as known conditions, and the creator is told the repair was not kept.
  const kept = await reverifyOne(bundle, base, env, play);
  if (!kept.ok) return first;
  kept.repairsNotKept = true;
  kept.notes.push(`The code repairs of the newer checks were not kept: with them the playtest failed (${(first.codes ?? []).join(", ")}).`);
  return kept;
}

async function reverifyOne(bundle: GameBundle, stored: GameSpec, env: Record<string, string | undefined>, play?: Pick<PipelineHost, "playData">): Promise<ReverifyResult> {
  try {
    // A stored game is never refused for a condition it already had: what the newer checks still find in the game
    // (one no fix could settle, or the game as stored when the repaired one failed) is carried as known, so the
    // playtests run and decide.
    const known = stored.open ? blocking((await runVerify(stored, { staticOnly: true })).report).filter((i) => KNOWN_IN_STORED.has(i.code)) : [];
    const human = await reverifyHuman(stored, env, play);
    const out = await rebalanceBundle(stored === bundle.spec ? bundle : { ...bundle, spec: stored }, { acceptSpecFixes: true, known: known.map((i) => `${i.code}|${i.path}`), human });
    const repaired = out.bundle.spec === bundle.spec ? [] : repairLines(bundle.spec, out.bundle.spec, out.report);
    const notes: string[] = [];
    if (out.bundle.human) notes.push(out.bundle.human.line);
    // Said when play data moved the profile, as a build's report says it (human.calibrated).
    const cal = out.report.issues.find((i) => i.code === "human.calibrated");
    if (cal) notes.push(cal.message);
    for (const ref of bossRefs(bundle, out.bundle)) {
      const h = out.bundle.human?.bosses.find((b) => b.ref === ref);
      notes.push(`${ref}: before ${multipliers(bundle.balance, ref)}, after ${multipliers(out.bundle.balance, ref)}${h ? ` (${out.bundle.human!.profile} player: ${h.verdict}, usually won at try ${h.tries})` : ""}`);
    }
    if (known.length) notes.push(`Known conditions of this game as published, listed and not repaired: ${[...new Set(known.map((i) => i.code))].join(", ")}.`);
    // R1: numbers kept as published because the fresh ones were harder, per boss or enemy.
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

/**
 * What the model-free repairs changed in a stored spec, one plain line each. Every change a fix made is named in
 * the game's own words (stored-lines.ts); the revision diff's sentences are added to those, never used instead of
 * them. "Nothing a player sees changed" is said only when the two specs are the same data; a difference that no
 * line explains is counted and said as such.
 */
export function repairLines(before: GameSpec, after: GameSpec, report: Pick<VerifyReport, "issues">): string[] {
  const own = storedRepairLines(before, after);
  let diff: string[] = [];
  try {
    diff = diffSpecs(before, after);
  } catch {
    diff = [];
  }
  // What the diff also tells (the win, a lock on the same place) is told once, by the line with the names.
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

/** The blocking issue codes behind a refusal, most frequent first; the refusal's own code when verification named none. */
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

/** "hp x3.76, damage x0.5" or "none": the multipliers of one entity, creator bias included. */
function multipliers(balance: Record<string, number> | undefined, ref: string): string {
  const own = Object.entries(balance ?? {}).filter(([k]) => k.startsWith(`${ref}.`)).map(([k, v]) => `${k.slice(ref.length + 1)} x${v}`);
  const bias = Object.entries(balance ?? {}).filter(([k]) => k.startsWith(`${BIAS_PREFIX}${ref}.`)).map(([k, v]) => `creator ${k.slice(BIAS_PREFIX.length + ref.length + 1)} x${v}`);
  return [...own, ...bias].join(", ") || "none";
}
