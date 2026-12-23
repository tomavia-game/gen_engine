import { describe, expect, it } from "vitest";
import { parseBriefIndex, parseGameBrief, type GameTraces } from "@gen/spec";
import { memoryFs } from "../aggregate/export";
import { stableJson } from "../aggregate/util";
import { catalog, stalled, traces, winner } from "./testkit";
import { writeBriefs } from "./write";

const put = (fs: ReturnType<typeof memoryFs>, t: GameTraces) => fs.files.set(`t/traces/${t.game}.json`, stableJson(t));
const run = (fs: ReturnType<typeof memoryFs>) => writeBriefs({ fs, dir: "t", catalog: async (game, version) => catalog({ game, version }) });
const bad = (game: string, generatedAt = "2026-12-21") => traces([stalled(), stalled(), winner()], { game, generatedAt });

describe("writeBriefs", () => {
  it("writes a brief per game with a finding, the index and BRIEFS.md, and the same bytes again", async () => {
    const fs = memoryFs();
    put(fs, bad("gameaaaa0001"));
    put(fs, bad("gamebbbb0002", "2026-12-22"));
    put(fs, traces([winner()], { game: "gamecccc0003" }));
    fs.files.set("t/traces/broken.json", "{");
    const r = await run(fs);
    expect(r.wrote.sort()).toEqual(["t/BRIEFS.md", "t/briefs/gameaaaa0001.json", "t/briefs/gameaaaa0001.md", "t/briefs/gamebbbb0002.json", "t/briefs/gamebbbb0002.md", "t/briefs/index.json"]);
    expect(parseGameBrief(JSON.parse(fs.files.get("t/briefs/gameaaaa0001.json")!))).toEqual(r.briefs.get("gameaaaa0001")!.brief);
    expect(parseBriefIndex(JSON.parse(fs.files.get("t/briefs/index.json")!))).toEqual(r.index);
    expect(r.index.generatedAt).toBe("2026-12-22");
    const before = new Map(fs.files);
    await run(fs);
    expect(fs.files).toEqual(before);
  });

  it("lists the same trouble in two games as likely the engine, and leaves each brief alone", async () => {
    const fs = memoryFs();
    put(fs, bad("gameaaaa0001"));
    const alone = (await run(fs)).briefs.get("gameaaaa0001")!.markdown;
    put(fs, bad("gamebbbb0002"));
    const r = await run(fs);
    expect(r.index.across.find((a) => a.kind === "stall")).toMatchObject({ subject: "talk", games: ["gameaaaa0001", "gamebbbb0002"], hurt: 4, of: 6 });
    expect(fs.files.get("t/BRIEFS.md")).toContain("more likely the engine");
    expect(fs.files.get("t/briefs/gameaaaa0001.md")).toBe(alone);
  });

  it("removes the brief of a game whose findings went away", async () => {
    const fs = memoryFs();
    put(fs, bad("gameaaaa0001"));
    await run(fs);
    put(fs, traces([winner()], { game: "gameaaaa0001" }));
    const r = await run(fs);
    expect([...fs.files.keys()].sort()).toEqual(["t/BRIEFS.md", "t/briefs/index.json", "t/traces/gameaaaa0001.json"]);
    expect(r.index.games).toEqual([]);
  });
});
