import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { staticCheck } from "../index";
import { findRacesNotRaced, saysRace } from "./raceline";

const bundle = () => JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-16/data/redline-canyon/bundle.json", import.meta.url), "utf8")) as { spec: GameSpec };

describe("open.race_not_raced (#248)", () => {
  it("reads race as an instruction, not as a noun", () => {
    expect(saysRace("Race Rook through 8 gates in Cup Canyon")).toBe(true);
    expect(saysRace("Talk to Rook. Then race him into Cup Canyon.")).toBe(true);
    expect(saysRace("Win the night race for Tess")).toBe(false);
    expect(saysRace("Reach the Cup Canyon before Rook")).toBe(false);
  });

  it("the racing game's finale says race and has no race stage: an error on the game as shipped", () => {
    const spec = bundle().spec;
    const found = findRacesNotRaced(spec);
    expect(found.map((f) => [f.quest, f.stage])).toEqual([["the_canyon_cup", 1], ["the_canyon_cup", -1]]);
    const issues = staticCheck(spec).issues.filter((i) => i.code === "open.race_not_raced");
    expect(issues).toHaveLength(2);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  it("a mission with a race stage may say race; the reference games have nothing to report", () => {
    for (const s of Object.values(OPEN_FIXTURES)) expect(findRacesNotRaced(s)).toEqual([]);
  });
});
