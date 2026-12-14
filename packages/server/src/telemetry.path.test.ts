/**
 * The whole server-side path of play telemetry in one test: sessions of a reference game
 * played by the playtest bot through the real recorder are posted to POST /api/telemetry,
 * stored, and exported into files the way scripts/telemetry-export.ts does it (the storage's
 * listTelemetry as the source, its pending store for games under the floor). Each play comes
 * from its own address: a game appears only from three people (TELEMETRY_LIMITS.minPeopleForGame),
 * and one address's plays never make it appear.
 *
 * The clock is fixed and each export runs a minute after the plays it reads: raw keys hold whole
 * minutes (code review 3, m9), so with no settle window an export in the same minute as a later
 * post could pass that post's key (telemetryKey in storage/types.ts).
 */
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameSummary, TELEMETRY_LIMITS, parseCalibration, parseTelemetryIndex, type TelemetryBatch } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { closedSetFromSpec, runExport, type GameAcc } from "@gen/telemetry";
import { DRY_RUN_NOTICE, bundleWorld, exportMode } from "./telemetryExport";
import { DRY_RUN_GUARD_FILE, exportTelemetryRun } from "./telemetryExportRun";
import type { Storage } from "./storage/types";
import { recordBotSession } from "@gen/telemetry/record/botSession";
import { makeTestServer, putTestGame, req } from "./testing";
import { versionKeys } from "./keys";

const GAME = "lanternfox0001";
const spec = FIXTURES.top_lanternfox!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 14, 10, 0, 7) });
});
afterEach(() => {
  vi.useRealTimers();
});
/** Moves the clock to the next minute, as a real export runs after the settle window. */
const laterMinute = () => vi.setSystemTime(Date.now() + 60_000);

function walk(dir: string, base = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name), join(base, e.name)) : [join(base, e.name)]));
}

describe("play telemetry from the route to the files", () => {
  it("stores what bot sessions send and exports a game only from three plays on", async () => {
    const { handler, deps } = makeTestServer();
    const storage = deps.storage;
    await putTestGame(storage, GAME, 1);
    const out = mkdtempSync(join(tmpdir(), "gen-tel-out-"));
    const ids = ["sessionAAAAAAAAAAAAAA", "sessionBBBBBBBBBBBBBB", "sessionCCCCCCCCCCCCCC"];
    const sessions = ([["mid", 1], ["low", 2], ["high", 3]] as const).map(([skill, seed], i) =>
      recordBotSession(spec, { skill, seed, header: { g: GAME, gv: 1, s: ids[i]! } }).batches);

    const post = async (batches: TelemetryBatch[], ip: string) => {
      for (const b of batches) {
        // As the browser sends it: a beacon is text/plain.
        const res = await handler(req("POST", "/api/telemetry", JSON.stringify(b), { "content-type": "text/plain;charset=UTF-8", "x-forwarded-for": ip }));
        expect(res.status).toBe(204);
      }
    };
    const exportNow = () =>
      (laterMinute(), runExport)({
        source: (day, after, limit) => storage.listTelemetry(day, after, limit),
        dir: out,
        now: Date.now(),
        settleMs: 0,
        closed: async () => closedSetFromSpec(spec, bundleWorld(spec).ids, bundleWorld(spec).sizes),
        pending: {
          load: async (g) => (await storage.getTelemetryPending(g)) as GameAcc | null,
          save: (g, acc) => storage.putTelemetryPending(g, acc),
          remove: (g) => storage.deleteTelemetryPending(g),
        },
      });

    // Two plays: counted privately, nothing about the game in the files.
    await post(sessions[0]!, "203.0.113.7");
    await post(sessions[1]!, "203.0.113.8");
    const first = await exportNow();
    expect(first.read).toBe(sessions[0]!.length + sessions[1]!.length);
    expect(first.pending).toEqual([GAME]);
    expect(walk(out).filter((f) => f !== "state.json" && !f.startsWith("pending/"))).toEqual([]);
    expect(await storage.getTelemetryPending(GAME)).not.toBeNull();

    // The third play brings the game over the floor with all three counted.
    await post(sessions[2]!, "203.0.113.9");
    const second = await exportNow();
    expect(second.games).toEqual([GAME]);
    // Nothing is held any more; the entry keeps only the position and the release it belongs to.
    expect(await storage.getTelemetryPending(GAME)).toMatchObject({ versions: {}, base: 1 });
    const summary = GameSummary.parse(JSON.parse(readFileSync(join(out, "games", `${GAME}.json`), "utf8")));
    expect(summary.fared.sessions).toBe(TELEMETRY_LIMITS.minSessionsForPositions);
    expect(summary.stages.length).toBeGreaterThan(0);
    expect(summary.stages[0]!.reached).toBe(3);
    const questIds = new Set(spec.quests.map((q) => q.id));
    for (const st of summary.stages) expect(questIds.has(st.quest)).toBe(true);
    expect(parseTelemetryIndex(JSON.parse(readFileSync(join(out, "index.json"), "utf8"))).games.map((g) => g.game)).toEqual([GAME]);
    // Three people are enough to appear, not to be used across games (TELEMETRY_LIMITS.minPeopleForConfidence).
    expect(parseTelemetryIndex(JSON.parse(readFileSync(join(out, "index.json"), "utf8"))).games[0]).toMatchObject({ people: 3, confidence: "low" });
    expect(parseCalibration(JSON.parse(readFileSync(join(out, "calibration.json"), "utf8"))).sessions).toBe(0);

    // Nothing that names a play or a sender reaches a file.
    // (pending/ is the export's private folder, never committed: the per-session guard keeps session ids there.)
    const text = walk(out).filter((f) => !f.startsWith("pending/")).map((f) => readFileSync(join(out, f), "utf8")).join("\n");
    for (const id of ids) expect(text).not.toContain(id);
    expect(text).not.toContain("203.0.113.7");

    // Nothing new: nothing written.
    const third = await exportNow();
    expect(third.read).toBe(0);
    expect(third.wrote).toEqual([]);
  });

  it("never makes a game appear from three sessions of one address", async () => {
    const { handler, deps } = makeTestServer();
    const storage = deps.storage;
    await putTestGame(storage, GAME, 1);
    const out = mkdtempSync(join(tmpdir(), "gen-tel-one-"));
    const ids = ["sessionDDDDDDDDDDDDDD", "sessionEEEEEEEEEEEEEE", "sessionFFFFFFFFFFFFFF"];
    const pending = {
      load: async (g: string) => (await storage.getTelemetryPending(g)) as GameAcc | null,
      save: (g: string, acc: GameAcc) => storage.putTelemetryPending(g, acc),
      remove: (g: string) => storage.deleteTelemetryPending(g),
    };
    for (const [i, [skill, seed]] of ([["mid", 4], ["low", 5], ["high", 6]] as const).entries()) {
      for (const b of recordBotSession(spec, { skill, seed, header: { g: GAME, gv: 1, s: ids[i]! } }).batches) {
        expect((await handler(req("POST", "/api/telemetry", JSON.stringify(b), { "x-forwarded-for": "203.0.113.50" }))).status).toBe(204);
      }
    }
    laterMinute();
    const r = await runExport({
      source: (day, after, limit) => storage.listTelemetry(day, after, limit), dir: out, now: Date.now(), settleMs: 0,
      closed: async () => closedSetFromSpec(spec, bundleWorld(spec).ids, bundleWorld(spec).sizes), pending,
    });
    // The third session was not stored at all; the two stored are one person.
    expect(r.sessions).toBe(2);
    expect(r.games).toEqual([]);
    expect(r.pending).toEqual([GAME]);
    expect(walk(out).filter((f) => f !== "state.json" && !f.startsWith("pending/"))).toEqual([]);
  });
});

/** The storage with every write the export could make to production's shared state refused. */
function refusingWrites(storage: Storage): Storage {
  const refused = new Set(["putTelemetryPending", "deleteTelemetryPending", "putTelemetryGuard", "putPlayData"]);
  return new Proxy(storage, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && refused.has(prop)) return async () => { throw new Error(`dry run wrote ${prop}`); };
      const v = Reflect.get(target, prop, receiver);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

describe("the export's dry run (code review 3, m2)", () => {
  const sessionsOf = (ids: string[]) =>
    ([["mid", 7], ["low", 8], ["high", 9]] as const).map(([skill, seed], i) => recordBotSession(spec, { skill, seed, header: { g: GAME, gv: 1, s: ids[i]! } }).batches);

  it("reads production's state, writes files and pending numbers only into its own folder, and stores no live copy", async () => {
    const { handler, deps } = makeTestServer();
    await putTestGame(deps.storage, GAME, 1);
    // The script judges ids against the game's published bundle.
    const bundle = new TextEncoder().encode(JSON.stringify({ spec, assets: {}, balance: {} }));
    await deps.storage.putFile(versionKeys(GAME, 1).bundle, bundle, { contentType: "application/json" });
    const sessions = sessionsOf(["sessionGGGGGGGGGGGGGG", "sessionHHHHHHHHHHHHHH", "sessionIIIIIIIIIIIIII"]);
    const post = async (batches: TelemetryBatch[], ip: string) => {
      for (const b of batches) expect((await handler(req("POST", "/api/telemetry", JSON.stringify(b), { "x-forwarded-for": ip }))).status).toBe(204);
    };
    const repo = mkdtempSync(join(tmpdir(), "gen-tel-repo-"));
    const scratch = mkdtempSync(join(tmpdir(), "gen-tel-dry-"));
    const lines: string[] = [];
    const storage = refusingWrites(deps.storage);
    const run = (dir: string, mode = exportMode({ storage: "aws", write: false, dir, repoTelemetryDir: repo })) =>
      (laterMinute(), exportTelemetryRun)({ storage, mode, dir, now: Date.now(), settleMs: 0, log: (l) => lines.push(l) });

    // Production's pending store already holds the game's first play (a writing run put it there).
    await post(sessions[0]!, "203.0.113.21");
    laterMinute();
    await exportTelemetryRun({
      storage: deps.storage, mode: exportMode({ storage: "local", write: false, dir: repo, repoTelemetryDir: repo }), dir: repo, now: Date.now(), settleMs: 0, log: () => {},
    });
    expect(await deps.storage.getTelemetryPending(GAME)).not.toBeNull();
    // The per-session guard's state is in the storage under its own key, never in a file.
    const guardBefore = JSON.stringify(await deps.storage.getTelemetryGuard());
    expect(guardBefore).toContain("sessionGGGGGGGGGGGGGG");
    for (const f of walk(repo)) expect(readFileSync(join(repo, f), "utf8")).not.toContain("sessionGGGGGGGGGGGGGG");
    const repoBefore = walk(repo).map((f) => [f, readFileSync(join(repo, f), "utf8")]);

    // A second play: still under the floor. The dry run keeps it in the scratch folder.
    await post(sessions[1]!, "203.0.113.22");
    const a = await run(scratch);
    expect(lines).toContain(DRY_RUN_NOTICE);
    expect(a.report.pending).toEqual([GAME]);
    const held = JSON.parse(readFileSync(join(scratch, "pending", `${GAME}.json`), "utf8")) as GameAcc;
    expect(held.game).toBe(GAME);
    // The dry run keeps the guard state in its own folder; production's (refused writes above) is unchanged.
    expect(readFileSync(join(scratch, "pending", DRY_RUN_GUARD_FILE), "utf8")).toContain("sessionHHHHHHHHHHHHHH");
    expect(JSON.stringify(await deps.storage.getTelemetryGuard())).toBe(guardBefore);

    // The third play brings it over the floor: files in the scratch folder, no live copy, production's entry kept.
    await post(sessions[2]!, "203.0.113.23");
    const b = await run(scratch);
    expect(b.report.games).toEqual([GAME]);
    expect(b.report.live).not.toBeNull();
    expect(readFileSync(join(scratch, "games", `${GAME}.json`), "utf8")).toContain(GAME);
    expect(JSON.parse(readFileSync(join(scratch, "pending", `${GAME}.json`), "utf8"))).toMatchObject({ versions: {}, base: 1 });
    expect(await deps.storage.getPlayData()).toBeNull();
    expect(await deps.storage.getTelemetryPending(GAME)).not.toBeNull();
    expect(lines.some((l) => l.includes("stored the live play data"))).toBe(false);

    // On the repository's own folder: it computes the same, and writes nothing to the disk.
    lines.length = 0;
    const c = await run(repo);
    expect(c.report.games).toEqual([GAME]);
    expect(c.report.wrote).toContain(`games/${GAME}.json`);
    expect(lines.some((l) => l.startsWith("would write games/"))).toBe(true);
    expect(walk(repo).map((f) => [f, readFileSync(join(repo, f), "utf8")])).toEqual(repoBefore);

    // The authoritative run writes production's state.
    laterMinute();
    const d = await exportTelemetryRun({
      storage: deps.storage, mode: exportMode({ storage: "aws", write: true, dir: repo, repoTelemetryDir: repo }), dir: repo, now: Date.now(), settleMs: 0, log: () => {},
    });
    expect(d.report.games).toEqual([GAME]);
    expect(await deps.storage.getTelemetryPending(GAME)).toMatchObject({ versions: {}, base: 1 });
    expect(await deps.storage.getPlayData()).not.toBeNull();
  });
});
