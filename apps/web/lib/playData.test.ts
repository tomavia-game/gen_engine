import { describe, expect, it } from "vitest";
import type { GameTraces, SessionTrace, TelemetryEvent } from "@gen/spec";
import { areaMaps, clock, eventLine, inputsUsed, namer, namesFromSpec, sessionRow, span } from "./playData";

const name = namer({ fen_letters: "Return Fen's Letters", marsh_road: "Marsh Road", bog_wisp: "Bog Wisp" });

function trace(ev: TelemetryEvent[], more: Partial<SessionTrace> = {}): SessionTrace {
  return {
    id: "0123456789ab", day: "2026-12-23", gv: 1, dev: "desktop", inp: ["keyboard"], r: ["2d"], played: 200, wall: 240, hidden: 0, idle: 0, menu: 0,
    seqs: "0-2", missing: 0, lost: 0, began: true, end: "quit", acts: {}, rebound: [], b: [{ q: 0, ev }], path: [], cut: 0, ...more,
  };
}

describe("play data words", () => {
  it("names things from a spec and falls back to the id", () => {
    const names = namesFromSpec({ meta: { title: "x" }, quests: [{ id: "fen_letters", title: "Return Fen's Letters" }], enemies: [{ id: "bog_wisp", name: "Bog Wisp" }] });
    expect(names).toEqual({ fen_letters: "Return Fen's Letters", bog_wisp: "Bog Wisp" });
    expect(namer(names)("old_mill")).toBe("old mill");
  });

  it("writes times a person can read", () => {
    expect(clock(125)).toBe("2:05");
    expect(span(45)).toBe("45 s");
    expect(span(150)).toBe("2 min 30 s");
  });

  it("says where a stall was, what the player did and where the guide pointed", () => {
    const line = eventLine({ e: "stuck", t: 100, a: "marsh_road", x: 12, y: 30, gx: 40, gy: 8, how: "pushing", dt: 95, q: "fen_letters", i: 1, k: "talk", p: ["right", "jump"], mv: 90 }, name);
    expect(line).toBe("No progress for 1 min 35 s in Marsh Road at 12, 30: pushing against something; the guide pointed at 40, 8; pressing right, jump during Return Fen's Letters, step 2");
  });

  it("says what knocked a player down and how a play ended", () => {
    expect(eventLine({ e: "fall", t: 5, a: "marsh_road", x: 3, y: 4, by: "bog_wisp" }, name)).toBe("Knocked down by Bog Wisp in Marsh Road at 3, 4");
    expect(eventLine({ e: "quit", t: 9, a: "marsh_road", x: 3, y: 4, played: 200, how: "closed" }, name)).toBe("Closed the page after 3 min 20 s of play in Marsh Road at 3, 4");
  });

  it("summarises a play in one row with its events in order", () => {
    const row = sessionRow(trace([{ e: "begin", t: 0 }, { e: "stage", t: 1, q: "fen_letters", i: 1, k: "talk", n: 1 }, { e: "quit", t: 200, played: 200 }], { missing: 2, idle: 40 }), name);
    expect(row.ending).toBe("Left");
    expect(row.last).toBe("Return Fen's Letters, step 2");
    expect(row.played).toBe("3 min 20 s played, 40 s idle");
    expect(row.quality).toBe("2 reports never arrived");
    expect(row.events.map((e) => e.t)).toEqual(["0:00", "0:01", "3:20"]);
    expect(sessionRow(trace([], { began: false, end: "open" }), name).ending).toBe("Never began play");
  });

  it("puts stalls, falls and exits on a map per area and leaves probes out", () => {
    const stuck: TelemetryEvent = { e: "stuck", t: 100, a: "marsh_road", x: 12, y: 30, gx: 40, gy: 8, how: "idle", dt: 95 };
    const traces: GameTraces = {
      v: 1, game: "abcdefgh12345678", generatedAt: "2026-12-23T00:00:00.000Z", epoch: 1, version: 1, kind: "top", difficulty: "standard", rotated: 0, notes: [],
      sessions: [
        trace([stuck, { e: "fall", t: 120, a: "marsh_road", x: 14, y: 31, by: "bog_wisp" }], { path: [{ a: "marsh_road", p: [0, 1, 1, 5, 6, 6] }] }),
        trace([stuck], { probe: true, id: "ba9876543210" }),
      ],
    };
    const maps = areaMaps(traces, null, name);
    expect(maps).toHaveLength(1);
    expect(maps[0]!.marks.map((m) => m.kind)).toEqual(["stall", "down"]);
    expect(maps[0]!.guides).toEqual([{ x: 40, y: 8 }]);
    expect(maps[0]!.paths).toEqual(["1,1 6,6"]);
    expect(maps[0]!.w).toBeGreaterThanOrEqual(42);
  });

  it("counts the plays that used each input at any time, people only", () => {
    const sessions = [trace([], { inp: ["keyboard", "touch"] }), trace([], { inp: ["keyboard", "gamepad", "gamepad"] }), trace([], { inp: ["touch"], auto: true })];
    expect(inputsUsed({ sessions } as GameTraces)).toEqual({ keyboard: 2, touch: 1, gamepad: 1 });
  });
});
