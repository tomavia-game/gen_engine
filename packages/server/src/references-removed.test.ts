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

describe("a card that cannot be built (code review 2, item 6)", () => {
  it("is tried once, marked, and not tried again by the next jobs; other games still get their cards", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "bad0000000000001", bundle: bundle(), reason: "created", create });
    await publishVersion(deps, { gameId: "good000000000001", bundle: bundle(), reason: "created", create });
    let tries = 0;
    const failing = {
      ...deps,
      pipeline: {
        ...deps.pipeline,
        buildReference: async (b: GameBundle, env: Record<string, string | undefined>) => {
          tries++;
          // The first game asked for cannot be built; the listing is newest first, so that is the "good" id here.
          if (tries === 1) throw new Error("old bundle");
          return deps.pipeline.buildReference!(b, env);
        },
      },
    };
    const first = await quiet(() => loadReferenceCards(failing, {}));
    expect(first).toHaveLength(1);
    expect(tries).toBe(2);
    const again = await loadReferenceCards(failing, {});
    expect(again).toHaveLength(1);
    // The marked game was not tried again, and the other one already has its card.
    expect(tries).toBe(2);
  });
});

describe("what marks a game's card as unbuildable (review of Milestone 2, G4)", () => {
  it("a storage call that fails marks nothing: the next job tries the game again", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "slow000000000001", bundle: bundle(), reason: "created", create });
    let reads = 0;
    const storage = Object.assign(Object.create(deps.storage), {
      // The card is lost, and the first read of the bundle is throttled.
      listReferences: async () => [] as ReferenceCard[],
      getFile: async (key: string) => {
        if (++reads === 1) throw Object.assign(new Error("slow down"), { name: "ThrottlingException" });
        return deps.storage.getFile(key);
      },
    });
    const throttled = { ...deps, storage };
    expect(await quiet(() => loadReferenceCards(throttled, {}))).toHaveLength(0);
    expect(await loadReferenceCards(throttled, {})).toHaveLength(1);
  });

  it("a publish of a new version clears the mark, so the new bundle gets its chance", async () => {
    const { deps } = makeTestServer();
    const a = await publishVersion(deps, { gameId: "mend000000000001", bundle: bundle(), reason: "created", create });
    let broken = true;
    const pipeline = { ...deps.pipeline, buildReference: async (b: GameBundle, env: Record<string, string | undefined>) => {
      if (broken) throw new Error("old bundle");
      return deps.pipeline.buildReference!(b, env);
    } };
    const lost = { ...deps, pipeline, storage: Object.assign(Object.create(deps.storage), { listReferences: async () => [] as ReferenceCard[] }) };
    expect(await quiet(() => loadReferenceCards(lost, {}))).toHaveLength(0);
    broken = false;
    // Marked: not tried again, though it could now be built.
    expect(await loadReferenceCards(lost, {})).toHaveLength(0);
    // A republish (no card handed in, none stored to carry over) publishes version 2 and clears the mark.
    await publishVersion(lost, { gameId: a.game.id, bundle: bundle(), reason: "rebalanced", expectedVersion: 1 });
    const cards = await loadReferenceCards(lost, {});
    expect(cards.map((c) => [c.gameId, c.version])).toEqual([["mend000000000001", 2]]);
  });
});

describe("cards written before a card said where its subject came from", () => {
  it("are looked at once by the next jobs that read the library, within the budget, and then left alone", async () => {
    const { deps } = makeTestServer();
    const ids = ["old0000000000001", "old0000000000002", "old0000000000003", "old0000000000004", "old0000000000005"];
    for (const id of ids) {
      const { reference } = await publishVersion(deps, { gameId: id, bundle: bundle(), reason: "created", create, reference: await deps.pipeline.buildReference!(bundle(), {}) });
      const { subject: _s, ...what } = reference!.what;
      await deps.storage.putReference({ ...reference!, what: { ...what, keywords: ["hair", "scarf"] } });
    }
    let calls = 0;
    const rebuilding = { ...deps, pipeline: { ...deps.pipeline, buildReference: async (b: GameBundle, env: Record<string, string | undefined>, previous?: ReferenceCard) => {
      calls++;
      // As the real builder for a look-derived card: the subject is rebuilt from the game's text.
      return { ...(await deps.pipeline.buildReference!(b, env)), what: { ...previous!.what, keywords: ["lantern", "marsh"], subject: "text" as const } };
    } } };
    const stats: unknown[] = [];
    const first = await loadReferenceCards(rebuilding, {}, (s) => stats.push(s));
    expect(first.filter((c) => c.what.subject === "text")).toHaveLength(4);
    const second = await loadReferenceCards(rebuilding, {}, (s) => stats.push(s));
    expect(second.every((c) => c.what.subject === "text" && c.what.keywords.join(" ") === "lantern marsh")).toBe(true);
    await loadReferenceCards(rebuilding, {}, (s) => stats.push(s));
    expect(calls).toBe(5);
    expect(stats).toMatchObject([{ stored: 5, cards: 5, upgraded: 4 }, { upgraded: 1 }, { stored: 5, written: 0 }]);
    expect((stats[2] as { upgraded?: number }).upgraded).toBeUndefined();
    // Everything else on the card is as it was stored.
    expect((await deps.storage.getReference(ids[0]!))!.version).toBe(1);
  });
});

describe("every write of a publish, failing in turn (code review 2, item 9)", () => {
  it("a failure before the version is claimed publishes nothing; a failure after it still gives a playable, listed game", async () => {
    const { deps } = makeTestServer();
    const writes = ["putFile", "putGameIf", "putReference"] as const;
    let n = 0;
    for (const method of writes) {
      // Count how many times a clean publish calls this method, then fail each call in turn.
      const id0 = `count${String(n++).padStart(11, "0")}`;
      let calls = 0;
      const counting = Object.assign(Object.create(deps.storage), { [method]: (...a: unknown[]) => (calls++, (deps.storage[method] as (...x: unknown[]) => unknown)(...a)) });
      await publishVersion({ storage: counting }, { gameId: id0, bundle: bundle(), reason: "created", create, reference: await deps.pipeline.buildReference!(bundle(), {}) });
      expect(calls).toBeGreaterThan(0);
      for (let failAt = 1; failAt <= calls; failAt++) {
        const id = `fail${method.slice(3, 6).toLowerCase()}${String(failAt).padStart(9, "0")}`;
        let seen = 0;
        const failing = Object.assign(Object.create(deps.storage), {
          [method]: (...a: unknown[]) => (++seen === failAt ? Promise.reject(new Error(`${method} #${failAt} failed`)) : (deps.storage[method] as (...x: unknown[]) => unknown)(...a)),
        });
        const reference = await deps.pipeline.buildReference!(bundle(), {});
        const result = await quiet(() => publishVersion({ storage: failing }, { gameId: id, bundle: bundle(), reason: "created", create, reference }).then((r) => ({ ok: true as const, r }), (e: Error) => ({ ok: false as const, e })));
        const game = await deps.storage.getGame(id);
        const label = `${method} call ${failAt} of ${calls}`;
        if (!result.ok) {
          // The publish reported a failure: then nothing may be public.
          expect(game, label).toBeNull();
          expect((await deps.storage.listPublishedGames(500)).some((g) => g.id === id), label).toBe(false);
        } else {
          // The publish succeeded: the game is listed and its bundle can be read from where the record points.
          expect(game, label).toMatchObject({ published: true, version: 1 });
          const key = new URL(game!.specUrl).pathname.replace("/api/files/", "");
          expect(await deps.storage.getFile(key), label).not.toBeNull();
        }
      }
    }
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
    const marked = { ...deps, pipeline: { ...deps.pipeline, buildReference: async (b: GameBundle, env: Record<string, string | undefined>, previous?: ReferenceCard) => ({ ...(await deps.pipeline.buildReference!(b, env, previous)), outcome: { verified: true, repairRounds: 7, openCodes: [] } }) } };
    expect((await republishGames(marked, ["live000000000009"], { apply: true }))[0]).toMatchObject({ outcome: "republished" });
    const card = (await deps.storage.getReference("live000000000009"))!;
    expect(card).toMatchObject({ version: 2, what: { keywords: ["lantern", "fox"], concept: "from the creator's request" }, outcome: { repairRounds: 7 } });
  });
});
