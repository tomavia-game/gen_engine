import type { TelemetryEvent, TelemetryGrid } from "@gen/spec";
import type { SanitizedBatch } from "./closed";
import { histAdd, histMerge, type Hist } from "./hist";
import { dict, rehome } from "./util";

export const ACC_VERSION = 1;
export const ATTEMPT_SLOTS = 9;
export const HOT_CELL = 8;
export const EARLY_HELP_S = 180;
export const MAX_HOT_CELLS = 400;
export const MAX_GUIDE_CELLS = 8;

export interface StageAcc {
  k: string;
  main: boolean;
  reach: number;
  done: number;
  starts: number;
  dones: number;
  dt: Hist;
  tDone: Hist;
  falls: number;
  stuck: Record<string, number>;
  help: number;
  quits: number;
  restarts: number;
  fail: number;
  abandon: number;
  retry: number;
  replays?: number;
  read?: Hist;
}

export interface QuestAcc {
  done: number;
  dt: Hist;
  ms: Record<string, number>;
  mk: string;
}

export interface BossAcc {
  at: number[];
  won: number[];
  lost: number;
  left: number;
  winDt: Hist;
  hp: number[];
  falls: number;
}

export interface HotCellAcc {
  n: number;
  how: Record<string, number>;
  dt10: number;
  g: Record<string, number>;
}

export interface GridAcc {
  cs: number;
  w: number;
  h: number;
  n: number;
  c: Record<number, number>;
}

export interface PageAcc {
  scr: Record<string, number>;
  load: Record<string, number>;
  faults: Record<string, number>;
  panels: Record<string, { n: number; s10: number }>;
  hid10: number;
  idle10: number;
  menu10: number;
  veh10: Record<string, number>;
  wpn: Record<string, number>;
  dmg: Record<string, number>;
  lost: number;
}

export interface VerAcc {
  batches: number;
  people?: number;
  ses: number;
  began: number;
  won: number;
  lost: number;
  restarts: number;
  played10: number;
  wall10: number;
  quits: number;
  resumes: number;
  resumesBare: number;
  quitHist: Hist;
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
  kind: Record<string, number>;
  diff: Record<string, number>;
  dev: Record<string, number>;
  inp: Record<string, number>;
  r: Record<string, number>;
  cam: Record<string, number>;
  stages: Record<string, StageAcc>;
  quests: Record<string, QuestAcc>;
  bosses: Record<string, BossAcc>;
  hot: Record<string, Record<string, HotCellAcc>>;
  grid: Record<string, GridAcc>;
  gridDrop: number;
  posHeld: number;
  again: Record<string, { n: number; s: number }>;
  fps: number[];
  acts: Record<string, number>;
  rebound: Record<string, number>;
  page?: PageAcc;
}

export interface GameAcc {
  v: typeof ACC_VERSION;
  game: string;
  versions: Record<string, VerAcc>;
  auto?: Record<string, VerAcc>;
  seen?: unknown;
  base?: number;
}

export function hasPlay(acc: GameAcc): boolean {
  return [...Object.values(acc.versions), ...Object.values(acc.auto ?? {})].some((v) => v.batches > 0 || v.began > 0);
}

export function peopleOf(v: VerAcc): number {
  return v.people ?? 0;
}

export function autoSessions(acc: GameAcc): number {
  return Object.values(acc.auto ?? {}).reduce((s, v) => s + v.began, 0);
}

export function newGameAcc(game: string): GameAcc {
  return { v: ACC_VERSION, game, versions: dict() };
}

function newPage(): PageAcc {
  return {
    scr: dict(), load: dict(), faults: dict(), panels: dict(), hid10: 0, idle10: 0, menu10: 0,
    veh10: dict(), wpn: dict(), dmg: dict(), lost: 0,
  };
}

export function pageOf(v: VerAcc): PageAcc {
  return (v.page ??= newPage());
}

export function newVerAcc(): VerAcc {
  return {
    batches: 0, people: 0, ses: 0, began: 0, won: 0, lost: 0, restarts: 0, played10: 0, wall10: 0,
    quits: 0, resumes: 0, resumesBare: 0, quitHist: {}, endWon: {}, endLost: {},
    help: 0, helpEarly: 0, stuck: 0, stuckBy: dict(), falls: 0, fallsBoss: 0, fallBy: dict(), fallArea: dict(),
    kind: dict(), diff: dict(), dev: dict(), inp: dict(), r: dict(), cam: dict(),
    stages: dict(), quests: dict(), bosses: dict(), hot: dict(), grid: dict(), gridDrop: 0, posHeld: 0,
    again: dict(), fps: [0, 0, 0, 0, 0], acts: dict(), rebound: dict(), page: newPage(),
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

function hotCell(acc: VerAcc, area: string, key: string): HotCellAcc | null {
  const cells = (acc.hot[area] ??= dict());
  const have = cells[key];
  if (have) return have;
  if (Object.keys(cells).length >= MAX_HOT_CELLS) return null;
  return (cells[key] = newHotCell());
}

function incGuide(g: Record<string, number>, key: string, by = 1): void {
  if (g[key] === undefined && Object.keys(g).length >= MAX_GUIDE_CELLS) return;
  inc(g, key, by);
}

function foldEvent(acc: VerAcc, ev: TelemetryEvent, seq: number): void {
  switch (ev.e) {
    case "begin":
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
      if (ev.n <= 1) histAdd(s.dt, ev.dt);
      else s.replays = (s.replays ?? 0) + 1;
      histAdd(s.tDone, ev.t);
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
      if (ev.gx !== undefined && ev.gy !== undefined && ev.ga === undefined) {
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
    case "fault":
      inc(pageOf(acc).faults, ev.why);
      return;
    case "ui": {
      const p = (pageOf(acc).panels[ev.w] ??= { n: 0, s10: 0 });
      p.n++;
      p.s10 += tenths(ev.dt ?? 0);
      return;
    }
    case "cam":
      return;
  }
}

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

function foldPage(v: VerAcc, batch: SanitizedBatch): void {
  const page = pageOf(v);
  if (batch.seq === 0) {
    if (batch.scr) inc(page.scr, batch.scr);
    if (batch.load) inc(page.load, batch.load);
  }
  page.hid10 += tenths(batch.hid ?? 0);
  page.idle10 += tenths(batch.idle ?? 0);
  page.menu10 += tenths(batch.menu ?? 0);
  page.lost += batch.lost ?? 0;
  for (const [id, s] of Object.entries(batch.veh ?? {})) inc(page.veh10, id, tenths(s));
  addRec(page.wpn, batch.wpn ?? {});
  addRec(page.dmg, batch.dmg ?? {});
}

function mergePage(a: PageAcc, b: PageAcc): void {
  for (const k of ["scr", "load", "faults", "veh10", "wpn", "dmg"] as const) addRec(a[k], b[k]);
  for (const k of ["hid10", "idle10", "menu10", "lost"] as const) a[k] += b[k];
  for (const [w, x] of Object.entries(b.panels)) {
    const have = (a.panels[w] ??= { n: 0, s10: 0 });
    have.n += x.n;
    have.s10 += x.s10;
  }
}

export interface FoldMeta {
  newSender?: boolean;
}

export function foldBatch(acc: GameAcc, batch: SanitizedBatch, meta?: FoldMeta): void {
  if (batch.g !== acc.game) throw new Error(`batch of game ${batch.g} folded into ${acc.game}`);
  const v = batch.auto ? ((acc.auto ??= dict())[String(batch.gv)] ??= newVerAcc()) : verOf(acc, batch.gv);
  v.batches++;
  if (meta?.newSender && !batch.auto) v.people = peopleOf(v) + 1;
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
  foldPage(v, batch);
}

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
  if (b.page) mergePage(pageOf(a), b.page);
}

export function mergeAcc(a: GameAcc, b: GameAcc): GameAcc {
  if (a.game !== b.game) throw new Error(`cannot merge ${b.game} into ${a.game}`);
  for (const [ver, v] of Object.entries(b.versions)) mergeVer(verOf(a, ver), v);
  for (const [ver, v] of Object.entries(b.auto ?? {})) mergeVer(((a.auto ??= dict())[ver] ??= newVerAcc()), v);
  return a;
}

export function canonical<T>(value: T): T {
  if (Array.isArray(value)) return value.map((x) => canonical(x)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value).sort()) out[k] = canonical((value as Record<string, unknown>)[k]);
    return out as T;
  }
  return value;
}

export function loadAcc(value: GameAcc): GameAcc {
  return rehome(value);
}

export function isGameAcc(value: unknown, game: string): value is GameAcc {
  if (!value || typeof value !== "object") return false;
  const a = value as Partial<GameAcc>;
  if (a.v !== ACC_VERSION || a.game !== game || !a.versions || typeof a.versions !== "object") return false;
  if (a.auto !== undefined && (!a.auto || typeof a.auto !== "object")) return false;
  return [...Object.values(a.versions), ...Object.values(a.auto ?? {})].every(
    (v) => v && typeof v === "object" && typeof (v as VerAcc).began === "number" && typeof (v as VerAcc).stages === "object",
  );
}
