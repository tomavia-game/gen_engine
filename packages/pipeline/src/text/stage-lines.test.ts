import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { enforcePlainText, questTitleTemplate, stepPhrase } from "./templates";

const vale = (): GameSpec => parseSpec(OPEN_FIXTURES.open_sundered_vale!);
const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const lines = (s: GameSpec) => s.quests.flatMap((q) => q.stages.map((st) => st.text));

/**
 * The stage-line rule (review of the #115 verb list): a model's line stays only when it starts with a verb
 * AND names its objective's target; any other line becomes the engine's phrase.
 */
describe("stage lines after the text pass", () => {
  it("keeps every stage line of both open reference games as written", () => {
    for (const s of [vale(), city()]) {
      const before = lines(s);
      enforcePlainText(s);
      expect(lines(s)).toEqual(before);
    }
  });

  it("keeps a Make line that names what is made", () => {
    const s = vale();
    const made = s.quests.flatMap((q) => q.stages).filter((st) => /^Make /.test(st.text));
    expect(made.length).toBeGreaterThanOrEqual(5);
    enforcePlainText(s);
    for (const st of made) expect(st.text).toMatch(/^Make /);
  });

  it("replaces a verb-first line that names no target with the engine's phrase", () => {
    for (const vague of ["Craft what you need", "Make what you need", "Make it"]) {
      const s = vale();
      const st = s.quests.flatMap((q) => q.stages).find((x) => x.text === "Make a stone pick")!;
      st.text = vague;
      enforcePlainText(s);
      expect(st.text).toBe(stepPhrase(s, st.objective));
      expect(st.text).toMatch(/stone pick/i);
    }
  });

  it("replaces a line that does not start with a verb", () => {
    const s = vale();
    const st = s.quests.flatMap((q) => q.stages).find((x) => x.text === "Make a stone pick")!;
    st.text = "The stone pick awaits";
    enforcePlainText(s);
    expect(st.text).toBe(stepPhrase(s, st.objective));
  });
});

describe("a regional game's quest title that opens with an open-world verb", () => {
  it("\"Race Day\" gets the template title, as before the engine's verb list existed", () => {
    const s = parseSpec(FIXTURES.top_lanternfox!);
    const want = questTitleTemplate(s, 0);
    s.quests[0]!.title = "Race Day";
    enforcePlainText(s);
    expect(s.quests[0]!.title).toBe(want);
    expect(s.quests[0]!.title).not.toBe("Race Day");
  });
});

describe("leftover findings join the report once", () => {
  it("drops a leftover the report already holds, with or without a seed label, and a repeat of itself", async () => {
    const { notReported } = await import("./stale");
    const hit = { code: "text.promise_unkept", severity: "warn" as const, path: "items[2].desc", message: "\"Cook it.\" says Reed can be cooked, but no recipe cooks it." };
    const other = { ...hit, path: "items[3].desc" };
    expect(notReported([hit], [hit])).toEqual([]);
    expect(notReported([hit], [{ ...hit, message: `seed 2: ${hit.message}` }])).toEqual([]);
    expect(notReported([hit, hit, other], [])).toEqual([hit, other]);
    expect(notReported([hit], [{ ...hit, code: "text.stale_name" }])).toEqual([hit]);
  });
});
