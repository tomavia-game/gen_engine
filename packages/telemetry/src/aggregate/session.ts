/**
 * Per-session deduplication and caps, applied by the export between `sanitizeBatch` and
 * `foldBatch`.
 *
 * BATCH_CAPS bound what one batch can say, but a session sends many batches: without this, one
 * accepted session could repeat a first finish of every stage in each of its batches and be most
 * of a stage's finishes, so a median would be its value. The guard remembers, per session, what
 * the session has already contributed, and lets each first reach, first finish, boss attempt and
 * re-entry through once, replays a few times, and everything else up to a per-session total
 * that a real three-hour session stays well under.
 *
 * The session id (`batch.s`) is the key here and nowhere else: the guard's state is private
 * (the storage's pending store, or `pending/` under the export folder, never committed) and no
 * session id reaches a folded accumulator or a written file.
 */
import { TELEMETRY_LIMITS, type TelemetryEvent, type TelemetryGrid } from "@gen/spec";
import type { SanitizedBatch } from "./closed";

/**
 * Most events of each kind one session contributes, over all its batches. Generous for a real
 * session of TELEMETRY_LIMITS.maxSessionSeconds (three hours): a fall every 36 s, a stuck report
 * every 2 minutes, "What now?" every 90 s, a mission state change every 54 s, a restart every
 * 4.5 minutes, a quit (page hidden) every 3 minutes. Beyond them the events are dropped.
 */
export const SESSION_CAPS = {
  falls: 300,
  stuck: 80,
  help: 120,
  mission: 200,
  restarts: 40,
  quits: 60,
  /** Replays (n > 1) of one stage's start, and of its finish, per session. */
  replaysPerStage: 3,
  /** Highest boss attempt number kept. */
  bossAttempts: 30,
  /** Revisits of one area, mission or boss kept per session. */
  againPerPlace: 12,
  /** Things remembered about one session (first reaches, finishes, attempts, counters): its state stays a few kB. */
  keys: 600,
} as const;

/** Grid samples one batch may add beyond its `played` seconds (the recorder samples once a simulated second). */
const GRID_SLACK = 5;
/**
 * A session whose last batch is older than this is forgotten when the state is saved. A session
 * lasts a few hours at most. After that a replayed batch of the old session id would be admitted
 * again here, but the route's own marks (a first batch is accepted once per session id, a batch
 * number once per session) live for the counters' two-day TTL, longer than this, so the route
 * does not store it in the first place.
 */
export const SESSION_KEEP_MS = 36 * 3_600_000;

interface Seen {
  /** Received time of the newest batch, ms. */
  at: number;
  seqs: Set<number>;
  /** "r:<q>#<i>", "d:<q>#<i>", "b:<ref>#<n>", "bw:<ref>", "a:<what>:<id>#<n>", "qd:<q>", "begin", "end". */
  once: Set<string>;
  /**
   * Running totals: the SESSION_CAPS kinds, replays per stage ("rr:<q>#<i>", "rd:<q>#<i>"), "grid", "played", "resumes";
   * mission states per mission ("mo:<q>", "ms:<q>", abandons kept "mab:<q>") and per stage ("mf:", "mr:", "ma:" + "<q>#<i>").
   */
  n: Map<string, number>;
}

/** The stored form: sessions by key, seqs as [from, to] ranges. */
interface SeenJson {
  at: number;
  q: [number, number][];
  o: string[];
  n: Record<string, number>;
}
export interface SessionGuardState {
  v: 1;
  s: Record<string, SeenJson>;
}

function ranges(seqs: Set<number>): [number, number][] {
  const sorted = [...seqs].sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (const x of sorted) {
    const last = out[out.length - 1];
    if (last && last[1] === x - 1) last[1] = x;
    else out.push([x, x]);
  }
  return out;
}

export class SessionGuard {
  private readonly seen = new Map<string, Seen>();
  /** Events removed by the guard (grid samples trimmed are not counted here). */
  dropped = 0;
  /** Whole batches refused as a repeated seq. */
  repeats = 0;

  constructor(private readonly now: number) {}

  /** A guard from a saved state (anything unreadable starts empty). */
  static from(json: unknown, now: number): SessionGuard {
    const g = new SessionGuard(now);
    const st = json as Partial<SessionGuardState> | null;
    if (!st || st.v !== 1 || !st.s || typeof st.s !== "object") return g;
    for (const [key, x] of Object.entries(st.s)) {
      if (!x || typeof x.at !== "number" || !Array.isArray(x.q) || !Array.isArray(x.o) || !x.n) continue;
      const seqs = new Set<number>();
      for (const [a, b] of x.q) for (let i = a; i <= b && i - a <= 100_000; i++) seqs.add(i);
      g.seen.set(key, { at: x.at, seqs, once: new Set(x.o), n: new Map(Object.entries(x.n)) });
    }
    return g;
  }

  /** Sessions held. */
  get size(): number {
    return this.seen.size;
  }

  /** The state to save: sessions older than SESSION_KEEP_MS before `now` are left out. */
  toJSON(): SessionGuardState {
    const s: Record<string, SeenJson> = {};
    for (const key of [...this.seen.keys()].sort()) {
      const x = this.seen.get(key)!;
      if (x.at < this.now - SESSION_KEEP_MS) continue;
      s[key] = { at: x.at, q: ranges(x.seqs), o: [...x.once].sort(), n: Object.fromEntries([...x.n].sort(([a], [b]) => (a < b ? -1 : 1))) };
    }
    return { v: 1, s };
  }

  /**
   * The batch with what this session already contributed, or what is over a per-session cap,
   * removed; null when the session already sent this batch number. `at` is when the batch was
   * received (default: the guard's `now`).
   */
  admit(batch: SanitizedBatch, at = this.now): SanitizedBatch | null {
    const key = `${batch.g}|${batch.auto ? "a" : "h"}|${batch.s}`;
    let x = this.seen.get(key);
    if (!x) this.seen.set(key, (x = { at, seqs: new Set(), once: new Set(), n: new Map() }));
    if (x.seqs.has(batch.seq)) {
      this.repeats++;
      this.dropped += batch.ev.length;
      return null;
    }
    x.seqs.add(batch.seq);
    if (at > x.at) x.at = at;
    const s = x;
    // One session's memory is bounded: past SESSION_CAPS.keys remembered things, nothing new is
    // remembered and so nothing new is admitted (a real three-hour play stays far below it).
    const room = () => s.once.size + s.n.size < SESSION_CAPS.keys;
    const once = (k: string) => (s.once.has(k) || !room() ? false : (s.once.add(k), true));
    const get = (k: string) => s.n.get(k) ?? 0;
    const upTo = (k: string, max: number) => {
      const n = get(k);
      if (n >= max || (n === 0 && !s.n.has(k) && !room())) return false;
      s.n.set(k, n + 1);
      return true;
    };
    /**
     * Mission events, per session: a stage is tried at most 1 + replaysPerStage times (its first
     * start and the replays the guard keeps), so it fails or is given up at most that often and
     * retried at most replaysPerStage times; a mission is passed once, and offered and started
     * once plus once after each abandon kept (it goes back on the map and can be taken again).
     * Checked before the session's mission total, so a dropped event uses none of it.
     */
    const missionOk = (e: Extract<TelemetryEvent, { e: "mission" }>): boolean => {
      const tries = 1 + SESSION_CAPS.replaysPerStage;
      const at = `${e.q}#${e.i ?? "-"}`;
      switch (e.s) {
        case "passed":
          return once(`mp:${e.q}`);
        case "offered": case "started":
          return upTo(`m${e.s[0]}:${e.q}`, 1 + get(`mab:${e.q}`));
        case "failed":
          return upTo(`mf:${at}`, tries);
        case "retry":
          return upTo(`mr:${at}`, SESSION_CAPS.replaysPerStage);
        case "abandoned":
          if (!upTo(`ma:${at}`, tries)) return false;
          s.n.set(`mab:${e.q}`, get(`mab:${e.q}`) + 1);
          return true;
      }
    };
    const keep = (e: TelemetryEvent): boolean => {
      switch (e.e) {
        case "begin":
          return once("begin");
        case "end":
          return once("end");
        // The first start and the first finish of a stage the guard admits for a session are its
        // reach and its finish, whatever their `n` (relabelled 1 below): a stage finished only
        // after failing it (n > 1) is still that session's finish, and a reach whose batch was lost
        // is taken from the next start. Later ones are replays.
        case "stage":
          return once(`r:${e.q}#${e.i}`) || (e.n > 1 && upTo(`rr:${e.q}#${e.i}`, SESSION_CAPS.replaysPerStage));
        case "stage_done":
          return once(`d:${e.q}#${e.i}`) || (e.n > 1 && upTo(`rd:${e.q}#${e.i}`, SESSION_CAPS.replaysPerStage));
        case "quest_done":
          return once(`qd:${e.q}`);
        case "boss":
          if (e.n > SESSION_CAPS.bossAttempts || s.once.has(`b:${e.ref}#${e.n}`)) return false;
          // One win per (session, boss): the boss's win-time histogram takes the winning attempt once.
          if (e.r === "won" && !once(`bw:${e.ref}`)) return false;
          return once(`b:${e.ref}#${e.n}`);
        case "again":
          // Counted per place, not per visit number: one remembered thing however often it is revisited.
          return upTo(`a:${e.what}:${e.id}`, SESSION_CAPS.againPerPlace);
        case "fall":
          return upTo("falls", SESSION_CAPS.falls);
        case "stuck":
          return upTo("stuck", SESSION_CAPS.stuck);
        case "help":
          return upTo("help", SESSION_CAPS.help);
        case "mission":
          return missionOk(e) && upTo("mission", SESSION_CAPS.mission);
        case "restart":
          return upTo("restarts", SESSION_CAPS.restarts);
        case "quit":
          return upTo("quits", SESSION_CAPS.quits);
        case "resume":
          // A resume takes a quit back: never more of them than quits kept.
          return upTo("resumes", get("quits"));
      }
    };
    const ev: TelemetryEvent[] = [];
    for (const e of batch.ev) {
      if ((e.e === "stage" || e.e === "stage_done") && e.n > 1) {
        // Decided before `keep` adds the key: is this the session's first of the stage?
        const first = !s.once.has(`${e.e === "stage" ? "r" : "d"}:${e.q}#${e.i}`);
        if (keep(e)) ev.push(first ? { ...e, n: 1 } : e);
      } else if (keep(e)) ev.push(e);
    }
    this.dropped += batch.ev.length - ev.length;

    const max = TELEMETRY_LIMITS.maxSessionSeconds;
    const played = Math.min(batch.played, Math.max(0, max - get("played")));
    s.n.set("played", get("played") + played);

    let grid: TelemetryGrid[] | undefined;
    if (batch.grid) {
      const total = batch.grid.reduce((t, g) => t + cellSum(g), 0);
      const allowed = Math.min(batch.played + GRID_SLACK, Math.max(0, max - get("grid")));
      const f = total > allowed ? allowed / total : 1;
      grid = [];
      let used = 0;
      for (const g of batch.grid) {
        const c: number[] = [];
        for (let j = 0; j + 1 < g.c.length; j += 2) {
          const v = f === 1 ? g.c[j + 1]! : Math.floor(g.c[j + 1]! * f);
          if (v > 0) {
            c.push(g.c[j]!, v);
            used += v;
          }
        }
        if (c.length) grid.push({ ...g, c });
      }
      s.n.set("grid", get("grid") + used);
    }
    const { grid: _g, ...rest } = batch;
    return { ...rest, played, ev, ...(grid && grid.length ? { grid } : {}) } as SanitizedBatch;
  }
}

function cellSum(g: TelemetryGrid): number {
  let t = 0;
  for (let j = 1; j < g.c.length; j += 2) t += Math.max(0, g.c[j]!);
  return t;
}

/**
 * A saved guard state cut to at most `maxBytes` of JSON by forgetting the sessions whose last
 * batch is oldest first. Returns the state and how many sessions were forgotten.
 */
export function fitSessionState(state: unknown, maxBytes: number): { state: unknown; forgot: number; kept: number } {
  const st = state as SessionGuardState | null;
  if (!st || st.v !== 1 || !st.s) return { state, forgot: 0, kept: 0 };
  const enc = new TextEncoder();
  const size = (x: unknown) => enc.encode(JSON.stringify(x)).length;
  const keys = Object.keys(st.s);
  if (size(st) <= maxBytes) return { state: st, forgot: 0, kept: keys.length };
  // Newest first, then keep while it fits.
  const order = keys.sort((a, b) => st.s[b]!.at - st.s[a]!.at || (a < b ? -1 : 1));
  const s: Record<string, SeenJson> = {};
  let bytes = size({ v: 1, s: {} });
  for (const k of order) {
    const add = size(k) + size(st.s[k]) + 2;
    if (bytes + add > maxBytes) break;
    s[k] = st.s[k]!;
    bytes += add;
  }
  const kept = Object.keys(s).length;
  return { state: { v: 1, s }, forgot: keys.length - kept, kept };
}
