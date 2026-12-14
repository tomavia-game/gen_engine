import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TELEMETRY_VERSION, type Job, type TelemetryBatch } from "@gen/spec";
import { loadConfig } from "./config";
import { createDeps, type ServerDeps } from "./deps";
import { createApiHandler, type ApiHandler } from "./handler";
import type { Storage, StoredGame } from "./storage/types";

/** A handler on a fresh temp data dir with the fake pipeline. For tests and the dev server. */
export function makeTestServer(
  env: Record<string, string> = {},
  overrides: Pick<Partial<ServerDeps>, "pipeline"> = {},
): { handler: ApiHandler; deps: ServerDeps; dataDir: string } {
  const dataDir = env.DATA_DIR ?? mkdtempSync(join(tmpdir(), "gen-server-"));
  const config = loadConfig({
    STORAGE: "local",
    PIPELINE: "fake",
    DATA_DIR: dataDir,
    LIBRARY_DIR: join(dataDir, "no-library"),
    PUBLIC_BASE_URL: "http://test.local",
    FAKE_PIPELINE_STEP_MS: "2",
    SHOTS_WAIT_MS: "3000",
    SHOTS_POLL_MS: "10",
    TRUST_FORWARDED_FOR: "true",
    ...env,
  });
  const deps = createDeps({ config, ...overrides });
  return { handler: createApiHandler(deps), deps, dataDir };
}

export function req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`http://test.local${path}`, {
    method,
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Polls GET /api/jobs/:id until `until` holds or the timeout passes. */
export async function pollJob(handler: ApiHandler, id: string, until: (job: Job) => boolean, timeoutMs = 5000): Promise<Job> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const res = await handler(req("GET", `/api/jobs/${id}`));
    const { job } = (await res.json()) as { job: Job };
    if (until(job)) return job;
    if (Date.now() > deadline) throw new Error(`job ${id} stuck at ${job.status} ${job.pct}%`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

/**
 * A valid telemetry batch (it passes `parseTelemetryBatch`) for game `g`, with one of every
 * common event and every optional block, so a round trip exercises the whole shape. A later
 * batch (seq > 0) leaves out the `begin` event unless the events are given, as the route
 * refuses a `begin` outside a session's first batch.
 */
export function sampleTelemetryBatch(overrides: Partial<TelemetryBatch> = {}): TelemetryBatch {
  const b = sampleBatch(overrides);
  return b.seq > 0 && !overrides.ev ? { ...b, ev: b.ev.filter((e) => e.e !== "begin") } : b;
}

function sampleBatch(overrides: Partial<TelemetryBatch>): TelemetryBatch {
  return {
    v: TELEMETRY_VERSION,
    s: "AbCdEfGhIjKlMnOp_-12",
    g: "testgame0001",
    gv: 1,
    seq: 0,
    dev: "desktop",
    inp: "keyboard",
    kind: "side",
    diff: "standard",
    r: "2d",
    build: "abc1234",
    played: 42.5,
    wall: 45,
    ev: [
      { e: "begin", t: 0 },
      { e: "stage", t: 1, q: "main", i: 0, k: "reach", n: 1, main: true },
      { e: "fall", t: 12, a: "caves", x: 10, y: 4, by: "moss_crab", q: "main", i: 0, k: "reach" },
      { e: "stuck", t: 30, a: "caves", x: 11, y: 4, gx: 40, gy: 6, how: "idle", dt: 20, q: "main", i: 0, k: "reach" },
      { e: "help", t: 31, a: "caves", q: "main", i: 0, k: "reach" },
      { e: "stage_done", t: 40, q: "main", i: 0, k: "reach", dt: 39.5, falls: 1, n: 1 },
      { e: "boss", t: 44, ref: "stone_king", n: 1, r: "lost", dt: 3.5, hp: 60, phase: 1 },
    ],
    grid: [{ a: "caves", cs: 8, w: 10, h: 4, c: [0, 12, 1, 30] }],
    acts: { jump: 14, attack: 6 },
    rebound: ["jump"],
    fps: [0, 0, 1, 4, 40],
    ...overrides,
  };
}

/** Stores a minimal game record (draft at version 0 unless given), for routes that need a game to exist. */
export async function putTestGame(storage: Storage, id: string, version = 0): Promise<StoredGame> {
  const game: StoredGame = {
    id,
    title: "Test Game",
    tagline: "",
    synopsis: "",
    view: "side",
    render: "2d",
    version,
    specUrl: "",
    assetsUrl: "",
    thumbUrl: "",
    published: version > 0,
    createdAt: 0,
    editTokenHash: "0".repeat(64),
    jobId: "testjob00001",
    draftKey: `games/${id}/draft/x/bundle.json`,
    draftAssetsKey: `games/${id}/draft/x/assets.json`,
  };
  await storage.putGame(game);
  return game;
}
