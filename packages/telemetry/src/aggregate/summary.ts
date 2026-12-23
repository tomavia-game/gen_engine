import {
  FPS_BUCKETS, GameFared, GameSummary, TELEMETRY_KINDS, TELEMETRY_LIMITS,
  type Confidence, type TelemetryKind,
} from "@gen/spec";
import {
  ATTEMPT_SLOTS, HOT_CELL, canonical, newVerAcc, pageOf, peopleOf,
  type BossAcc, type GameAcc, type StageAcc, type VerAcc,
} from "./acc";
import type { ClosedSet } from "./closed";
import { autoView, humanView, type GameView } from "./epoch";
import { histQuantile, histMerge, type Hist } from "./hist";
import { byKey, countQuartiles, getOwn, isoDay, ratio, share, sig3 } from "./util";

export type Difficulty = "relaxed" | "standard" | "tough";

export function confidenceOf(sessions: number, people: number): Confidence {
  if (sessions <= 0) return "none";
  return sessions >= TELEMETRY_LIMITS.minSessionsForConfidence && people >= TELEMETRY_LIMITS.minPeopleForConfidence ? "ok" : "low";
}

export function humanAtFloor(v: VerAcc): boolean {
  return v.began >= TELEMETRY_LIMITS.minSessionsForPositions;
}

export function humanOk(v: VerAcc): boolean {
  return confidenceOf(v.began, peopleOf(v)) === "ok";
}

export function confidenceAcross(sessions: number, games: number): Confidence {
  if (sessions <= 0 || games <= 0) return "none";
  return passesFloors(sessions, games) ? "ok" : "low";
}

export function passesFloors(sessions: number, games: number): boolean {
  return sessions >= TELEMETRY_LIMITS.minSessionsForConfidence && games >= TELEMETRY_LIMITS.minGamesForConfidence;
}

export function majority<T extends string>(rec: Record<string, number>, fallback: T): T {
  let best: string | null = null;
  for (const [k, n] of byKey(rec)) if (n > 0 && (best === null || n > rec[best]!)) best = k;
  return (best ?? fallback) as T;
}

export function kindOf(v: VerAcc): TelemetryKind {
  const k = majority(v.kind, "top");
  return (TELEMETRY_KINDS as readonly string[]).includes(k) ? (k as TelemetryKind) : "top";
}

export function difficultyOf(v: VerAcc): Difficulty {
  const d: string = majority(v.diff, "standard");
  return d === "relaxed" || d === "tough" ? d : "standard";
}

export function latestVersion(acc: GameAcc): [number, VerAcc] | null {
  const vers = Object.keys(acc.versions).map(Number).sort((a, b) => b - a);
  const pick = vers.find((n) => acc.versions[String(n)]!.began > 0) ?? vers[0];
  return pick === undefined ? null : [pick, acc.versions[String(pick)]!];
}

export interface StageRef {
  key: string;
  quest: string;
  stage: number;
  s: StageAcc;
}

export function stageRefs(v: VerAcc): StageRef[] {
  return Object.entries(v.stages).map(([key, s]) => {
    const at = key.lastIndexOf("#");
    return { key, quest: key.slice(0, at), stage: Number(key.slice(at + 1)), s };
  });
}

export function orderedStages(v: VerAcc): StageRef[] {
  const refs = stageRefs(v);
  const questReach = new Map<string, number>();
  const first = new Map<string, number>();
  for (const r of refs) {
    const f = first.get(r.quest);
    if (f === undefined || r.stage < f) {
      first.set(r.quest, r.stage);
      questReach.set(r.quest, r.s.reach);
    }
  }
  return refs.sort((a, b) =>
    a.quest === b.quest
      ? a.stage - b.stage
      : questReach.get(b.quest)! - questReach.get(a.quest)! || (a.quest < b.quest ? -1 : 1),
  );
}

export function firstStage(v: VerAcc): StageRef | null {
  const refs = stageRefs(v);
  const main = refs.filter((r) => r.s.main);
  const pool = (main.length ? main : refs).filter((r) => r.s.reach > 0);
  pool.sort((a, b) => b.s.reach - a.s.reach || a.stage - b.stage || (a.key < b.key ? -1 : 1));
  return pool[0] ?? null;
}

export function finished(s: StageAcc): number {
  return Math.min(s.done, s.reach);
}

export function endsOf(v: VerAcc): { won: number; lost: number } {
  const won = Math.max(0, Math.min(v.won, v.began));
  return { won, lost: Math.max(0, Math.min(v.lost, v.began - won)) };
}

export function median(h: Hist): number | null {
  const m = histQuantile(h, 0.5);
  return m === null ? null : sig3(m);
}

export function minutesPerSession(v: VerAcc): number {
  const last = pooledHist([v.quitHist, v.endWon, v.endLost]);
  const m = histQuantile(last, 0.5);
  if (m !== null) return sig3(m / 60);
  return sig3(ratio(v.played10 / 10, v.began) / 60);
}

export interface BossStats {
  fights: number;
  attempts: number;
  wins: number;
  wonAt: number[];
  quitAt: number[];
}

export function bossStats(b: BossAcc): BossStats {
  const fights = b.at[0] ?? 0;
  const wins = b.won.reduce((s, n) => s + n, 0);
  const quitAt = new Array(ATTEMPT_SLOTS).fill(0);
  let given = 0;
  for (let i = 0; i < ATTEMPT_SLOTS - 1; i++) {
    quitAt[i] = Math.max(0, (b.at[i] ?? 0) - (b.at[i + 1] ?? 0) - (b.won[i] ?? 0));
    given += quitAt[i];
  }
  quitAt[ATTEMPT_SLOTS - 1] = Math.max(0, fights - wins - given);
  return { fights, attempts: b.at.reduce((s, n) => s + n, 0), wins, wonAt: [...b.won], quitAt };
}

export function faredOfView(view: GameView): GameFared {
  const { version, v } = view;
  const began = v.began;
  const first = firstStage(v);
  let quitAt: string | null = null;
  let quitN = 0;
  for (const r of orderedStages(v)) {
    if (r.s.quits > quitN) {
      quitN = r.s.quits;
      quitAt = r.key;
    }
  }
  const won = endsOf(v).won;
  const toWin = histQuantile(v.endWon, 0.5);
  return GameFared.parse({
    game: view.game,
    version,
    epoch: view.epoch,
    kind: kindOf(v),
    difficulty: difficultyOf(v),
    sessions: began,
    wins: won,
    winRate: share(won, began),
    minutes: minutesPerSession(v),
    minutesToWin: toWin === null ? null : sig3(toWin / 60),
    fallsPer: sig3(ratio(v.falls, began)),
    stuckPer: sig3(ratio(v.stuck, began)),
    helpPer: sig3(ratio(v.help, began)),
    pastFirst: first ? share(finished(first.s), began) : 0,
    quitAt,
    quitShare: share(quitN, began),
    people: peopleOf(v),
    confidence: confidenceOf(began, peopleOf(v)),
  });
}

const FPS_LABELS = (() => {
  const b = FPS_BUCKETS;
  const out = [`<${b[0]}`];
  for (let i = 0; i + 1 < b.length; i++) out.push(`${b[i]}-${b[i + 1]! - 1}`);
  out.push(`${b[b.length - 1]}+`);
  return out;
})();

function shares(rec: Record<string, number>): Record<string, number> {
  const total = Object.values(rec).reduce((s, n) => s + n, 0);
  const out: Record<string, number> = {};
  for (const [k, n] of byKey(rec)) out[k] = share(n, total);
  return out;
}

export const HEAT_MAX = 32;

function heatOf(area: string, g: VerAcc["grid"][string]) {
  const f = Math.max(1, Math.ceil(Math.max(g.w, g.h) / HEAT_MAX));
  const w = Math.ceil(g.w / f);
  const h = Math.ceil(g.h / f);
  const cells = new Array(w * h).fill(0);
  for (const k of Object.keys(g.c)) {
    const i = Number(k);
    const x = Math.floor((i % g.w) / f);
    const y = Math.floor(Math.floor(i / g.w) / f);
    cells[y * w + x] += g.c[i]!;
  }
  const max = Math.max(0, ...cells);
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) {
      const c = cells[y * w + x];
      row += c > 0 && max > 0 ? String(Math.max(1, Math.ceil((9 * c) / max))) : ".";
    }
    rows.push(row);
  }
  return { area, size: g.cs * f, w, h, rows };
}

const TOP_HOTSPOTS = 20;
const TOP_REPLAYED = 10;
const TOP_QUITS = 10;

export type MissionSet = Pick<ClosedSet, "missions" | "stages">;

type MissionKind = ClosedSet["missions"][string];
const MISSION_KINDS: readonly string[] = ["story", "side", "activity", "finale"];

const stuckOf = (s: StageAcc) => Object.values(s.stuck).reduce((a, n) => a + n, 0);

function missionList(v: VerAcc, closed: MissionSet | null | undefined): { quest: string; kind: MissionKind; stages: string[] }[] {
  if (closed) {
    return Object.keys(closed.missions).map((quest) => ({ quest, kind: closed.missions[quest]!, stages: getOwn(closed.stages, quest) ?? [] }));
  }
  const out: { quest: string; kind: MissionKind; stages: string[] }[] = [];
  for (const [quest, q] of byKey(v.quests)) {
    if (!MISSION_KINDS.includes(q.mk)) continue;
    const stages: string[] = [];
    for (const r of stageRefs(v)) if (r.quest === quest && r.stage < 64) stages[r.stage] = r.s.k;
    out.push({ quest, kind: q.mk as MissionKind, stages: Array.from(stages, (k) => k ?? "") });
  }
  return out;
}

export function missionRows(v: VerAcc, closed: MissionSet | null | undefined) {
  const list = missionList(v, closed);
  if (!list.length) return undefined;
  return list.map(({ quest, kind, stages }) => {
    const ms = getOwn(v.quests, quest)?.ms ?? {};
    const n = (state: string) => Math.max(0, getOwn(ms, state) ?? 0);
    return {
      quest, kind,
      offered: n("offered"), started: n("started"), passed: n("passed"), failed: n("failed"), retried: n("retry"), abandoned: n("abandoned"),
      stages: stages.map((objective, stage) => {
        const s = getOwn(v.stages, `${quest}#${stage}`);
        return {
          stage, objective: s?.k || objective,
          reached: s?.reach ?? 0, finished: s ? finished(s) : 0,
          failed: s?.fail ?? 0, abandoned: s?.abandon ?? 0, stuck: s ? stuckOf(s) : 0,
          medianS: s ? median(s.dt) : null,
        };
      }),
    };
  });
}

function missionNotes(rows: ReturnType<typeof missionRows>): string[] {
  if (!rows) return [];
  const notes = [
    "Mission counts (offered, started, passed, failed, retried, abandoned) count events, not sessions: a mission offered or failed several times in one session counts each time, and a mission given up after a fail counts as both failed and abandoned.",
  ];
  const unplaced = rows.reduce((n, r) => n + Math.max(0, r.abandoned - r.stages.reduce((a, s) => a + s.abandoned, 0)), 0);
  if (unplaced > 0) notes.push(`${unplaced} abandoned missions did not say at which stage (sent by an older version of the player), so the stage rows count fewer abandons than the mission rows.`);
  return notes;
}

function notesOf(v: VerAcc, timed: boolean): string[] {
  const notes = [
    "Sessions, wins, how many reached and finished each stage, falls, stuck events, help opens and boss attempts are exact counts of what arrived.",
    "Median times come from histograms with buckets a fifth apart, so they are within about a tenth of the true median.",
    "Minutes per session is the median time played when each session ended, or else at its last quit; a session whose last batch never arrived is missing from it, and one that restarted after a loss counts at both.",
    "Stuck counts are reports, not spells: someone stuck for long sends one after 45 seconds and more at doubling intervals.",
    "Finished counts finishes up to the number who reached a stage, so a stage played again after finishing it can count once too often.",
    "Each session counts its first finish of a stage, also when it came only after failing the stage; its time, and its reading time, are those of the attempt that finished it, not the total over every attempt.",
  ];
  if (v.resumesBare > 0) {
    notes.push(`${v.resumesBare} returns did not say when the player had left, so minutes per session also counts some quits the player came back from.`);
  }
  if (timed) notes.push("Shares of time are of all the time the page was open, the time it was hidden included; idle is play without any input for ten seconds or more.");
  if (v.gridDrop > 0) notes.push(`${v.gridDrop} position grids had a different shape for their area and were dropped.`);
  return notes;
}

function stageRow(r: StageRef) {
  const s = r.s;
  return {
    quest: r.quest,
    stage: r.stage,
    objective: s.k,
    main: s.main,
    reached: s.reach,
    finished: finished(s),
    medianS: median(s.dt),
    falls: s.falls,
    retries: Math.max(0, s.starts - s.reach),
    abandons: s.abandon,
    fails: s.fail,
    stuck: stuckOf(s),
    stuckBy: Object.fromEntries(byKey(s.stuck)),
    help: s.help,
    quits: Math.max(0, s.quits),
  };
}

function bossRow(ref: string, b: BossAcc, difficulty: Difficulty) {
  const st = bossStats(b);
  const w = st.wonAt;
  const hpMed = countQuartiles(b.hp, (i) => Math.min(100, i * 10 + 5));
  return {
    boss: ref,
    difficulty,
    fights: st.fights,
    attempts: st.attempts,
    wins: st.wins,
    losses: b.lost,
    left: b.left,
    winRate: share(st.wins, st.fights),
    wonAt: {
      a1: share(w[0]!, st.fights),
      a2: share(w[1]!, st.fights),
      a3: share(w[2]!, st.fights),
      a4_5: share(w[3]! + w[4]!, st.fights),
      a6_8: share(w[5]! + w[6]! + w[7]!, st.fights),
      a9: share(w[8]!, st.fights),
    },
    medianWinS: median(b.winDt),
    medianHpLeftAtLoss: hpMed ? hpMed.p50 : null,
  };
}

function pageSections(v: VerAcc) {
  const p = pageOf(v);
  const some = (r: object) => Object.keys(r).length > 0;
  const open10 = v.wall10 + p.hid10;
  const measured = some(p.scr) || p.hid10 + p.idle10 + p.menu10 + p.lost > 0;
  const seconds = Object.fromEntries(byKey(p.veh10).map(([id, s]) => [id, sig3(s / 10)]));
  return {
    ...(some(p.faults) ? { faults: Object.fromEntries(byKey(p.faults)) } : {}),
    ...(some(p.panels) ? { panels: Object.fromEntries(byKey(p.panels).map(([w, x]) => [w, { opens: x.n, seconds: sig3(x.s10 / 10) }])) } : {}),
    ...(measured && open10 > 0 ? { time: { hidden: share(p.hid10, open10), idle: share(p.idle10, open10), menu: share(p.menu10, open10) } } : {}),
    ...(some(p.veh10) || some(p.wpn) || some(p.dmg)
      ? { uses: { vehicles: seconds, weapons: Object.fromEntries(byKey(p.wpn)), damage: Object.fromEntries(byKey(p.dmg)) } }
      : {}),
    ...(measured ? { lostBatches: p.lost } : {}),
  };
}

export interface ExportCursor {
  day: string;
  key: string;
}

export function summarizeGame(
  acc: GameAcc, now: number, cursor?: ExportCursor | null, epochs?: readonly number[],
  opts: {
    closed?: MissionSet | null;
    autoClosed?: MissionSet | null;
    releases?: number;
  } = {},
): GameSummary {
  const hv = humanView(acc, epochs);
  const av = autoView(acc, epochs);
  if (!hv && !av) throw new Error(`no play data for ${acc.game}`);
  const fared = hv ? faredOfView(hv) : {
    ...faredOfView(av!), sessions: 0, wins: 0, winRate: 0, minutes: 0, minutesToWin: null, fallsPer: 0, stuckPer: 0,
    helpPer: 0, pastFirst: 0, quitAt: null, quitShare: 0, people: 0, confidence: "none" as const,
  };
  const v = hv?.v ?? newVerAcc();
  const diff = hv ? difficultyOf(v) : fared.difficulty;
  const ordered = orderedStages(v);
  const quits = quitRows(v, ordered);

  const replayed = byKey(v.again)
    .filter(([, a]) => a.n > 0)
    .map(([key, a]) => {
      const at = key.indexOf(":");
      return { what: key.slice(0, at) as "area" | "mission" | "boss", id: key.slice(at + 1), times: a.n, sessions: a.s };
    })
    .sort((a, b) => b.times - a.times || (a.what < b.what ? -1 : a.what > b.what ? 1 : 0))
    .filter((r, _i, all) => all.filter((x) => x.what === r.what).indexOf(r) < TOP_REPLAYED);

  const hotspots = byKey(v.hot)
    .flatMap(([area, cells]) => byKey(cells).map(([key, c]) => {
      const [cx, cy] = key.split(",").map(Number) as [number, number];
      const g: string = majority(c.g, "");
      const [gx, gy] = g ? (g.split(",").map(Number) as [number, number]) : [0, 0];
      return {
        area, x: cx * HOT_CELL, y: cy * HOT_CELL, size: HOT_CELL, count: c.n,
        how: Object.fromEntries(byKey(c.how)),
        meanS: sig3(ratio(c.dt10 / 10, c.n)),
        guide: g ? { x: gx * HOT_CELL, y: gy * HOT_CELL } : null,
      };
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_HOTSPOTS);

  const heat = byKey(v.grid).map(([area, g]) => heatOf(area, g));

  const fpsRec: Record<string, number> = {};
  v.fps.forEach((s, i) => { if (s > 0) fpsRec[FPS_LABELS[i] ?? String(i)] = s; });
  const actions: Record<string, number> = {};
  for (const [a, n] of byKey(v.acts)) actions[a] = sig3(ratio(n, v.ses));
  const rebound: Record<string, number> = {};
  for (const [a, n] of byKey(v.rebound)) rebound[a] = share(n, v.ses);

  const all = Object.values(acc.versions);
  const missions = missionRows(v, opts.closed);
  const page = pageSections(v);
  return GameSummary.parse({
    v: 1,
    game: acc.game,
    generatedAt: isoDay(now),
    confidence: fared.confidence,
    fared,
    all: {
      versions: Object.keys(acc.versions).map(Number).sort((a, b) => a - b),
      sessions: all.reduce((s, x) => s + x.began, 0),
      wins: all.reduce((s, x) => s + endsOf(x).won, 0),
      minutes: sig3(all.reduce((s, x) => s + x.played10, 0) / 600),
    },
    notes: [...notesOf(v, "time" in page), ...missionNotes(missions)],
    stages: ordered.map(stageRow),
    bosses: byKey(v.bosses).map(([ref, b]) => bossRow(ref, b, diff)),
    quits,
    ...(missions ? { missions } : {}),
    replayed,
    hotspots,
    heat,
    devices: {
      device: shares(v.dev),
      input: shares(v.inp),
      renderer: shares(v.r),
      camera: shares(v.cam),
      fps: shares(fpsRec),
      actions,
      rebound,
      ...(Object.keys(pageOf(v).scr).length ? { screen: shares(pageOf(v).scr) } : {}),
      ...(Object.keys(pageOf(v).load).length ? { load: shares(pageOf(v).load) } : {}),
    },
    ...page,
    cursor,
    ...(opts.releases !== undefined ? { releases: opts.releases } : {}),
    automated: automatedOf(av, opts.autoClosed !== undefined ? opts.autoClosed : opts.closed),
    acc: canonical(acc),
  });
}

function quitRows(v: VerAcc, ordered: StageRef[]) {
  return ordered
    .filter((r) => r.s.quits > 0)
    .sort((a, b) => b.s.quits - a.s.quits)
    .slice(0, TOP_QUITS)
    .map((r) => ({ quest: r.quest, stage: r.stage, count: r.s.quits, share: share(r.s.quits, v.began) }));
}

function automatedOf(view: GameView | null, closed: MissionSet | null | undefined) {
  const v = view?.v ?? newVerAcc();
  const ordered = orderedStages(v);
  const diff = difficultyOf(v);
  const missions = missionRows(v, closed);
  return {
    sessions: v.began,
    wins: endsOf(v).won,
    stages: ordered.map(stageRow),
    bosses: byKey(v.bosses).map(([ref, b]) => bossRow(ref, b, diff)),
    quits: quitRows(v, ordered),
    ...(missions ? { missions } : {}),
  };
}

export function pooledHist(hists: Hist[]): Hist {
  const out: Hist = {};
  for (const h of hists) histMerge(out, h);
  return out;
}
