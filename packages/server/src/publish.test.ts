import { describe, expect, it } from "vitest";
import { REFERENCE_CARD_VERSION, type GameBundle, type ReferenceCard } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { makeTestServer } from "./testing";
import { PublishError, publishVersion } from "./publish";
import { updateGame } from "./games";
import { AwsStorage } from "./storage/aws";
import type { StoredGame } from "./storage/types";

const spec = Object.values(FIXTURES)[0]!;

function bundleOf(n: number): GameBundle {
  return { spec: { ...spec, meta: { ...spec.meta, title: `Version ${n}` } }, assets: { base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: { "boss.hp": 1 + n / 10 } };
}

function card(partial: Partial<ReferenceCard> = {}): ReferenceCard {
  return {
    v: REFERENCE_CARD_VERSION, gameId: "", version: 0, at: 0, mature: false,
    what: { kind: "regional", view: "side", render: "2d", family: "", axes: { genre: "platformer" }, keywords: ["lantern"], concept: "platformer side lantern" },
    used: { art: [], world: [], sprites: [], look: {}, palettes: [] },
    made: { abilities: [], weapons: [], enemies: [], bosses: [], regions: [], objectives: [], systems: [], win: "boss", balance: { "boss.hp": 1 } },
    outcome: { verified: true, repairRounds: 0, openCodes: [] },
    ...partial,
  };
}

const create = { jobId: "job1", editTokenHash: "h" };
const readJson = async (deps: { storage: { getFile(k: string): Promise<Uint8Array | null> } }, key: string) => JSON.parse(new TextDecoder().decode((await deps.storage.getFile(key))!));

describe("publishVersion", () => {
  it("makes version 1 of a new game: versioned copy, record, gallery listing and reference card", async () => {
    const { deps } = makeTestServer();
    const out = await publishVersion(deps, { gameId: "gamea00000000001", bundle: bundleOf(1), reason: "created", create, thumbUrl: "http://t/thumb.png", reference: card() });
    expect(out.version).toBe(1);
    expect(out.game).toMatchObject({ id: "gamea00000000001", version: 1, published: true, title: "Version 1", thumbUrl: "http://t/thumb.png", jobId: "job1", editTokenHash: "h" });
    expect(out.game.specUrl).toBe("http://test.local/api/files/games/gamea00000000001/v1/bundle.json");
    expect(out.game.history).toEqual([{ version: 1, at: expect.any(Number), reason: "created" }]);
    expect((await readJson(deps, "games/gamea00000000001/v1/bundle.json")).spec.meta.title).toBe("Version 1");
    expect(await deps.storage.getFile("games/gamea00000000001/v1/assets.json")).not.toBeNull();
    expect((await deps.storage.listPublishedGames(10)).map((g) => g.id)).toEqual(["gamea00000000001"]);
    const stored = await deps.storage.getReference("gamea00000000001");
    expect(stored).toMatchObject({ gameId: "gamea00000000001", version: 1, mature: false });
    expect(stored!.at).toBeGreaterThan(0);
    expect(out.reference).toEqual(stored);
  });

  it("refuses a game that does not exist when no creation details are given", async () => {
    const { deps } = makeTestServer();
    await expect(publishVersion(deps, { gameId: "nogame0000000001", bundle: bundleOf(1), reason: "revised" })).rejects.toBeInstanceOf(PublishError);
    expect(await deps.storage.getGame("nogame0000000001")).toBeNull();
  });

  it("a later version keeps the creator, the first publish time and the mature tag, and refreshes the rest", async () => {
    const { deps } = makeTestServer();
    const id = "gameb00000000001";
    const first = await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create, thumbUrl: "t1", mature: { themes: ["violence"] }, reference: card() });
    expect(first.game).toMatchObject({ mature: true, themes: ["violence"] });
    expect(first.reference!.mature).toBe(true);
    // A field another feature keeps on the record survives the publish.
    await deps.storage.putGame({ ...first.game, revisions: { used: 2 } } as never);
    const second = await publishVersion(deps, { gameId: id, bundle: bundleOf(2), reason: "revised", create: { jobId: "other", editTokenHash: "other" } });
    expect((second.game as unknown as { revisions: unknown }).revisions).toEqual({ used: 2 });
    expect(second.game).toMatchObject({ version: 2, title: "Version 2", thumbUrl: "t1", jobId: "job1", editTokenHash: "h", mature: true, themes: ["violence"], publishedAt: first.game.publishedAt, createdAt: first.game.createdAt });
    expect(second.game.history!.map((h) => [h.version, h.reason])).toEqual([[1, "created"], [2, "revised"]]);
    // v1 is untouched; v2 is the new bundle.
    expect((await readJson(deps, `games/${id}/v1/bundle.json`)).spec.meta.title).toBe("Version 1");
    expect((await readJson(deps, `games/${id}/v2/bundle.json`)).spec.meta.title).toBe("Version 2");
    // No new card was given: the stored one follows the version and the new balance, and stays mature.
    expect(second.reference).toMatchObject({ version: 2, mature: true, made: { balance: { "boss.hp": 1.2 } } });
    expect(second.reference!.at).toBe(first.reference!.at);
  });

  it("gives racing publishes of one game distinct versions, each with its own bundle", async () => {
    const { deps } = makeTestServer();
    const id = "gamec00000000001";
    await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    const N = 6;
    const results = await Promise.all(Array.from({ length: N }, (_, i) => publishVersion(deps, { gameId: id, bundle: bundleOf(100 + i), reason: "revised" })));
    expect(results.map((r) => r.version).sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7]);
    for (const [i, r] of results.entries()) {
      expect((await readJson(deps, `games/${id}/v${r.version}/bundle.json`)).spec.meta.title).toBe(`Version ${100 + i}`);
    }
    const game = (await deps.storage.getGame(id))!;
    expect(game.version).toBe(7);
    const winner = results.find((r) => r.version === 7)!;
    expect(game.specUrl).toBe(`http://test.local/api/files/games/${id}/v7/bundle.json`);
    expect(game.title).toBe(winner.game.title);
    expect(game.history!.map((h) => h.version)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("refuses a writer whose bundle derives from a version the game has left (two writers)", async () => {
    const { deps } = makeTestServer();
    const id = "gamef00000000001";
    await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    // A revision and a controls save both start from version 1.
    const revision = await publishVersion(deps, { gameId: id, bundle: bundleOf(2), reason: "revised", expectedVersion: 1 });
    expect(revision.version).toBe(2);
    const controls = publishVersion(deps, { gameId: id, bundle: bundleOf(3), reason: "controls", expectedVersion: 1 });
    await expect(controls).rejects.toMatchObject({ code: "stale" });
    // Nothing of the stale writer was published: the game is still the revision.
    const game = (await deps.storage.getGame(id))!;
    expect(game).toMatchObject({ version: 2, title: "Version 2" });
    expect(await deps.storage.getFile(`games/${id}/v3/bundle.json`)).toBeNull();
    // Reading again and saving on top of version 2 works, and both changes are in the history.
    const again = await publishVersion(deps, { gameId: id, bundle: bundleOf(4), reason: "controls", expectedVersion: 2 });
    expect(again.game.history!.map((h) => h.reason)).toEqual(["created", "revised", "controls"]);
  });

  it("when both writers race, exactly one wins and the other is told the game moved on", async () => {
    const { deps } = makeTestServer();
    const id = "gameg00000000001";
    await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    const settled = await Promise.allSettled([2, 3].map((n) => publishVersion(deps, { gameId: id, bundle: bundleOf(n), reason: n === 2 ? "revised" : "controls", expectedVersion: 1 })));
    expect(settled.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((settled.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toMatchObject({ code: "stale" });
    expect((await deps.storage.getGame(id))!.version).toBe(2);
  });

  it("records the writer once and the content version: a controls save keeps it, a revision moves it", async () => {
    const { deps } = makeTestServer();
    const id = "gameh00000000001";
    const v1 = await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create: { ...create, model: "savant" } });
    expect(v1.game).toMatchObject({ model: "savant", contentVersion: 1 });
    const v2 = await publishVersion(deps, { gameId: id, bundle: bundleOf(2), reason: "controls" });
    expect(v2.game).toMatchObject({ version: 2, contentVersion: 1, model: "savant" });
    const v3 = await publishVersion(deps, { gameId: id, bundle: bundleOf(3), reason: "rebalanced" });
    expect(v3.game).toMatchObject({ version: 3, contentVersion: 3 });
    const v4 = await publishVersion(deps, { gameId: id, bundle: bundleOf(4), reason: "controls" });
    expect(v4.game).toMatchObject({ version: 4, contentVersion: 3 });
  });

  it("an old private draft stays private for every reason but a publish: its bundle is replaced in place", async () => {
    const { deps } = makeTestServer();
    const id = "gamei00000000001";
    await deps.storage.putGame({
      id, title: "Old", tagline: "", synopsis: "", view: "side", render: "2d", version: 0, specUrl: "old", assetsUrl: "old", thumbUrl: "t",
      published: false, createdAt: 3, editTokenHash: "h", jobId: "j", draftKey: "games/x/draft/old/bundle.json", draftAssetsKey: "",
    });
    for (const reason of ["revised", "controls", "rebalanced"] as const) {
      const out = await publishVersion(deps, { gameId: id, bundle: bundleOf(5), reason });
      expect(out).toMatchObject({ draft: true, version: 0, game: { published: false, version: 0, title: "Version 5", thumbUrl: "t" } });
      expect(out.game.specUrl).toMatch(/\/draft\/[0-9a-f]+\/bundle\.json$/);
    }
    expect(await deps.storage.listPublishedGames(10)).toEqual([]);
    expect(await deps.storage.getFile(`games/${id}/v1/bundle.json`)).toBeNull();
    expect(await deps.storage.listReferences()).toEqual([]);
    // Its creator publishing it (or the old-drafts request) is what puts it in the gallery.
    const pub = await publishVersion(deps, { gameId: id, bundle: bundleOf(6), reason: "manual" });
    expect(pub).toMatchObject({ version: 1, game: { published: true } });
    expect(pub.draft).toBeUndefined();
  });

  it("two jobs racing to create one game id still give two versions", async () => {
    const { deps } = makeTestServer();
    const id = "gamed00000000001";
    const [a, b] = await Promise.all([1, 2].map((n) => publishVersion(deps, { gameId: id, bundle: bundleOf(n), reason: "created", create })));
    expect([a!.version, b!.version].sort()).toEqual([1, 2]);
  });

  it("a failing card store does not fail the publish", async () => {
    const { deps } = makeTestServer();
    const orig = console.error;
    console.error = () => {};
    try {
      const storage = Object.assign(Object.create(deps.storage), { putReference: () => Promise.reject(new Error("no")) });
      const out = await publishVersion({ storage }, { gameId: "gamee00000000001", bundle: bundleOf(1), reason: "created", create, reference: card() });
      expect(out.game.published).toBe(true);
      expect(out.reference).toBeUndefined();
    } finally {
      console.error = orig;
    }
  });
});

describe("one conditional write path for the game record", () => {
  it("a writer holding an older copy at the same version never wins: the edit count cannot roll back", async () => {
    const { deps } = makeTestServer();
    const id = "gamej00000000001";
    await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    // Writer A reads the record. Writer B then records a revision: the version does not change.
    const oldCopy = (await deps.storage.getGame(id))!;
    const b = await updateGame(deps, id, (g) => ({ ...g, revisions: { used: 1, history: [] } }) as StoredGame);
    expect(b!.version).toBe(oldCopy.version);
    // A writes back what it read, with one field changed. Conditioned on the version alone this would win and erase B's count.
    expect(await deps.storage.putGameIf({ ...oldCopy, revisingJobId: "job-a" } as StoredGame, oldCopy)).toBe(false);
    const after = (await deps.storage.getGame(id)) as StoredGame & { revisions?: { used: number }; revisingJobId?: string };
    expect(after.revisions).toEqual({ used: 1, history: [] });
    expect(after.revisingJobId).toBeUndefined();
    // Through updateGame the same change is applied to the newest record, and both survive.
    const merged = (await updateGame(deps, id, (g) => ({ ...g, revisingJobId: "job-a" }) as StoredGame)) as typeof after;
    expect(merged).toMatchObject({ revisions: { used: 1 }, revisingJobId: "job-a" });
  });

  it("a publish that read the record before another writer's change does not carry the old fields forward", async () => {
    const { deps } = makeTestServer();
    const id = "gamek00000000001";
    await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    // The storage hands the publish its first read, then another writer changes the count before the publish writes.
    let reads = 0;
    const racing = Object.assign(Object.create(deps.storage), {
      getGame: async (gid: string) => {
        const g = await deps.storage.getGame(gid);
        if (++reads === 1) await updateGame(deps, id, (x) => ({ ...x, revisions: { used: 2, history: [] } }) as StoredGame);
        return g;
      },
    });
    const out = await publishVersion({ storage: racing }, { gameId: id, bundle: bundleOf(2), reason: "controls" });
    expect(out.version).toBe(2);
    expect(((await deps.storage.getGame(id)) as StoredGame & { revisions?: unknown }).revisions).toEqual({ used: 2, history: [] });
  });

  it("the step that moves a version to its own URLs keeps what another writer set meanwhile", async () => {
    const { deps } = makeTestServer();
    const id = "gamel00000000001";
    await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    // Another writer marks a running revision right after the version is claimed, before the URLs are settled.
    let done = false;
    const racing = Object.assign(Object.create(deps.storage), {
      putFile: async (key: string, bytes: Uint8Array, opts: { contentType: string }) => {
        if (!done && key.endsWith("/v2/bundle.json")) {
          done = true;
          await updateGame(deps, id, (g) => ({ ...g, revisingJobId: "job-x" }) as StoredGame);
        }
        return deps.storage.putFile(key, bytes, opts);
      },
    });
    const out = await publishVersion({ storage: racing }, { gameId: id, bundle: bundleOf(2), reason: "rebalanced" });
    const game = (await deps.storage.getGame(id)) as StoredGame & { revisingJobId?: string };
    expect(game).toMatchObject({ version: 2, revisingJobId: "job-x", specUrl: `http://test.local/api/files/games/${id}/v2/bundle.json` });
    expect(out.game.specUrl).toBe(game.specUrl);
  });

  it("every write raises the counter by one", async () => {
    const { deps } = makeTestServer();
    const id = "gamem00000000001";
    const a = await publishVersion(deps, { gameId: id, bundle: bundleOf(1), reason: "created", create });
    // A publish is two writes: the claim and the move to the versioned URLs.
    expect(a.game.rev).toBe(2);
    const b = await updateGame(deps, id, (g) => ({ ...g, thumbUrl: "t" }));
    expect(b!.rev).toBe(3);
    expect((await deps.storage.getGame(id))!.rev).toBe(3);
  });
});

describe("AwsStorage.putGameIf", () => {
  const game = { id: "g1", version: 2, published: true, publishedAt: 5, createdAt: 1 } as StoredGame;
  function storage(send: (cmd: { input: Record<string, unknown> }) => unknown) {
    return new AwsStorage({ region: "us-east-2", tableName: "t", bucketName: "b", cdnBase: "https://cdn", clients: { ddb: { send } as never, s3: { send: async () => ({}) } as never } });
  }

  it("writes with a condition on the write counter the writer read, and stores the next counter", async () => {
    const seen: Record<string, unknown>[] = [];
    const s = storage(async (cmd) => void seen.push(cmd.input));
    const next = { ...game };
    expect(await s.putGameIf(next, { ...game, rev: 4 })).toBe(true);
    expect(seen[0]).toMatchObject({ ConditionExpression: "#r = :r", ExpressionAttributeValues: { ":r": 4 }, Item: { pk: "game#g1", ver: 2, rev: 5, gsi1pk: "published" } });
    expect(JSON.parse((seen[0]!.Item as { doc: string }).doc).rev).toBe(5);
    expect(next.rev).toBe(5);
    // A record from before the counter existed: the write requires that it still has none.
    expect(await s.putGameIf({ ...game }, { ...game })).toBe(true);
    expect(seen[1]).toMatchObject({ ConditionExpression: "attribute_exists(pk) AND attribute_not_exists(#r)", Item: { rev: 1 } });
    expect(await s.putGameIf({ ...game }, null)).toBe(true);
    expect(seen[2]).toMatchObject({ ConditionExpression: "attribute_not_exists(pk)", Item: { rev: 1 } });
  });

  it("reads the game consistently", async () => {
    const seen: Record<string, unknown>[] = [];
    const s = storage(async (cmd) => (seen.push(cmd.input), { Item: { doc: JSON.stringify(game) } }));
    await s.getGame("g1");
    expect(seen[0]).toMatchObject({ ConsistentRead: true });
  });

  it("returns false when the condition fails and rethrows anything else", async () => {
    const lost = storage(async () => {
      throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" });
    });
    const mine = { ...game };
    expect(await lost.putGameIf(mine, { ...game, rev: 1 })).toBe(false);
    expect(mine.rev).toBeUndefined();
    const broken = storage(async () => {
      throw new Error("throttled");
    });
    await expect(broken.putGameIf({ ...game }, { ...game, rev: 1 })).rejects.toThrow("throttled");
  });

  it("reads every reference card across pages", async () => {
    let page = 0;
    const s = storage(async () => (page++ === 0 ? { Items: [{ doc: JSON.stringify(card({ gameId: "a" })) }], LastEvaluatedKey: { pk: "refs", sk: "a" } } : { Items: [{ doc: JSON.stringify(card({ gameId: "b" })) }] }));
    expect((await s.listReferences()).map((c) => c.gameId)).toEqual(["a", "b"]);
  });
});
