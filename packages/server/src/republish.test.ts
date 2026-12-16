import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle } from "@gen/spec";
import { publishVersion } from "./publish";
import { REPAIRS_NOT_KEPT, republishGames } from "./republish";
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

  it("a game that passes only with conditions it already had is listed as a pass with its conditions, first and never cut", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "cond00000000000a", bundle: bundle(), reason: "created", create: { jobId: "j", editTokenHash: "h" } });
    const known = "Known conditions of this game as published, listed and not repaired: open.key_early, open.companion_early.";
    const notKept = "The code repairs of the newer checks were not kept: with them the playtest failed (playtest.open_mission_stuck).";
    const many = Array.from({ length: 14 }, (_, i) => `boss_${i}: before x, after y`);
    const conditional = { ...deps, pipeline: { ...deps.pipeline, reverify: async (b: GameBundle) => ({ ...(await deps.pipeline.reverify!(b, {})), notes: [...many, known, notKept] }) } };
    const row = (await republishGames(conditional, ["cond00000000000a"], { apply: false }))[0]!;
    expect(row.outcome).toBe("would_republish");
    expect(row.conditions).toEqual([known, notKept]);
    expect(row.notes.slice(0, 2)).toEqual([known, notKept]);
    // A pipeline that says it by structure (codes, and whether its repairs were dropped) is read by that, whatever its notes say.
    const structured = (extra: Record<string, unknown>, notes = ["a note", known, notKept]) => ({ ...deps, pipeline: { ...deps.pipeline, reverify: async (b: GameBundle) => ({ ...(await deps.pipeline.reverify!(b, {})), notes, ...extra }) } });
    const check = async (d: Parameters<typeof republishGames>[0]) => (await republishGames(d, ["cond00000000000a"], { apply: false }))[0]!;
    const both = await check(structured({ conditions: ["open.key_early", "open.companion_early"], repairsNotKept: true }));
    expect(both.conditions).toEqual(["known conditions: open.key_early, open.companion_early", REPAIRS_NOT_KEPT]);
    expect(both.notes).toEqual([known, notKept, "a note"]);
    expect((await check(structured({ repairsNotKept: true }, ["reworded"]))).conditions).toEqual([REPAIRS_NOT_KEPT]);
    expect((await check(structured({ conditions: ["open.key_early"] }, ["reworded"]))).conditions).toEqual(["known conditions: open.key_early"]);
    // Structure that says "none" wins over a note that looks like a condition.
    expect((await check(structured({ conditions: [], repairsNotKept: false }))).conditions).toBeUndefined();
    // A plain pass has none; a failure has none either (its notes say why it failed).
    const plain = (await republishGames(deps, ["cond00000000000a"], { apply: false }))[0]!;
    expect(plain.conditions).toBeUndefined();
    const failing = { ...deps, pipeline: { ...deps.pipeline, reverify: async () => ({ ok: false, notes: [known], codes: ["playtest.softlock"] }) } };
    expect((await republishGames(failing, ["cond00000000000a"], { apply: false }))[0]!.conditions).toBeUndefined();
  });

  it("with mark, a verdict is never recorded on a version other than the one that was checked (review of Milestone 2, G1)", async () => {
    const { deps } = makeTestServer();
    const mine = { jobId: "j", editTokenHash: "h" };
    await publishVersion(deps, { gameId: "moved0000000000a", bundle: bundle("An Unprovable Game"), reason: "created", create: mine });
    await publishVersion(deps, { gameId: "moved0000000000b", bundle: bundle("An Unprovable Game"), reason: "created", create: mine });
    // While the first game is being verified, its creator publishes a revision: version 2 is a different game.
    const racing = {
      ...deps,
      pipeline: {
        ...deps.pipeline,
        reverify: async (b: GameBundle) => {
          const a = await deps.storage.getGame("moved0000000000a");
          if (a!.version === 1) await publishVersion(deps, { gameId: "moved0000000000a", bundle: bundle("A Mended Game"), reason: "revised", expectedVersion: 1 });
          return /unprovable/i.test(b.spec.meta.title) ? { ok: false, notes: ["x"], codes: ["inject.quest_stage"] } : deps.pipeline.reverify!(b, {});
        },
      },
    };
    const rows = await republishGames(racing, ["moved0000000000a", "moved0000000000b"], { apply: false, mark: true });
    expect(rows.map((r) => [r.outcome, r.version])).toEqual([["not_proved", 1], ["not_proved", 1]]);
    const a = (await deps.storage.getGame("moved0000000000a"))!;
    expect(a.version).toBe(2);
    expect(a.check).toBeUndefined();
    // The game that did not move is marked as before.
    expect((await deps.storage.getGame("moved0000000000b"))!.check).toMatchObject({ version: 1, verdict: "fails" });
  });

  it("with mark, a check records its verdict on each game for the creator only, and a new version drops it", async () => {
    const { deps, handler } = makeTestServer();
    const { hashToken } = await import("./util");
    const mine = { jobId: "j", editTokenHash: hashToken("creator-token") };
    await publishVersion(deps, { gameId: "mark00000000000a", bundle: bundle("An Unprovable Game"), reason: "created", create: mine });
    await publishVersion(deps, { gameId: "mark00000000000b", bundle: bundle(), reason: "created", create: mine });
    const failing = { ...deps, pipeline: { ...deps.pipeline, reverify: async (b: GameBundle) => (/unprovable/i.test(b.spec.meta.title) ? { ok: false, notes: ["x"], codes: ["inject.quest_stage"] } : deps.pipeline.reverify!(b, {})) } };
    // Without mark nothing is written.
    await republishGames(failing, "all", { apply: false });
    expect((await deps.storage.getGame("mark00000000000a"))!.check).toBeUndefined();
    await republishGames(failing, "all", { apply: false, mark: true });
    expect((await deps.storage.getGame("mark00000000000a"))!.check).toMatchObject({ version: 1, verdict: "fails", codes: ["inject.quest_stage"] });
    expect((await deps.storage.getGame("mark00000000000b"))!.check).toMatchObject({ version: 1, verdict: "new_numbers" });
    // Its bundle and version are untouched.
    expect((await deps.storage.getGame("mark00000000000a"))!.version).toBe(1);
    // The creator sees it; nobody else does, and the gallery listing never carries it.
    const { req } = await import("./testing");
    const game = async (headers: Record<string, string> = {}) => ((await (await handler(req("GET", "/api/games/mark00000000000a", undefined, headers))).json()) as { game: { check?: unknown } }).game;
    expect((await game({ "x-edit-token": "creator-token" })).check).toMatchObject({ verdict: "fails" });
    expect((await game()).check).toBeUndefined();
    expect((await game({ "x-edit-token": "someone-else" })).check).toBeUndefined();
    const list = (await (await handler(req("GET", "/api/games"))).json()) as { games: { check?: unknown }[] };
    expect(list.games.every((g) => g.check === undefined)).toBe(true);
    // A new version starts unchecked.
    await publishVersion(deps, { gameId: "mark00000000000a", bundle: bundle("Mended"), reason: "revised" });
    expect((await deps.storage.getGame("mark00000000000a"))!.check).toBeUndefined();
    expect((await game({ "x-edit-token": "creator-token" })).check).toBeUndefined();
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

  it("brings a named game to the current simulation version only when asked, and never in a check of all", async () => {
    const { deps } = makeTestServer();
    await publishVersion(deps, { gameId: "live00000000000s", bundle: bundle(), reason: "created", create });
    const asked: unknown[] = [];
    const sim = { ...deps, pipeline: { ...deps.pipeline, reverify: async (x: GameBundle, _e: unknown, _p: unknown, o?: { sim?: "current" }) => {
      asked.push(o);
      const up = o?.sim === "current";
      return { ok: true, bundle: { ...x, spec: up ? { ...x.spec, meta: { ...x.spec.meta, sim: 2 } } : x.spec }, notes: [], ...(up ? { simChanged: ["Bosses now hurt you only when they attack."] } : {}) };
    } } };
    // Without the option the game stays at its own version.
    expect((await republishGames(sim, ["live00000000000s"], { apply: false }))[0]).toMatchObject({ outcome: "unchanged" });
    expect(asked).toEqual([undefined]);
    const row = (await republishGames(sim, ["live00000000000s"], { apply: true, sim: "current" }))[0]!;
    expect(row).toMatchObject({ outcome: "republished", simChanged: ["Bosses now hurt you only when they attack."] });
    expect(asked[1]).toEqual({ sim: "current" });
    expect((await stored(deps, "games/live00000000000s/v2/bundle.json")).spec.meta.sim).toBe(2);
    expect((await stored(deps, "games/live00000000000s/v1/bundle.json")).spec.meta.sim).toBeUndefined();
    await expect(republishGames(sim, "all", { apply: false, sim: "current" })).rejects.toThrow(/never with "all"/);
  });
});
