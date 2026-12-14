/**
 * The accumulator: everything the export remembers about a game's play, as a pure additive
 * fold over raw batches. Raw batches expire after TELEMETRY_LIMITS.retentionDays, so the
 * accumulator stored in each game's file is the only memory of it, and the export can run
 * incrementally forever.
 *
 * Rules that keep it sound:
 *   - Every field is a count, an integer sum (durations in tenths of a second, so float
 *     rounding cannot make the result depend on order), a fixed-bucket histogram or a sparse
 *     grid. Folding batches in any order, or folding two halves and merging, gives the same
 *     accumulator (fold.test.ts checks it).
 *   - Nothing needs per-session state across batches. What would need a join is carried by
 *     the events: `n` on stage, stage_done, again and boss; `seq` 0 marks a new session;
 *     `begin` a session that played; a `resume` takes the latest `quit` back out, repeating
 *     its `played` and stage so the quit histogram and the per-stage quit counts stay exact.
 *   - No session id is stored, and no build id.
 *   - Only sanitised batches are folded (`sanitizeBatch` in closed.ts), so every key and
 *     string in an accumulator is from the game's closed set or a fixed list in @gen/spec.
 */
import type { TelemetryEvent, TelemetryGrid } from "@gen/spec";
import type { SanitizedBatch } from "./closed";
import { histAdd, histMerge, type Hist } from "./hist";
import { dict, rehome } from "./util";

export const ACC_VERSION = 1;
/** Boss attempt slots: attempts 1 to 8 each, then one slot for 9 and over. */
export const ATTEMPT_SLOTS = 9;
/** Stuck hotspots are counted on cells of this many tiles a side (fixed, so the fold needs no grid shape). */
export const HOT_CELL = 8;
/** "What now?" opens before this many seconds of a session count as onboarding help. */
export const EARLY_HELP_S = 180;
/**
 * Caps on keys an accumulator can gain from positions: distinct stuck hot cells per area, and
 * guide-target cells per hot cell. Once a cap is reached new keys are not added (existing ones
 * still count), so no stream of batches can grow a game file without bound. Fall areas and
 * causes need no cap: they are closed sets.
 */
export const MAX_HOT_CELLS = 400;
export const MAX_GUIDE_CELLS = 8;

export interface StageAcc {
  /** Objective type (vocabulary id); "" until an event names it. */
  k: string;
  /** A main (story) stage, as any stage event said. */
  main: boolean;
  /**
   * Sessions that started it (stage n = 1); finishes; all starts; all finishes. `n` on a
   * stage_done is the start it finishes (a stage finished after a retry has n = 2), so
   * "sessions that finished it" is taken as finishes capped at `reach`: exact unless a
   * session plays a stage again after finishing it. `done` and `dones` count the same since
   * the recorder fixed that meaning; both are kept so stored accumulators stay readable.
   */
  reach: number;
  done: number;
  starts: number;
  dones: number;
  /**
   * Simulated seconds of each first finish (stage_done n <= 1, at most one per session after the
   * export's SessionGuard): medians are over sessions, not over finishes. Session seconds at each finish.
   */
  dt: Hist;
  tDone: Hist;
  falls: number;
  stuck: Record<string, number>;
  help: number;
  /** Quits on this stage not taken back by a resume. */
  quits: number;
  restarts: number;
  /** Mission events naming this stage. */
  fail: number;
  abandon: number;
  retry: number;
  /** Finishes of a replay (stage_done n > 1), kept out of `dt`. Absent (read as 0) in accumulators stored before it existed. */
  replays?: number;
  /**
   * Reading time of each finish that carried one (stage_done `read`): seconds from the stage
   * starting to the first movement or button press. Absent until the first such finish, and in
   * accumulators stored before it existed.
   */
  read?: Hist;
}

export interface QuestAcc {
  done: number;
  dt: Hist;
  /** Mission state changes by state, and the mission kind if any event named one. */
  ms: Record<string, number>;
  mk: string;
}

export interface BossAcc {
  /** Boss events per attempt number (slot i = attempt i + 1, last slot 9 and over), and wins among them. */
  at: number[];
  won: number[];
  lost: number;
  left: number;
  winDt: Hist;
  /** The boss's health left at a loss, in tenths (slot 10 = 100%). */
  hp: number[];
  falls: number;
}

export interface HotCellAcc {
  n: number;
  how: Record<string, number>;
  /** Sum of stuck seconds, in tenths. */
  dt10: number;
  /** Where the guide pointed, as "<cx>,<cy>" cells of HOT_CELL tiles. */
  g: Record<string, number>;
}

export interface GridAcc {
  cs: number;
  w: number;
  h: number;
  /** Batch grids folded into this shape. */
  n: number;
  /** Cell index to samples. */
  c: Record<number, number>;
}

export interface VerAcc {
  batches: number;
  /**
   * People: sessions the route marked `newSender` (a sender's first session of this game on a
   * UTC day): address-days, not people (one person on three days or on three networks counts
   * three times). People's section only; automated
   * sessions never add. Absent (read as 0) in accumulators stored before it existed.
   */
  people?: number;
  /** Sessions (seq 0 seen), sessions that began play, games won and lost (end events), restarts. */
  ses: number;
  began: number;
  won: number;
  lost: number;
  restarts: number;
  /** Simulated and wall seconds of all batches, in tenths. */
  played10: number;
  wall10: number;
  /** Quits, resumes, resumes without the cancelled quit's played value, and the histogram of `played` at quits not taken back. */
  quits: number;
  resumes: number;
  resumesBare: number;
  quitHist: Hist;
  /** `played` at the end of a won and a lost game. */
  endWon: Hist;
  endLost: Hist;
  help: number;
  helpEarly: number;
  stuck: number;
  stuckBy: Record<string, number>;
  falls: number;
  fallsBoss: number;
  fallBy: Record<string, number>;
  fallArea: Record<string, number>;
  /** Sessions by header value, counted on each session's first batch. */
  kind: Record<string, number>;
  diff: Record<string, number>;
  dev: Record<string, number>;
  inp: Record<string, number>;
  r: Record<string, number>;
  cam: Record<string, number>;
  /** "<quest>#<stage>" */
  stages: Record<string, StageAcc>;
  quests: Record<string, QuestAcc>;
  bosses: Record<string, BossAcc>;
  /** Area to "<cx>,<cy>" to stuck counts. */
  hot: Record<string, Record<string, HotCellAcc>>;
  grid: Record<string, GridAcc>;
  /** Batch grids dropped because their area already had another shape; position samples held back for privacy. */
  gridDrop: number;
  posHeld: number;
  /** "<what>:<id>": entries again (n >= 2) and sessions that came back at least once (n = 2). */
  again: Record<string, { n: number; s: number }>;
  fps: number[];
  acts: Record<string, number>;
  /** Times the action was listed as rebound (the recorder sends the list once after each change). */
  rebound: Record<string, number>;
}

export interface GameAcc {
  v: typeof ACC_VERSION;
  game: string;
  /** People's play, per published version. */
  versions: Record<string, VerAcc>;
  /**
   * Sessions whose header carries `auto`, per version, kept apart. `auto` is a label the client
   * sets, so it proves nothing about how a session was played; it is trusted only to lower what a
   * session counts for: these never count toward people, the index, lessons, calibration or
   * confidence (they show that the export works).
   * Absent until the first such batch (and in accumulators stored before it existed).
   */
  auto?: Record<string, VerAcc>;
  /**
   * Only on an accumulator held in the export's private pending store: the export cursor it
   * was saved at, so a repeated run does not fold a batch into it twice. Never in a file.
   */
  seen?: { day: string; key: string } | null;
  /**
   * Only on an accumulator held in the export's private pending store: the `releases` count of
   * the game's file this play waits on top of (0 with no file). When the file has moved on, the
   * held play was already released by a run whose private writes were lost, and it is dropped
   * instead of being counted twice. Never in a file.
   */
  base?: number;
}

/** People's sessions that began play, over every version. */
export function beganSessions(acc: GameAcc): number {
  return Object.values(acc.versions).reduce((s, v) => s + v.began, 0);
}

/** A version's `people`: address-days (an address once per UTC day), not proven people; 0 for accumulators stored before the count existed. */
export function peopleOf(v: VerAcc): number {
  return v.people ?? 0;
}

/** Automated sessions that began play, over every version. */
export function autoSessions(acc: GameAcc): number {
  return Object.values(acc.auto ?? {}).reduce((s, v) => s + v.began, 0);
}

export function newGameAcc(game: string): GameAcc {
  return { v: ACC_VERSION, game, versions: dict() };
}

export function newVerAcc(): VerAcc {
  return {
    batches: 0, people: 0, ses: 0, began: 0, won: 0, lost: 0, restarts: 0, played10: 0, wall10: 0,
    quits: 0, resumes: 0, resumesBare: 0, quitHist: {}, endWon: {}, endLost: {},
    help: 0, helpEarly: 0, stuck: 0, stuckBy: dict(), falls: 0, fallsBoss: 0, fallBy: dict(), fallArea: dict(),
    kind: dict(), diff: dict(), dev: dict(), inp: dict(), r: dict(), cam: dict(),
    stages: dict(), quests: dict(), bosses: dict(), hot: dict(), grid: dict(), gridDrop: 0, posHeld: 0,
    again: dict(), fps: [0, 0, 0, 0, 0], acts: dict(), rebound: dict(),
  };
}

function newStage(k: string): StageAcc {
  return {
    k, main: false, reach: 0, done: 0, starts: 0, dones: 0, dt: {}, tDone: {}, falls: 0, stuck: dict(),
    help: 0, quits: 0, restarts: 0, fail: 0, abandon: 0, retry: 0,
  };
}

function newQuest(): QuestAcc {
  return { done: 0, dt: {}, ms: dict(), mk: "" };
}

function newBoss(): BossAcc {
  return {
    at: new Array(ATTEMPT_SLOTS).fill(0), won: new Array(ATTEMPT_SLOTS).fill(0), lost: 0, left: 0,
    winDt: {}, hp: new Array(11).fill(0), falls: 0,
  };
}

export function stageKey(q: string, i: number): string {
  return `${q}#${i}`;
}

/** A string both sides may set: the smallest non-empty one wins, so the merge is order-free. */
function pickStr(a: string, b: string | undefined): string {
  if (!b) return a;
  if (!a) return b;
  return a <= b ? a : b;
}

function inc(r: Record<string, number>, key: string, by = 1): void {
  r[key] = (r[key] ?? 0) + by;
}

const tenths = (s: number) => Math.round(s * 10);

function stageOf(acc: VerAcc, q: string, i: number, k?: string): StageAcc {
  const key = stageKey(q, i);
  let s = acc.stages[key];
  if (!s) acc.stages[key] = s = newStage(k ?? "");
  else s.k = pickStr(s.k, k);
  return s;
}

function stageAt(acc: VerAcc, ev: { q?: string; i?: number; k?: string }): StageAcc | null {
  return ev.q !== undefined && ev.i !== undefined ? stageOf(acc, ev.q, ev.i, ev.k) : null;
}

function questOf(acc: VerAcc, q: string): QuestAcc {
  return (acc.quests[q] ??= newQuest());
}

function bossOf(acc: VerAcc, ref: string): BossAcc {
  return (acc.bosses[ref] ??= newBoss());
}

export function attemptSlot(n: number): number {
  return Math.min(ATTEMPT_SLOTS, Math.max(1, n)) - 1;
}

const newHotCell = (): HotCellAcc => ({ n: 0, how: dict(), dt10: 0, g: dict() });

/** The hot cell `key` of an area, or null when it is new and the area is at MAX_HOT_CELLS. */
function hotCell(acc: VerAcc, area: string, key: string): HotCellAcc | null {
  const cells = (acc.hot[area] ??= dict());
  const have = cells[key];
  if (have) return have;
  if (Object.keys(cells).length >= MAX_HOT_CELLS) return null;
  return (cells[key] = newHotCell());
}

/** Adds to a guide-target cell unless it is new and the hot cell is at MAX_GUIDE_CELLS. */
function incGuide(g: Record<string, number>, key: string, by = 1): void {
  if (g[key] === undefined && Object.keys(g).length >= MAX_GUIDE_CELLS) return;
  inc(g, key, by);
}

function foldEvent(acc: VerAcc, ev: TelemetryEvent, seq: number): void {
  switch (ev.e) {
    case "begin":
      // A session begins once, in its first batch (sanitizeBatch keeps one begin, only at seq 0).
      if (seq === 0) acc.began++;
      return;
    case "stage": {
      const s = stageOf(acc, ev.q, ev.i, ev.k);
      s.starts++;
      if (ev.n <= 1) s.reach++;
      if (ev.main) s.main = true;
      return;
    }
    case "stage_done": {
      const s = stageOf(acc, ev.q, ev.i, ev.k);
      s.dones++;
      s.done++;
      // Only a first finish feeds the stage-time histogram; replays are counted apart.
      if (ev.n <= 1) histAdd(s.dt, ev.dt);
      else s.replays = (s.replays ?? 0) + 1;
      histAdd(s.tDone, ev.t);
      // Like `dt`: reading time of a first finish only.
      if (ev.read !== undefined && ev.n <= 1) histAdd((s.read ??= {}), ev.read);
      return;
    }
    case "quest_done": {
      const q = questOf(acc, ev.q);
      q.done++;
      histAdd(q.dt, ev.dt);
      return;
    }
    case "mission": {
      const q = questOf(acc, ev.q);
      inc(q.ms, ev.s);
      q.mk = pickStr(q.mk, ev.mk);
      if (ev.i !== undefined) {
        const s = stageOf(acc, ev.q, ev.i);
        if (ev.s === "failed") s.fail++;
        else if (ev.s === "abandoned") s.abandon++;
        else if (ev.s === "retry") s.retry++;
      }
      return;
    }
    case "fall": {
      acc.falls++;
      inc(acc.fallBy, ev.by);
      inc(acc.fallArea, ev.a);
      if (ev.boss) {
        acc.fallsBoss++;
        bossOf(acc, ev.boss).falls++;
      }
      const s = stageAt(acc, ev);
      if (s) s.falls++;
      return;
    }
    case "stuck": {
      acc.stuck++;
      inc(acc.stuckBy, ev.how);
      const s = stageAt(acc, ev);
      if (s) inc(s.stuck, ev.how);
      const cell = hotCell(acc, ev.a, `${Math.floor(ev.x / HOT_CELL)},${Math.floor(ev.y / HOT_CELL)}`);
      if (!cell) return;
      cell.n++;
      inc(cell.how, ev.how);
      cell.dt10 += tenths(ev.dt);
      if (ev.gx !== undefined && ev.gy !== undefined) {
        incGuide(cell.g, `${Math.floor(ev.gx / HOT_CELL)},${Math.floor(ev.gy / HOT_CELL)}`);
      }
      return;
    }
    case "again": {
      const a = (acc.again[`${ev.what}:${ev.id}`] ??= { n: 0, s: 0 });
      if (ev.n >= 2) a.n++;
      if (ev.n === 2) a.s++;
      return;
    }
    case "boss": {
      const b = bossOf(acc, ev.ref);
      const slot = attemptSlot(ev.n);
      b.at[slot]++;
      if (ev.r === "won") {
        b.won[slot]++;
        histAdd(b.winDt, ev.dt);
      } else if (ev.r === "lost") {
        b.lost++;
        b.hp[Math.min(10, Math.floor(ev.hp / 10))]++;
      } else {
        b.left++;
      }
      return;
    }
    case "help": {
      acc.help++;
      if (ev.t < EARLY_HELP_S) acc.helpEarly++;
      const s = stageAt(acc, ev);
      if (s) s.help++;
      return;
    }
    case "quit": {
      acc.quits++;
      histAdd(acc.quitHist, ev.played);
      // The page closed mid-fight: the attempt never ends, so it counts as walking away until a resume takes it back.
      if (ev.boss) bossOf(acc, ev.boss).left++;
      const s = stageAt(acc, ev);
      if (s) s.quits++;
      return;
    }
    case "resume": {
      acc.resumes++;
      if (ev.played !== undefined) histAdd(acc.quitHist, ev.played, -1);
      else acc.resumesBare++;
      if (ev.boss) bossOf(acc, ev.boss).left--;
      const s = stageAt(acc, ev);
      if (s) s.quits--;
      return;
    }
    case "restart": {
      acc.restarts++;
      const s = stageAt(acc, ev);
      if (s) s.restarts++;
      return;
    }
    case "end":
      if (ev.r === "won") {
        acc.won++;
        histAdd(acc.endWon, ev.played);
      } else {
        acc.lost++;
        histAdd(acc.endLost, ev.played);
      }
      return;
  }
}

/**
 * Adds one grid (of `n` batch grids) to an area. Only grids of the area's one allowed shape
 * (the recorder's rule, checked by sanitizeBatch) reach the fold, so within a version the shape
 * never differs. It can differ between versions of one content epoch merged in ascending order
 * (the world was rebuilt), or against a file written before shapes were checked: the incoming
 * grid then replaces what was there, which is counted as dropped.
 */
function addGrid(acc: VerAcc, area: string, g: GridAcc): void {
  const have = acc.grid[area];
  if (have && have.cs === g.cs && have.w === g.w && have.h === g.h) {
    have.n += g.n;
    for (const k of Object.keys(g.c)) {
      const i = Number(k);
      have.c[i] = (have.c[i] ?? 0) + g.c[i]!;
    }
    return;
  }
  if (have) acc.gridDrop += have.n;
  acc.grid[area] = { cs: g.cs, w: g.w, h: g.h, n: g.n, c: { ...g.c } };
}

function gridFromBatch(g: TelemetryGrid): GridAcc {
  const c: Record<number, number> = {};
  const cells = g.w * g.h;
  for (let j = 0; j + 1 < g.c.length; j += 2) {
    const idx = g.c[j]!;
    const n = g.c[j + 1]!;
    if (idx >= cells || n <= 0) continue;
    c[idx] = (c[idx] ?? 0) + n;
  }
  return { cs: g.cs, w: g.w, h: g.h, n: 1, c };
}

export function verOf(acc: GameAcc, version: number | string): VerAcc {
  return (acc.versions[String(version)] ??= newVerAcc());
}

/** What the raw store keeps beside a batch (the route's one anonymous bit). */
export interface FoldMeta {
  /** The first session of its sender for this game that day. */
  newSender?: boolean;
}

/**
 * Folds one sanitised batch into the game's accumulator (people's section, or the automated
 * one when the header says so). The batch must be of this game. `meta.newSender` on a first
 * batch adds one person (people's section only).
 */
export function foldBatch(acc: GameAcc, batch: SanitizedBatch, meta?: FoldMeta): void {
  if (batch.g !== acc.game) throw new Error(`batch of game ${batch.g} folded into ${acc.game}`);
  const v = batch.auto ? ((acc.auto ??= dict())[String(batch.gv)] ??= newVerAcc()) : verOf(acc, batch.gv);
  v.batches++;
  if (meta?.newSender && batch.seq === 0 && !batch.auto) v.people = peopleOf(v) + 1;
  v.played10 += tenths(batch.played);
  v.wall10 += tenths(batch.wall);
  if (batch.seq === 0) {
    v.ses++;
    inc(v.kind, batch.kind);
    inc(v.diff, batch.diff);
    inc(v.dev, batch.dev);
    inc(v.inp, batch.inp);
    inc(v.r, batch.r);
    if (batch.cam) inc(v.cam, batch.cam);
  }
  for (const ev of batch.ev) foldEvent(v, ev, batch.seq);
  for (const g of batch.grid ?? []) addGrid(v, g.a, gridFromBatch(g));
  if (batch.fps) batch.fps.forEach((s, i) => (v.fps[i] = (v.fps[i] ?? 0) + s));
  for (const [a, n] of Object.entries(batch.acts ?? {})) inc(v.acts, a, n);
  for (const a of new Set(batch.rebound ?? [])) inc(v.rebound, a);
}

/* ------------------------------------------------------------------ merge */

function addRec(into: Record<string, number>, from: Record<string, number>): void {
  for (const [k, n] of Object.entries(from)) inc(into, k, n);
}

function addArr(into: number[], from: number[]): void {
  for (let i = 0; i < from.length; i++) into[i] = (into[i] ?? 0) + from[i]!;
}

function mergeStage(a: StageAcc, b: StageAcc): void {
  a.k = pickStr(a.k, b.k);
  a.main = a.main || b.main;
  a.reach += b.reach;
  a.done += b.done;
  a.starts += b.starts;
  a.dones += b.dones;
  histMerge(a.dt, b.dt);
  histMerge(a.tDone, b.tDone);
  a.falls += b.falls;
  addRec(a.stuck, b.stuck);
  a.help += b.help;
  a.quits += b.quits;
  a.restarts += b.restarts;
  a.fail += b.fail;
  a.abandon += b.abandon;
  a.retry += b.retry;
  if (b.replays) a.replays = (a.replays ?? 0) + b.replays;
  if (b.read) histMerge((a.read ??= {}), b.read);
}

export function mergeVer(a: VerAcc, b: VerAcc): void {
  const sums = [
    "batches", "ses", "began", "won", "lost", "restarts", "played10", "wall10", "quits", "resumes",
    "resumesBare", "help", "helpEarly", "stuck", "falls", "fallsBoss", "gridDrop", "posHeld",
  ] as const;
  for (const k of sums) a[k] += b[k];
  a.people = peopleOf(a) + peopleOf(b);
  for (const k of ["quitHist", "endWon", "endLost"] as const) histMerge(a[k], b[k]);
  for (const k of ["stuckBy", "fallBy", "fallArea", "kind", "diff", "dev", "inp", "r", "cam", "acts", "rebound"] as const) {
    addRec(a[k], b[k]);
  }
  addArr(a.fps, b.fps);
  for (const [key, s] of Object.entries(b.stages)) {
    const have = a.stages[key];
    if (have) mergeStage(have, s);
    else mergeStage((a.stages[key] = newStage("")), s);
  }
  for (const [key, q] of Object.entries(b.quests)) {
    const have = (a.quests[key] ??= newQuest());
    have.done += q.done;
    histMerge(have.dt, q.dt);
    addRec(have.ms, q.ms);
    have.mk = pickStr(have.mk, q.mk);
  }
  for (const [key, x] of Object.entries(b.bosses)) {
    const have = (a.bosses[key] ??= newBoss());
    addArr(have.at, x.at);
    addArr(have.won, x.won);
    have.lost += x.lost;
    have.left += x.left;
    histMerge(have.winDt, x.winDt);
    addArr(have.hp, x.hp);
    have.falls += x.falls;
  }
  for (const [area, cells] of Object.entries(b.hot)) {
    for (const [key, c] of Object.entries(cells)) {
      const have = hotCell(a, area, key);
      if (!have) continue;
      have.n += c.n;
      addRec(have.how, c.how);
      have.dt10 += c.dt10;
      for (const [gk, n] of Object.entries(c.g)) incGuide(have.g, gk, n);
    }
  }
  for (const [area, g] of Object.entries(b.grid)) addGrid(a, area, g);
  for (const [key, x] of Object.entries(b.again)) {
    const have = (a.again[key] ??= { n: 0, s: 0 });
    have.n += x.n;
    have.s += x.s;
  }
}

/** Adds `b` into `a` (same game) and returns `a`. `b` is not changed. */
export function mergeAcc(a: GameAcc, b: GameAcc): GameAcc {
  if (a.game !== b.game) throw new Error(`cannot merge ${b.game} into ${a.game}`);
  for (const [ver, v] of Object.entries(b.versions)) mergeVer(verOf(a, ver), v);
  for (const [ver, v] of Object.entries(b.auto ?? {})) mergeVer(((a.auto ??= dict())[ver] ??= newVerAcc()), v);
  return a;
}

/** A deep copy with every object's keys sorted, for stable files and comparisons. */
export function canonical<T>(value: T): T {
  if (Array.isArray(value)) return value.map((x) => canonical(x)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value).sort()) out[k] = canonical((value as Record<string, unknown>)[k]);
    return out as T;
  }
  return value;
}

/**
 * Removes position data (heat grid and stuck hotspots) from versions with fewer sessions
 * than `minSessions`, counting the samples held back. Used before an accumulator is written
 * to a file in the repository: positions of one or two players never leave the private store.
 */
export function withoutEarlyPositions(acc: GameAcc, minSessions: number): GameAcc {
  const out = structuredClone(acc);
  for (const v of [...Object.values(out.versions), ...Object.values(out.auto ?? {})]) {
    if (v.began >= minSessions) continue;
    for (const g of Object.values(v.grid)) for (const n of Object.values(g.c)) v.posHeld += n;
    for (const cells of Object.values(v.hot)) for (const c of Object.values(cells)) v.posHeld += c.n;
    v.grid = {};
    v.hot = {};
  }
  return out;
}

/**
 * An accumulator read back from JSON (a game file, the pending store), with every map
 * re-homed into a null-prototype map so ids such as `constructor` index only their own entry.
 * The one function every load path uses.
 */
export function loadAcc(value: GameAcc): GameAcc {
  return rehome(value);
}

/** Light shape check of an accumulator read back from a file. */
export function isGameAcc(value: unknown, game: string): value is GameAcc {
  if (!value || typeof value !== "object") return false;
  const a = value as Partial<GameAcc>;
  if (a.v !== ACC_VERSION || a.game !== game || !a.versions || typeof a.versions !== "object") return false;
  if (a.auto !== undefined && (!a.auto || typeof a.auto !== "object")) return false;
  return [...Object.values(a.versions), ...Object.values(a.auto ?? {})].every(
    (v) => v && typeof v === "object" && typeof (v as VerAcc).began === "number" && typeof (v as VerAcc).stages === "object",
  );
}
