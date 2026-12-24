import { describe, expect, it } from "vitest";
import type { GameBundle, GameRecord, VariantSetView } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildSet } from "@gen/pipeline/variants/build";
import { builtPath, loadSet, variantGameId, type BuiltVariant } from "@gen/pipeline/variants/set";
import { memoryFiles, passingVerify } from "@gen/pipeline/variants/testing";
import { publishDrafts } from "../backfill";
import { versionKeys } from "../keys";
import { loadReferenceCards } from "../references";
import { republishGames } from "../republish";
import { EMPTY_MANIFEST } from "../storage/types";
import { makeTestServer, req } from "../testing";
import { publishVariants, unpublishVariants } from "./publish";

const LEVELS = {
  name: "Fox levels", tag: "Level", question: "Which difficulty feels right?", base: { fixture: "top_lanternfox" },
  variants: [
    { key: "A", label: "Relaxed", note: "Gentle fights.", patch: { meta: { difficulty: "relaxed" } } },
    { key: "B", label: "Balanced" },
    { key: "C", label: "Tough", patch: { meta: { difficulty: "tough" } } },
  ],
};
const CITY = {
  name: "City cameras", tag: "Cam", question: "Which camera suits the city?", base: { fixture: "open_saltmarrow" }, title: "Saltmarrow",
  variants: [{ key: "A", label: "From above", patch: { meta: { camera: "overhead" } } }, { key: "B", label: "First person", patch: { meta: { camera: "first" } } }],
};

const FOX = FIXTURES.top_lanternfox!.meta.title;
const ID = { A: variantGameId("fox-levels", "A"), B: variantGameId("fox-levels", "B"), C: variantGameId("fox-levels", "C") };

async function repo(sets: Record<string, unknown> = { "fox-levels": LEVELS }) {
  const files = memoryFiles(Object.fromEntries(Object.entries(sets).map(([id, set]) => [`variants/${id}/set.json`, JSON.stringify(set)])));
  for (const id of Object.keys(sets)) await buildSet(loadSet(id, files.read), { ...files, manifest: EMPTY_MANIFEST, env: {}, verify: passingVerify });
  return files;
}

const sets = (files: ReturnType<typeof memoryFiles>, ...ids: string[]) => ids.map((id) => loadSet(id, files.read));
const outcomes = (rows: { key: string; outcome: string }[]) => Object.fromEntries(rows.map((r) => [r.key, r.outcome]));

describe("publishing a variant set", () => {
  it("a dry run writes nothing and says what would happen", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    const rows = await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: false });
    expect(rows.map((r) => [r.key, r.outcome, r.id, r.title, r.note])).toEqual([
      ["A", "would_publish", ID.A, `${FOX} · Level A · Relaxed`, "new game, version 1"],
      ["B", "would_publish", ID.B, `${FOX} · Level B · Balanced`, "new game, version 1"],
      ["C", "would_publish", ID.C, `${FOX} · Level C · Tough`, "new game, version 1"],
    ]);
    expect(await deps.storage.listPublishedGames(10)).toEqual([]);
    expect(await deps.storage.getGame(ID.A)).toBeNull();
  });

  it("makes each variant its own gallery game with the mark, the title, a picture and the library as its art base", async () => {
    const { deps, handler } = makeTestServer();
    const files = await repo();
    const rows = await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    expect(outcomes(rows)).toEqual({ A: "published", B: "published", C: "published" });
    const game = (await deps.storage.getGame(ID.A))!;
    expect(game).toMatchObject({
      id: ID.A, version: 1, published: true, difficulty: "relaxed", editTokenHash: "", jobId: "",
      variant: { set: "fox-levels", key: "A", label: "Relaxed", tag: "Level", name: "Fox levels", question: "Which difficulty feels right?", note: "Gentle fights." },
    });
    expect(game.title).toMatch(/ · Level A · Relaxed$/);
    expect(game.history).toEqual([{ version: 1, at: expect.any(Number), reason: "variant" }]);
    const bundle = JSON.parse(new TextDecoder().decode((await deps.storage.getFile(versionKeys(ID.A, 1).bundle))!)) as GameBundle;
    expect(bundle.assets.base).toBe(deps.storage.libraryBase());
    expect(bundle.spec.meta.title).not.toContain("Level A");
    expect(bundle.balance).toEqual({ "test.proved": 1 });
    const thumb = await handler(req("GET", new URL(game.thumbUrl).pathname));
    expect(thumb.headers.get("content-type")).toBe("image/svg+xml");
    const svg = await thumb.text();
    expect(svg).toContain(">A</text>");
    expect(svg).toContain(`>${FOX}</text>`);
    expect(svg).toContain(">Relaxed</text>");

    const list = (await (await handler(req("GET", "/api/games"))).json()) as { games: GameRecord[] };
    expect(list.games.map((g) => g.variant?.key).sort()).toEqual(["A", "B", "C"]);
    const body = (await (await handler(req("GET", "/api/variants"))).json()) as { sets: VariantSetView[] };
    expect(body.sets).toHaveLength(1);
    expect(body.sets[0]).toMatchObject({ set: "fox-levels", name: "Fox levels", tag: "Level", question: "Which difficulty feels right?" });
    expect(body.sets[0]!.games.map((g) => [g.variant!.key, g.id])).toEqual([["A", ID.A], ["B", ID.B], ["C", ID.C]]);
    expect(JSON.stringify(body)).not.toContain("editTokenHash");
  });

  it("publishing again changes nothing; a rebuilt variant becomes the next version of the same game", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    const again = await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    expect(outcomes(again)).toEqual({ A: "unchanged", B: "unchanged", C: "unchanged" });
    expect((await deps.storage.listPublishedGames(10)).map((g) => g.version)).toEqual([1, 1, 1]);

    const built = JSON.parse(files.files.get(builtPath("fox-levels", "B"))!) as BuiltVariant;
    files.write(builtPath("fox-levels", "B"), JSON.stringify({ ...built, balance: { ...built.balance, "boss.hp": 0.8 } }));
    expect(outcomes(await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: false }))).toEqual({ A: "unchanged", B: "would_publish", C: "unchanged" });
    const third = await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    expect(third.map((r) => [r.key, r.outcome, r.version])).toEqual([["A", "unchanged", 1], ["B", "published", 2], ["C", "unchanged", 1]]);
    const b = (await deps.storage.getGame(ID.B))!;
    expect(b.history!.map((h) => h.reason)).toEqual(["variant", "variant"]);
    expect((await deps.storage.listPublishedGames(10))).toHaveLength(3);
  });

  it("a new label or question is written to the record without a new version", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    const before = (await deps.storage.getGame(ID.C))!;
    files.write("variants/fox-levels/set.json", JSON.stringify({ ...LEVELS, variants: [LEVELS.variants[0], LEVELS.variants[1], { ...LEVELS.variants[2], label: "Brutal" }] }));
    expect(outcomes(await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: false }))).toEqual({ A: "unchanged", B: "unchanged", C: "would_relabel" });
    expect(outcomes(await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true }))).toEqual({ A: "unchanged", B: "unchanged", C: "relabelled" });
    const after = (await deps.storage.getGame(ID.C))!;
    expect(after).toMatchObject({ version: 1, variant: { label: "Brutal" } });
    expect(after.title).toMatch(/ · Level C · Brutal$/);
    expect(after.thumbUrl).not.toBe(before.thumbUrl);
  });

  it("refuses a variant that was not built or whose set changed after the build, and publishes the rest", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    files.remove(builtPath("fox-levels", "A"));
    files.write("variants/fox-levels/built/report.json", JSON.stringify({ v: 1, set: "fox-levels", rows: [{ key: "A", label: "Relaxed", gameId: ID.A, outcome: "not_proved", seconds: 3, codes: ["playtest.softlock"], notes: ["the bot did not win"] }] }));
    files.write("variants/fox-levels/set.json", JSON.stringify({ ...LEVELS, variants: [LEVELS.variants[0], LEVELS.variants[1], { ...LEVELS.variants[2], patch: { meta: { difficulty: "relaxed" } } }] }));
    const rows = await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    expect(outcomes(rows)).toEqual({ A: "not_built", B: "published", C: "stale" });
    expect(rows[0]!.note).toBe("the build did not prove it [playtest.softlock]: the bot did not win");
    expect(rows[2]!.note).toMatch(/build it again/);
    expect((await deps.storage.listPublishedGames(10)).map((g) => g.id)).toEqual([ID.B]);
  });

  it("a mature base keeps its tag and themes", async () => {
    const { deps } = makeTestServer();
    const files = await repo({ "city-cams": CITY });
    await publishVariants(deps, sets(files, "city-cams"), files.read, { apply: true });
    const game = (await deps.storage.getGame(variantGameId("city-cams", "B")))!;
    expect(game).toMatchObject({ mature: true, open: true, title: "Saltmarrow · Cam B · First person" });
    expect(game.themes).toEqual(expect.arrayContaining(["guns", "crime"]));
  });
});

describe("a variant game stays out of what later games learn from", () => {
  it("gets no reference card at publish and none from the back-fill", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    expect(await deps.storage.listReferences()).toEqual([]);
    let stats: { published: number; written: number; missing: number } | undefined;
    const cards = await loadReferenceCards(deps, {}, { stats: (s) => void (stats = s) });
    expect(cards).toEqual([]);
    expect(stats).toMatchObject({ published: 0, written: 0, missing: 0 });
    expect(await deps.storage.listReferences()).toEqual([]);
  });

  it("a card left under a variant's id is never handed to a job", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    const card = await deps.pipeline.buildReference!(JSON.parse(new TextDecoder().decode((await deps.storage.getFile(versionKeys(ID.A, 1).bundle))!)) as GameBundle, {});
    await deps.storage.putReference({ ...card, gameId: ID.A, version: 1 });
    expect(await loadReferenceCards(deps, {})).toEqual([]);
  });

  it("cannot be revised and its controls cannot be saved: no token matches", async () => {
    const { deps, handler } = makeTestServer();
    const files = await repo();
    await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    for (const token of ["", "anything", "0".repeat(64)]) {
      const revise = await handler(req("POST", `/api/games/${ID.A}/revise`, { prompt: "make it harder", editToken: token }));
      expect([401, 403]).toContain(revise.status);
      const controls = await handler(req("POST", `/api/games/${ID.A}/controls`, { controls: {} }, token ? { "x-edit-token": token } : {}));
      expect([401, 403]).toContain(controls.status);
    }
    expect((await deps.storage.getGame(ID.A))!.version).toBe(1);
  });

  it("is left out of the check of every published game, and can still be checked by name", async () => {
    const { deps } = makeTestServer();
    const files = await repo();
    await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    let left = 0;
    expect(await republishGames(deps, "all", { apply: false, leftOut: (n) => void (left = n) })).toEqual([]);
    expect(left).toBe(3);
    const named = await republishGames(deps, [ID.A], { apply: false });
    expect(named.map((r) => r.id)).toEqual([ID.A]);
  });
});

describe("taking a set down", () => {
  it("removes it from the gallery and the variants list, keeps record and files, and publishing brings the same version back", async () => {
    const { deps, handler } = makeTestServer();
    const files = await repo({ "fox-levels": LEVELS, "city-cams": CITY });
    await publishVariants(deps, sets(files, "fox-levels", "city-cams"), files.read, { apply: true });
    expect(await deps.storage.listPublishedGames(10)).toHaveLength(5);

    const dry = await unpublishVariants(deps, ["fox-levels"], { apply: false });
    expect(dry.map((r) => [r.key, r.outcome])).toEqual([["A", "would_unpublish"], ["B", "would_unpublish"], ["C", "would_unpublish"]]);
    expect(await deps.storage.listPublishedGames(10)).toHaveLength(5);

    const down = await unpublishVariants(deps, ["fox-levels", "no-such-set"], { apply: true });
    expect(down.map((r) => [r.id, r.outcome])).toEqual([[ID.A, "unpublished"], [ID.B, "unpublished"], [ID.C, "unpublished"]]);
    expect((await deps.storage.listPublishedGames(10)).map((g) => g.variant!.set)).toEqual(["city-cams", "city-cams"]);
    const body = (await (await handler(req("GET", "/api/variants"))).json()) as { sets: VariantSetView[] };
    expect(body.sets.map((s) => s.set)).toEqual(["city-cams"]);
    expect(await deps.storage.getGame(ID.A)).toMatchObject({ published: false, version: 1 });
    expect(await deps.storage.getFile(versionKeys(ID.A, 1).bundle)).not.toBeNull();

    expect(await publishDrafts(deps, { apply: true })).toEqual([]);
    expect(await publishDrafts(deps, { apply: true, only: [ID.A] })).toEqual([]);
    expect((await deps.storage.getGame(ID.A))!.published).toBe(false);

    const back = await publishVariants(deps, sets(files, "fox-levels"), files.read, { apply: true });
    expect(back.map((r) => [r.key, r.outcome, r.version])).toEqual([["A", "published", 1], ["B", "published", 1], ["C", "published", 1]]);
    expect(await deps.storage.listPublishedGames(10)).toHaveLength(5);
    expect(await deps.storage.getGame(ID.A)).toMatchObject({ published: true, version: 1, history: [{ version: 1, reason: "variant" }] });
  });
});
