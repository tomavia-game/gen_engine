import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { TelemetryBatch } from "@gen/spec";
import { PLAY_GAME_DOC, PLAY_INDEX_DOC, PLAY_PROBE_DOC, type Storage } from "./storage/types";
import { exportMaxRows, exportMode, exportResume, outboxPathProblem, safeErrorText } from "./telemetryExport";
import { PRIVATE_CURSOR_ID, PROBE_ID, automatedLine, exportTelemetryRun, probeExportPermissions } from "./telemetryExportRun";
import { LEGACY_GUARD_PENDING_ID, applyOutbox, isGuardState, parseOutbox, sameCursor, stateCursor, type PrivateOp } from "./telemetryOutbox";
import { makeTestServer, putTestGame, req, sampleTelemetryBatch } from "./testing";
import { versionKeys } from "./keys";

const GAME = "outboxgame0001";
const OPS = ["guard.put", "live.put", `doc.put:${PLAY_GAME_DOC(GAME)}`, `doc.put:${PLAY_INDEX_DOC}`];
const named = (o: PrivateOp) => ("name" in o ? `${o.op}:${o.name}` : "game" in o ? `${o.op}:${o.game}` : o.op);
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

function recording(storage: Storage, log: PrivateOp[], direct: string[] = []): Storage {
  const wrap: Record<string, (...a: any[]) => PrivateOp> = {
    putTelemetryPending: (game) => { throw new Error(`the export held play of ${game} back`); },
    deleteTelemetryPending: (game) => ({ op: "pending.delete", game }),
    putTelemetryGuard: (value) => ({ op: "guard.put", value }),
    putPlayData: (data) => ({ op: "live.put", data }),
    putPrivateDoc: (name, value) => ({ op: "doc.put", name, value }),
    deletePrivateDoc: (name) => ({ op: "doc.delete", name }),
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
    game: await deps.storage.getPrivateDoc(PLAY_GAME_DOC(GAME)),
    index: await deps.storage.getPrivateDoc(PLAY_INDEX_DOC),
  });
  return { deps, play, post, dir, outboxPath, writes, direct, storage, exportNow, commit, privateState };
}

describe("the export's outbox (code review 5, finding 4)", () => {
  it("writes no private state, and the commit script applies exactly the recorded writes in order, twice to the same effect", async () => {
    const w = await world();
    await w.play(1);
    await w.play(2);
    const a = await w.exportNow();
    expect(w.writes).toEqual([]);
    expect(w.direct).toEqual([`deleteTelemetryPending:${PROBE_ID}`, `putTelemetryPending:${PRIVATE_CURSOR_ID}`]);
    expect(await w.deps.storage.getTelemetryPending(PRIVATE_CURSOR_ID)).toMatchObject({ v: 1, exports: 1, prev: null });
    expect(a.report.games).toEqual([GAME]);
    expect(a.outbox!.ops.map(named)).toEqual(OPS);
    const onDisk = parseOutbox(readFileSync(w.outboxPath, "utf8"));
    expect(onDisk).toEqual(JSON.parse(JSON.stringify(a.outbox)));
    expect(onDisk.cursor).toEqual(stateCursor(readFileSync(join(w.dir, "state.json"), "utf8")));
    expect(onDisk.cursor!.key).toBe("");
    expect(onDisk.exports).toBe(1);

    await applyOutbox(w.storage, onDisk, () => {});
    expect(w.writes).toEqual(onDisk.ops);
    const once = await w.privateState();
    expect(once.pending).toBeNull();
    expect(once.live).not.toBeNull();
    expect(JSON.stringify(once.guard)).toContain("outboxsession00000001");
    const again = w.commit();
    expect(again.code).toBe(0);
    expect(again.out).toContain("notice: applied 4 of 4 private writes");
    expect(await w.privateState()).toEqual(once);
    expect(existsSync(w.outboxPath)).toBe(false);

    await w.play(3);
    w.writes.length = 0;
    const b = await w.exportNow();
    expect(b.report.games).toEqual([GAME]);
    expect(w.writes).toEqual([]);
    expect(b.outbox!.ops.map((o) => o.op)).toEqual(["guard.put", "live.put", "doc.put", "doc.put"]);
    expect(w.commit().code).toBe(0);
    const after = await w.privateState();
    expect(after.pending).toBeNull();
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
    rmSync(w.dir, { recursive: true, force: true });
    cpSync(before, w.dir, { recursive: true });
    const stale = w.commit();
    expect(stale.code).toBe(1);
    expect(stale.out).toContain("was not applied");
    expect(await w.privateState()).toEqual({ pending: null, guard: null, live: null, game: null, index: null });
    const b = await w.exportNow();
    const timeless = (ops: PrivateOp[]) => JSON.parse(JSON.stringify(ops, (k, v) => (k === "at" && v >= Date.now() - 120_000 ? 0 : v))) as unknown;
    expect(timeless(b.outbox!.ops)).toEqual(timeless(a.outbox!.ops));
    expect(b.report.read).toBe(a.report.read);
    expect(w.commit().code).toBe(0);
    expect(await w.privateState()).toMatchObject({ pending: null, game: { v: 1 }, index: { v: 1 } });
  }, 60_000);

  it("writes no outbox in a dry run, and applies directly without one", async () => {
    const w = await world();
    await w.play(1);
    const dry = await w.exportNow({ outbox: w.outboxPath, write: false });
    expect(dry.outbox).toBeNull();
    expect(existsSync(w.outboxPath)).toBe(false);
    expect(w.writes).toEqual([]);
    const direct = await w.exportNow({});
    expect(direct.outbox!.ops.map(named)).toEqual(OPS);
    expect(w.writes).toEqual(JSON.parse(JSON.stringify(direct.outbox!.ops)));
    expect(existsSync(w.outboxPath)).toBe(false);
  }, 60_000);

  it("starts the guard from a leftover legacy pending item, deletes it, and never reads it as a game", async () => {
    const w = await world();
    const legacy = { v: 1, s: { [`${GAME}|h|legacysession000000001`]: { at: Date.now(), q: [[0, 0]], o: ["begin"], n: {} } } };
    await w.deps.storage.putTelemetryPending(LEGACY_GUARD_PENDING_ID, legacy);
    await w.play(1);
    const r = await w.exportNow({});
    expect(r.outbox!.ops.map(named)).toEqual(["guard.put", `pending.delete:${LEGACY_GUARD_PENDING_ID}`, ...OPS.slice(1)]);
    expect(JSON.stringify(await w.deps.storage.getTelemetryGuard())).toContain("legacysession000000001");
    expect(await w.deps.storage.getTelemetryPending(LEGACY_GUARD_PENDING_ID)).toBeNull();
    expect(isGuardState(legacy)).toBe(true);
    expect(isGuardState({ v: 1, game: LEGACY_GUARD_PENDING_ID, versions: {}, s: {} })).toBe(false);
  }, 60_000);

  it("records the owner's documents: the game's summary without its accumulator, its traces and a row per game that still exists", async () => {
    const w = await world();
    await w.play(1);
    await w.exportNow({});
    const doc = (await w.deps.storage.getPrivateDoc(PLAY_GAME_DOC(GAME))) as { summary: Record<string, unknown>; traces: { sessions: { b: unknown[] }[] } };
    expect(doc).toMatchObject({ v: 1, at: Date.now(), brief: null, briefMarkdown: null, summary: { game: GAME, fared: { sessions: 1 } } });
    expect("acc" in doc.summary).toBe(false);
    expect(doc.traces.sessions).toHaveLength(1);
    expect(JSON.stringify(doc)).not.toContain("outboxsession00000001");
    const row = { id: GAME, title: "Test Game", thumbUrl: "", version: 1, sessions: 1, people: 1, automated: 0, findings: 0, serious: 0, worst: null, updated: "2026-12-14" };
    expect(await w.deps.storage.getPrivateDoc(PLAY_INDEX_DOC)).toMatchObject({ v: 1, at: Date.now(), games: [row], index: { v: 1, games: [], across: [] } });
    expect(await w.deps.storage.getPrivateDoc(PLAY_PROBE_DOC)).toBeNull();

    const probe = sampleTelemetryBatch({ g: GAME, s: "outboxprobe0000000001", seq: 0, auto: true, probe: true });
    await w.deps.storage.putTelemetry(probe, Date.now());
    const r = await w.exportNow({});
    expect(r.report).toMatchObject({ read: 0, probes: 1, games: [], wrote: ["probe.json", "state.json"] });
    expect(r.outbox!.ops.map(named)).toEqual(["guard.put", `doc.put:${PLAY_PROBE_DOC}`]);
    expect(await w.deps.storage.getPrivateDoc(PLAY_PROBE_DOC)).toMatchObject({ v: 1, probe: { sessions: [{ game: GAME, probe: true }] } });
  }, 60_000);

  it("leaves a game that no longer exists out of the index document and removes its own", async () => {
    const w = await world();
    await w.play(1);
    const gone = new Proxy(w.storage, {
      get(target, prop, receiver) {
        if (prop === "getGame") return async () => null;
        const v = Reflect.get(target, prop, receiver);
        return typeof v === "function" ? v.bind(target) : v;
      },
    });
    laterMinute();
    const r = await exportTelemetryRun({
      storage: gone, mode: exportMode({ storage: "local", write: true, dir: w.dir, repoTelemetryDir: w.dir }), dir: w.dir, now: Date.now(), settleMs: 0, log: () => {},
    });
    expect(r.outbox!.ops.map(named)).toContain(`doc.delete:${PLAY_GAME_DOC(GAME)}`);
    expect(await w.deps.storage.getPrivateDoc(PLAY_INDEX_DOC)).toMatchObject({ games: [] });
  }, 60_000);

  it("refuses an outbox of another run of the same day by its export number", async () => {
    const w = await world();
    await w.play(1);
    await w.exportNow();
    expect(w.commit().code).toBe(0);
    await w.play(2);
    const b = await w.exportNow();
    expect(b.outbox!.exports).toBe(2);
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
    lines.length = 0;
    await w.play(5);
    const r = await run();
    expect(r.report.read).toBeGreaterThan(0);
    expect(lines.filter((l) => l.includes("automated play"))).toEqual([]);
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
    expect(readFileSync(resolve(serverDir, "../../.github/workflows/telemetry-export.yml"), "utf8")).toContain("mask-aws-account-id: true");
  });

  it("the workflow commits state.json and the files it describes in one commit, from the branch head, and applies private state only on main after it", () => {
    const yml = readFileSync(resolve(serverDir, "../../.github/workflows/telemetry-export.yml"), "utf8");
    expect(yml.match(/^\s*git add .*$/gm)!.map((l) => l.trim())).toEqual(["git add -A telemetry"]);
    expect(yml.match(/^\s*git commit /gm)).toHaveLength(1);
    expect(yml).toContain("ref: ${{ github.ref }}");
    const steps = yml.split(/\n      - /).slice(1);
    const names = steps.map((s) => /name: (.+)/.exec(s)?.[1] ?? "").filter(Boolean);
    expect(names).toEqual([
      "Send today's probe play through the site", "Export", "Commit telemetry/", "Apply private state",
      "Open or update one issue per game with a serious finding", "Check that earlier probe plays arrived",
    ]);
    for (const s of steps.filter((x) => /name: (Commit telemetry\/|Apply private state|Open or update|Check that earlier)/.test(x))) expect(s).toContain("if: github.ref == 'refs/heads/main'");
    expect(steps.find((x) => x.includes("name: Send today's probe"))).toContain("continue-on-error: true");
    expect(steps.at(-1)).toContain("steps.probe.outcome");
    const exportStep = steps.find((x) => x.startsWith("name: Export"))!;
    expect(exportStep.indexOf("grep -E '^(notice|warning):' export.log")).toBeGreaterThan(0);
    expect(exportStep.indexOf("grep -E '^(notice|warning):' export.log")).toBeLessThan(exportStep.indexOf('exit "$status"'));
  });

  it("refuses an outbox it cannot read rather than apply part of it", () => {
    expect(() => parseOutbox("nope")).toThrow(/not JSON/);
    expect(() => parseOutbox(JSON.stringify({ v: 2, madeAt: 1, cursor: null, ops: [] }))).toThrow(/not an export outbox/);
    expect(() => parseOutbox(JSON.stringify({ v: 1, madeAt: 1, cursor: null, ops: [{ op: "pending.delete", game: "../x" }] }))).toThrow(/unknown write/);
    expect(() => parseOutbox(JSON.stringify({ v: 1, madeAt: 1, cursor: null, ops: [{ op: "drop.table" }] }))).toThrow(/unknown write/);
    const doc = (op: string, name: unknown) => JSON.stringify({ v: 1, madeAt: 1, cursor: null, ops: [{ op, name, value: 1 }] });
    for (const name of ["../x", "A", "", 7, undefined, "a".repeat(65)]) {
      expect(() => parseOutbox(doc("doc.put", name))).toThrow(/unknown write/);
      expect(() => parseOutbox(doc("doc.delete", name))).toThrow(/unknown write/);
    }
    expect(parseOutbox(doc("doc.put", PLAY_GAME_DOC(GAME))).ops).toHaveLength(1);
    expect(sameCursor(null, null)).toBe(true);
    expect(sameCursor({ day: "2026-12-14", key: "a" }, null)).toBe(false);
    expect(sameCursor({ day: "2026-12-14", key: "a" }, { day: "2026-12-14", key: "a" })).toBe(true);
  });
});
