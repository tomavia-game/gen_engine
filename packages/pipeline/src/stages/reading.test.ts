import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readPreference, readRequest, readingsBlock, withReadPromise } from "./reading";

const ROUNDS = fileURLToPath(new URL("../../../../scripts/study/rounds/", import.meta.url));
const stored = readdirSync(ROUNDS, { recursive: true, encoding: "utf8" })
  .filter((f) => /^[a-z]\/\d\d-.*\.json$/.test(f))
  .map((f) => ({ f, prompt: String((JSON.parse(readFileSync(ROUNDS + f, "utf8")) as { prompt?: string }).prompt ?? "") }));

describe("a request to read something (#336)", () => {
  it.each([
    ["Read crew logs to find out what happened.", "crew log"],
    ["I explore a lighthouse and read the old letters my grandmother left.", "letter"],
    ["You walk the forest, reading diaries of lost travellers.", "diary"],
    ["Listen to audio tapes in a flooded bunker.", "audio tape"],
  ])("%s", (prompt, thing) => expect(readRequest(prompt)).toBe(thing));

  it.each([
    "I never read notes, I only run.",
    "A detective who reads minds.",
    "Collect the pages of the lost book.",
    "The wizard has a book of spells.",
  ])("asks for nothing to read: %s", (prompt) => expect(readRequest(prompt)).toBe(""));

  it("of the stored study prompts only the dead station asks for it", () => {
    expect([...new Set(stored.filter((s) => readRequest(s.prompt)).map((s) => `${s.f.slice(5, -5)}: ${readRequest(s.prompt)}`))]).toEqual(["derelict-nine: crew log"]);
  });

  it("adds one checklist line, once, and nothing without a request", () => {
    const brief = { checklist: [{ text: "The player reads crew logs.", check: "manual" }, { text: "A boss.", check: "has_boss" }] };
    const out = withReadPromise(brief, "crew log");
    expect(out.checklist).toEqual([brief.checklist[1], { text: "Each crew log you find shows a text of its own.", check: "text_per_item", ref: "crew log", n: 0 }]);
    expect(withReadPromise(out, "crew log")).toBe(out);
    expect(withReadPromise(brief, undefined)).toBe(brief);
  });

  it("asks the planner for copies and the writer for one text per copy", () => {
    expect(readPreference("diary", false)).toContain("read diaries");
    expect(readPreference("letter", true)).toContain("kind note");
    expect(readingsBlock("crew log", "read crew logs", [{ id: "crew_log", name: "Crew Log", copies: 5 }])).toContain("crew_log (Crew Log, 5 copies)");
  });
});
