import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JobHost } from "./jobs/host";
import { PLAY_DATA_TTL_MS, forgetPlayData, readPlayData } from "./playData";
import { LocalStorage } from "./storage/local";
import type { Storage } from "./storage/types";
import { makeTestServer } from "./testing";

function local() {
  const dir = mkdtempSync(join(tmpdir(), "gen-playdata-"));
  const repo = join(dir, "repo-telemetry");
  mkdirSync(repo);
  return { storage: new LocalStorage(join(dir, "data"), join(dir, "lib"), "http://localhost"), repo };
}

describe("live play data for the pipeline", () => {
  it("reads the stored copy, kept privately outside the public files", async () => {
    const { storage, repo } = local();
    await storage.putPlayData({ lessons: { v: 1, lessons: [] }, calibration: { v: 1 }, index: { v: 1 }, at: 5 });
    expect(await storage.getPlayData()).toEqual({ lessons: { v: 1, lessons: [] }, calibration: { v: 1 }, index: { v: 1 }, at: 5 });
    expect(await storage.readPublic("../db/teldata.json")).toBeNull();
    expect(await readPlayData(storage, { repoTelemetryDir: repo })).toEqual({ lessons: { v: 1, lessons: [] }, calibration: { v: 1 }, index: { v: 1 } });
  });

  it("falls back to the committed files when local storage holds no copy, and to null without them", async () => {
    const { storage, repo } = local();
    expect(await readPlayData(storage, { repoTelemetryDir: repo })).toBeNull();
    forgetPlayData(storage);
    writeFileSync(join(repo, "lessons.json"), JSON.stringify({ v: 1, from: "repo" }));
    writeFileSync(join(repo, "index.json"), "{torn");
    expect(await readPlayData(storage, { repoTelemetryDir: repo })).toEqual({ lessons: { v: 1, from: "repo" }, calibration: undefined, index: undefined });
  });

  it("reads storage at most once per ten minutes per instance", async () => {
    const { storage, repo } = local();
    let reads = 0;
    const get = storage.getPlayData.bind(storage);
    storage.getPlayData = () => (reads++, get());
    await storage.putPlayData({ lessons: 1, calibration: 2, index: 3, at: 1 });
    let t = 1_000;
    const now = () => t;
    expect(await readPlayData(storage, { now, repoTelemetryDir: repo })).toMatchObject({ lessons: 1 });
    await storage.putPlayData({ lessons: 9, calibration: 2, index: 3, at: 2 });
    t += PLAY_DATA_TTL_MS - 1;
    expect(await readPlayData(storage, { now, repoTelemetryDir: repo })).toMatchObject({ lessons: 1 });
    expect(reads).toBe(1);
    t += 2;
    expect(await readPlayData(storage, { now, repoTelemetryDir: repo })).toMatchObject({ lessons: 9 });
    expect(reads).toBe(2);
  });

  it("gives null, never an error, when storage fails; AWS storage with no copy is null too", async () => {
    const lines: string[] = [];
    const failing = { kind: "aws", getPlayData: async () => { throw new Error("table gone"); } } as unknown as Storage;
    expect(await readPlayData(failing, { log: (l) => lines.push(l) })).toBeNull();
    expect(lines.join(" ")).toContain("table gone");
    const empty = { kind: "aws", getPlayData: async () => null } as unknown as Storage;
    expect(await readPlayData(empty)).toBeNull();
  });

  it("is what the job host offers the pipeline", async () => {
    const { deps } = makeTestServer();
    await deps.storage.putPlayData({ lessons: { v: 1 }, calibration: null, index: null, at: 1 });
    const host = new JobHost(deps, { id: "job1", status: "running", stages: [], cost: undefined } as never, "game1");
    expect(await host.playData()).toEqual({ lessons: { v: 1 }, calibration: null, index: null });
  });
});
