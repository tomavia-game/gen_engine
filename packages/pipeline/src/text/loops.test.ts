/** Loops the engine does not run (round C, Fox Fold, c-pf-01 and c-pf-02): new rooms per run; a draft after every room. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIM_ROOM_CLEARED, parseSpec, type GameSpec } from "@gen/spec";
import { draftPromiseSentences, plainTextIssues, runPromiseSentences } from "@gen/verify";
import { enforcePlainText } from "./templates";
import { RUN_LINE, RUN_TRUTH, loopLines, timeLimitLine } from "./loops";
import { ROOM_UPGRADE_RULE_ID } from "../compile/rooms";

const DIR = path.join(__dirname, "../../../../docs/study/2026-12-16/data/paper-fox");
const foxFold = (): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(DIR, "bundle.json"), "utf8")) as { spec: unknown }).spec);
const PROMPT = (JSON.parse(readFileSync(path.join(DIR, "config.json"), "utf8")) as { prompt: string }).prompt;
const codes = (s: GameSpec, code: string) => plainTextIssues(s).filter((i) => i.code === code).map((i) => i.path).sort();

describe("other rooms on a new run (text.run_promise)", () => {
  it("finds the promise, and passes what is true", () => {
    expect(runPromiseSentences(PROMPT)).toEqual(["If I fall I start a new run with a different chain of rooms."]);
    for (const ok of ["One life: if you fall, the run ends and starts over from the beginning.", "Fight room to room; dying starts a fresh run.", "A fresh run every time through chains of rooms."]) expect(runPromiseSentences(ok), ok).toEqual([]);
    expect(runPromiseSentences("Every run has a new layout of rooms.")).toHaveLength(1);
  });

  it("the template step drops it, or says the truth when nothing else is left", () => {
    const s = foxFold();
    s.text.intro[2] = "If you fall, you start a new run with a different chain of rooms.";
    s.dialogues[0]!.nodes[0]!.text = "Clear the enemies in Folded Foyer. Every run brings a new layout of rooms.";
    expect(codes(s, "text.run_promise")).toEqual(["dialogues[0].nodes[0].text", "text.intro[2]"]);
    enforcePlainText(s);
    expect(s.text.intro[2]).toBe(RUN_TRUTH);
    expect(s.dialogues[0]!.nodes[0]!.text).toBe("Clear the enemies in Folded Foyer.");
    expect(codes(s, "text.run_promise")).toEqual([]);
  });
});

describe("a choice after every room (text.draft_promise)", () => {
  it("Fox Fold's four lines say the Fold comes on a level-up", () => {
    const s = foxFold();
    expect(codes(s, "text.draft_promise")).toEqual(["dialogues[0].nodes[0].text", "meta.synopsis", "objects[1].text", "text.intro[2]"]);
    enforcePlainText(s);
    expect(s.meta.synopsis).toMatch(/refolds stronger on each level-up\./);
    expect(s.text.intro[2]).toBe("Level up to pick a Fold that makes you stronger.");
    expect(s.objects[1]!.text).toBe("Clear each room to open the next. Pick a Fold on each level-up. Roll to dodge ink.");
    expect(s.dialogues[0]!.nodes[0]!.text).toMatch(/Each level-up lets you pick a new Fold\./);
    expect(codes(s, "text.draft_promise")).toEqual([]);
  });

  it("a rule that offers the draft after each boss keeps \"after each boss\"", () => {
    const s = foxFold();
    expect(draftPromiseSentences(s, "Pick an upgrade after each boss.")).toHaveLength(1);
    s.rules.push({ id: "fold_after_boss", on: "boss_defeated", ref: "", n: 0, if: [], once: false, do: [{ do: "offer_upgrade" as never, ref: "", n: 0, at: "", text: "" }] });
    expect(draftPromiseSentences(s, "Pick an upgrade after each boss.")).toEqual([]);
    expect(draftPromiseSentences(s, "Pick an upgrade after each room.")).toHaveLength(1);
  });
});

describe("the creator's lines", () => {
  it("the prompt alone is enough for both lines", () => {
    const s = foxFold();
    expect(loopLines(PROMPT, s, s)).toEqual([RUN_LINE, "You pick a Fold when you level up, not after every room."]);
    expect(loopLines("A cosy garden game.", s, s)).toEqual(["You pick a Fold when you level up, not after every room."]); // the game's own text asked
  });
});

describe("a game that offers the choice after every cleared room (#221)", () => {
  const withRoomRule = (): GameSpec => {
    const s = foxFold();
    s.meta.sim = SIM_ROOM_CLEARED;
    s.rules.push({ id: ROOM_UPGRADE_RULE_ID, on: "room_cleared", ref: "", n: 0, if: [], once: false, do: [{ do: "offer_upgrade", ref: "", n: 0, at: "", text: "" }] });
    return s;
  };

  it("keeps \"after every room\" and Fox Fold's lines as written; a wave is still not a room", () => {
    const s = withRoomRule();
    const before = { synopsis: s.meta.synopsis, intro: s.text.intro[2], sign: s.objects[1]!.text, talk: s.dialogues[0]!.nodes[0]!.text };
    expect(codes(s, "text.draft_promise")).toEqual([]);
    expect(draftPromiseSentences(s, "Pick an upgrade after every room.")).toEqual([]);
    expect(draftPromiseSentences(s, "Each cleared room lets you pick a Fold.")).toEqual([]);
    expect(draftPromiseSentences(s, "Pick an upgrade after every wave.")).toHaveLength(1);
    enforcePlainText(s);
    expect({ synopsis: s.meta.synopsis, intro: s.text.intro[2], sign: s.objects[1]!.text, talk: s.dialogues[0]!.nodes[0]!.text }).toEqual(before);
  });

  it("the creator does not read the level-up line", () => {
    const s = withRoomRule();
    expect(loopLines(PROMPT, s, s)).toEqual([RUN_LINE]);
  });
});

describe("a deadline the prompt names (#294)", () => {
  const rooftop = (JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-23/data/rooftop-post/config.json"), "utf8")) as { prompt: string }).prompt;
  const LINE = 'You wrote "before the post office closes"; the game has no time limit.';

  it("is said when the shipped game has no time limit", () => {
    const s = foxFold();
    expect(loopLines(rooftop, s, s)).toContain(LINE);
    expect(timeLimitLine("Race against the clock to the tower.", s)).toBe('You wrote "against the clock"; the game has no time limit.');
  });

  it("is not said when the game has one, or none was asked for", () => {
    const s = foxFold();
    s.lose.timeLimit = 300;
    expect(timeLimitLine(rooftop, s)).toBe("");
    const t = foxFold();
    t.quests[0]!.stages[0]!.timer = 2;
    expect(timeLimitLine(rooftop, t)).toBe("");
    for (const ok of ["A calm garden game with no time limit.", "Barricade the house before each night.", "Climb past the clock face.", "Move the cargo before the port authority closes in.", "Learn to swim before the last island."]) expect(timeLimitLine(ok, foxFold()), ok).toBe("");
  });
});
