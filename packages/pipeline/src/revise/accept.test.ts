import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, Issue, PlaytestResult, RevisionArea, VerifyReport } from "@gen/spec";
import type { RepairResult } from "../stages/repair";
import { acceptRevision, type AcceptInput } from "./accept";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const top = FIXTURES.top_lanternfox!;
const city = FIXTURES.open_saltmarrow!;

const play = (over: Partial<PlaytestResult> = {}): PlaytestResult => ({
  seed: 1, skill: "mid", outcome: "won", seconds: 300, deaths: 0, kills: 4, damageTaken: 10, questsDone: [], regionsVisited: [], bossFights: {}, ...over,
});
const report = (over: Partial<VerifyReport> = {}): VerifyReport => ({ ok: true, issues: [], playtests: [play()], balance: {}, checklist: [], ms: 1, ...over });
const ladder = (over: Partial<RepairResult["ladder"]> = {}): RepairResult["ladder"] => ({
  path: "first", fullRuns: 1, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: 3, ...over,
});
/** Every story mission and the finale won, as an open world's playtests report them. */
const openWon = (spec: GameSpec) => play({ questsDone: spec.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").map((q) => q.id) });
const input = (over: Partial<AcceptInput> & { areas?: RevisionArea[] } = {}): AcceptInput => ({
  before: top, written: top, after: top, report: report(), ladder: ladder(), areas: ["enemies"], ...over,
});
/** A name as it reads inside a sentence ("The Unread" -> "the Unread"). */
const bare = (n: string) => n.replace(/^the /i, "");
const error = (code: string, path: string, message: string): Issue => ({ code, severity: "error", path, message });
/** Plain words only: no issue codes or spec paths reach the creator. */
const plainWords = (s: string) => expect(s, s).not.toMatch(/[a-z]+\.[a-z_]+|\[\d+\]|_/);

describe("acceptRevision: never ship a worse game", () => {
  it("accepts a played, won revision that keeps everything", () => {
    expect(acceptRevision(input())).toEqual({ ok: true });
    expect(acceptRevision(input({ before: city, written: city, after: city, report: report({ playtests: [openWon(city)] }) }))).toEqual({ ok: true });
  });

  it("never accepts a game proved only by static checks", () => {
    for (const r of [input({ ladder: ladder({ path: "unplayed" }), report: report({ playtests: [] }) }), input({ report: report({ playtests: [] }) }), input({ ladder: ladder({ path: "failed" }) })]) {
      const a = acceptRevision(r);
      expect(a.ok).toBe(false);
      if (!a.ok) {
        expect(a.reason).toMatch(/Your game is unchanged\.$/);
        expect(a.suggestions.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("says in plain words why the bot could not finish, with something to ask instead", () => {
    const boss = top.bosses[0]!;
    const lost = acceptRevision(input({ report: report({ ok: false, playtests: [play({ outcome: "lost", bossFights: { [boss.id]: { won: false, seconds: 90, hpLostPct: 100, attempts: 3 } } })], issues: [error("playtest.lost", "bosses[0]", `lost to ${boss.id}`)] }) }));
    expect(lost.ok).toBe(false);
    if (!lost.ok) {
      expect(lost.reason).toContain("could not be finished by our playtest");
      expect(lost.reason).toContain(bare(boss.name));
      expect(lost.suggestions[0]).toMatch(/^Ask to make .* easier\.$/);
      plainWords(lost.reason);
    }
    const region = top.regions[1]!;
    const stuck = acceptRevision(input({ report: report({ ok: false, playtests: [play({ outcome: "softlock" })], issues: [error("playtest.unreachable", "regions[1].beats[2]", "the exit cannot be reached")] }) }));
    expect(stuck.ok).toBe(false);
    if (!stuck.ok) {
      expect(stuck.reason).toContain(`the way to`);
      expect(stuck.reason).toContain(bare(region.name));
      plainWords(stuck.reason);
    }
  });

  it("refuses a revision the ladder rescued by cutting the game to its bones", () => {
    expect(acceptRevision(input({ ladder: ladder({ path: "last_resort", steps: ["softer", "spine"] }) })).ok).toBe(false);
    expect(acceptRevision(input({ ladder: ladder({ path: "simplified", steps: ["single"] }) })).ok).toBe(false);
    const won = report({ playtests: [openWon(city)] });
    for (const steps of [["sure"], ["seed", "home"]]) expect(acceptRevision(input({ before: city, written: city, after: city, report: won, ladder: ladder({ path: "simplified", steps }) })).ok).toBe(false);
    // Smaller repairs are fine: another world seed, a softer boss.
    expect(acceptRevision(input({ ladder: ladder({ path: "simplified", steps: ["softer"] }) })).ok).toBe(true);
  });

  it("refuses an open world whose missions are not all proved", () => {
    const story = city.quests.filter((q) => q.mission?.kind === "story");
    const partial = play({ questsDone: story.slice(1).map((q) => q.id) });
    const a = acceptRevision(input({ before: city, written: city, after: city, report: report({ playtests: [partial] }) }));
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.reason).toContain(`"${story[0]!.title}"`);
  });

  it("refuses to lose what the request did not ask to remove", () => {
    const gone = top.regions[1]!;
    const without = { ...clone(top), regions: top.regions.filter((r) => r.id !== gone.id) };
    // The repair cut it: the rewrite kept it.
    const cut = acceptRevision(input({ written: top, after: without }));
    expect(cut.ok).toBe(false);
    if (!cut.ok) {
      expect(cut.reason).toContain(bare(gone.name));
      expect(cut.reason).toContain("which you did not ask to remove");
      expect(cut.suggestions).toContain("Ask to change a place rather than remove it.");
    }
    // The rewrite removed it, but the request was about text: still a loss.
    expect(acceptRevision(input({ written: without, after: without, areas: ["text"] })).ok).toBe(false);
    // The rewrite removed it and the request was about places: what the creator asked for.
    expect(acceptRevision(input({ written: without, after: without, areas: ["places"] })).ok).toBe(true);

    const boss = top.bosses[0]!;
    const noBoss = { ...clone(top), bosses: [] as GameSpec["bosses"] };
    const b = acceptRevision(input({ after: noBoss, areas: ["text"] }));
    expect(b.ok).toBe(false);
    if (!b.ok) {
      expect(b.reason).toContain(bare(boss.name));
      expect(b.suggestions).toContain("Ask to change the boss without removing its room.");
    }
    const main = top.quests.find((q) => q.main)!;
    const noQuest = { ...clone(top), quests: top.quests.filter((q) => q.id !== main.id) };
    const q = acceptRevision(input({ after: noQuest }));
    expect(q.ok).toBe(false);
    if (!q.ok) expect(q.reason).toContain(`"${main.title}"`);

    const story = city.quests.find((x) => x.mission?.kind === "story")!;
    const cityLess = { ...clone(city), quests: city.quests.filter((x) => x.id !== story.id) };
    const m = acceptRevision(input({ before: city, written: city, after: cityLess, report: report({ playtests: [openWon(cityLess)] }) }));
    expect(m.ok).toBe(false);
    if (!m.ok) expect(m.reason).toContain(`the mission "${story.title}"`);
  });

  it("refuses to break a promise of the brief the rewrite did not drop", () => {
    const promise = { id: "c_many", text: "Lots of enemies to fight.", check: "min_enemies" as const, ref: "", n: top.enemies.length };
    const before = { ...clone(top), brief: { ...top.brief, checklist: [...top.brief.checklist, promise] } };
    const fewer = { ...clone(before), enemies: before.enemies.slice(1) };
    const a = acceptRevision(input({ before, written: before, after: fewer }));
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.reason).toContain("Lots of enemies to fight");
    // The rewrite asked for fewer enemies: fine.
    expect(acceptRevision(input({ before, written: fewer, after: fewer })).ok).toBe(true);
  });

  it("offers one to three suggestions, one change at a time when the request touched several things", () => {
    const a = acceptRevision(input({ ladder: ladder({ path: "unplayed" }), areas: ["enemies", "places", "text"] }));
    expect(a.ok).toBe(false);
    if (!a.ok) {
      expect(a.suggestions.length).toBeGreaterThanOrEqual(1);
      expect(a.suggestions.length).toBeLessThanOrEqual(3);
      expect(a.suggestions).toContain("Ask for one change at a time.");
    }
  });
});
