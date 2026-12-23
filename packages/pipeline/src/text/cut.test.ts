import { describe, expect, it } from "vitest";
import { wordCount, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { keptTextIssues, nameCounter, plainTextIssues, stageLineFits, textKinds } from "@gen/verify";
import { cutToStyle } from "./cut";
import { getText } from "./keys";
import { enforcePlainText, goalTemplate, questTitleTemplate, stepPhrase } from "./templates";
import { bundle, sampleGames, written } from "./written.testkit";

const tally = (s: GameSpec, code: string) => plainTextIssues(s).filter((i) => i.code === code).length;
const kept = (s: GameSpec) => new Set(keptTextIssues(s).map((i) => `${i.code} ${i.path.startsWith("text.intro[") ? getText(s, i.path) : i.path}`));

describe("cutting a game to its written style", () => {
  for (const [name, spec] of sampleGames()) {
    it.each(["lean", "bare"] as const)(`${name}, %s: shorter, settled and no worse`, (density) => {
      const before = written(spec, density);
      const s = structuredClone(before);
      cutToStyle(s);

      const again = structuredClone(s);
      expect(cutToStyle(again)).toEqual([]);
      expect(again).toEqual(s);

      for (const k of textKinds(before)) {
        if (k.path.startsWith("text.intro[") || k.path.startsWith("behaviors[")) continue;
        expect(wordCount(getText(s, k.path) ?? ""), `${k.path}: ${k.text}`).toBeLessThanOrEqual(wordCount(k.text));
      }
      expect(s.text.intro.length).toBeLessThanOrEqual(density === "lean" ? 1 : 0);

      const was = kept(before);
      expect([...kept(s)].filter((k) => !was.has(k))).toEqual([]);
      before.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
        if (stageLineFits(before, st)) expect(stageLineFits(s, s.quests[qi]!.stages[si]!), s.quests[qi]!.stages[si]!.text).toBe(true);
      }));

      const counts = ["text.over_limit", "text.tell"].map((c) => `${c} ${tally(before, c)} -> ${tally(s, c)}`).join(", ");
      expect(tally(s, "text.over_limit"), counts).toBeLessThanOrEqual(tally(before, "text.over_limit") * 0.35);
      expect(tally(s, "text.tell"), counts).toBeLessThanOrEqual(tally(before, "text.tell") * 0.4);
    });
  }

  it("does nothing without a written style", () => {
    for (const s of [structuredClone(FIXTURES.top_lanternfox!), written(FIXTURES.top_lanternfox!, "full")]) {
      const was = structuredClone(s);
      expect(cutToStyle(s)).toEqual([]);
      expect(s).toEqual(was);
    }
  });
});

describe("what the cutter does to a line", () => {
  const lost = (text: string) => {
    const s = written(FIXTURES.open_saltmarrow!);
    s.lose.text = text;
    cutToStyle(s);
    return s.lose.text;
  };
  const spoken = (text: (s: GameSpec) => string, density: "lean" | "bare" = "lean") => {
    const s = written(FIXTURES.open_saltmarrow!, density);
    const n = s.dialogues[0]!.nodes[0]!;
    n.text = text(s);
    cutToStyle(s);
    return n.text;
  };

  it.each([
    ["You must find the old key.", "Find the old key."],
    ["You must not touch the bell.", "Don't touch the bell."],
    ["Go north in order to win.", "Go north to win."],
    ["Head north, traveller.", "Head north."],
    ["Perhaps the tide turned.", "The tide turned."],
    ["First, the tide turned.", "The tide turned."],
    ["The tide turned; it took the van.", "The tide turned. It took the van."],
    ["The van — the red one — is gone.", "The van, the red one, is gone."],
    ["The tide won! Try again!", "The tide won! Try again."],
    ["The air is thick with dread. The van is gone.", "The van is gone."],
    ["The tide turned... the van is gone.", "The tide turned. The van is gone."],
  ])("%s", (before, after) => expect(lost(before)).toBe(after));

  it("keeps a price when another sentence can go", () => {
    expect(spoken(() => "Rent is due. The roof leaks again. The room costs 40 a week.")).toBe("Rent is due. The room costs 40 a week.");
    expect(spoken(() => "Rent is due. The roof leaks again. It costs 40 a week.")).toBe("The roof leaks again. It costs 40 a week.");
  });

  it("drops a title read out and the place on the end of a line", () => {
    expect(spoken((s) => `First, ${s.quests[0]!.title}: bring the rent money.`)).toBe("Bring the rent money.");
    expect(spoken((s) => `Meet ${s.npcs[2]!.name} at ${s.regions[1]!.landmarks[0]!.name}.`, "bare")).not.toContain(" at ");
  });

  it("puts only the region's name on a banner and leaves an empty one empty", () => {
    const s = written(FIXTURES.top_lanternfox!);
    s.regions[0]!.intro = `${s.regions[0]!.name}: reeds and rain all year round.`;
    s.regions[1]!.intro = "";
    cutToStyle(s);
    expect(s.regions[0]!.intro).toBe(s.regions[0]!.name);
    expect(s.regions[1]!.intro).toBe("");
  });

  it("keeps the intro line that is news and none that only repeats the first step", () => {
    const s = written(FIXTURES.open_saltmarrow!);
    s.text.intro = ["Your goal is to win.", "The harbour froze last week.", "Talk to the boss."];
    cutToStyle(s);
    expect(s.text.intro).toEqual(["The harbour froze last week."]);
    s.text.intro = ["First, find the van.", "Start in the harbour."];
    cutToStyle(s);
    expect(s.text.intro).toEqual([]);
  });

  it("writes every quote mark straight", () => {
    const s = written(FIXTURES.open_saltmarrow!);
    s.items[0]!.desc = "Rook’s “spare” key.";
    cutToStyle(s);
    expect(s.items[0]!.desc).toBe("Rook's \"spare\" key.");
  });

  it("lets a speaker say the player's name once", () => {
    const s = written(FIXTURES.open_saltmarrow!);
    const me = s.player.name;
    for (const n of s.npcs) n.barks = [];
    s.npcs[0]!.barks = [{ if: [], text: `${me}, the van is late.` }, { if: [], text: `Rent is due, ${me}.` }];
    cutToStyle(s);
    expect(s.npcs[0]!.barks.map((b) => b.text)).toEqual([`${me}, the van is late.`, "Rent is due."]);
  });

  it("never gives two quests one title", () => {
    const s = written(FIXTURES.open_saltmarrow!);
    s.quests[0]!.title = "Red Van in the Harbour Snow";
    s.quests[1]!.title = "Red Van in the Old Quarter";
    cutToStyle(s);
    expect(s.quests[0]!.title).not.toBe(s.quests[1]!.title);
  });
});

describe("the templates of a written game", () => {
  it("name the target and leave the place out", () => {
    for (const [name, spec] of sampleGames()) {
      const s = written(spec);
      for (const q of s.quests) for (const st of q.stages) {
        const short = stepPhrase(s, st.objective, { place: false });
        expect(wordCount(short), `${name}: ${short}`).toBeLessThanOrEqual(wordCount(stepPhrase(s, st.objective)));
        expect(stageLineFits(s, { ...st, text: short }), `${name}: ${short}`).toBe(true);
      }
      expect(wordCount(goalTemplate(s)), name).toBeLessThanOrEqual(12);
      expect(questTitleTemplate(s, 0)).not.toMatch(/ at the /);
    }
  });

  it("replace filler with a short true line and never with praise or a price list", () => {
    for (const [name, spec] of sampleGames()) {
      const s = written(spec);
      for (const d of s.dialogues) d.nodes[0]!.text = "Oh!";
      s.quests[0]!.rewards.push({ do: "call", ref: s.npcs[0]!.id, n: 0, at: "", text: "Oh!" });
      enforcePlainText(s);
      const lines = [...s.dialogues.map((d) => d.nodes[0]!).filter((n) => n.who !== "player").map((n) => n.text), s.quests[0]!.rewards.at(-1)!.text];
      expect(lines.filter((l) => /Keep going|^I sell |Head on to|^Oh/.test(l)), name).toEqual([]);
      for (const d of s.dialogues) expect(wordCount(d.nodes[0]!.text), d.nodes[0]!.text).toBeLessThanOrEqual(12);
    }
  });
});

describe("Dust and Iron, lean", () => {
  it("Rosa Quill stops reciting, and no line of dialogue names more than two things", () => {
    const s = written(bundle("2026-12-16/bundles/dry-gulch"));
    enforcePlainText(s);
    const first = s.dialogues.find((d) => d.id === "rosa_quill_talk")!.nodes.find((n) => n.id === "first")!.text;
    expect(first).not.toContain("First,");
    for (const q of s.quests) expect(first).not.toContain(`${q.title}:`);
    const named = nameCounter(s);
    for (const k of textKinds(s).filter((x) => x.kind === "dialogue")) expect(named(k.text, k.speaker).length, k.text).toBeLessThanOrEqual(2);
    for (const q of s.quests) for (const st of q.stages) expect(stageLineFits(s, st), st.text).toBe(true);
  });
});
