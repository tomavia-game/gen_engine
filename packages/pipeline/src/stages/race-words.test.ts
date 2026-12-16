import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { findRacesNotRaced, staticCheck } from "@gen/verify";
import { raceWords } from "./consistency";
import { KNOWN_IN_STORED, STORED_FIXES, raceWordsFix } from "./repair";

const bundle = () => JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-16/data/redline-canyon/bundle.json", import.meta.url), "utf8")) as { spec: GameSpec };

describe("open.race_not_raced is repaired in code (#248)", () => {
  it("the racing game's finale stops saying race: the stage line and the description are written from the stages", () => {
    const spec = bundle().spec;
    const out = raceWords(spec);
    const q = out.spec.quests.find((x) => x.id === "the_canyon_cup")!;
    expect(q.stages[1]!.text).toBe("Reach the Cup Canyon");
    expect(q.desc).not.toMatch(/\brace\b/i);
    expect(out.changes).toHaveLength(2);
    expect(findRacesNotRaced(out.spec)).toEqual([]);
    expect(staticCheck(out.spec).issues.filter((i) => i.code === "open.race_not_raced")).toEqual([]);
    // Words only: what the mission asks is untouched.
    expect(out.spec.quests.map((x) => x.stages.map((s) => s.objective))).toEqual(spec.quests.map((x) => x.stages.map((s) => s.objective)));
  });

  it("a stored game is brought forward with it, and a game with nothing to fix is returned as it is", () => {
    expect(STORED_FIXES).toContain(raceWordsFix);
    expect(KNOWN_IN_STORED.has("open.race_not_raced")).toBe(true);
    const s = OPEN_FIXTURES.open_saltmarrow!;
    expect(raceWords(s).spec).toBe(s);
  });
});
