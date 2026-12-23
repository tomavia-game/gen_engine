import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameSummary, GameTraces, parseBriefIndex, parseCalibration, parseGameBrief, parseTelemetryIndex, traceEvents, type TelemetryBatch } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { closedSetFromSpec, foldBatch, newGameAcc, runExport, sanitizeBatch, type GameAcc } from "@gen/telemetry";
import { DRY_RUN_NOTICE, bundleWorld, exportMode } from "./telemetryExport";
import { DRY_RUN_GUARD_FILE, exportTelemetryRun } from "./telemetryExportRun";
import { PLAY_GAME_DOC, PLAY_INDEX_DOC, type Storage } from "./storage/types";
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
const laterMinute = () => vi.setSystemTime(Date.now() + 60_000);

function walk(dir: string, base = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name), join(base, e.name)) : [join(base, e.name)]));
}

describe("play telemetry from the route to the files", () => {
  it("stores what bot sessions send and exports a game from its first play", async () => {
    const { handler, deps } = makeTestServer();
    const storage = deps.storage;
    await putTestGame(storage, GAME, 1);
    const out = mkdtempSync(join(tmpdir(), "gen-tel-out-"));
    const ids = ["sessionAAAAAAAAAAAAAA", "sessionBBBBBBBBBBBBBB", "sessionCCCCCCCCCCCCCC"];
    const sessions = ([["mid", 1], ["low", 2], ["high", 3]] as const).map(([skill, seed], i) =>
      recordBotSession(spec, { skill, seed, header: { g: GAME, gv: 1, s: ids[i]! } }).batches);

    const post = async (batches: TelemetryBatch[], ip: string) => {
      for (const b of batches) {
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
          remove: (g) => storage.deleteTelemetryPending(g),
        },
      });

    await post(sessions[0]!, "203.0.113.7");
    const first = await exportNow();
    expect(first.read).toBe(sessions[0]!.length);
    expect(first.games).toEqual([GAME]);
    expect(GameSummary.parse(JSON.parse(readFileSync(join(out, "games", `${GAME}.json`), "utf8"))).fared).toMatchObject({ sessions: 1, people: 1 });
    const traces = GameTraces.parse(JSON.parse(readFileSync(join(out, "traces", `${GAME}.json`), "utf8")));
    expect(traces.sessions.map(traceEvents)).toEqual([sessions[0]!.flatMap((b) => b.ev)]);
    expect(await storage.getTelemetryPending(GAME)).toBeNull();

    await post(sessions[1]!, "203.0.113.8");
    await post(sessions[2]!, "203.0.113.9");
    const second = await exportNow();
    expect(second.games).toEqual([GAME]);
    expect(await storage.getTelemetryPending(GAME)).toBeNull();
    const summary = GameSummary.parse(JSON.parse(readFileSync(join(out, "games", `${GAME}.json`), "utf8")));
    expect(summary.fared.sessions).toBe(3);
    expect(summary.stages.length).toBeGreaterThan(0);
    expect(summary.stages[0]!.reached).toBe(3);
    const questIds = new Set(spec.quests.map((q) => q.id));
    for (const st of summary.stages) expect(questIds.has(st.quest)).toBe(true);
    expect(parseTelemetryIndex(JSON.parse(readFileSync(join(out, "index.json"), "utf8"))).games.map((g) => g.game)).toEqual([GAME]);
    expect(parseTelemetryIndex(JSON.parse(readFileSync(join(out, "index.json"), "utf8"))).games[0]).toMatchObject({ people: 3, confidence: "low" });
    expect(parseCalibration(JSON.parse(readFileSync(join(out, "calibration.json"), "utf8"))).sessions).toBe(0);

    const text = walk(out).filter((f) => !f.startsWith("pending/")).map((f) => readFileSync(join(out, f), "utf8")).join("\n");
    for (const id of ids) expect(text).not.toContain(id);
    expect(text).not.toContain("203.0.113.7");

    const third = await exportNow();
    expect(third.read).toBe(0);
    expect(third.wrote).toEqual([]);
  });

  it("writes a brief for a game people stalled in, and the owner's documents carry it", async () => {
    const { handler, deps } = makeTestServer();
    const storage = deps.storage;
    await putTestGame(storage, GAME, 1);
    await storage.putFile(versionKeys(GAME, 1).bundle, new TextEncoder().encode(JSON.stringify({ spec, assets: {}, balance: {} })), { contentType: "application/json" });
    const at = { q: "the_route", i: 1, k: "deliver" } as const;
    const stalled = (s: string): TelemetryBatch => ({
      v: 1, s, g: GAME, gv: 1, seq: 0, dev: "desktop", inp: "keyboard", kind: "top", diff: "standard", r: "2d", played: 200, wall: 200,
      ev: [
        { e: "begin", t: 0 },
        { e: "stage", t: 0, ...at, n: 1, main: true },
        { e: "stuck", t: 150, a: "lowmarsh", x: 31, y: 37, gx: 25, gy: 34, how: "pushing", dt: 150, ...at, mv: 90 },
        { e: "quit", t: 200, a: "lowmarsh", played: 200, ...at, x: 31, y: 37, how: "closed" },
      ],
    });
    for (const [s, ip] of [["sessionJJJJJJJJJJJJJJ", "203.0.113.31"], ["sessionKKKKKKKKKKKKKK", "203.0.113.32"]] as const) {
      expect((await handler(req("POST", "/api/telemetry", JSON.stringify(stalled(s)), { "x-forwarded-for": ip }))).status).toBe(204);
    }
    const dir = mkdtempSync(join(tmpdir(), "gen-tel-brief-"));
    const lines: string[] = [];
    const run = () =>
      (laterMinute(), exportTelemetryRun)({
        storage, mode: exportMode({ storage: "aws", write: true, dir, repoTelemetryDir: dir }), dir, now: Date.now(), settleMs: 0, log: (l) => lines.push(l), site: "https://play.example",
      });

    const first = await run();
    expect(first.briefFiles).toEqual(expect.arrayContaining([`briefs/${GAME}.json`, `briefs/${GAME}.md`, "briefs/index.json", "BRIEFS.md"]));
    expect(lines).toContain("notice: briefs: 1 games with findings, 1 with a serious one");
    const brief = parseGameBrief(JSON.parse(readFileSync(join(dir, "briefs", `${GAME}.json`), "utf8")))!;
    expect(brief.findings[0]).toMatchObject({ id: "stall:the_route:1", kind: "stall", hurt: 2, of: 2, serious: true });
    const markdown = readFileSync(join(dir, "briefs", `${GAME}.md`), "utf8");
    expect(markdown).toContain("2 of 2");
    expect(markdown).toContain(`https://play.example/g/${GAME}`);
    const serious = brief.findings.filter((f) => f.serious).length;
    expect(parseBriefIndex(JSON.parse(readFileSync(join(dir, "briefs", "index.json"), "utf8"))).games).toMatchObject([{ game: GAME, serious }]);

    const doc = (await storage.getPrivateDoc(PLAY_GAME_DOC(GAME))) as { brief: unknown; briefMarkdown: string };
    expect(doc.briefMarkdown).toBe(markdown);
    expect(parseGameBrief(doc.brief)).toEqual(brief);
    const list = (await storage.getPrivateDoc(PLAY_INDEX_DOC)) as { games: unknown[]; index: unknown };
    expect(list.games).toMatchObject([{ id: GAME, findings: brief.findings.length, serious, worst: brief.findings[0]!.title }]);
    expect(parseBriefIndex(list.index).games).toHaveLength(1);

    const text = walk(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    expect(text).not.toContain("sessionJJJJ");
    expect(text).not.toContain("203.0.113.31");

    const again = await run();
    expect(again.report.wrote).toEqual([]);
    expect(again.briefFiles).toEqual([]);
  });

  it("counts the plays of one address on a day as one person", async () => {
    const { handler, deps } = makeTestServer();
    const storage = deps.storage;
    await putTestGame(storage, GAME, 1);
    const out = mkdtempSync(join(tmpdir(), "gen-tel-one-"));
    const ids = ["sessionDDDDDDDDDDDDDD", "sessionEEEEEEEEEEEEEE", "sessionFFFFFFFFFFFFFF"];
    const pending = {
      load: async (g: string) => (await storage.getTelemetryPending(g)) as GameAcc | null,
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
    expect(r.sessions).toBeGreaterThanOrEqual(2);
    expect(r.games).toEqual([GAME]);
    const row = parseTelemetryIndex(JSON.parse(readFileSync(join(out, "index.json"), "utf8"))).games[0]!;
    expect(row).toMatchObject({ game: GAME, sessions: r.sessions, people: 1, confidence: "low" });
  });
});

function refusingWrites(storage: Storage): Storage {
  const refused = new Set(["putTelemetryPending", "deleteTelemetryPending", "putTelemetryGuard", "putPlayData", "putPrivateDoc", "deletePrivateDoc"]);
  return new Proxy(storage, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && refused.has(prop)) return async () => { throw new Error(`dry run wrote ${prop}`); };
      const v = Reflect.get(target, prop, receiver);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

function foldBatchOf(batches: TelemetryBatch[]): GameAcc {
  const world = bundleWorld(spec);
  const closed = closedSetFromSpec(spec, world.ids, world.sizes);
  const acc = newGameAcc(GAME);
  for (const b of batches) foldBatch(acc, sanitizeBatch(b, closed).batch, { newSender: b.seq === 0 });
  return { ...acc, base: 0 };
}

describe("the export's dry run (code review 3, m2)", () => {
  const sessionsOf = (ids: string[]) =>
    ([["mid", 7], ["low", 8], ["high", 9]] as const).map(([skill, seed], i) => recordBotSession(spec, { skill, seed, header: { g: GAME, gv: 1, s: ids[i]! } }).batches);

  it("reads production's state, writes files and pending numbers only into its own folder, and stores no live copy", async () => {
    const { handler, deps } = makeTestServer();
    await putTestGame(deps.storage, GAME, 1);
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

    const held = foldBatchOf(sessions[0]!);
    await deps.storage.putTelemetryPending(GAME, held);
    await post(sessions[1]!, "203.0.113.22");
    const a = await run(scratch);
    expect(lines).toContain(DRY_RUN_NOTICE);
    expect(a.report).toMatchObject({ games: [GAME], heldReleased: [GAME] });
    expect(a.report.live).not.toBeNull();
    expect(GameSummary.parse(JSON.parse(readFileSync(join(scratch, "games", `${GAME}.json`), "utf8"))).fared.sessions).toBe(2);
    expect(readFileSync(join(scratch, "pending", `${GAME}.json`), "utf8")).toBe("null");
    expect(readFileSync(join(scratch, "pending", DRY_RUN_GUARD_FILE), "utf8")).toContain("sessionHHHHHHHHHHHHHH");
    expect(await deps.storage.getTelemetryPending(GAME)).toEqual(JSON.parse(JSON.stringify(held)));

    await post(sessions[2]!, "203.0.113.23");
    const b = await run(scratch);
    expect(b.report).toMatchObject({ games: [GAME], heldReleased: [] });
    expect(GameSummary.parse(JSON.parse(readFileSync(join(scratch, "games", `${GAME}.json`), "utf8"))).fared.sessions).toBe(3);
    expect(await deps.storage.getPlayData()).toBeNull();
    expect(await deps.storage.getTelemetryGuard()).toBeNull();
    expect(lines.some((l) => l.includes("stored the live play data"))).toBe(false);

    lines.length = 0;
    const c = await run(repo);
    expect(c.report.wrote).toEqual(expect.arrayContaining([`games/${GAME}.json`, `traces/${GAME}.json`]));
    expect(lines.some((l) => l.startsWith("would write games/"))).toBe(true);
    expect(walk(repo)).toEqual([]);

    laterMinute();
    const d = await exportTelemetryRun({
      storage: deps.storage, mode: exportMode({ storage: "aws", write: true, dir: repo, repoTelemetryDir: repo }), dir: repo, now: Date.now(), settleMs: 0, log: () => {},
    });
    expect(d.report).toMatchObject({ games: [GAME], heldReleased: [GAME] });
    expect(GameSummary.parse(JSON.parse(readFileSync(join(repo, "games", `${GAME}.json`), "utf8"))).fared.sessions).toBe(3);
    expect(await deps.storage.getTelemetryPending(GAME)).toBeNull();
    expect(await deps.storage.getPlayData()).not.toBeNull();
    expect(await deps.storage.getPrivateDoc(PLAY_GAME_DOC(GAME))).not.toBeNull();
  });
});
