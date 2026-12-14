/**
 * The whole server-side path of play telemetry in one test: sessions of a reference game
 * played by the playtest bot through the real recorder are posted to POST /api/telemetry,
 * stored, and exported into files the way scripts/telemetry-export.ts does it (the storage's
 * listTelemetry as the source, its pending store for games under the floor). Each play comes
 * from its own address: a game appears only from three people (TELEMETRY_LIMITS.minPeopleForGame),
 * and one address's plays never make it appear.
 */
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GameSummary, TELEMETRY_LIMITS, parseCalibration, parseTelemetryIndex, type TelemetryBatch } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { closedSetFromSpec, runExport, type GameAcc } from "@gen/telemetry";
import { buildWorld } from "@gen/worldgen";
import { recordBotSession } from "@gen/telemetry/record/botSession";
import { makeTestServer, putTestGame, req } from "./testing";

const GAME = "lanternfox0001";
const spec = FIXTURES.top_lanternfox!;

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
      runExport({
        source: (day, after, limit) => storage.listTelemetry(day, after, limit),
        dir: out,
        now: Date.now(),
        settleMs: 0,
        closed: async () => closedSetFromSpec(spec, Object.keys(buildWorld(spec, spec.meta.seed).areas)),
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
    expect(walk(out).filter((f) => f !== "state.json")).toEqual([]);
    expect(await storage.getTelemetryPending(GAME)).not.toBeNull();

    // The third play brings the game over the floor with all three counted.
    await post(sessions[2]!, "203.0.113.9");
    const second = await exportNow();
    expect(second.games).toEqual([GAME]);
    expect(await storage.getTelemetryPending(GAME)).toBeNull();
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
    const text = walk(out).map((f) => readFileSync(join(out, f), "utf8")).join("\n");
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
    const r = await runExport({
      source: (day, after, limit) => storage.listTelemetry(day, after, limit), dir: out, now: Date.now(), settleMs: 0,
      closed: async () => closedSetFromSpec(spec, Object.keys(buildWorld(spec, spec.meta.seed).areas)), pending,
    });
    // The third session was not stored at all; the two stored are one person.
    expect(r.sessions).toBe(2);
    expect(r.games).toEqual([]);
    expect(r.pending).toEqual([GAME]);
    expect(walk(out).filter((f) => f !== "state.json")).toEqual([]);
  });
});
