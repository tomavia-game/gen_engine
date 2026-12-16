/**
 * The export's outbox (code review 5, finding 4): a writing run with an outbox writes none of
 * production's private state; the commit script applies exactly what the export recorded, in
 * order, and applying it twice changes nothing; a run whose files were never pushed is simply
 * made again. Also the guard's own storage key and the leftover legacy pending item.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { TelemetryBatch } from "@gen/spec";
import type { Storage } from "./storage/types";
import { exportMaxRows, exportMode, exportResume, outboxPathProblem, safeErrorText } from "./telemetryExport";
import { PRIVATE_CURSOR_ID, PROBE_ID, automatedLine, exportTelemetryRun, probeExportPermissions } from "./telemetryExportRun";
import { LEGACY_GUARD_PENDING_ID, applyOutbox, isGuardState, parseOutbox, sameCursor, stateCursor, type PrivateOp } from "./telemetryOutbox";
import { makeTestServer, putTestGame, req, sampleTelemetryBatch } from "./testing";
import { versionKeys } from "./keys";

const GAME = "outboxgame0001";
const spec = FIXTURES.top_lanternfox!;
const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tsx = resolve(serverDir, "../../node_modules/.bin/tsx");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 14, 10, 0, 7) });
});
afterEach(() => {
  vi.useRealTimers();
});
const laterMinute = () => vi.setSystemTime(Date.now() + 60_000);

/**
 * The storage with every private write logged in the outbox's own terms, then passed on. The two
 * writes the export makes itself, before the push, are logged apart in `direct`: the permission
 * probe's delete and the export's private position.
 */
function recording(storage: Storage, log: PrivateOp[], direct: string[] = []): Storage {
  const wrap: Record<string, (...a: any[]) => PrivateOp> = {
    putTelemetryPending: (game, value) => ({ op: "pending.put", game, value }),
    deleteTelemetryPending: (game) => ({ op: "pending.delete", game }),
    putTelemetryGuard: (value) => ({ op: "guard.put", value }),
    putPlayData: (data) => ({ op: "live.put", data }),
  };
  return new Proxy(storage, {
    get(target, prop, receiver) {
      const v = Reflect.get(target, prop, receiver);
      if (typeof prop === "string" && wrap[prop]) {
        return async (...a: unknown[]) => {
          if (a[0] === PRIVATE_CURSOR_ID || a[0] === PROBE_ID) direct.push(`${prop}:${String(a[0])}`);
          else log.push(JSON.parse(JSON.stringify(wrap[prop]!(...a))) as PrivateOp);
          return (v as (...x: unknown[]) => Promise<unknown>).apply(target, a);
        };
      }
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

async function world() {
  const { handler, deps, dataDir } = makeTestServer();
  await putTestGame(deps.storage, GAME, 1);
  await deps.storage.putFile(versionKeys(GAME, 1).bundle, new TextEncoder().encode(JSON.stringify({ spec, assets: {}, balance: {} })), { contentType: "application/json" });
  const post = async (b: TelemetryBatch, ip: string) => {
    expect((await handler(req("POST", "/api/telemetry", JSON.stringify(b), { "x-forwarded-for": ip }))).status).toBe(204);
  };
  const play = async (n: number) => {
    const s = `outboxsession${String(n).padStart(8, "0")}`;
    for (const seq of [0, 1]) {
      const b: TelemetryBatch = sampleTelemetryBatch({ g: GAME, s, seq });
      expect((await handler(req("POST", "/api/telemetry", JSON.stringify(b), { "x-forwarded-for": `203.0.113.${60 + n}` }))).status).toBe(204);
    }
  };
  const dir = mkdtempSync(join(tmpdir(), "gen-tel-outbox-files-"));
  const outboxPath = join(mkdtempSync(join(tmpdir(), "gen-tel-outbox-")), "outbox.json");
  const writes: PrivateOp[] = [];
  const direct: string[] = [];
  const storage = recording(deps.storage, writes, direct);
  const exportNow = (o: { outbox?: string; write?: boolean } = { outbox: outboxPath }) =>
    (laterMinute(), exportTelemetryRun)({
      storage,
      // A dry run here is one on the repository's own folder: it writes no file either.
      mode: exportMode({ storage: "aws", write: o.write ?? true, dir, repoTelemetryDir: o.write === false ? dir : "/elsewhere/telemetry" }),
      dir, now: Date.now(), settleMs: 0, log: () => {},
      ...(o.outbox ? { outbox: o.outbox } : {}),
    });
  const commit = (env: Record<string, string> = {}) => {
    try {
      const out = execFileSync(tsx, ["scripts/telemetry-export-commit.ts"], {
        cwd: serverDir, encoding: "utf8",
        env: { ...process.env, STORAGE: "local", DATA_DIR: dataDir, TELEMETRY_PRIVATE_OUTBOX: outboxPath, TELEMETRY_DIR: dir, ...env },
      });
      return { code: 0, out };
    } catch (e) {
      const err = e as { status: number; stdout: string };
      return { code: err.status, out: err.stdout };
    }
  };
  const privateState = async () => ({
    pending: await deps.storage.getTelemetryPending(GAME),
    guard: await deps.storage.getTelemetryGuard(),
    live: await deps.storage.getPlayData(),
  });
  return { deps, play, post, dir, outboxPath, writes, direct, storage, exportNow, commit, privateState };
}

describe("the export's outbox (code review 5, finding 4)", () => {
  it("writes no private state, and the commit script applies exactly the recorded writes in order, twice to the same effect", async () => {
    const w = await world();
    await w.play(1);
    await w.play(2);
    const a = await w.exportNow();
    // Under the floor: the game's pending entry and the guard, nothing written to the storage yet.
    expect(w.writes).toEqual([]);
    // What it does write itself, before the push: the permission probe's delete, then its exact position.
    expect(w.direct).toEqual([`deleteTelemetryPending:${PROBE_ID}`, `putTelemetryPending:${PRIVATE_CURSOR_ID}`]);
    expect(await w.deps.storage.getTelemetryPending(PRIVATE_CURSOR_ID)).toMatchObject({ v: 1, exports: 1, prev: null });
    expect(a.report.pending).toEqual([GAME]);
    expect(a.outbox!.ops.map((o) => o.op)).toEqual(["pending.put", "guard.put"]);
    const onDisk = parseOutbox(readFileSync(w.outboxPath, "utf8"));
    expect(onDisk).toEqual(JSON.parse(JSON.stringify(a.outbox)));
    expect(onDisk.cursor).toEqual(stateCursor(readFileSync(join(w.dir, "state.json"), "utf8")));
    // The committed cursor and the outbox's name the day only; the key (the arrival minute) is private.
    expect(onDisk.cursor!.key).toBe("");
    expect(onDisk.exports).toBe(1);

    // Applied: the storage receives the same writes, in the same order.
    await applyOutbox(w.storage, onDisk, () => {});
    expect(w.writes).toEqual(onDisk.ops);
    const once = await w.privateState();
    expect(once.pending).not.toBeNull();
    expect(JSON.stringify(once.guard)).toContain("outboxsession00000001");
    // Applied again (the commit script, as a re-run would): the same state.
    const again = w.commit();
    expect(again.code).toBe(0);
    expect(again.out).toContain("notice: applied 2 of 2 private writes");
    expect(await w.privateState()).toEqual(once);
    // The script removes the outbox once applied: it holds session ids.
    expect(existsSync(w.outboxPath)).toBe(false);

    // The third play brings the game over the floor: its pending entry is emptied (it keeps the position), the guard, then the live copy.
    await w.play(3);
    w.writes.length = 0;
    const b = await w.exportNow();
    expect(b.report.games).toEqual([GAME]);
    expect(w.writes).toEqual([]);
    expect(b.outbox!.ops.map((o) => o.op)).toEqual(["pending.put", "guard.put", "live.put"]);
    expect(w.commit().code).toBe(0);
    const after = await w.privateState();
    expect(after.pending).toMatchObject({ game: GAME, versions: {}, base: 1 });
    expect(after.live).not.toBeNull();
    expect(JSON.stringify(after.guard)).toContain("outboxsession00000003");
  }, 60_000);

  it("is simply made again when the push failed: the same writes from the same files, and a stale outbox is refused", async () => {
    const w = await world();
    await w.play(1);
    await w.play(2);
    const before = mkdtempSync(join(tmpdir(), "gen-tel-outbox-before-"));
    cpSync(w.dir, before, { recursive: true });
    const a = await w.exportNow();
    // The push failed: the files go back to what is committed, the outbox is never applied.
    rmSync(w.dir, { recursive: true, force: true });
    cpSync(before, w.dir, { recursive: true });
    // The commit script refuses an outbox whose cursor is not the committed one.
    const stale = w.commit();
    expect(stale.code).toBe(1);
    expect(stale.out).toContain("was not applied");
    expect(await w.privateState()).toEqual({ pending: null, guard: null, live: null });
    // The next run reads the same batches from the same private state and records the same writes.
    const b = await w.exportNow();
    expect(b.outbox!.ops).toEqual(a.outbox!.ops);
    expect(b.report.read).toBe(a.report.read);
    expect(w.commit().code).toBe(0);
    expect(await w.privateState()).toMatchObject({ pending: { game: GAME } });
  }, 60_000);

  it("writes no outbox in a dry run, and applies directly without one", async () => {
    const w = await world();
    await w.play(1);
    const dry = await w.exportNow({ outbox: w.outboxPath, write: false });
    expect(dry.outbox).toBeNull();
    expect(existsSync(w.outboxPath)).toBe(false);
    expect(w.writes).toEqual([]);
    const direct = await w.exportNow({});
    expect(direct.outbox!.ops.length).toBe(2);
    expect(w.writes).toEqual(JSON.parse(JSON.stringify(direct.outbox!.ops)));
    expect(existsSync(w.outboxPath)).toBe(false);
  }, 60_000);

  it("starts the guard from a leftover legacy pending item, deletes it, and never reads it as a game", async () => {
    const w = await world();
    const legacy = { v: 1, s: { [`${GAME}|h|legacysession000000001`]: { at: Date.now(), q: [[0, 0]], o: ["begin"], n: {} } } };
    await w.deps.storage.putTelemetryPending(LEGACY_GUARD_PENDING_ID, legacy);
    await w.play(1);
    const r = await w.exportNow({});
    expect(r.outbox!.ops.map((o) => o.op === "pending.delete" ? `${o.op}:${o.game}` : o.op)).toEqual(["pending.put", "guard.put", `pending.delete:${LEGACY_GUARD_PENDING_ID}`]);
    expect(JSON.stringify(await w.deps.storage.getTelemetryGuard())).toContain("legacysession000000001");
    expect(await w.deps.storage.getTelemetryPending(LEGACY_GUARD_PENDING_ID)).toBeNull();
    // A game's accumulator is never taken for a guard state, whatever its id.
    expect(isGuardState(legacy)).toBe(true);
    expect(isGuardState({ v: 1, game: LEGACY_GUARD_PENDING_ID, versions: {}, s: {} })).toBe(false);
  }, 60_000);

  it("refuses an outbox of another run of the same day by its export number", async () => {
    const w = await world();
    await w.play(1);
    await w.exportNow();
    expect(w.commit().code).toBe(0);
    await w.play(2);
    const b = await w.exportNow();
    expect(b.outbox!.exports).toBe(2);
    // The second run's files were not pushed: state.json is back at export 1, on the same day.
    const state = JSON.parse(readFileSync(join(w.dir, "state.json"), "utf8"));
    writeFileSync(join(w.dir, "state.json"), JSON.stringify({ ...state, exports: 1 }));
    const stale = w.commit();
    expect(stale.code).toBe(1);
    expect(stale.out).toContain("belongs to export 2");
  }, 60_000);

  it("stops at its start, with a plain line and nothing read or written, when the table refuses a delete (review m2-telemetry, item 5)", async () => {
    const w = await world();
    await w.play(1);
    const denied = Object.assign(new Error("User is not authorized to perform: dynamodb:DeleteItem"), { name: "AccessDeniedException" });
    let reads = 0;
    const storage = new Proxy(w.storage, {
      get(target, prop, receiver) {
        if (prop === "deleteTelemetryPending") return async () => { throw denied; };
        if (prop === "listTelemetry") return async (...a: unknown[]) => (reads++, (target.listTelemetry as (...x: unknown[]) => unknown)(...a));
        const v = Reflect.get(target, prop, receiver);
        return typeof v === "function" ? v.bind(target) : v;
      },
    });
    const run = exportTelemetryRun({
      storage, mode: exportMode({ storage: "aws", write: true, dir: w.dir, repoTelemetryDir: "/elsewhere/telemetry" }),
      dir: w.dir, now: Date.now() + 60_000, settleMs: 0, log: () => {}, outbox: w.outboxPath,
    });
    await expect(run).rejects.toThrow("the export may not delete an item on the private table (AccessDeniedException); nothing was read or written");
    expect(reads).toBe(0);
    expect(w.writes).toEqual([]);
    expect(existsSync(join(w.dir, "state.json"))).toBe(false);
    expect(existsSync(w.outboxPath)).toBe(false);
    // The probe touches nothing real: a delete of a key no game can have, and the guard's query.
    const calls: string[] = [];
    await probeExportPermissions({ deleteTelemetryPending: async (id) => void calls.push(`delete:${id}`), getTelemetryGuard: async () => (calls.push("guard"), null) });
    expect(calls).toEqual([`delete:${PROBE_ID}`, "guard"]);
    expect(/^[a-z0-9]{8,32}$/.test(PROBE_ID) || /^[a-z0-9]{8,32}$/.test(PRIVATE_CURSOR_ID)).toBe(false);
  }, 60_000);

  it("prints the automated line only for a game that got automated batches in the run, in these words", async () => {
    const w = await world();
    const lines: string[] = [];
    const run = () => (laterMinute(), exportTelemetryRun)({
      storage: w.storage, mode: exportMode({ storage: "local", write: true, dir: w.dir, repoTelemetryDir: w.dir }),
      dir: w.dir, now: Date.now(), settleMs: 0, log: (l) => lines.push(l),
    });
    await w.post(sampleTelemetryBatch({ g: GAME, s: "outboxrobot0000000001", seq: 0, auto: true }), "203.0.113.90");
    await run();
    expect(lines.filter((l) => l.includes("automated play"))).toEqual([`notice: automated play of ${GAME}, all runs so far: 1 batches, 1 sessions began, 0 won, 0 stages with data`]);
    expect(automatedLine({ game: "abcd1234", batches: 7, sessions: 3, won: 1, stages: 4 })).toBe("notice: automated play of abcd1234, all runs so far: 7 batches, 3 sessions began, 1 won, 4 stages with data");
    // A later run with only a person's batches of the same game prints no such line: it would say the game was played.
    lines.length = 0;
    await w.play(5);
    const r = await run();
    expect(r.report.read).toBeGreaterThan(0);
    expect(lines.filter((l) => l.includes("automated play"))).toEqual([]);
    // No line of a run carries the exact position (the minute the last batch arrived).
    expect(lines.join("\n")).not.toMatch(/\d{13}#/);
    expect(lines.find((l) => l.startsWith("notice: read "))).toMatch(/read up to \d{4}-\d{2}-\d{2}$/);
  }, 60_000);

  it("refuses an outbox path inside the repository, and reads the row budget", () => {
    expect(outboxPathProblem("/repo", "/repo/telemetry/outbox.json")).toMatch(/outside the repository/);
    expect(outboxPathProblem("/repo", "/repo/outbox.json")).toMatch(/outside the repository/);
    expect(outboxPathProblem("/repo", "/repo")).toMatch(/outside the repository/);
    expect(outboxPathProblem("/repo", "/repo/../repo/x/outbox.json")).toMatch(/outside the repository/);
    expect(outboxPathProblem("/repo", "/tmp/runner/outbox.json")).toBeNull();
    expect(outboxPathProblem("/repo", "/repository-two/outbox.json")).toBeNull();
    expect(exportMaxRows(undefined)).toBeUndefined();
    expect(exportMaxRows(" 5000 ")).toBe(5000);
    expect(exportMaxRows("0")).toBeUndefined();
    expect(exportMaxRows("many")).toBeUndefined();
    expect(exportResume("next-day")).toBe("next-day");
    expect(exportResume(" next-day ")).toBe("next-day");
    expect(exportResume("yes")).toBeUndefined();
    expect(exportResume(undefined)).toBeUndefined();
  });

  it("masks an error before it becomes a log line: no ARN, no account id, one bounded line (review m2-telemetry-tip2, item 3)", () => {
    const denied = Object.assign(
      new Error("User: arn:aws:iam::123456789012:user/deploy is not authorized to perform: dynamodb:Query on resource: arn:aws:dynamodb:us-east-2:123456789012:table/some-Table\nbecause no identity-based policy allows it (account 123456789012)"),
      { name: "AccessDeniedException" },
    );
    const text = safeErrorText(denied);
    expect(text).toBe("AccessDeniedException: User: <arn> is not authorized to perform: dynamodb:Query on resource: <arn> because no identity-based policy allows it (account <number>)");
    expect(text).not.toMatch(/\d{12}|arn:|\n/);
    expect(safeErrorText(Object.assign(new Error("x"), { name: "bad name\n::error::" }))).toBe("Error: x");
    expect(safeErrorText("plain 000000000000")).toBe("Error: plain <number>");
    expect(safeErrorText(new Error("y".repeat(1000))).length).toBeLessThanOrEqual(307);
    // The workflow masks the account id as well.
    expect(readFileSync(resolve(serverDir, "../../.github/workflows/telemetry-export.yml"), "utf8")).toContain("mask-aws-account-id: true");
  });

  it("the workflow commits state.json and the files it describes in one commit, from the branch head, and applies private state only on main after it", () => {
    const yml = readFileSync(resolve(serverDir, "../../.github/workflows/telemetry-export.yml"), "utf8");
    // One add of the whole folder and one commit: state.json's number never lands without its files.
    expect(yml.match(/^\s*git add .*$/gm)!.map((l) => l.trim())).toEqual(["git add -A telemetry"]);
    expect(yml.match(/^\s*git commit /gm)).toHaveLength(1);
    expect(yml).toContain("ref: ${{ github.ref }}");
    const steps = yml.split(/\n      - /).slice(1);
    const names = steps.map((s) => /name: (.+)/.exec(s)?.[1] ?? "").filter(Boolean);
    expect(names).toEqual(["Export", "Commit telemetry/", "Apply private state"]);
    for (const s of steps.filter((x) => /name: (Commit telemetry\/|Apply private state)/.test(x))) expect(s).toContain("if: github.ref == 'refs/heads/main'");
    // A run that stopped prints its own lines as annotations before failing.
    expect(yml.indexOf("grep -E '^(notice|warning):' export.log")).toBeLessThan(yml.indexOf('exit "$status"'));
  });

  it("refuses an outbox it cannot read rather than apply part of it", () => {
    expect(() => parseOutbox("nope")).toThrow(/not JSON/);
    expect(() => parseOutbox(JSON.stringify({ v: 2, madeAt: 1, cursor: null, ops: [] }))).toThrow(/not an export outbox/);
    expect(() => parseOutbox(JSON.stringify({ v: 1, madeAt: 1, cursor: null, ops: [{ op: "pending.put", game: "../x", value: 1 }] }))).toThrow(/unknown write/);
    expect(() => parseOutbox(JSON.stringify({ v: 1, madeAt: 1, cursor: null, ops: [{ op: "drop.table" }] }))).toThrow(/unknown write/);
    expect(sameCursor(null, null)).toBe(true);
    expect(sameCursor({ day: "2026-12-14", key: "a" }, null)).toBe(false);
    expect(sameCursor({ day: "2026-12-14", key: "a" }, { day: "2026-12-14", key: "a" })).toBe(true);
  });
});
