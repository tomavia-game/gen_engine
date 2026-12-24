import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { versionKeys } from "./keys";
import { baselinesFromStorage, bundleAreas, closedFromStorage, dryRunPending, epochStarts, epochsFromStorage, exportMode, exportSettleMs, overlayFs, publishedGameIds, publishedSpec, storeLive } from "./telemetryExport";
import type { Storage } from "./storage/types";
import { makeTestServer, putTestGame } from "./testing";

const h = (version: number, reason: string) => ({ version, at: version, reason });

describe("content epochs from a game's publish history", () => {
  it("starts an epoch at every version that is not a controls save", () => {
    expect(epochStarts([h(1, "created"), h(2, "controls"), h(3, "revised"), h(4, "controls"), h(5, "rebalanced"), h(6, "manual"), h(7, "backfill")])).toEqual([1, 3, 5, 6, 7]);
  });

  it("counts everything before the oldest known entry as one epoch from version 1", () => {
    expect(epochStarts(undefined)).toEqual([1]);
    expect(epochStarts([])).toEqual([1]);
    expect(epochStarts([h(21, "controls"), h(22, "revised"), h(23, "controls")])).toEqual([1, 22]);
  });

  it("includes the record's contentVersion when present, read defensively", () => {
    expect(epochStarts([h(5, "controls")], 4)).toEqual([1, 4]);
    expect(epochStarts([h(1, "created")], "4")).toEqual([1]);
    expect(epochStarts([h(1, "created")], 0)).toEqual([1]);
  });
});

describe("what a game version's bundle allows", () => {
  it("lists the built world's areas, and the districts of an open world", () => {
    const regional = FIXTURES.top_lanternfox!;
    expect(bundleAreas(regional)).toEqual(Object.keys(buildWorld(regional).areas).sort());
    const open = FIXTURES.open_saltmarrow!;
    const areas = bundleAreas(open);
    expect(areas).toContain("open");
    for (const r of open.regions) expect(areas).toContain(r.id);
  });

  it("builds a closed set from the published bundle, or null when it is missing or broken", async () => {
    const { deps } = makeTestServer();
    const storage = deps.storage;
    const spec = FIXTURES.top_lanternfox!;
    const enc = (x: unknown) => new TextEncoder().encode(JSON.stringify(x));
    await storage.putFile(versionKeys("gameabcd0001", 1).bundle, enc({ spec, assets: {}, balance: {} }), { contentType: "application/json" });
    await storage.putFile(versionKeys("gameabcd0001", 2).bundle, enc({ spec: { meta: "broken" } }), { contentType: "application/json" });
    const seen: { spec: GameSpec; areas: readonly string[] }[] = [];
    const closed = closedFromStorage(storage, (s, areas) => (seen.push({ spec: s, areas }), { areas: [...areas] }));
    expect(await closed("gameabcd0001", 1)).toEqual({ areas: bundleAreas(spec) });
    expect(seen[0]!.spec.meta.title).toBe(spec.meta.title);
    expect(await closed("gameabcd0001", 2)).toBeNull();
    expect(await closed("gameabcd0001", 3)).toBeNull();
    expect(await closed("gameabcd0001", 0)).toBeNull();
  });

  it("reads epochs from the stored game, [1] for an unknown one", async () => {
    const { deps } = makeTestServer();
    const game = await putTestGame(deps.storage, "gameabcd0002", 3);
    await deps.storage.putGame({ ...game, history: [h(1, "created"), h(2, "revised"), h(3, "controls")] });
    const epochs = epochsFromStorage(deps.storage);
    expect(await epochs("gameabcd0002")).toEqual([1, 2]);
    expect(await epochs("nosuchgame01")).toEqual([1]);
  });

  it("fails on a storage error instead of treating the game as unknown", async () => {
    const failing = {
      getFile: async () => {
        throw new Error("throttled");
      },
      getGame: async () => {
        throw new Error("throttled");
      },
    };
    await expect(publishedSpec(failing, "gameabcd0001", 1)).rejects.toThrow("throttled");
    await expect(closedFromStorage(failing, () => ({}))("gameabcd0001", 1)).rejects.toThrow("throttled");
    await expect(epochsFromStorage(failing)("gameabcd0001")).rejects.toThrow("throttled");
    await expect(baselinesFromStorage(failing)("gameabcd0001", 1)).rejects.toThrow("throttled");
    const empty = { getFile: async () => null, getGame: async () => null };
    expect(await closedFromStorage(empty, () => ({}))("gameabcd0001", 1)).toBeNull();
    expect(await epochsFromStorage(empty)("gameabcd0001")).toEqual([1]);
    expect(await baselinesFromStorage(empty)("gameabcd0001", 1)).toBeNull();
    const enc = (x: unknown) => new TextEncoder().encode(JSON.stringify(x));
    const withHuman = { getFile: async () => enc({ human: { stages: { "main:0": 12, "main:1": 0 }, bosses: [{ ref: "king", tries: 2, seconds: 30 }] } }) };
    expect(await baselinesFromStorage(withHuman)("gameabcd0001", 1)).toEqual({ stages: { "main:0": 12 }, bosses: { king: { attempts: 2, seconds: 30 } } });
    expect(await baselinesFromStorage({ getFile: async () => new TextEncoder().encode("{not json") })("gameabcd0001", 1)).toBeNull();
  });

  it("lists every published game over several pages, also when two were published at the same moment", async () => {
    const { deps } = makeTestServer();
    const ids = ["pagegame0001", "pagegame0002", "pagegame0003", "pagegame0004", "pagegame0005"];
    for (const [i, id] of ids.entries()) await deps.storage.putGame({ ...(await putTestGame(deps.storage, id, 1)), publishedAt: 100 + Math.floor(i / 2) });
    await putTestGame(deps.storage, "draftgame001", 0);
    for (const size of [2, 3, 50]) expect(await publishedGameIds(deps.storage, size)).toEqual(ids);
  });

  it("stores the live copy only when the export made one", async () => {
    const { deps } = makeTestServer();
    expect(await storeLive(deps.storage, null, 1)).toBe(false);
    expect(await deps.storage.getPlayData()).toBeNull();
    expect(await storeLive(deps.storage, { lessons: { v: 1 }, calibration: { v: 1 }, index: { v: 1 } }, 7)).toBe(true);
    expect(await deps.storage.getPlayData()).toEqual({ lessons: { v: 1 }, calibration: { v: 1 }, index: { v: 1 }, at: 7 });
  });
});

describe("what an export run may write (code review 3, m2)", () => {
  const repo = "/r/telemetry";
  it("writes production's state only when told it is the authoritative run", () => {
    expect(exportMode({ storage: "aws", write: true, dir: repo, repoTelemetryDir: repo })).toEqual({ dryRun: false, files: true, pending: "storage", live: true });
    expect(exportMode({ storage: "aws", write: false, dir: "/tmp/look", repoTelemetryDir: repo })).toEqual({ dryRun: true, files: true, pending: "folder", live: false });
    expect(exportMode({ storage: "aws", write: false, dir: repo, repoTelemetryDir: repo })).toEqual({ dryRun: true, files: false, pending: "memory", live: false });
    expect(exportMode({ storage: "aws", write: false, dir: `${repo}/`, repoTelemetryDir: repo }).files).toBe(false);
  });

  it("treats local storage as writable: it is not shared", () => {
    for (const write of [true, false]) {
      expect(exportMode({ storage: "local", write, dir: repo, repoTelemetryDir: repo })).toEqual({ dryRun: false, files: true, pending: "storage", live: true });
    }
  });

  it("reads production's held numbers in a dry run, remembers in its folder which it released, and never writes the storage", async () => {
    const writes: string[] = [];
    const storage = {
      getTelemetryPending: async (g: string) => (g === "prod0001" ? { game: g, from: "production" } : null),
      putTelemetryPending: async () => void writes.push("put"),
      deleteTelemetryPending: async () => void writes.push("delete"),
    } as unknown as Storage;
    const fs = overlayFs({ read: async () => null, write: async () => { throw new Error("disk"); }, list: async () => [], remove: async () => { throw new Error("disk"); } });
    const p = dryRunPending<unknown>(storage, fs, "/d/pending");
    expect(await p.load("prod0001")).toEqual({ game: "prod0001", from: "production" });
    expect(await p.load("none0001")).toBeNull();
    await p.remove("prod0001");
    expect(await p.load("prod0001")).toBeNull();
    expect(writes).toEqual([]);
    expect(await fs.list("/d/pending")).toEqual(["prod0001.json"]);
  });

  it("lays writes over the disk without touching it", async () => {
    const disk = new Map([["/t/state.json", "s"], ["/t/games/a.json", "a"]]);
    const base = {
      read: async (p: string) => disk.get(p) ?? null,
      write: async () => { throw new Error("wrote the disk"); },
      list: async (p: string) => [...disk.keys()].filter((k) => k.startsWith(`${p}/`) && !k.slice(p.length + 1).includes("/")).map((k) => k.slice(p.length + 1)),
      remove: async () => { throw new Error("removed from the disk"); },
    };
    const fs = overlayFs(base);
    await fs.write("/t/games/b.json", "b");
    await fs.remove("/t/games/a.json");
    await fs.write("/t/state.json", "s2");
    expect(await fs.read("/t/games/a.json")).toBeNull();
    expect(await fs.read("/t/games/b.json")).toBe("b");
    expect(await fs.read("/t/state.json")).toBe("s2");
    expect(await fs.list("/t/games")).toEqual(["b.json"]);
    expect(disk.get("/t/state.json")).toBe("s");
  });
});

describe("the export's settle window (code review 3, m9)", () => {
  it("defaults to three minutes and never lets a run against AWS go under a truncated minute plus the API timeout", () => {
    expect(exportSettleMs("aws", undefined)).toEqual({ ms: 180_000, raised: false });
    expect(exportSettleMs("aws", "")).toEqual({ ms: 180_000, raised: false });
    expect(exportSettleMs("aws", "0")).toEqual({ ms: 90_000, raised: true });
    expect(exportSettleMs("aws", "300000")).toEqual({ ms: 300_000, raised: false });
    expect(exportSettleMs("local", "0")).toEqual({ ms: 0, raised: false });
    expect(exportSettleMs("local", "junk")).toEqual({ ms: 180_000, raised: false });
  });
});
