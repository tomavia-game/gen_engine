import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { afterWin } from "./afterwin";
import { choiceNodes } from "./opened";
import { runStatic } from "./static";

const stored = (slug: string): GameSpec => parseSpec((JSON.parse(readFileSync(new URL(`../../../docs/study/2026-12-23/bundles/${slug}.json`, import.meta.url), "utf8")) as { spec: unknown }).spec);
const found = (s: GameSpec) => runStatic(s).issues.filter((i) => i.code === "win.waits_on_win").map((i) => [i.severity, i.path]);

describe("what waits for the winning quest to be done is never seen (#315)", () => {
  it("Lantern Broth: the choice is reported and not counted as offered", () => {
    expect(found(stored("ramen-run"))).toEqual([["warn", "dialogues[0].starts[0]"]]);
    expect(choiceNodes(stored("ramen-run"))).toEqual({ offered: [], unopened: ["grandpa_taro_talk.choose"] });
  });

  it("a gate on the winning quest is reported; a farewell line is only noted", () => {
    expect(found(stored("museum-night"))).toEqual(expect.arrayContaining([["warn", "objects[18].gate"], ["info", expect.stringMatching(/^dialogues/)]]));
  });

  it("an earlier quest, a conversation the win itself opens, and a game won another way are left alone", () => {
    const earlier = stored("ramen-run");
    earlier.dialogues[0]!.starts[0]!.if[0]!.ref = "side_eggs";
    expect(afterWin(earlier)).toEqual([]);
    const opened = stored("ramen-run");
    opened.quests[0]!.rewards.push({ do: "start_dialogue", ref: "grandpa_taro_talk", n: 0, at: "", text: "" });
    expect(afterWin(opened)).toEqual([]);
    const survive = stored("ramen-run");
    survive.win = { ...survive.win, kind: "survive", ref: "", n: 60 };
    expect(afterWin(survive)).toEqual([]);
    for (const s of Object.values(FIXTURES)) expect(found(s).filter(([sev]) => sev !== "info")).toEqual([]);
  });
});
