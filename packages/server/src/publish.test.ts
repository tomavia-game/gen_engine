import { describe, expect, it } from "vitest";
import { REFERENCE_CARD_VERSION, type GameBundle, type ReferenceCard } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { makeTestServer } from "./testing";
import { PublishError, publishVersion } from "./publish";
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

describe("AwsStorage.putGameIf", () => {
  const game = { id: "g1", version: 2, published: true, publishedAt: 5, createdAt: 1 } as StoredGame;
  function storage(send: (cmd: { input: Record<string, unknown> }) => unknown) {
    return new AwsStorage({ region: "us-east-2", tableName: "t", bucketName: "b", cdnBase: "https://cdn", clients: { ddb: { send } as never, s3: { send: async () => ({}) } as never } });
  }

  it("writes with a condition on the stored version and carries the version attribute", async () => {
    const seen: Record<string, unknown>[] = [];
    const s = storage(async (cmd) => void seen.push(cmd.input));
    expect(await s.putGameIf(game, 1)).toBe(true);
    expect(seen[0]).toMatchObject({ ConditionExpression: "attribute_exists(pk) AND (ver = :v OR attribute_not_exists(ver))", ExpressionAttributeValues: { ":v": 1 }, Item: { pk: "game#g1", ver: 2, gsi1pk: "published" } });
    expect(await s.putGameIf(game, null)).toBe(true);
    expect(seen[1]).toMatchObject({ ConditionExpression: "attribute_not_exists(pk)" });
  });

  it("returns false when the condition fails and rethrows anything else", async () => {
    const lost = storage(async () => {
      throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" });
    });
    expect(await lost.putGameIf(game, 1)).toBe(false);
    const broken = storage(async () => {
      throw new Error("throttled");
    });
    await expect(broken.putGameIf(game, 1)).rejects.toThrow("throttled");
  });

  it("reads every reference card across pages", async () => {
    let page = 0;
    const s = storage(async () => (page++ === 0 ? { Items: [{ doc: JSON.stringify(card({ gameId: "a" })) }], LastEvaluatedKey: { pk: "refs", sk: "a" } } : { Items: [{ doc: JSON.stringify(card({ gameId: "b" })) }] }));
    expect((await s.listReferences()).map((c) => c.gameId)).toEqual(["a", "b"]);
  });
});
