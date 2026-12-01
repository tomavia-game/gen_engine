import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { checkText, collectText } from "./text";
import { createStaticCheck } from "./static";
import { createVerify, defaultStages } from "./pipeline";
import { fixture } from "./testkit";
import type { TextFinder } from "./context";

const finder: TextFinder = (text) => (/\bHyrule\b/i.test(text) ? [{ match: "Hyrule", note: "franchise place name" }] : []);

describe("text", () => {
  it("collects every player-facing string with a limit", () => {
    const strings = collectText(FIXTURES.top_lanternfox!);
    expect(strings.find((s) => s.path === "meta.title")).toMatchObject({ required: true, max: 60 });
    expect(strings.find((s) => s.path === "dialogues[3].nodes[1].choices[1].text")?.text).toBe("Read it aloud first.");
    expect(strings.some((s) => s.path === "rules[1].do[0].text")).toBe(true);
  });

  it("checkText reports finder hits as protected-name errors", () => {
    const issues = checkText([{ path: "meta.title", text: "Return to Hyrule" }, { path: "x", text: "fine" }], finder);
    expect(issues).toEqual([expect.objectContaining({ code: "text.protected_name", severity: "error", path: "meta.title" })]);
    expect(issues[0]!.hint).toMatch(/original name/);
  });

  it("the finder plugs into staticCheck and verify", async () => {
    const s = fixture("top_lanternfox");
    s.npcs[0]!.bible.voice = "Talks about Hyrule a lot.";
    const { issues } = createStaticCheck({ textFinder: finder })(s);
    expect(issues.some((i) => i.code === "text.protected_name" && i.path === "npcs[0].bible.voice")).toBe(true);
    const v = createVerify({ stages: defaultStages({ textFinder: finder }) });
    expect((await v(s)).report.ok).toBe(false);
  });
});
