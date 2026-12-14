import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle, ReferenceCard } from "@gen/spec";
import { JobHost } from "./jobs/host";
import { publishVersion } from "./publish";
import { buildReferenceCard } from "@gen/pipeline";
import { loadReferenceCards, type LibraryLoad } from "./references";
import { republishGames } from "./republish";
import { makeTestServer } from "./testing";
import type { StoredJob } from "./storage/types";

const spec = Object.values(FIXTURES)[0]!;
const bundle = (): GameBundle => ({ spec, assets: { base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: { "boss.hp": 1 } });
const create = { jobId: "j", editTokenHash: "h" };
/** A bundle the real card builder can read (the short one above has no asset slots). */
const fullBundle = (): GameBundle => ({ spec, assets: { version: 1, base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: { "boss.hp": 1 } });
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

describe("cards written before a card said where its subject came from (review of the tip: R2, R3, R4)", () => {
  /** Published games whose stored cards have no label and look-tag keywords, as a card rebuilt before the change. */
  async function oldCards(deps: ReturnType<typeof makeTestServer>["deps"], ids: string[]) {
    for (const id of ids) {
      const { reference } = await publishVersion(deps, { gameId: id, bundle: bundle(), reason: "created", create, reference: await deps.pipeline.buildReference!(bundle(), {}) });
      const { subject: _s, ...what } = reference!.what;
      await deps.storage.putReference({ ...reference!, what: { ...what, keywords: ["hair", "scarf"] } });
    }
  }
  /** As the real builder for a look-derived card: the subject is rebuilt from the game's text. */
  const rebuilds = (deps: ReturnType<typeof makeTestServer>["deps"], each?: () => Promise<void> | void) => {
    const state = { calls: 0 };
    const withBuilder = { ...deps, pipeline: { ...deps.pipeline, buildReference: async (b: GameBundle, env: Record<string, string | undefined>, previous?: ReferenceCard) => {
      state.calls++;
      await each?.();
      return { ...(await deps.pipeline.buildReference!(b, env)), what: { ...previous!.what, keywords: ["lantern", "marsh"], subject: "text" as const } };
    } } };
    return { deps: withBuilder, state };
  };
  /** One load as a job makes it: the cards as handed over, and the upkeep to wait for. */
  async function load(deps: Parameters<typeof loadReferenceCards>[0]) {
    const stats: LibraryLoad[] = [];
    let upkeep: Promise<void> | undefined;
    const cards = await loadReferenceCards(deps, {}, { stats: (s) => stats.push(s), upkeep: (w) => (upkeep = w) });
    return { cards, stats, upkeep: () => upkeep ?? Promise.resolve() };
  }

  it("are handed over as stored at once; the upkeep rewrites them beside the run, within the budget, and the next job gets them", async () => {
    const { deps } = makeTestServer();
    const ids = ["old0000000000001", "old0000000000002", "old0000000000003", "old0000000000004", "old0000000000005"];
    await oldCards(deps, ids);
    // A builder slower than anything the run would wait for: the cards must not wait for it.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const slow = rebuilds(deps, () => gate);
    const first = await load(slow.deps);
    expect(first.cards).toHaveLength(5);
    expect(first.cards.every((c) => c.what.subject === undefined && c.what.keywords.join(" ") === "hair scarf")).toBe(true);
    expect(first.stats).toEqual([{ published: 5, stored: 5, cards: 5, written: 0, missing: 0 }]);
    release();
    await first.upkeep();
    // Told again when the upkeep ended, now with what it did: the job's record counts it.
    expect(first.stats.at(-1)).toEqual({ published: 5, stored: 5, cards: 5, written: 0, missing: 0, upgraded: 4 });
    const second = await load(slow.deps);
    expect(second.cards.filter((c) => c.what.subject === "text" && c.what.keywords.join(" ") === "lantern marsh")).toHaveLength(4);
    await second.upkeep();
    const third = await load(slow.deps);
    expect(third.cards.every((c) => c.what.subject === "text")).toBe(true);
    await third.upkeep();
    expect(slow.state.calls).toBe(5);
    expect(third.stats).toEqual([{ published: 5, stored: 5, cards: 5, written: 0, missing: 0 }]);
    // Everything else on the card is as it was stored.
    expect((await deps.storage.getReference(ids[0]!))!.version).toBe(1);
  });

  it("a caller that does not take the upkeep gets none", async () => {
    const { deps } = makeTestServer();
    await oldCards(deps, ["old0000000000001"]);
    const r = rebuilds(deps);
    await loadReferenceCards(r.deps, {});
    expect(r.state.calls).toBe(0);
  });

  it("a card that cannot be upgraded is tried once and marked, not tried by every job; attempts count, not successes", async () => {
    const { deps } = makeTestServer();
    const ids = ["bad0000000000001", "bad0000000000002", "bad0000000000003", "bad0000000000004", "bad0000000000005"];
    await oldCards(deps, ids);
    let calls = 0;
    const throwing = { ...deps, pipeline: { ...deps.pipeline, buildReference: async () => {
      calls++;
      throw new Error("cannot read this bundle");
    } } };
    const first = await load(throwing);
    await quiet(first.upkeep);
    // Four attempts (the budget), though none succeeded.
    expect(calls).toBe(4);
    const second = await load(throwing);
    await quiet(second.upkeep);
    expect(calls).toBe(5);
    // All five are marked now: no job tries them again.
    const third = await load(throwing);
    await quiet(third.upkeep);
    const fourth = await load(throwing);
    await quiet(fourth.upkeep);
    expect(calls).toBe(5);
    expect(fourth.cards).toHaveLength(5);
  });

  it("a card whose versioned bundle is gone is upgraded from the draft; with no bundle at all it is marked", async () => {
    const { deps } = makeTestServer();
    await oldCards(deps, ["nov0000000000001", "nob0000000000001"]);
    const games = { a: (await deps.storage.getGame("nov0000000000001"))!, b: (await deps.storage.getGame("nob0000000000001"))! };
    const versioned = (id: string) => `games/${id}/v1/`;
    const storage = Object.assign(Object.create(deps.storage), {
      getFile: async (key: string) => (key.startsWith(versioned(games.a.id)) || key.startsWith(`games/${games.b.id}/`) ? null : deps.storage.getFile(key)),
    });
    const r = rebuilds({ ...deps, storage });
    const first = await load(r.deps);
    await first.upkeep();
    expect((await deps.storage.getReference(games.a.id))!.what.subject).toBe("text");
    expect((await deps.storage.getReference(games.b.id))!.what.subject).toBeUndefined();
    expect(r.state.calls).toBe(1);
    const second = await load(r.deps);
    await second.upkeep();
    // The game with no bundle was not read again.
    expect(r.state.calls).toBe(1);
  });

  it("a publish that writes a newer card between the upkeep's read and its write wins", async () => {
    const { deps } = makeTestServer();
    await oldCards(deps, ["race000000000001"]);
    const r = rebuilds(deps, async () => {
      // While the card is being rebuilt, the creator's revision publishes version 2 with its own card.
      const fresh = await deps.pipeline.buildReference!(bundle(), {});
      await publishVersion(deps, { gameId: "race000000000001", bundle: bundle(), reason: "revised", expectedVersion: 1, reference: { ...fresh, what: { ...fresh.what, keywords: ["revised"] } } });
    });
    const first = await load(r.deps);
    await first.upkeep();
    const card = (await deps.storage.getReference("race000000000001"))!;
    expect(card.version).toBe(2);
    expect(card.what.keywords).toEqual(["revised"]);
    expect(first.stats.at(-1)!.upgraded).toBeUndefined();
  });

  it("through the real builder on stored bundles: a request-derived card is labelled and kept, a look-derived one is rebuilt from the game's text", async () => {
    const { deps } = makeTestServer();
    const real = { ...deps, pipeline: { ...deps.pipeline, buildReference: async (b: GameBundle, _env: Record<string, string | undefined>, previous?: ReferenceCard) => buildReferenceCard({ bundle: b, ...(previous ? { previous } : {}) }) } };
    const stored = fullBundle();
    // One card as the job that made the game wrote it before the label existed, one as an old republish rebuilt it.
    const fromRequest = buildReferenceCard({ bundle: stored, prompt: "a lantern keeper crossing a frozen marsh to relight a beacon" });
    const { subject: _a, ...requestWhat } = fromRequest.what;
    const bare = { ...stored, spec: { ...stored.spec, meta: { ...stored.spec.meta, tagline: "Go.", synopsis: "" }, brief: undefined } } as unknown as GameBundle;
    const { subject: _b, ...lookWhat } = buildReferenceCard({ bundle: bare }).what;
    await publishVersion(deps, { gameId: "req0000000000001", bundle: stored, reason: "created", create, reference: { ...fromRequest, what: requestWhat } });
    await publishVersion(deps, { gameId: "look000000000001", bundle: stored, reason: "created", create, reference: { ...fromRequest, what: lookWhat } });
    const first = await load(real);
    await first.upkeep();
    expect(first.stats.at(-1)!.upgraded).toBe(2);
    const kept = (await deps.storage.getReference("req0000000000001"))!;
    expect(kept.what).toEqual({ ...requestWhat, subject: "request" });
    const rebuilt = (await deps.storage.getReference("look000000000001"))!;
    expect(rebuilt.what.subject).toBe("text");
    expect(rebuilt.what.keywords).toEqual(buildReferenceCard({ bundle: stored }).what.keywords);
    expect(rebuilt.what.keywords).not.toEqual(lookWhat.keywords);
  });
});

describe("a republish through the real card builder (review of the tip)", () => {
  it("keeps a request-derived subject across the republish, and gives a look-derived card the game's text", async () => {
    const { deps } = makeTestServer();
    const real = { ...deps, pipeline: { ...deps.pipeline, buildReference: async (b: GameBundle, _env: Record<string, string | undefined>, previous?: ReferenceCard) => buildReferenceCard({ bundle: b, ...(previous ? { previous } : {}) }) } };
    const stored = fullBundle();
    const fromRequest = buildReferenceCard({ bundle: stored, prompt: "a lantern keeper crossing a frozen marsh to relight a beacon" });
    const bare = { ...stored, spec: { ...stored.spec, meta: { ...stored.spec.meta, tagline: "Go.", synopsis: "" }, brief: undefined } } as unknown as GameBundle;
    const look = buildReferenceCard({ bundle: bare });
    expect(look.what.subject).toBe("look");
    await publishVersion(deps, { gameId: "rreq000000000001", bundle: stored, reason: "created", create, reference: fromRequest });
    await publishVersion(deps, { gameId: "rlook00000000001", bundle: stored, reason: "created", create, reference: { ...fromRequest, what: look.what } });
    const rows = await republishGames(real, ["rreq000000000001", "rlook00000000001"], { apply: true });
    expect(rows.map((r) => r.outcome)).toEqual(["republished", "republished"]);
    const a = (await deps.storage.getReference("rreq000000000001"))!;
    expect(a).toMatchObject({ version: 2, what: { subject: "request", keywords: fromRequest.what.keywords } });
    const b = (await deps.storage.getReference("rlook00000000001"))!;
    expect(b).toMatchObject({ version: 2, what: { subject: "text" } });
    expect(b.what.keywords).not.toEqual(look.what.keywords);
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
