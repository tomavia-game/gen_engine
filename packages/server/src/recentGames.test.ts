import { describe, expect, it } from "vitest";
import type { GameFingerprint, Job } from "@gen/spec";
import { selectPipeline } from "./pipeline";
import { RECENT_GAMES_TTL_MS, readRecentGames } from "./recentGames";
import { makeTestServer, pollJob, req } from "./testing";

const of = selectPipeline("real").fingerprint!;

describe("the games published last, as the concept stage reads them", () => {
  it("gives the fingerprint of each published game, leaves variants out and reads them once a minute", async () => {
    const { handler, deps } = makeTestServer({ SHOTS_WAIT_MS: "0" });
    const { job } = (await (await handler(req("POST", "/api/jobs", { prompt: "a knight climbs a frozen mountain" }))).json()) as { job: Job };
    await handler(req("POST", `/api/jobs/${job.id}/start`, {}));
    const done = await pollJob(handler, job.id, (j) => j.status === "done" || j.status === "failed");
    const game = (await deps.storage.getGame(done.gameId!))!;
    await deps.storage.putGame({ ...game, id: "copy", variant: { set: "s", key: "A", label: "", tag: "", name: "", question: "" } });
    const got: GameFingerprint[] = await readRecentGames(deps.storage, of, { now: () => 0 });
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ shape: "journey", signature: "" });
    deps.storage.listPublishedGames = async () => { throw Object.assign(new Error("arn:secret"), { name: "Denied" }); };
    expect(await readRecentGames(deps.storage, of, { now: () => 1 })).toEqual(got);
    const lines: string[] = [];
    expect(await readRecentGames(deps.storage, of, { now: () => RECENT_GAMES_TTL_MS + 1, log: (l) => lines.push(l) })).toEqual([]);
    expect(lines.join("")).toContain("Denied");
    expect(lines.join("")).not.toContain("arn:");
  });
});
