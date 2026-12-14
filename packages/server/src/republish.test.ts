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

  it("checks every published game without publishing: passes, passes with new numbers, fails", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live00000000000a", bundle: bundle(), reason: "created", create });
    await publishVersion(deps, { gameId: "live00000000000b", bundle: { ...bundle(), balance: { "boss.hp": 1, "fake.rebalanced": 1 } }, reason: "created", create });
    await publishVersion(deps, { gameId: "live00000000000c", bundle: bundle("An Unprovable Game"), reason: "created", create });
    const rows = await republishGames(deps, "all", { apply: false });
    expect(Object.fromEntries(rows.map((r) => [r.id, r.outcome]))).toEqual({ live00000000000a: "would_republish", live00000000000b: "unchanged", live00000000000c: "not_proved" });
    expect(rows.find((r) => r.outcome === "not_proved")!.notes).toEqual(["fake verification: not proved"]);
    for (const id of ["live00000000000a", "live00000000000b", "live00000000000c"]) expect((await deps.storage.getGame(id))!.version).toBe(1);
  });

  it("a different wall-clock time in the human report alone is not a change", async () => {
    const { deps } = makeTestServer();
    const b = { ...bundle(), balance: { "fake.rebalanced": 1 }, human: { verdict: "ok", ms: 100 } } as unknown as GameBundle;
    await publishVersion(deps, { gameId: "live00000000000d", bundle: b, reason: "created", create });
    const timed = { ...deps, pipeline: { ...deps.pipeline, reverify: async (x: GameBundle) => ({ ok: true, bundle: { ...x, human: { ...(x.human as object), ms: 999 } } as GameBundle, notes: [] }) } };
    expect((await republishGames(timed, ["live00000000000d"], { apply: true }))[0]).toMatchObject({ outcome: "unchanged" });
  });

  it("a failing game carries the issue codes the pipeline gives, and nothing that is not a code", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live00000000000e", bundle: bundle(), reason: "created", create });
    const failing = { ...deps, pipeline: { ...deps.pipeline, reverify: async () => ({ ok: false, notes: ["the boss is too hard"], codes: ["human.boss_hard", "quest.action_spent", "Not A Code; rm -rf"] }) } };
    expect((await republishGames(failing, ["live00000000000e"], { apply: false }))[0]).toMatchObject({ outcome: "not_proved", codes: ["human.boss_hard", "quest.action_spent"] });
  });

  it("a game that passes only after the engine's code repair is its own outcome: reported in a check, published only when named with apply", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live00000000000f", bundle: bundle(), reason: "created", create });
    const repairing = { ...deps, pipeline: { ...deps.pipeline, reverify: async (b: GameBundle) => ({ ok: true, bundle: { ...b, spec: { ...b.spec, start: b.spec.start }, balance: { ...b.balance, repaired: 1 } }, notes: [], repaired: ["The finale is now the game's win."] }) } };
    const check = (await republishGames(repairing, "all", { apply: false }))[0]!;
    expect(check).toMatchObject({ outcome: "would_repair", repairs: ["The finale is now the game's win."] });
    expect((await deps.storage.getGame("live00000000000f"))!.version).toBe(1);
    const run = (await republishGames(repairing, ["live00000000000f"], { apply: true }))[0]!;
    expect(run).toMatchObject({ outcome: "republished", note: "version 2, after a code repair", repairs: ["The finale is now the game's win."] });
    expect((await deps.storage.getGame("live00000000000f"))!.history!.map((h) => h.reason)).toEqual(["created", "rebalanced"]);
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
