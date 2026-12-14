/**
 * The aggregator on real play: a reference game played by the playtest bot through the real
 * recorder (record/botSession.ts), folded, summarised and exported.
 */
import { describe, expect, it } from "vitest";
import { GameSummary } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { recordBotSession } from "../record/botSession";
import { buildWorld } from "@gen/worldgen";
import { newGameAcc } from "./acc";
import { baselineFromAcc } from "./baseline";
import { PositionGrid } from "../record/grid";
import { allowedGridShape, closedSetFromSpec, sanitizeBatch } from "./closed";
import { memoryFs, runExport, utcDay } from "./export";
import { summarizeGame } from "./summary";
import { foldThrough, synthNewSender } from "./testing";

const NOW = Date.UTC(2026, 11, 14, 12);
const spec = FIXTURES.top_lanternfox!;
const sessions = ([["mid", 1], ["low", 2], ["high", 3]] as const).map(([skill, seed]) =>
  recordBotSession(spec, { skill, seed, header: { g: "lanternfox01", gv: 2, s: `botsessionseed${seed}xx` } }));

const WORLD = buildWorld(spec, spec.meta.seed);
const CLOSED = closedSetFromSpec(
  spec, Object.keys(WORLD.areas), Object.fromEntries(Object.entries(WORLD.areas).map(([id, a]) => [id, { w: a.w, h: a.h }])),
);

describe("bot sessions through the recorder", () => {
  it("fold into a summary that matches what the bots did", () => {
    const acc = newGameAcc("lanternfox01");
    for (const s of sessions) foldThrough(acc, s.batches, CLOSED);
    const v = acc.versions["2"]!;
    expect(v.ses).toBe(3);
    expect(v.began).toBe(3);
    expect(v.won).toBe(sessions.filter((s) => s.run.result.outcome === "won").length);
    const sum = summarizeGame(acc, NOW);
    expect(GameSummary.safeParse(sum).success).toBe(true);
    const questIds = new Set(spec.quests.map((q) => q.id));
    for (const st of sum.stages) {
      expect(questIds.has(st.quest)).toBe(true);
      expect(st.finished).toBeLessThanOrEqual(st.reached);
      expect(st.reached).toBeLessThanOrEqual(3);
    }
    expect(sum.stages[0]!.reached).toBe(3);
    expect(sum.fared.sessions).toBe(3);
    expect(sum.fared.minutes).toBeGreaterThan(0);
    // A bot session ends with the game over or with the page hidden (a quit not taken back).
    expect(v.quits - v.resumes + v.won + v.lost).toBe(3);

    const base = baselineFromAcc(acc)!;
    const keys = Object.keys(base.stages);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(questIds.has(k.slice(0, k.lastIndexOf(":")))).toBe(true);
  });

  it("export into a game file", async () => {
    const batches = sessions.flatMap((s) => s.batches);
    const rows = batches.map((batch, i) => {
      const at = NOW - 3_600_000 + i * 1000;
      return { day: utcDay(at), key: `${at}#${i}`, receivedAt: at, batch, newSender: synthNewSender(batch) };
    });
    const fs = memoryFs();
    const r = await runExport({ source: async (day, after, limit) => rows.filter((x) => x.day === day && (after === null || x.key > after)).slice(0, limit), dir: "/t", now: NOW, fs, closed: async () => CLOSED });
    expect(r.games).toEqual(["lanternfox01"]);
    expect(r.read).toBe(batches.length);
    expect(fs.files.has("/t/games/lanternfox01.json")).toBe(true);
  });

  it("the recorder's grid shape is the closed set's one allowed shape, for every fixture game's areas", () => {
    for (const [name, f] of Object.entries(FIXTURES)) {
      const world = buildWorld(f, f.meta.seed);
      const sizes = Object.fromEntries(Object.entries(world.areas).map(([id, a]) => [id, { w: a.w, h: a.h }]));
      const closed = closedSetFromSpec(f, Object.keys(world.areas), sizes);
      const grid = new PositionGrid(world);
      for (const id of Object.keys(world.areas)) {
        const z = closed.areaSizes[id]!;
        expect(grid.shape(id), `${name} ${id}`).toEqual(allowedGridShape(z.w, z.h));
      }
    }
    // And every grid the recorder sent in the bot sessions passes the check unchanged.
    let grids = 0;
    for (const s of sessions) {
      for (const b of s.batches) {
        const out = sanitizeBatch(b, CLOSED).batch;
        expect(out.grid ?? []).toEqual(b.grid ?? []);
        grids += b.grid?.length ?? 0;
      }
    }
    expect(grids).toBeGreaterThan(0);
  });
});
