import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { runStatic } from "@gen/verify";
import { compile, type Authoring } from "../../compile";
import { decompile } from "../../decompile";

const fromFixture = (spec: GameSpec): Authoring => {
  const d = JSON.parse(JSON.stringify(decompile(spec))) as ReturnType<typeof decompile>;
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};
type RawStage = { type: string; ref: string; text: string; n: number };
const loftStage = (a: Authoring) => (a.open!.missions!.missions.find((m) => m.id === "m2b_loft")! as { stages: RawStage[] }).stages[0]!;

describe("a job stage that names no job (issue #77)", () => {
  it("runs the job its words name, and its line names that job", () => {
    const a = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    Object.assign(loftStage(a), { ref: "", n: 2, text: "Finish 2 deliveries from Rook's Garage" });
    const { spec, repairs } = compile(a);
    const st = spec.quests.find((q) => q.id === "m2b_loft")!.stages[0]!;
    expect(st.objective).toMatchObject({ type: "job", ref: "parcels" });
    expect(st.text).toBe("Finish 2 runs for Parcel Run");
    expect(repairs.some((r) => /m2b_loft stage 1: the job stage named no job; it runs parcels/.test(r))).toBe(true);
    expect(runStatic(spec).issues.filter((i) => i.code === "city.job_unnamed")).toEqual([]);
  });

  it("a fare stays a fare, and a named job is left alone", () => {
    const a = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    Object.assign(loftStage(a), { ref: "" });
    expect(compile(a).spec.quests.find((q) => q.id === "m2b_loft")!.stages[0]!.objective.ref).toBe("cab_fares");
    const b = compile(fromFixture(OPEN_FIXTURES.open_saltmarrow!));
    expect(b.repairs.filter((r) => /named no job/.test(r))).toEqual([]);
  });
});
