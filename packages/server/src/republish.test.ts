import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle } from "@gen/spec";
import { publishVersion } from "./publish";
import { republishGames } from "./republish";
import { makeTestServer } from "./testing";

const spec = Object.values(FIXTURES)[0]!;
const bundle = (title = spec.meta.title): GameBundle => ({ spec: { ...spec, meta: { ...spec.meta, title } }, assets: { base: "", slots: {}, assets: [] } as unknown as GameBundle["assets"], balance: { "boss.hp": 1 } });
const create = { jobId: "j", editTokenHash: "h" };
const stored = async (deps: ReturnType<typeof makeTestServer>["deps"], key: string) => JSON.parse(new TextDecoder().decode((await deps.storage.getFile(key))!)) as GameBundle;

describe("republishGames", () => {
  it("a dry run says what it would do and changes nothing", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live000000000001", bundle: bundle(), reason: "created", create });
    const rows = await republishGames(deps, ["live000000000001", "nogame0000000001"], { apply: false });
    expect(rows.map((r) => [r.id, r.outcome])).toEqual([["live000000000001", "would_republish"], ["nogame0000000001", "skipped"]]);
    expect((await deps.storage.getGame("live000000000001"))!.version).toBe(1);
  });

  it("publishes the re-verified game as the next version with reason rebalanced, and keeps the old version", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live000000000001", bundle: bundle(), reason: "created", create });
    const rows = await republishGames(deps, ["live000000000001"], { apply: true });
    expect(rows[0]).toMatchObject({ outcome: "republished", note: "version 2" });
    const game = (await deps.storage.getGame("live000000000001"))!;
    expect(game).toMatchObject({ version: 2, contentVersion: 2, published: true, editTokenHash: "h" });
    expect(game.history!.map((h) => h.reason)).toEqual(["created", "rebalanced"]);
    expect((await stored(deps, "games/live000000000001/v2/bundle.json")).balance).toEqual({ "boss.hp": 1, "fake.rebalanced": 1 });
    expect((await stored(deps, "games/live000000000001/v1/bundle.json")).balance).toEqual({ "boss.hp": 1 });
    // Asked again, the game is already what this build would publish.
    expect((await republishGames(deps, ["live000000000001"], { apply: true }))[0]).toMatchObject({ outcome: "unchanged" });
    expect((await deps.storage.getGame("live000000000001"))!.version).toBe(2);
  });

  it("leaves a game that cannot be proved exactly as it is", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live000000000002", bundle: bundle("An Unprovable Game"), reason: "created", create });
    const rows = await republishGames(deps, ["live000000000002"], { apply: true });
    expect(rows[0]).toMatchObject({ outcome: "not_proved" });
    expect((await deps.storage.getGame("live000000000002"))!.version).toBe(1);
  });

  it("does not overwrite a change made while it verified", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live000000000003", bundle: bundle(), reason: "created", create });
    const slow = {
      ...deps,
      pipeline: {
        ...deps.pipeline,
        reverify: async (b: GameBundle) => {
          // A revision lands while verification runs.
          await publishVersion(deps, { gameId: "live000000000003", bundle: bundle("Revised Meanwhile"), reason: "revised", expectedVersion: 1 });
          return { ok: true, bundle: { ...b, balance: { x: 2 } }, notes: [] };
        },
      },
    };
    const rows = await republishGames(slow, ["live000000000003"], { apply: true });
    expect(rows[0]).toMatchObject({ outcome: "skipped", note: expect.stringContaining("changed while it was being verified") });
    expect(await deps.storage.getGame("live000000000003")).toMatchObject({ version: 2, title: "Revised Meanwhile" });
  });
});
