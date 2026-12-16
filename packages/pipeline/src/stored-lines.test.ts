/** The republish check's list names what a repair changed, in the game's names (the lead's finding on the published open worlds). */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { changedPlaces, storedRepairLines } from "./stored-lines";

const city = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));

describe("what a stored game's repair changed", () => {
  it("the same game: no line, no changed part", () => {
    expect(storedRepairLines(city(), city())).toEqual([]);
    expect(changedPlaces(city(), city())).toBe(0);
  });

  it("a district whose waves were dropped: one sentence with the district's name", () => {
    const before = city();
    const r = before.regions.find((x) => x.layout === "top_open")!;
    r.waves = { count: 3, seconds: 45 };
    r.beats = [...r.beats, { ...r.beats[0]!, beat: "waves" }];
    const lines = storedRepairLines(before, city());
    expect(lines).toEqual([`Going indoors in ${r.name} no longer starts a wave fight: its buildings are quiet now.`]);
  });

  it("a companion who joins later, a group that lost a kind and has nobody left, a shut object, a locked way, the win", () => {
    const before = city();
    const after = city();
    const c = after.open!.life!.companions[0]!;
    const other = after.quests.find((q) => q.mission && q.id !== c.after)!;
    c.after = other.id;
    const f = after.factions!.find((x) => x.turf.length && x.members.length)!;
    const lost = [...f.members];
    f.members = [];
    const ob = after.objects.find((o) => !o.gate)!;
    ob.gate = { kind: "quest", ref: other.id, n: 1 };
    const conn = after.regions.flatMap((r) => r.connections).find((x) => !x.gate)!;
    conn.gate = { kind: "flag", ref: "some_flag", n: 1 };
    const finale = after.quests.find((q) => q.mission?.kind === "finale")!;
    before.win = { ...before.win, kind: "flag", ref: "old_flag" };
    after.win = { ...after.win, kind: "quest", ref: finale.id };
    const lines = storedRepairLines(before, after);
    const npc = after.npcs.find((n) => n.id === c.npc)!.name;
    expect(lines).toContain(`The game is now won by finishing "${finale.title}".`);
    expect(lines.some((l) => l.startsWith(`${npc} can now join you after "${other.title}"`))).toBe(true);
    expect(lines.filter((l) => l.includes(`no longer fight for ${f.name}`))).toHaveLength(lost.length);
    expect(lines.some((l) => l.startsWith(`${f.name} has no fighters left, and still holds `))).toBe(true);
    expect(lines).toContain(`${ob.name || ob.id} stays shut until you finish "${other.title}".`);
    expect(lines.some((l) => /^The way into .+ is locked now: the story opens it( in ".+")?\.$/.test(l))).toBe(true);
    expect(changedPlaces(before, after)).toBeGreaterThan(0);
    for (const l of lines) expect(l).not.toMatch(/_/);
  });
});
