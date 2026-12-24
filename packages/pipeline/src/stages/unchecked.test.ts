import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { evaluateChecklist } from "@gen/verify";
import { FIXTURES } from "@gen/spec/fixtures";
import { briefSystem } from "../prompts/stages";
import { CostMeter } from "../providers/cost";
import { runPipelineDetailed } from "../run";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { intake } from "./intake";
import { uncheckedLines } from "./promises";

const pharaoh = (): GameSpec => parseSpec(JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url)), "utf8")).spec);
const LINE = 'Not checked by the build: "Push-block and pressure-plate puzzles appear in the pyramid" and "Each solved room shows one true fact about ancient Egypt". Play the game to see whether it keeps these promises.';

describe("a promise no check covers is told (#297)", () => {
  it("the checklist marks a manual line unchecked, and only that", () => {
    const s = pharaoh();
    const open = evaluateChecklist(s).filter((r) => r.unchecked).map((r) => r.id);
    expect(open).toEqual(["c_manual_2", "c_manual_6"]);
  });

  it("The Scribe and the Sun lists the facts and the puzzles; a game with no such line says nothing", () => {
    expect(uncheckedLines(pharaoh())).toEqual([LINE]);
    const s = pharaoh();
    s.brief.checklist = s.brief.checklist.filter((c) => c.check !== "manual");
    expect(uncheckedLines(s)).toEqual([]);
  });

  it("a finished build carries the line to the creator", async () => {
    const spec: GameSpec = structuredClone(FIXTURES.top_lanternfox!);
    spec.brief.checklist.push({ id: "c_fact", text: "Each room teaches one true fact.", check: "manual", ref: "", n: 0 });
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter);
    const h = fakeHost();
    const i = await intake("a test game", h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
    expect(r.output.changes).toContain('Not checked by the build: "Each room teaches one true fact". Play the game to see whether it keeps this promise.');
  }, 240_000);

  it("the brief is told that a check stands for its whole sentence", () => {
    expect(briefSystem("top")).toContain("has_ability light proves a light, not torches lit in order");
  });
});
