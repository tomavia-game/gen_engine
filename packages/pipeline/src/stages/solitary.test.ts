/** "I am alone" is carried from intake to the brief and the checklist (#102). */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost, fakeIntake } from "../testing/fake";
import { runPipelineDetailed } from "../run";
import type { IntakeState } from "../authoring/axes";
import { intake } from "./intake";
import { SOLITARY_CHECK, solitaryRequest } from "./solitary";

const SPEC = FIXTURES.top_lanternfox!;
/** Last Signal's prompt (study ice-shelf), cut to its first sentence. */
const ALONE = "My research ship has sunk and I am alone on the ice shelf: gather driftwood and scrap by day and get the radio working before the long night.";

describe("solitary requests (#102)", () => {
  it("finds a player who is alone, and not a crowd or a denial", () => {
    expect(solitaryRequest(ALONE)).toBe(true);
    expect(solitaryRequest("the last survivor of a crashed colony ship")).toBe(true);
    expect(solitaryRequest("a fox courier in a haunted marsh with friends to meet")).toBe(false);
    expect(solitaryRequest("you are not alone: a whole village helps you")).toBe(false);
  });

  it("is off by default: intake does not mark the state", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(SPEC, clock, meter, { answers: { intake: () => fakeIntake("top", {}) } });
    const i = await intake(ALONE, fakeHost().host, { models, meter, clock });
    expect((i.state as IntakeState).solitary).toBeUndefined();
  });

  it("intake marks the state; the brief reads the constraint; the checklist carries it", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(SPEC, clock, meter, { answers: { intake: () => fakeIntake("top", {}) } });
    const h = fakeHost();
    (h.host.env as Record<string, string>).PIPELINE_SOLITARY = "1";
    const i = await intake(ALONE, h.host, { models, meter, clock });
    expect((i.state as IntakeState).solitary).toBe(true);
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: ALONE, answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock, stopAfter: "static" });
    expect(models.requests.find((q) => q.label === "brief")!.user).toMatch(/The prompt says the player is alone/);
    expect(r.output.bundle.spec.brief.checklist).toContainEqual(expect.objectContaining({ check: "manual", text: SOLITARY_CHECK }));
  }, 120_000);
});
