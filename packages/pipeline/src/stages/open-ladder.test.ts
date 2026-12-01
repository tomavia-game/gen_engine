import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec, type VerifyReport } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { openLadderSteps, openTrimFix } from "./open-ladder";
import { holdOpenWorldPlaytests, OPEN_WORLD_PLAYTESTS_GATE } from "./open-verify";
import { refreshText } from "../text/stale";

const errors = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail");
const chain = (s: GameSpec) => s.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale")).map((q) => q.id);

describe("open-world simplification ladder", () => {
  for (const [name, spec] of Object.entries(OPEN_FIXTURES)) {
    it(`${name}: every step keeps every district, the home, the story chain and the finale, and a valid game`, () => {
      let s = spec;
      for (const step of openLadderSteps()) {
        s = step.fix.apply(s).spec;
        expect(() => parseSpec(s)).not.toThrow();
        expect(errors(s), step.fix.name).toEqual([]);
      }
      expect(s.regions.map((r) => r.id)).toEqual(spec.regions.map((r) => r.id));
      expect(s.open?.home).toBe(spec.open?.home);
      expect(chain(s)).toEqual(chain(spec));
      expect(s.win).toEqual(spec.win);
      // The chain still runs in order.
      for (const q of s.quests) for (const g of q.mission?.requires ?? []) if (g.kind === "quest") expect(s.quests.some((x) => x.id === g.ref), `${q.id} requires ${g.ref}`).toBe(true);
      expect(s.quests.flatMap((q) => q.stages).some((st) => st.timer)).toBe(false);
      // Text that named a cut mission is rewritten, and nothing is restructured.
      expect(refreshText(structuredClone(s), spec).left).toEqual([]);
    });
  }

  it("trim cuts side missions and activities first", () => {
    const s = openTrimFix.apply(OPEN_FIXTURES.open_saltmarrow!).spec;
    expect(s.quests.every((q) => q.mission?.kind === "story" || q.mission?.kind === "finale")).toBe(true);
  });
});

describe("open worlds before the open-world bots", () => {
  it("hold the regional bot's findings as warnings, noted as not yet proven", () => {
    const report: VerifyReport = {
      ok: false, playtests: [{ seed: 1, skill: "mid", outcome: "softlock", seconds: 5 } as VerifyReport["playtests"][number]], balance: { x: 1 }, checklist: [], ms: 0,
      issues: [
        { code: "playtest.softlock", severity: "error", path: "regions[0]", message: "No active main quest stage." },
        { code: "world.build_failed", severity: "error", path: "", message: "broken" },
      ],
    };
    const held = holdOpenWorldPlaytests(OPEN_FIXTURES.open_saltmarrow!, report);
    expect(held).toBe(!OPEN_WORLD_PLAYTESTS_GATE);
    if (!held) return;
    expect(report.playtests).toEqual([]);
    expect(report.issues[0]!.severity).toBe("warn");
    expect(report.issues[0]!.message).toMatch(/^Not yet proven by playtest/);
    // The world check still decides.
    expect(report.issues[1]!.severity).toBe("error");
  });
});
