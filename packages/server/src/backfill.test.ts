import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { publishDrafts } from "./backfill";
import { makeTestServer } from "./testing";
import type { StoredGame } from "./storage/types";

const spec = Object.values(FIXTURES)[0]!;

async function seed(deps: ReturnType<typeof makeTestServer>["deps"], id: string, over: Partial<StoredGame> = {}, withBundle = true) {
  const draftKey = `games/${id}/draft/x/bundle.json`;
  if (withBundle) await deps.storage.putFile(draftKey, new TextEncoder().encode(JSON.stringify({ spec, assets: { base: "", slots: {}, assets: [] }, balance: {} })), { contentType: "application/json" });
  await deps.storage.putGame({
    id, title: "stale title", tagline: "", synopsis: "", view: "side", render: "2d", version: 0, specUrl: "old", assetsUrl: "old", thumbUrl: "thumb",
    published: false, createdAt: 5, editTokenHash: "h", jobId: "j", draftKey, draftAssetsKey: "", ...over,
  });
}

describe("publishDrafts", () => {
  it("lists old drafts on a dry run and changes nothing", async () => {
    const { deps } = makeTestServer();
    await seed(deps, "draft00000000001");
    await seed(deps, "draft00000000002", { mature: true, themes: ["violence"] });
    const rows = await publishDrafts(deps, { apply: false });
    expect(rows.map((r) => [r.id, r.outcome, r.mature])).toEqual([["draft00000000001", "would_publish", false], ["draft00000000002", "would_publish", true]]);
    expect(await deps.storage.listPublishedGames(10)).toEqual([]);
  });

  it("publishes drafts as version 1, keeps creator, picture and mature tag, skips what it cannot read and leaves published games alone", async () => {
    const { deps } = makeTestServer();
    await seed(deps, "draft00000000001");
    await seed(deps, "draft00000000002", { mature: true, themes: ["violence"] });
    await seed(deps, "draft00000000003", {}, false);
    await seed(deps, "live000000000001", { published: true, version: 3, publishedAt: 9 });
    const rows = await publishDrafts(deps, { apply: true });
    expect(rows.map((r) => [r.id, r.outcome])).toEqual([["draft00000000001", "published"], ["draft00000000002", "published"], ["draft00000000003", "skipped"]]);
    const a = (await deps.storage.getGame("draft00000000001"))!;
    expect(a).toMatchObject({ published: true, version: 1, title: spec.meta.title, editTokenHash: "h", thumbUrl: "thumb", createdAt: 5 });
    expect(a.history).toEqual([{ version: 1, at: expect.any(Number), reason: "backfill" }]);
    expect(await deps.storage.getGame("draft00000000002")).toMatchObject({ published: true, mature: true, themes: ["violence"] });
    expect((await deps.storage.getGame("draft00000000003"))!.published).toBe(false);
    expect((await deps.storage.getGame("live000000000001"))!.version).toBe(3);
    // Running it again finds nothing left but the unreadable one.
    expect((await publishDrafts(deps, { apply: true })).map((r) => r.outcome)).toEqual(["skipped"]);
  });

  it("publishes only the named games when asked", async () => {
    const { deps } = makeTestServer();
    await seed(deps, "draft00000000001");
    await seed(deps, "draft00000000002");
    const rows = await publishDrafts(deps, { apply: true, only: ["draft00000000002"] });
    expect(rows.map((r) => r.id)).toEqual(["draft00000000002"]);
    expect((await deps.storage.getGame("draft00000000001"))!.published).toBe(false);
  });
});
