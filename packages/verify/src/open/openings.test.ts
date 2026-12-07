import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { dropUnkeptOpenings, openingDistricts, unkeptOpenings } from "./openings";
import { runStatic } from "../static";

const city = (): GameSpec => structuredClone(parseSpec(OPEN_FIXTURES.open_saltmarrow!));

describe("promised openings (#22)", () => {
  it("reads which district a sentence says opens", () => {
    const s = city();
    expect(openingDistricts(s, "She is safe, and the gate to the Cinder Yards opens.")).toEqual(["cinder_yards"]);
    expect(openingDistricts(s, "You open Harbor Row and meet the Gulls.")).toEqual(["harbor_row"]);
    expect(openingDistricts(s, "Unlock the way into the Glass Mile.")).toEqual(["glass_mile"]);
    // Naming a district is not promising it: "open" about something else, or no opening at all.
    expect(openingDistricts(s, "Smash the crates open at Pier Four in Harbor Row.")).toEqual([]);
    expect(openingDistricts(s, "Drive to Pier Four in Harbor Row.")).toEqual([]);
    expect(openingDistricts(s, "Sneak past the guards at the Cinder Gate in the Cinder Yards. It opens the tower door.")).toEqual([]);
  });

  it("the reference games keep every promise they make", () => {
    for (const raw of Object.values(OPEN_FIXTURES)) expect(unkeptOpenings(parseSpec(raw))).toEqual([]);
  });

  it("a promise with no gate behind it is reported and the sentence can be dropped", () => {
    const s = city();
    s.regions.find((r) => r.id === "harbor_row")!.connections.find((c) => c.to === "cinder_yards")!.gate = undefined;
    const qi = s.quests.findIndex((q) => q.id === "m4_witness");
    s.quests[qi]!.desc = "Walk Ines to Gull Hall in Harbor Row. She is safe, and the gate to the Cinder Yards opens.";
    const found = unkeptOpenings(s);
    expect(found).toEqual([{ path: `quests[${qi}].desc`, text: s.quests[qi]!.desc, districts: ["cinder_yards"], kept: "Walk Ines to Gull Hall in Harbor Row." }]);
    expect(dropUnkeptOpenings(s, "The gate to the Cinder Yards opens.")).toBe("");
    const report = runStatic(s);
    expect(report.issues.some((i) => i.code === "open.gate_promise" && i.path === `quests[${qi}].desc`)).toBe(true);
  });
});
