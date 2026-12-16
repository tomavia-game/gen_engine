/**
 * playtest.open_race_short has a rung (#248): the stored frontier game's "Red Mesa Race" runs 19 tiles from the
 * Race Post to Bone Arch and the bot passes its five checkpoints in about three seconds. The ladder makes the
 * stage a drive, and the mission is then played to its end with nothing left to report.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { findRacesNotRaced } from "@gen/verify";
import { openPlaytests, shortRaceIssues } from "@gen/verify/dynamic/open/playtest";
import { raceWords } from "./consistency";
import { openStep, settleShortRaces } from "./open-ladder";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../smoke-results/flesh-c/a_frontier_valley_where_you_are_a_bounty_hunter.json", import.meta.url), "utf8")).spec);
const SEED = 9153;
const QUEST = "a2_red_mesa_race";
const raceRun = (spec: GameSpec) => openPlaytests(spec, (s) => buildWorld(spec, s), { seeds: [SEED] }).runs.filter((r) => r.quest === QUEST);

describe("a race over within seconds becomes a drive", () => {
  it("the playtest reports the stored game's race as short; the rung makes it a drive that is played to the end", () => {
    const spec = stored();
    const issues: Issue[] = shortRaceIssues(spec, raceRun(spec));
    expect(issues.map((i) => i.code)).toEqual(["playtest.open_race_short"]);
    const report = { ok: false, issues } as unknown as VerifyReport;

    const step = openStep(spec, report, new Map());
    expect(step.kind).toBe("simplify");
    expect(step.changes.join(" ")).toMatch(/a2_red_mesa_race stage 1: the race was over within seconds of its start; it is a drive to bone_arch/);
    const st = step.spec.quests.find((q) => q.id === QUEST)!.stages[0]!;
    expect(st.objective).toMatchObject({ type: "drive", to: "bone_arch" });
    expect(st.timer).toBeUndefined();
    expect(st.text).toBe("Drive to Bone Arch");
    // The words follow: no line of the mission still asks for a race.
    const worded = raceWords(step.spec).spec;
    expect(findRacesNotRaced(worded)).toEqual([]);

    const after = raceRun(worded);
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((r) => r.outcome === "done")).toBe(true);
    expect(shortRaceIssues(worded, after)).toEqual([]);
    expect(after.flatMap((r) => r.unplayed ?? [])).toEqual([]);
  }, 600_000);

  it("a race whose finish is not on the open map is dropped like a stage never played", () => {
    const spec = stored();
    const qi = spec.quests.findIndex((q) => q.id === QUEST);
    spec.quests[qi]!.stages[0]!.objective.to = "powder_room"; // inside the mine
    const out = settleShortRaces(spec, { ok: false, issues: [{ code: "playtest.open_race_short", severity: "error", path: `quests[${qi}].stages[0]`, message: "", hint: "" }] } as unknown as VerifyReport);
    expect(out).toHaveLength(1);
    expect(spec.quests[qi]!.stages.some((s) => s.objective.type === "race")).toBe(false);
  });
});
