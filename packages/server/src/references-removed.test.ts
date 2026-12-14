import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle, ReferenceCard } from "@gen/spec";
import { JobHost } from "./jobs/host";
import { publishVersion } from "./publish";
import { loadReferenceCards } from "./references";
import { republishGames } from "./republish";
import { makeTestServer } from "./testing";
import type { StoredJob } from "./storage/types";

const spec = Object.values(FIXTURES)[0]!;
const bundle = (): GameBundle => ({ spec, assets: { base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: { "boss.hp": 1 } });
const create = { jobId: "j", editTokenHash: "h" };
const quiet = async <T>(fn: () => Promise<T>): Promise<T> => {
  const orig = console.error;
  console.error = () => {};
  try {
    return await fn();
  } finally {
    console.error = orig;
  }
};

describe("a card never outlives its game (code review 2, item 11)", () => {
  it("a card whose game was removed, or is not published, is left out of every load", async () => {
    const { deps } = makeTestServer();
    const a = await publishVersion(deps, { gameId: "keep000000000001", bundle: bundle(), reason: "created", create });
    await deps.storage.putReference({ ...(await deps.pipeline.buildReference!(bundle(), {})), gameId: a.game.id, version: 1, at: 1 });
    // A card left behind by a removed game, and one whose game is an unpublished draft.
    await deps.storage.putReference({ ...(await deps.pipeline.buildReference!(bundle(), {})), gameId: "gone000000000001", version: 1, at: 1 });
    await deps.storage.putGame({ ...a.game, id: "draft00000000001", published: false, version: 0 });
    await deps.storage.putReference({ ...(await deps.pipeline.buildReference!(bundle(), {})), gameId: "draft00000000001", version: 1, at: 1 });
    expect((await loadReferenceCards(deps, {})).map((c) => c.gameId)).toEqual(["keep000000000001"]);
  });

  it("a card is not written for a game that was removed while the card was being built", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "old0000000000001", bundle: bundle(), reason: "created", create });
    const removing = {
      ...deps,
      pipeline: {
        ...deps.pipeline,
        buildReference: async (b: GameBundle, env: Record<string, string | undefined>) => {
          const card = await deps.pipeline.buildReference!(b, env);
          // The operator removes the game while its card is built.
          const g = (await deps.storage.getGame("old0000000000001"))!;
          await deps.storage.putGameIf({ ...g, published: false }, g);
          return card;
        },
      },
    };
    expect(await loadReferenceCards(removing, {})).toEqual([]);
    expect(await deps.storage.getReference("old0000000000001")).toBeNull();
  });
});

describe("one card load per job (code review 2, item 6)", () => {
  it("the job's host reads the cards once however often the pipeline asks", async () => {
    const { deps } = makeTestServer();
    let loads = 0;
    const counting = { ...deps, storage: Object.assign(Object.create(deps.storage), { listReferences: async () => (loads++, [] as ReferenceCard[]) }) };
    const host = new JobHost(counting, { id: "job1", stages: [], reveal: {}, cost: undefined } as unknown as StoredJob, "g");
    await Promise.all([host.loadReferences(), host.loadReferences()]);
    await host.loadReferences();
    expect(loads).toBe(1);
  });
});

describe("a publish that fails partway (code review 2, item 9)", () => {
  it("once the version is claimed the publish succeeds: the game is playable from its stored copy", async () => {
    const { deps } = makeTestServer();
    const failing = Object.assign(Object.create(deps.storage), {
      putFile: async (key: string, bytes: Uint8Array, opts: { contentType: string }) => {
        if (key.includes("/v1/")) throw new Error("bucket unavailable");
        return deps.storage.putFile(key, bytes, opts);
      },
    });
    const out = await quiet(() => publishVersion({ storage: failing }, { gameId: "part000000000001", bundle: bundle(), reason: "created", create }));
    expect(out.version).toBe(1);
    const game = (await deps.storage.getGame("part000000000001"))!;
    expect(game).toMatchObject({ published: true, version: 1 });
    // The record points at the content-addressed copy, which exists and is the same bundle.
    expect(game.specUrl).toMatch(/\/draft\/[0-9a-f]+\/bundle\.json$/);
    expect(await deps.storage.getFile(game.draftKey)).not.toBeNull();
  });

  it("a failure before the claim publishes nothing", async () => {
    const { deps } = makeTestServer();
    const failing = Object.assign(Object.create(deps.storage), { putFile: async () => Promise.reject(new Error("bucket unavailable")) });
    await expect(publishVersion({ storage: failing }, { gameId: "none000000000001", bundle: bundle(), reason: "created", create })).rejects.toThrow("bucket unavailable");
    expect(await deps.storage.getGame("none000000000001")).toBeNull();
  });
});

describe("republishing rebuilds the card (code review 2, item 5)", () => {
  it("the new card describes the republished bundle and keeps what the game is", async () => {
    const { deps } = makeTestServer();
    const first = await deps.pipeline.buildReference!(bundle(), {});
    const requested = { ...first, what: { ...first.what, keywords: ["lantern", "fox"], concept: "from the creator's request" } };
    await publishVersion(deps, { gameId: "live000000000009", bundle: bundle(), reason: "created", create, reference: requested });
    const marked = { ...deps, pipeline: { ...deps.pipeline, buildReference: async (b: GameBundle, env: Record<string, string | undefined>) => ({ ...(await deps.pipeline.buildReference!(b, env)), outcome: { verified: true, repairRounds: 7, openCodes: [] } }) } };
    expect((await republishGames(marked, ["live000000000009"], { apply: true }))[0]).toMatchObject({ outcome: "republished" });
    const card = (await deps.storage.getReference("live000000000009"))!;
    expect(card).toMatchObject({ version: 2, what: { keywords: ["lantern", "fox"], concept: "from the creator's request" }, outcome: { repairRounds: 7 } });
  });
});
