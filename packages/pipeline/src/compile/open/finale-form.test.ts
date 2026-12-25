import { describe, expect, it } from "vitest";
import { FINALE_FORM_IDS, settleOpenPlan, type FinaleForm } from "@gen/design";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runVerify } from "../../adapters/verify";
import { compile } from "../compile";
import { decompile } from "../decompile";
import { missionPlan } from "@gen/verify";
import { playMission, runOrder } from "@gen/verify/dynamic/open/playtest";
import { hasForm } from "./finale-form";

function shaped(fixture: GameSpec, finale: FinaleForm): GameSpec {
  const d = decompile(structuredClone(fixture));
  const world = settleOpenPlan({ finale }, { seed: 1, family: fixture.open!.family, length: "standard", fights: true });
  return compile({
    seed: 1, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: { ...d.open!, world },
  }).spec;
}
const finaleQuest = (spec: GameSpec) => spec.quests.find((q) => q.mission?.kind === "finale")!;
const FORMS = FINALE_FORM_IDS.filter((f) => f !== "fight" && f !== "choice");

describe.each(Object.entries(OPEN_FIXTURES))("the finale of %s in the form its plan names", (_, fixture) => {
  it.each(FORMS.filter((f) => (f !== "race" && f !== "theft") || fixture.open!.family === "city"))("%s: compiles without a boss, checks clean and the bot plays it", async (form) => {
    const spec = shaped(fixture, form);
    const q = finaleQuest(spec);
    expect(spec.bosses).toEqual([]);
    expect(hasForm(form, q), JSON.stringify(q.stages.map((s) => s.objective))).toBe(true);
    const { report } = await runVerify(structuredClone(spec), { staticOnly: true });
    expect(report.issues.filter((i) => i.severity === "error").map((i) => `${i.code} ${i.message}`)).toEqual([]);
    const start = runOrder(missionPlan(spec)).find((m) => m.quest === q.id)!;
    const { run } = playMission(spec, buildWorld(spec, 1), 1, start);
    expect(run.outcome, `${JSON.stringify(run.stuck)}\n${run.log.slice(-12).join("\n")}`).toBe("done");
  }, 240_000);

  it("a fight keeps its boss", () => {
    const spec = shaped(fixture, "fight");
    expect(spec.bosses.map((b) => b.id)).toEqual(fixture.bosses.map((b) => b.id));
  });
});
