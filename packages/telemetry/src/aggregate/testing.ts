/**
 * Synthetic play sessions for the aggregator's tests: a small description of a game and a
 * seeded random generator give the batches of N sessions with plausible behaviour (some quit
 * at a hard stage, some fall, some get stuck, a boss is won on attempt k or given up on).
 * Every batch is valid against TelemetryBatch. Headless bot sessions through the real
 * recorder (W1's `recordBotSession`) complement these; these are cheap and exactly known.
 */
import { telemetryKindOf, type GameSpec, type TelemetryBatch, type TelemetryEvent, type TelemetryKind } from "@gen/spec";
import { canonical, foldBatch, isGameAcc, loadAcc, mergeAcc, newGameAcc, type GameAcc } from "./acc";
import { allowedGridShape, sanitizeBatch, type ClosedSet } from "./closed";
import { SessionGuard } from "./session";

export interface SynthStage {
  /** Objective type. */
  k: string;
  /** Median simulated seconds to finish it. */
  medianS: number;
  /** Chance that a player who reaches it quits there for good. */
  drop?: number;
  /** Expected falls while on it. */
  falls?: number;
  /** Chance of a stuck event, and of a "What now?" open, while on it. */
  stuck?: number;
  help?: number;
  /**
   * Missions only. Chance that an attempt at the stage fails; then the chance the player gives
   * the mission up (else retries the stage); and the chance an attempt is given up without a fail.
   * A stage takes at most three attempts.
   */
  fail?: number;
  giveUp?: number;
  abandon?: number;
}

export interface SynthQuest {
  id: string;
  main?: boolean;
  /** An open-world mission of this kind (mission events, fails, retries and abandons). */
  mission?: "story" | "side" | "activity" | "finale";
  stages: SynthStage[];
}

export interface SynthBoss {
  ref: string;
  /** Chance of winning each attempt. */
  winP: number;
  medianWinS: number;
  /** Attempts a player makes before giving up. */
  patience: number;
}

export interface SynthGame {
  id: string;
  version?: number;
  kind: TelemetryKind;
  diff?: "relaxed" | "standard" | "tough";
  quests: SynthQuest[];
  /** Fought after the last quest; winning it wins the game. Without one, finishing the quests wins. */
  boss?: SynthBoss;
  /** The area played in, in tiles, and the grid cell size. */
  /** The area played in, in tiles (grids take the recorder's shape for this size). */
  area?: { id: string; w: number; h: number };
  /** Chance a session leaves the page once and comes back (a quit then a resume). */
  away?: number;
  /** Enemy ids that knock the player down besides hazards (default ["grunt"]). */
  foes?: string[];
  /** The sessions are driven by automation (the header's `auto`). */
  auto?: boolean;
  /** Median reading time of a stage in seconds: finishes then carry `read` (at most their dt). */
  read?: number;
}

/** mulberry32: a small seeded generator. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** FNV-1a of a string: the seed of a session's second generator. */
function hashOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Log-normal around a median (spread 0.4). */
function around(rand: () => number, median: number): number {
  const u = Math.max(1e-9, rand());
  const v = rand();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.max(0.1, Math.round(median * Math.exp(0.4 * z) * 10) / 10);
}

const STUCK = ["idle", "circling", "far", "wander"] as const;
const EVENTS_PER_BATCH = 12;

interface Timed {
  ev: TelemetryEvent;
  /** Simulated seconds played when it happened. */
  played: number;
  /** A mission event (or a stage restarted by one): it rides in the batch of the event before it. */
  extra?: boolean;
}

/** The batches of one session, in order. */
const DEFAULT_AREA = { id: "field", w: 120, h: 80 };

export function synthSession(game: SynthGame, rand: () => number): TelemetryBatch[] {
  const area = game.area ?? DEFAULT_AREA;
  const shape = allowedGridShape(area.w, area.h);
  const foes = game.foes?.length ? game.foes : ["grunt"];
  const s = Array.from({ length: 20 }, () => ALPHABET[Math.floor(rand() * 64)]).join("");
  const out: Timed[] = [];
  let played = 0;
  let t = 0;
  const tile = (n: number) => Math.floor(rand() * n);
  const push = (ev: TelemetryEvent) => out.push({ ev, played: Math.round(played * 10) / 10 });
  // Missions and reading times draw from a second generator seeded by the session id, and their
  // events ride in the batches of the events before them, so games without them (and every
  // other number of a game with them) come out exactly as before they existed.
  const xr = seeded(hashOf(s));
  const extra = (ev: TelemetryEvent) => out.push({ ev, played: Math.round(played * 10) / 10, extra: true });
  const tick = (dt: number) => {
    played += dt;
    t = Math.min(86_400, Math.round(played * 1.1) + 3);
  };
  push({ e: "begin", t: 2 });
  let quit = false;
  let away = rand() < (game.away ?? 0);
  outer: for (const q of game.quests) {
    const mk = q.mission;
    const main = q.main !== false ? { main: true } : {};
    if (mk) {
      extra({ e: "mission", t, q: q.id, s: "offered", mk });
      extra({ e: "mission", t, q: q.id, s: "started", mk });
    }
    for (let i = 0; i < q.stages.length; i++) {
      const st = q.stages[i]!;
      const at = { q: q.id, i, k: st.k };
      push({ e: "stage", t, ...at, n: 1, ...main });
      let n = 1;
      const dt = around(rand, st.medianS);
      let falls = 0;
      const expected = st.falls ?? 0;
      while (rand() < expected / (expected + 1) && falls < 6) {
        falls++;
        tick(dt / 8);
        push({ e: "fall", t, a: area.id, x: tile(area.w), y: tile(area.h), by: rand() < 0.5 ? "hazard" : foes[Math.floor(rand() * foes.length)]!, ...at });
      }
      if (rand() < (st.stuck ?? 0)) {
        push({
          e: "stuck", t, a: area.id, x: 40 + tile(8), y: 16 + tile(8), gx: 96, gy: 64,
          how: STUCK[Math.floor(rand() * STUCK.length)]!, dt: 20, ...at,
        });
      }
      if (rand() < (st.help ?? 0)) push({ e: "help", t, a: area.id, ...at });
      if (away && i === 0) {
        away = false;
        const p = Math.round(played * 10) / 10;
        push({ e: "quit", t, a: area.id, played: p, ...at });
        push({ e: "resume", t, a: area.id, played: p, ...at });
      }
      // Failed or given-up attempts. Simplified: a mission taken again goes on at the stage it
      // was given up at (the game starts it over from its first stage).
      for (let a = 0; mk && a < 2; a++) {
        const m = (state: "failed" | "retry" | "abandoned" | "started", stage = true) =>
          extra({ e: "mission", t, q: q.id, ...(stage ? { i } : {}), s: state, mk });
        if (xr() < (st.fail ?? 0)) {
          m("failed");
          if (xr() < (st.giveUp ?? 0)) {
            m("abandoned");
            m("started", false);
          } else m("retry");
        } else if (xr() < (st.abandon ?? 0)) {
          m("abandoned");
          m("started", false);
        } else break;
        n++;
        extra({ e: "stage", t, ...at, n, ...main });
      }
      if (rand() < (st.drop ?? 0)) {
        tick(dt / 2);
        push({ e: "quit", t, a: area.id, played: Math.round(played * 10) / 10, ...at });
        quit = true;
        break outer;
      }
      tick(dt);
      const read = game.read ? { read: Math.min(dt, around(xr, game.read)) } : {};
      push({ e: "stage_done", t, ...at, dt, falls, n, ...read });
    }
    if (mk) extra({ e: "mission", t, q: q.id, s: "passed", mk });
    push({ e: "quest_done", t, q: q.id, dt: Math.round(played * 10) / 10, ...main });
  }
  if (!quit && game.boss) {
    const b = game.boss;
    let won = false;
    for (let n = 1; n <= b.patience; n++) {
      if (n > 1) push({ e: "again", t, what: "boss", id: b.ref, n });
      if (rand() < b.winP) {
        const dt = around(rand, b.medianWinS);
        tick(dt);
        push({ e: "boss", t, ref: b.ref, n, r: "won", dt, hp: 0 });
        won = true;
        break;
      }
      const dt = around(rand, b.medianWinS * 0.6);
      tick(dt);
      push({ e: "fall", t, a: area.id, x: tile(area.w), y: tile(area.h), by: b.ref, boss: b.ref });
      push({ e: "boss", t, ref: b.ref, n, r: "lost", dt, hp: 10 + Math.floor(rand() * 80) });
    }
    // Like the recorder: no quit after the game ended; a player who gives up leaves the page.
    if (won) push({ e: "end", t, r: "won", played: Math.round(played * 10) / 10, falls: 0 });
    else push({ e: "quit", t, a: area.id, played: Math.round(played * 10) / 10 });
  } else if (!quit) {
    push({ e: "end", t, r: "won", played: Math.round(played * 10) / 10, falls: 0 });
  }

  // EVENTS_PER_BATCH events a batch, not counting the extras riding along.
  const chunks: Timed[][] = [];
  let cur: Timed[] = [];
  let base = 0;
  for (const x of out) {
    if (!x.extra && base === EVENTS_PER_BATCH) {
      chunks.push(cur);
      cur = [];
      base = 0;
    }
    cur.push(x);
    if (!x.extra) base++;
  }
  if (cur.length) chunks.push(cur);
  const batches: TelemetryBatch[] = [];
  let lastPlayed = 0;
  for (const chunk of chunks) {
    const upto = chunk[chunk.length - 1]!.played;
    const dp = Math.max(0, Math.round((upto - lastPlayed) * 10) / 10);
    lastPlayed = upto;
    // Cells are drawn on a fixed 8-tile lattice (so the random stream, and every other number of
    // a synthetic session, does not depend on the grid shape) and sent in the recorder's shape.
    const gw = Math.ceil(area.w / 8);
    const gh = Math.ceil(area.h / 8);
    const c: number[] = [];
    const used = new Set<number>();
    for (let m = 0; m < 4; m++) {
      const idx = Math.floor(rand() * gw * gh);
      if (used.has(idx)) continue;
      used.add(idx);
      const cx = Math.min(shape.w - 1, Math.floor(((idx % gw) * 8) / shape.cs));
      const cy = Math.min(shape.h - 1, Math.floor((Math.floor(idx / gw) * 8) / shape.cs));
      const n = 1 + Math.floor(rand() * 20);
      const at = cy * shape.w + cx;
      const k = c.findIndex((x, j) => j % 2 === 0 && x === at);
      if (k >= 0) c[k + 1]! += n;
      else c.push(at, n);
    }
    batches.push({
      v: 1, s, g: game.id, gv: game.version ?? 1, seq: batches.length,
      dev: rand() < 0.7 ? "desktop" : "phone", inp: "keyboard", kind: game.kind, diff: game.diff ?? "standard",
      r: game.kind.startsWith("open") ? "3d" : "2d",
      played: dp, wall: Math.round(dp * 11) / 10,
      ev: chunk.map((x) => x.ev),
      grid: [{ a: area.id, cs: shape.cs, w: shape.w, h: shape.h, c }],
      acts: { jump: 1 + Math.floor(rand() * 30), attack: Math.floor(rand() * 10) },
      fps: [0, 0, 1, 2, Math.max(0, Math.round(dp) - 3)],
      ...(rand() < 0.05 ? { rebound: ["jump"] } : {}),
      ...(game.auto ? { auto: true as const } : {}),
    });
  }
  return batches;
}

/** The batches of `sessions` sessions of a game, session after session. */
export function synthSessions(game: SynthGame, sessions: number, seed: number): TelemetryBatch[] {
  const rand = seeded(seed);
  const out: TelemetryBatch[] = [];
  for (let n = 0; n < sessions; n++) out.push(...synthSession(game, rand));
  return out;
}

/** A shuffled copy (Fisher-Yates with a seeded generator). */
export function shuffled<T>(xs: readonly T[], seed: number): T[] {
  const rand = seeded(seed);
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** A small game for tests: a hard escort stage most quits happen at, and a boss won on 40% of attempts. */
export const SAMPLE_GAME: SynthGame = {
  id: "gamealpha1",
  kind: "top",
  quests: [
    { id: "q_intro", stages: [{ k: "reach", medianS: 30, help: 0.2 }, { k: "talk", medianS: 12 }] },
    {
      id: "q_main",
      stages: [
        { k: "collect", medianS: 90, falls: 0.5, stuck: 0.3 },
        { k: "escort", medianS: 200, drop: 0.4, falls: 1, stuck: 0.5, help: 0.3 },
        { k: "reach", medianS: 60 },
      ],
    },
  ],
  boss: { ref: "boss_wyrm", winP: 0.4, medianWinS: 80, patience: 6 },
  away: 0.3,
};

/** The closed set a synthetic game's batches are checked against (what its "bundle" allows). */
export function closedFor(game: SynthGame): ClosedSet {
  const stages: ClosedSet["stages"] = {};
  const main: string[] = [];
  const missions: ClosedSet["missions"] = {};
  for (const q of game.quests) {
    stages[q.id] = q.stages.map((s) => s.k);
    if (q.main !== false) main.push(q.id);
    if (q.mission) missions[q.id] = q.mission;
  }
  const bosses = game.boss ? [game.boss.ref] : [];
  const area = game.area ?? DEFAULT_AREA;
  return {
    stages, main: main.sort(), missions, areas: [area.id], bosses, areaSizes: { [area.id]: { w: area.w, h: area.h } },
    causes: [...(game.foes?.length ? game.foes : ["grunt"]), ...bosses].sort(),
    kind: game.kind, difficulty: game.diff ?? "standard",
  };
}

/**
 * What the route would store beside a synthetic batch: `newSender` on every session's first
 * batch (people's play only), as if each session were a different person.
 */
export function synthNewSender(batch: { seq: number; auto?: boolean }): boolean {
  return batch.seq === 0 && !batch.auto;
}

/**
 * Folds raw batches into an accumulator through a closed set and the per-session guard, as the export does. Each
 * session counts as a new person unless `people` says otherwise ("one": every session is one
 * sender's, so only the first counts).
 */
export function foldThrough(acc: GameAcc, batches: readonly TelemetryBatch[], closed: ClosedSet, people: "each" | "one" | "none" = "each"): GameAcc {
  let first = true;
  // The export's per-session guard sits between the closed set and the fold (one guard per call).
  const guard = new SessionGuard(0);
  for (const b of batches) {
    let newSender = people !== "none" && synthNewSender(b);
    if (newSender && people === "one") {
      newSender = first;
      first = false;
    }
    const ok = guard.admit(sanitizeBatch(b, closed).batch);
    if (ok) foldBatch(acc, ok, { newSender });
  }
  return acc;
}

/** The accumulator of `sessions` synthetic sessions of a game (each from a different person unless `people` says otherwise). */
export function accOf(game: SynthGame, sessions: number, seed: number, people: "each" | "one" | "none" = "each"): GameAcc {
  return foldThrough(newGameAcc(game.id), synthSessions(game, sessions, seed), closedFor(game), people);
}

/**
 * A synthetic game with the quests, stage kinds, first boss, enemies and an area of a real
 * spec, so its sessions pass that spec's closed set. Medians come from `medianS(kind)`.
 */
export function synthFromSpec(
  id: string, spec: GameSpec, areaId: string,
  opts: {
    medianS?: (k: string) => number; drop?: (k: string) => number; boss?: Partial<SynthBoss>; version?: number; auto?: boolean;
    /** The area's real size in tiles (the closed set's `areaSizes`); default 64 by 48. */
    areaSize?: { w: number; h: number };
  } = {},
): SynthGame {
  const b = spec.bosses[0];
  return {
    id,
    ...(opts.version !== undefined ? { version: opts.version } : {}),
    kind: telemetryKindOf(spec),
    diff: spec.meta.difficulty ?? "standard",
    quests: spec.quests.map((q) => ({
      id: q.id,
      main: q.main,
      stages: q.stages.map((s) => ({
        k: s.objective.type, medianS: opts.medianS?.(s.objective.type) ?? 40, drop: opts.drop?.(s.objective.type) ?? 0.02,
        falls: 0.3, stuck: 0.1, help: 0.05,
      })),
    })),
    ...(b ? { boss: { ref: b.id, winP: 0.4, medianWinS: 60, patience: 6, ...opts.boss } } : {}),
    area: { id: areaId, w: opts.areaSize?.w ?? 64, h: opts.areaSize?.h ?? 48 },
    foes: spec.enemies.map((e) => e.id),
    ...(opts.auto ? { auto: true } : {}),
  };
}

/**
 * Every game's play as an export folder holds it: what its file released plus what waits in
 * `dir/pending/`, merged. How a run of batches is split across exports changes what is released
 * when, never this total.
 */
export function totalPlay(files: ReadonlyMap<string, string>, dir: string): Record<string, GameAcc> {
  const out: Record<string, GameAcc> = {};
  const add = (game: string, value: unknown) => {
    if (!isGameAcc(value, game)) return;
    const { seen: _seen, base: _base, ...acc } = loadAcc(value);
    out[game] = mergeAcc(out[game] ?? newGameAcc(game), acc);
  };
  for (const [path, text] of files) {
    const m = /\/(games|pending)\/([a-z0-9]{8,32})\.json$/.exec(path);
    if (!m || !path.startsWith(`${dir}/`)) continue;
    const json = JSON.parse(text) as { acc?: unknown } | null;
    add(m[2]!, m[1] === "games" ? json?.acc : json);
  }
  for (const game of Object.keys(out)) out[game] = canonical(out[game]!);
  return out;
}
