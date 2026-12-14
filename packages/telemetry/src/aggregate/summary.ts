/**
 * A game's summary file (`telemetry/games/<id>.json`) and its row in the index, derived from
 * the accumulator alone. Pure: the same accumulator and `now` give the same file.
 */
import {
  FPS_BUCKETS, GameFared, GameSummary, TELEMETRY_KINDS, TELEMETRY_LIMITS,
  type Confidence, type TelemetryKind,
} from "@gen/spec";
import {
  ATTEMPT_SLOTS, HOT_CELL, canonical, newVerAcc, peopleOf, withoutEarlyPositions,
  type BossAcc, type GameAcc, type StageAcc, type VerAcc,
} from "./acc";
import type { ClosedSet } from "./closed";
import { autoView, humanView, type GameView } from "./epoch";
import { histQuantile, histMerge, type Hist } from "./hist";
import { byKey, countQuartiles, getOwn, isoDay, ratio, share, sig3 } from "./util";

export type Difficulty = "relaxed" | "standard" | "tough";

/**
 * Confidence of one game's numbers: "ok" needs the session floor and the people floor
 * (TELEMETRY_LIMITS.minPeopleForConfidence address-days: an address counted once per UTC day), so
 * one address on one day never makes a game "ok". One person on enough days or networks does:
 * nothing links a person across days.
 */
export function confidenceOf(sessions: number, people: number): Confidence {
  if (sessions <= 0) return "none";
  return sessions >= TELEMETRY_LIMITS.minSessionsForConfidence && people >= TELEMETRY_LIMITS.minPeopleForConfidence ? "ok" : "low";
}

/**
 * People's play of a game (merged over its latest epoch) is shown in the committed files only
 * from the session floor and TELEMETRY_LIMITS.minPeopleForGame people; under it the human
 * sections of the game's file are empty and its human accumulator stays in the private store.
 */
export function humanAtFloor(v: VerAcc): boolean {
  return v.began >= TELEMETRY_LIMITS.minSessionsForPositions && peopleOf(v) >= TELEMETRY_LIMITS.minPeopleForGame;
}

/** People's play good enough for numbers across games (index "ok", lessons, calibration). */
export function humanOk(v: VerAcc): boolean {
  return confidenceOf(v.began, peopleOf(v)) === "ok";
}

/** Confidence of a number pooled over games: "ok" needs the session floor and the distinct-games floor. */
export function confidenceAcross(sessions: number, games: number): Confidence {
  if (sessions <= 0 || games <= 0) return "none";
  return passesFloors(sessions, games) ? "ok" : "low";
}

export function passesFloors(sessions: number, games: number): boolean {
  return sessions >= TELEMETRY_LIMITS.minSessionsForConfidence && games >= TELEMETRY_LIMITS.minGamesForConfidence;
}

/** The key with the largest count (ties: the smallest key), or the fallback. */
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

/** People's latest version with sessions that began play (else with any batch), as [version, accumulator]. Per version, not per epoch. */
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

/**
 * Stages in an estimate of play order: quests by how many sessions reached their earliest
 * stage (more first), then by stage number.
 */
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

/** The first main stage: the main stage most sessions reached (all stages when none is marked main). */
export function firstStage(v: VerAcc): StageRef | null {
  const refs = stageRefs(v);
  const main = refs.filter((r) => r.s.main);
  const pool = (main.length ? main : refs).filter((r) => r.s.reach > 0);
  pool.sort((a, b) => b.s.reach - a.s.reach || a.stage - b.stage || (a.key < b.key ? -1 : 1));
  return pool[0] ?? null;
}

/** Sessions that finished a stage: finishes capped at the sessions that reached it. */
export function finished(s: StageAcc): number {
  return Math.min(s.done, s.reach);
}

/**
 * Games won and lost of a version, capped so that won + lost is at most the sessions that
 * began: one end per batch and one begin per session can still disagree when batches are lost
 * or a client lies, and a summary never shows more endings than sessions.
 */
export function endsOf(v: VerAcc): { won: number; lost: number } {
  const won = Math.max(0, Math.min(v.won, v.began));
  return { won, lost: Math.max(0, Math.min(v.lost, v.began - won)) };
}

export function median(h: Hist): number | null {
  const m = histQuantile(h, 0.5);
  return m === null ? null : sig3(m);
}

/**
 * Minutes per session: the median `played` at each session's last moment, which is its end
 * (won or lost; the recorder sends no quit after an end) or else its quit not taken back.
 * Without either, the mean over sessions.
 */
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
  /** Fights won at attempt slot i, and fights given up at slot i (never won). */
  wonAt: number[];
  quitAt: number[];
}

/**
 * Fights per attempt, exact from per-attempt event counts: a fight has one event at each
 * attempt number up to its last, so the fights that reached attempt k are the events with
 * n = k; those that neither won at k nor reached k + 1 gave up at k. Attempts beyond eight
 * share one slot, so give-ups there are what is left over.
 */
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

/** The index row of a game: people's play in its latest content epoch, or null without any. */
export function faredOf(acc: GameAcc, epochs?: readonly number[]): GameFared | null {
  const view = humanView(acc, epochs);
  return view ? faredOfView(view) : null;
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

/** At most this many cells on the longer side of a heat grid in a file. */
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
/** Per kind of replay (area, mission, boss): open worlds re-enter districts and interiors often. */
const TOP_REPLAYED = 10;
const TOP_QUITS = 10;

/** What the missions section needs from a version's closed set: which quests are missions, of what kind, with which stages. */
export type MissionSet = Pick<ClosedSet, "missions" | "stages">;

type MissionKind = ClosedSet["missions"][string];
const MISSION_KINDS: readonly string[] = ["story", "side", "activity", "finale"];

const stuckOf = (s: StageAcc) => Object.values(s.stuck).reduce((a, n) => a + n, 0);

/**
 * The game's missions, in spec order, from the closed set of the version the file describes.
 * Without one (a caller that has no bundle), the quests the accumulator knows as missions
 * (`mk`, which only the closed set writes) with the stages it has seen.
 */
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

/**
 * One row per mission: its events by state (counts of events), and per stage the sessions that
 * reached and finished it, the fails, abandons and stuck reports there and the median time of a
 * finish. Undefined for a game without missions, so files of other games do not change.
 */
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

/** Plain notes on the missions section: what its numbers count, and abandons that named no stage. */
function missionNotes(rows: ReturnType<typeof missionRows>): string[] {
  if (!rows) return [];
  const notes = [
    "Mission counts (offered, started, passed, failed, retried, abandoned) count events, not sessions: a mission offered or failed several times in one session counts each time, and a mission given up after a fail counts as both failed and abandoned.",
  ];
  const unplaced = rows.reduce((n, r) => n + Math.max(0, r.abandoned - r.stages.reduce((a, s) => a + s.abandoned, 0)), 0);
  if (unplaced > 0) notes.push(`${unplaced} abandoned missions did not say at which stage (sent by an older version of the player), so the stage rows count fewer abandons than the mission rows.`);
  return notes;
}

function notesOf(v: VerAcc, positions: boolean): string[] {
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
  if (!positions) notes.push(`Positions are left out under ${TELEMETRY_LIMITS.minSessionsForPositions} sessions.`);
  if (v.posHeld > 0) notes.push(`${v.posHeld} position samples of the first sessions were held back for privacy.`);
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
    // A mission retry starts the stage again with n + 1, so starts beyond the first already count it.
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

export interface ExportCursor {
  day: string;
  key: string;
}

/**
 * A game's file. Every section is people's play in the game's latest content epoch, except
 * `automated` (sessions whose header carries the client's `auto` label, apart) and `all` (people's play over every
 * version). A game with automated play only gets `fared` with 0 sessions and confidence "none".
 *
 * `withholdHuman` (the export sets it when people's play is under `humanAtFloor`): the file is
 * written as for a game with no people's sessions, and its accumulator carries no people's
 * versions (the export keeps those in the private pending store).
 */
export function summarizeGame(
  acc: GameAcc, now: number, cursor?: ExportCursor | null, epochs?: readonly number[],
  opts: {
    withholdHuman?: boolean;
    /**
     * The closed set of the version the file describes (`fared.version`): its missions, in spec
     * order, are the rows of `missions`, every mission listed even with no play. Without it the
     * rows are the missions the accumulator has seen.
     */
    closed?: MissionSet | null;
    /** The closed set of the version the automated sessions played, for the automated missions (default: `closed`). */
    autoClosed?: MissionSet | null;
    /** The file's release count (export.ts). */
    releases?: number;
  } = {},
): GameSummary {
  const anyHuman = humanView(acc, epochs);
  const av = autoView(acc, epochs);
  if (!anyHuman && !av) throw new Error(`no play data for ${acc.game}`);
  if (opts.withholdHuman) acc = { ...acc, versions: {} };
  const hv = opts.withholdHuman ? null : anyHuman;
  const fared = hv ? faredOfView(hv) : {
    ...faredOfView((av ?? anyHuman)!), sessions: 0, wins: 0, winRate: 0, minutes: 0, minutesToWin: null, fallsPer: 0, stuckPer: 0,
    helpPer: 0, pastFirst: 0, quitAt: null, quitShare: 0, people: 0, confidence: "none" as const,
  };
  const v = hv?.v ?? newVerAcc();
  const positions = v.began >= TELEMETRY_LIMITS.minSessionsForPositions;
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

  const hotspots = !positions ? [] : byKey(v.hot)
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

  const heat = !positions ? [] : byKey(v.grid).map(([area, g]) => heatOf(area, g));

  const fpsRec: Record<string, number> = {};
  v.fps.forEach((s, i) => { if (s > 0) fpsRec[FPS_LABELS[i] ?? String(i)] = s; });
  const actions: Record<string, number> = {};
  for (const [a, n] of byKey(v.acts)) actions[a] = sig3(ratio(n, v.ses));
  const rebound: Record<string, number> = {};
  for (const [a, n] of byKey(v.rebound)) rebound[a] = share(n, v.ses);

  const all = Object.values(acc.versions);
  const missions = missionRows(v, opts.closed);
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
    notes: [...notesOf(v, positions), ...missionNotes(missions)],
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
    },
    cursor,
    ...(opts.releases !== undefined ? { releases: opts.releases } : {}),
    automated: automatedOf(av, opts.autoClosed !== undefined ? opts.autoClosed : opts.closed),
    acc: canonical(withoutEarlyPositions(acc, TELEMETRY_LIMITS.minSessionsForPositions)),
  });
}

function quitRows(v: VerAcc, ordered: StageRef[]) {
  return ordered
    .filter((r) => r.s.quits > 0)
    .sort((a, b) => b.s.quits - a.s.quits)
    .slice(0, TOP_QUITS)
    .map((r) => ({ quest: r.quest, stage: r.stage, count: r.s.quits, share: share(r.s.quits, v.began) }));
}

/** The automated section of a file: the same per-stage, boss and quit rows, no positions. */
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

/** Every stage of a version's histograms merged, for pooling (used by lessons and calibration). */
export function pooledHist(hists: Hist[]): Hist {
  const out: Hist = {};
  for (const h of hists) histMerge(out, h);
  return out;
}
