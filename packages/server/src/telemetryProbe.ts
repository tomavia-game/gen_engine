import { randomBytes } from "node:crypto";
import {
  TELEMETRY_ERRORS,
  TELEMETRY_LIMITS,
  TELEMETRY_REFUSALS,
  TELEMETRY_VERSION,
  parseProbeFile,
  parseSpec,
  telemetryKindOf,
  type ApiHealth,
  type GameRecord,
  type GameSpec,
  type TelemetryAnswer,
  type TelemetryBatch,
  type TelemetryDayCounts,
} from "@gen/spec";
import { traceIdOf } from "@gen/telemetry";
import { dayKey } from "./util";

export const PROBE_LEDGER_KEEP = 14;
export const PROBE_COUNT_WAIT_MS = 70_000;
export const PROBE_COUNT_POLL_MS = 10_000;
export const PROBE_REQUEST_TIMEOUT_MS = 30_000;
const PROBE_BATCHES = 3;

export interface ProbeFiles {
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
}

export interface ProbeSent {
  id: string;
  day: string;
  game: string;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface SendProbeOptions {
  base: string;
  game?: string;
  ledger?: string;
  fetch: FetchLike;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  files: ProbeFiles;
  log: (line: string) => void;
}

export interface CheckProbeOptions {
  dir: string;
  now: () => number;
  files: ProbeFiles;
  log: (line: string) => void;
}

class ProbeFailure extends Error {
  constructor(
    readonly step: string,
    readonly detail: string,
  ) {
    super(`${step}: ${detail}`);
  }
}

export function newProbePlayId(): string {
  return randomBytes(16).toString("base64url");
}

export function probeBatches(spec: GameSpec, game: { id: string; version: number }, playId: string): TelemetryBatch[] | null {
  const quest = spec.quests.find((q) => q.main);
  const stage = quest?.stages[0];
  if (!quest || !stage) return null;
  const area = spec.open ? "open" : (spec.regions.find((r) => r.id === spec.start) ?? spec.regions[0]!).id;
  const at = { q: quest.id, i: 0, k: stage.objective.type };
  const head = {
    v: TELEMETRY_VERSION,
    s: playId,
    g: game.id,
    gv: game.version,
    dev: "desktop",
    inp: "keyboard",
    kind: telemetryKindOf(spec),
    diff: spec.meta.difficulty,
    r: spec.meta.render,
    auto: true,
    probe: true,
  } as const;
  return [
    { ...head, seq: 0, played: 1, wall: 1, ev: [{ e: "begin", t: 0 }] },
    { ...head, seq: 1, played: 1, wall: 1, ev: [{ e: "stage", t: 1, ...at, n: 1, main: true }] },
    { ...head, seq: 2, played: 1, wall: 1, ev: [{ e: "quit", t: 3, a: area, played: 3, ...at }] },
  ];
}

function parseLedger(text: string | null): ProbeSent[] | null {
  if (text === null) return [];
  try {
    const sent = (JSON.parse(text) as { sent?: unknown } | null)?.sent;
    if (!Array.isArray(sent)) return null;
    return sent.filter((e: Partial<ProbeSent> | null): e is ProbeSent =>
      /^[0-9a-f]{12}$/.test(String(e?.id)) && /^\d{4}-\d{2}-\d{2}$/.test(String(e?.day)) && /^[a-z0-9]{8,32}$/.test(String(e?.game)));
  } catch {
    return null;
  }
}

const KNOWN_WORDS: readonly string[] = [...TELEMETRY_REFUSALS, ...TELEMETRY_ERRORS];
const knownWord = (why: unknown) => (typeof why === "string" && KNOWN_WORDS.includes(why) ? why : "no known reason");

function acceptedSince(before: TelemetryDayCounts, after: NonNullable<ApiHealth["telemetryCounts"]>): number {
  const sameDay = after.today.day === before.day;
  const rolledOver = after.yesterday.day === before.day;
  if (sameDay) return after.today.accepted - before.accepted;
  return after.today.accepted + (rolledOver ? after.yesterday.accepted - before.accepted : 0);
}

export async function sendProbe(opts: SendProbeOptions): Promise<boolean> {
  const { now, sleep, files, ledger } = opts;
  const base = opts.base.replace(/\/+$/, "");
  const notice = (line: string) => opts.log(`notice: ${line}`);

  async function call(step: string, url: string, init: RequestInit = {}): Promise<Response> {
    try {
      return await opts.fetch(url, { ...init, signal: AbortSignal.timeout(PROBE_REQUEST_TIMEOUT_MS) });
    } catch (err) {
      throw new ProbeFailure(step, `the request failed (${(err as { name?: string } | null)?.name ?? "Error"})`);
    }
  }

  async function getJson<T>(step: string, url: string): Promise<T> {
    const res = await call(step, url, { headers: { accept: "application/json" }, cache: "no-store" });
    if (!res.ok) throw new ProbeFailure(step, `answered ${res.status}`);
    try {
      return (await res.json()) as T;
    } catch {
      throw new ProbeFailure(step, "the answer is not JSON");
    }
  }

  async function post(batch: TelemetryBatch): Promise<{ status: number; answer: Partial<TelemetryAnswer> | null }> {
    const res = await call(`batch ${batch.seq}`, `${base}/api/telemetry`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(batch),
    });
    const answer = res.status === 204 ? null : ((await res.json().catch(() => null)) as Partial<TelemetryAnswer> | null);
    return { status: res.status, answer };
  }

  async function health(): Promise<ApiHealth> {
    return getJson<ApiHealth>("health", `${base}/api/health`);
  }

  async function pickGame(): Promise<GameRecord> {
    if (opts.game) {
      const game = (await getJson<{ game?: GameRecord }>("game", `${base}/api/games/${encodeURIComponent(opts.game)}`)).game;
      if (!game) throw new ProbeFailure("game", "the answer holds no game");
      return game;
    }
    const game = (await getJson<{ games?: GameRecord[] }>("game", `${base}/api/games?limit=5`)).games?.[0];
    if (!game) throw new ProbeFailure("game", "there is no published game to play");
    return game;
  }

  async function waitForCounts(before: TelemetryDayCounts): Promise<void> {
    const until = now() + PROBE_COUNT_WAIT_MS;
    for (;;) {
      const counts = (await health()).telemetryCounts;
      if (counts && acceptedSince(before, counts) >= PROBE_BATCHES) return;
      if (now() >= until) throw new ProbeFailure("counts", `health did not count the ${PROBE_BATCHES} batches within ${PROBE_COUNT_WAIT_MS / 1000} seconds`);
      await sleep(PROBE_COUNT_POLL_MS);
    }
  }

  try {
    const day = dayKey(now());
    const sent = ledger ? parseLedger(await files.read(ledger)) : [];
    if (sent === null) opts.log("warning: the probe ledger could not be read; starting a new one");
    if (sent?.some((e) => e.day === day)) {
      notice(`a probe was already sent on ${day}; nothing sent`);
      return true;
    }

    const first = await health();
    if (first.telemetry !== true) throw new ProbeFailure("health", "telemetry is not on");
    const before = first.telemetryCounts?.today;
    notice(before ? `health: telemetry is on, ${before.accepted} batches accepted today` : "health: telemetry is on, no counts");

    const game = await pickGame();
    const bundle = await getJson<{ spec?: unknown }>("bundle", new URL(game.specUrl, `${base}/`).href);
    const spec = parseSpecOrNull(bundle.spec);
    if (!spec) throw new ProbeFailure("bundle", "the game's spec cannot be read");
    const playId = newProbePlayId();
    const batches = probeBatches(spec, game, playId);
    if (!batches) throw new ProbeFailure("bundle", "the game has no main quest");
    notice(`game: ${game.id} version ${game.version}`);

    const [begin, stage, quit] = batches as [TelemetryBatch, TelemetryBatch, TelemetryBatch];
    for (const batch of [stage, begin, quit]) {
      const { status, answer } = await post(batch);
      if (status !== 204) throw new ProbeFailure(`batch ${batch.seq}`, `answered ${status}, ${knownWord(answer?.why)}`);
      notice(`batch ${batch.seq}: stored`);
    }
    const again = await post(stage);
    if (again.status !== 200 || again.answer?.stored !== false || again.answer.why !== "duplicate") {
      throw new ProbeFailure("repeat", `batch 1 sent twice answered ${again.status}, ${knownWord(again.answer?.why)}`);
    }
    notice("repeat: batch 1 sent twice was recognised as a duplicate");

    if (before) {
      await waitForCounts(before);
      notice("counts: health counted the batches");
    }

    const id = traceIdOf(game.id, playId);
    if (ledger) {
      const kept = [...(sent ?? []), { id, day, game: game.id }].slice(-PROBE_LEDGER_KEEP);
      await files.write(ledger, `${JSON.stringify({ v: 1, sent: kept }, null, 2)}\n`);
    }
    notice(`trace id: ${id}`);
    return true;
  } catch (err) {
    if (!(err instanceof ProbeFailure)) throw err;
    opts.log(`warning: probe failed at ${err.step}: ${err.detail}`);
    return false;
  }
}

function parseSpecOrNull(value: unknown): GameSpec | null {
  try {
    return parseSpec(value);
  } catch {
    return null;
  }
}

export async function checkProbe(opts: CheckProbeOptions): Promise<boolean> {
  const { files, dir, log } = opts;
  const today = dayKey(opts.now());
  const sent = parseLedger(await files.read(`${dir}/probe-sent.json`));
  if (sent === null) {
    log("warning: probe-sent.json cannot be read");
    return false;
  }
  const kept = await readProbeSessions(files, `${dir}/probe.json`);
  const arrived = new Set(kept.sessions.map((s) => s.id));
  for (const e of sent.filter((x) => x.day === today)) {
    log(arrived.has(e.id) ? `notice: today's probe ${e.id} is in the export` : `notice: today's probe ${e.id} is not in the export yet; a run after the settle window brings it`);
  }
  const due = sent.filter((e) => e.day < today);
  if (due.length === 0) {
    log("notice: no probe old enough to check yet");
    return true;
  }

  const oldest = kept.sessions.map((s) => s.day).sort()[0];
  const mayHaveRotated = (e: ProbeSent) => kept.full && oldest !== undefined && e.day <= oldest;
  const missing = due.filter((e) => !arrived.has(e.id) && !mayHaveRotated(e));
  for (const e of missing) log(`warning: probe ${e.id} sent on ${e.day} never reached the export`);
  const found = due.filter((e) => arrived.has(e.id)).length;
  if (missing.length === 0) log(`notice: ${found} of ${due.length} probes are in the export, ${due.length - found} rotated out`);
  return missing.length === 0;
}

async function readProbeSessions(files: ProbeFiles, path: string): Promise<{ sessions: { id: string; day: string }[]; full: boolean }> {
  const text = await files.read(path);
  let file: ReturnType<typeof parseProbeFile> = null;
  try {
    file = text === null ? null : parseProbeFile(JSON.parse(text));
  } catch {
    file = null;
  }
  if (!file) return { sessions: [], full: false };
  return { sessions: file.sessions, full: file.rotated > 0 || file.sessions.length >= TELEMETRY_LIMITS.probeSessions };
}
