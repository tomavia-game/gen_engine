import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseLessons, parseTelemetryIndex, type GameBundle } from "@gen/spec";
import { buildSet } from "@gen/pipeline/variants/build";
import { loadSet, variantGameId } from "@gen/pipeline/variants/set";
import { memoryFiles, passingVerify } from "@gen/pipeline/variants/testing";
import { versionKeys } from "../keys";
import { publishVersion } from "../publish";
import { EMPTY_MANIFEST } from "../storage/types";
import { exportMode } from "../telemetryExport";
import { exportTelemetryRun } from "../telemetryExportRun";
import { makeTestServer, req, sampleTelemetryBatch } from "../testing";
import { publishVariants } from "./publish";

const LEVELS = {
  name: "Fox levels", tag: "Level", question: "Which difficulty feels right?", base: { fixture: "top_lanternfox" }, rules: "stored",
  variants: [{ key: "A", label: "Balanced" }, { key: "B", label: "Tough", patch: { meta: { difficulty: "tough" } } }],
};
const VARIANT = variantGameId("fox-levels", "A");
const OWN = "ownfoxgame000001";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 10, 0, 7) });
});
afterEach(() => {
  vi.useRealTimers();
});

async function played(games: string[]): Promise<{ games: string[]; read: (f: string) => string }> {
  const { handler, deps } = makeTestServer();
  const files = memoryFiles({ "variants/fox-levels/set.json": JSON.stringify(LEVELS) });
  const set = loadSet("fox-levels", files.read);
  await buildSet(set, { ...files, manifest: EMPTY_MANIFEST, env: {}, verify: passingVerify });
  await publishVariants(deps, [set], files.read, { apply: true });
  const bundle = JSON.parse(new TextDecoder().decode((await deps.storage.getFile(versionKeys(VARIANT, 1).bundle))!)) as GameBundle;
  await publishVersion(deps, { gameId: OWN, bundle, reason: "created", create: { jobId: "job1", editTokenHash: "h" } });
  for (const game of games) {
    for (let i = 0; i < 10; i++) {
      const batch = sampleTelemetryBatch({ g: game, gv: 1, s: `${game === OWN ? "own" : "var"}Session${String(i).padStart(10, "0")}`, kind: "top" });
      const res = await handler(req("POST", "/api/telemetry", JSON.stringify(batch), { "content-type": "text/plain;charset=UTF-8", "x-forwarded-for": `203.0.113.${game === OWN ? 10 + i : 40 + i}` }));
      expect(res.status).toBe(204);
    }
  }
  vi.setSystemTime(Date.UTC(2026, 11, 23, 10, 5, 7));
  const dir = mkdtempSync(join(tmpdir(), "gen-variant-tel-"));
  const { report } = await exportTelemetryRun({ storage: deps.storage, mode: exportMode({ storage: "local", write: true, dir, repoTelemetryDir: dir }), dir, now: Date.now(), settleMs: 0, log: () => {} });
  return { games: [...report.games].sort(), read: (f) => readFileSync(join(dir, f), "utf8") };
}

describe("play telemetry of a variant game", () => {
  it("is recorded and exported per game, and the pooled lessons and calibration are what they are without it", async () => {
    const both = await played([VARIANT, OWN]);
    vi.setSystemTime(Date.UTC(2026, 11, 23, 10, 0, 7));
    const alone = await played([OWN]);
    expect(both.games).toEqual([OWN, VARIANT].sort());
    expect(alone.games).toEqual([OWN]);
    expect(JSON.parse(both.read(`games/${VARIANT}.json`)).game).toBe(VARIANT);
    expect(parseTelemetryIndex(JSON.parse(both.read("index.json"))).games.map((g) => g.game).sort()).toEqual([OWN, VARIANT].sort());
    for (const f of ["lessons.json", "LESSONS.md", "calibration.json"]) {
      expect(both.read(f), f).toBe(alone.read(f));
      expect(both.read(f), f).not.toContain(VARIANT);
    }
    expect(parseLessons(JSON.parse(both.read("lessons.json")))).toMatchObject({ games: 1, sessions: 10 });
    expect(both.read(`games/${OWN}.json`)).toBe(alone.read(`games/${OWN}.json`));
  });
});
