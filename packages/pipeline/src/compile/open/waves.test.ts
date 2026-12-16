import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { runStatic } from "@gen/verify";
import { STORED_FIXES, settleByCode, wavesFix } from "../../stages/repair";
import { settleDistrictWaves } from "./waves";

/** Waves as the courier city's Coil Yards had them: the settings and a waves beat. */
const addWaves = (r: GameSpec["regions"][number]) => {
  r.waves = { count: 5, seconds: 30 };
  r.beats.push({ beat: "waves", ref: "" });
};

const city = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));

describe("a district has no waves (issue #212)", () => {
  it("is reported, settled and quiet afterwards; a special region keeps its own", () => {
    const s = city();
    addWaves(s.regions.find((r) => r.id === "glass_mile")!);
    const special = s.regions.find((r) => r.layout !== "top_open");
    if (special) addWaves(special);
    expect(runStatic(s).issues.filter((i) => i.code === "open.district_waves").map((i) => i.path)).toHaveLength(1);
    const fixes: string[] = [];
    settleDistrictWaves(s, (m) => fixes.push(m));
    expect(fixes).toEqual(["region glass_mile: a district has no waves (every building in it started a wave fight); removed"]);
    expect(s.regions.find((r) => r.id === "glass_mile")!.waves).toBeUndefined();
    expect(s.regions.find((r) => r.id === "glass_mile")!.beats.map((b) => b.beat)).not.toContain("waves");
    if (special) expect(special.waves).toEqual({ count: 5, seconds: 30 });
    expect(runStatic(s).issues.map((i) => i.code)).not.toContain("open.district_waves");
  });

  it("a stored game is brought forward by the stored fixes and by its code", () => {
    const s = city();
    addWaves(s.regions.find((r) => r.id === "glass_mile")!);
    expect(STORED_FIXES).toContain(wavesFix);
    const r = settleByCode(s, new Set(["open.district_waves"]));
    expect(r.changes).toHaveLength(1);
    expect(r.spec.regions.find((x) => x.id === "glass_mile")!.waves).toBeUndefined();
    // A game without the condition is untouched.
    expect(wavesFix.apply(city()).changes).toEqual([]);
  });
});
