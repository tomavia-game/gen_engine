import { TELEMETRY_LIMITS, type TelemetryEvent, type TelemetryGrid } from "@gen/spec";
import type { SanitizedBatch } from "./closed";

export const SESSION_CAPS = {
  falls: 300,
  stuck: 80,
  help: 120,
  fault: 40,
  ui: 400,
  cam: 100,
  mission: 200,
  restarts: 40,
  quits: 60,
  replaysPerStage: 3,
  bossAttempts: 30,
  againPerPlace: 12,
  keys: 600,
} as const;

const GRID_SLACK = 5;
export const SESSION_KEEP_MS = 36 * 3_600_000;

interface Seen {
  at: number;
  seqs: Set<number>;
  once: Set<string>;
  n: Map<string, number>;
}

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
  dropped = 0;
  repeats = 0;

  constructor(private readonly now: number) {}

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

  get size(): number {
    return this.seen.size;
  }

  toJSON(): SessionGuardState {
    const s: Record<string, SeenJson> = {};
    for (const key of [...this.seen.keys()].sort()) {
      const x = this.seen.get(key)!;
      if (x.at < this.now - SESSION_KEEP_MS) continue;
      s[key] = { at: x.at, q: ranges(x.seqs), o: [...x.once].sort(), n: Object.fromEntries([...x.n].sort(([a], [b]) => (a < b ? -1 : 1))) };
    }
    return { v: 1, s };
  }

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
    const room = () => s.once.size + s.n.size < SESSION_CAPS.keys;
    const once = (k: string) => (s.once.has(k) || !room() ? false : (s.once.add(k), true));
    const get = (k: string) => s.n.get(k) ?? 0;
    const upTo = (k: string, max: number) => {
      const n = get(k);
      if (n >= max || (n === 0 && !s.n.has(k) && !room())) return false;
      s.n.set(k, n + 1);
      return true;
    };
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
        case "stage":
          return once(`r:${e.q}#${e.i}`) || (e.n > 1 && upTo(`rr:${e.q}#${e.i}`, SESSION_CAPS.replaysPerStage));
        case "stage_done":
          return once(`d:${e.q}#${e.i}`) || (e.n > 1 && upTo(`rd:${e.q}#${e.i}`, SESSION_CAPS.replaysPerStage));
        case "quest_done":
          return once(`qd:${e.q}`);
        case "boss":
          if (e.n > SESSION_CAPS.bossAttempts || s.once.has(`b:${e.ref}#${e.n}`)) return false;
          if (e.r === "won" && !once(`bw:${e.ref}`)) return false;
          return once(`b:${e.ref}#${e.n}`);
        case "again":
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
          return upTo("resumes", get("quits"));
        case "fault": case "ui": case "cam":
          return upTo(e.e, SESSION_CAPS[e.e]);
      }
    };
    const ev: TelemetryEvent[] = [];
    for (const e of batch.ev) {
      if ((e.e === "stage" || e.e === "stage_done") && e.n > 1) {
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

export function fitSessionState(state: unknown, maxBytes: number): { state: unknown; forgot: number; kept: number } {
  const st = state as SessionGuardState | null;
  if (!st || st.v !== 1 || !st.s) return { state, forgot: 0, kept: 0 };
  const enc = new TextEncoder();
  const size = (x: unknown) => enc.encode(JSON.stringify(x)).length;
  const keys = Object.keys(st.s);
  if (size(st) <= maxBytes) return { state: st, forgot: 0, kept: keys.length };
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
