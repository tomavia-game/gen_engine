import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { TEXT_RULES, parseSpec, type GameSpec } from "@gen/spec";
import { plainTextIssues } from "@gen/verify";
import { applyTextFixes, getText, keyForPath, pathForKey } from "./keys";
import { cleanTics, enforcePlainText, goalTemplate, shopLine, stepPhrase, trimToSentences } from "./templates";
import { firstLook, judge, renderFirstLook, truthOf } from "./comprehension";
import { regionBanner } from "../compile/compile";
import { characterBriefing, openingFacts } from "./briefing";

const copy = (name: string): GameSpec => structuredClone(FIXTURES[name]!);

describe("text keys", () => {
  it("name elements by id so rewrites survive reordering", () => {
    const s = copy("top_lanternfox");
    const path = "dialogues[1].nodes[0].text";
    const key = keyForPath(s, path);
    expect(key).toBe(`dialogues{${s.dialogues[1]!.id}}.nodes{${s.dialogues[1]!.nodes[0]!.id}}.text`);
    s.dialogues.reverse();
    const p = pathForKey(s, key)!;
    expect(getText(s, p)).toBe(FIXTURES.top_lanternfox!.dialogues[1]!.nodes[0]!.text);
    expect(keyForPath(s, "quests[0].stages[2].text")).toBe(`quests{${s.quests[0]!.id}}.stages[2].text`);
    expect(applyTextFixes(s, { [key]: "Bring the letter to Fen at her bakery.", "dialogues{gone}.nodes{x}.text": "lost" })).toBe(1);
    expect(getText(s, p)).toBe("Bring the letter to Fen at her bakery.");
  });
});

describe("templates", () => {
  it("phrase objectives as imperatives with target and place", () => {
    const s = copy("top_lanternfox");
    const st = s.quests[0]!.stages;
    expect(stepPhrase(s, st[0]!.objective)).toMatch(/^Talk to Postmaster Ode/);
    expect(stepPhrase(s, st[1]!.objective)).toMatch(/^Bring .+ to Fen/);
    expect(stepPhrase(s, st[5]!.objective)).toMatch(/^Defeat .+ in /);
    expect(goalTemplate(s)).toMatch(/^Defeat /);
    expect(shopLine(s, s.npcs[1]!.id)).toMatch(/^I sell .+\./);
  });

  it("clean tics and trim to whole sentences", () => {
    expect(cleanTics("Hm. Three letters, and one... with no address.")).toBe("Hm. Three letters, and one. With no address.");
    expect(cleanTics("W-what was that?")).toBe("What was that?");
    expect(trimToSentences("One two. Three four five. Six.", 18)).toBe("One two.");
  });

  it("leave no plain-text issue on the fixtures, and keep them valid", () => {
    for (const name of Object.keys(FIXTURES)) {
      const s = copy(name);
      if (name in OPEN_FIXTURES) {
        expect(plainTextIssues(s).map((i) => `${i.code} ${i.path}`)).toEqual([]);
        continue;
      }
      expect(plainTextIssues(s).length).toBeGreaterThan(0);
      const { rewrites } = enforcePlainText(s);
      expect(rewrites.length).toBeGreaterThan(0);
      expect(plainTextIssues(s).map((i) => `${i.code} ${i.path}`)).toEqual([]);
      expect(() => parseSpec(s)).not.toThrow();
      expect(s.text.goal).toBe(FIXTURES[name]!.text.goal);
      expect(enforcePlainText(s).rewrites).toEqual([]);
    }
  });

  it("rewrite a cryptic shopkeeper and quest-giver into directive lines", () => {
    const s = copy("top_lanternfox");
    const shopD = s.dialogues.find((d) => d.id === s.npcs[1]!.dialogue)!;
    for (const n of shopD.nodes) n.text = "Bargain, bargain!";
    s.dialogues[0]!.nodes[0]!.text = "Oh, little spark, you came! The lamps went dark and... ah, where was I?";
    enforcePlainText(s);
    const shopText = shopD.nodes.map((n) => n.text).join(" ");
    expect(shopText).toMatch(/I sell/);
    expect(shopText).not.toMatch(/^Bargain, bargain!$/m);
    expect(s.dialogues[0]!.nodes.map((n) => n.text).join(" ")).toMatch(/Fen/);
    expect(s.dialogues[0]!.nodes[0]!.text).not.toMatch(/\.\.\./);
  });

  it("region banners are the name plus at most one plain line", () => {
    expect(regionBanner("Cold Caves", "the Frost Key is inside.")).toBe("Cold Caves: the Frost Key is inside.");
    expect(regionBanner("Cold Caves", "")).toBe("Cold Caves");
    expect(regionBanner("Cold Caves", "Cold Caves: watch for bats.")).toBe("Cold Caves: watch for bats.");
    expect(regionBanner("Cold Caves", "x".repeat(90))).toBe("Cold Caves");
  });
});

describe("writer briefings", () => {
  it("tell each character what to say and the tables stage what the opening needs", () => {
    const s = copy("top_lanternfox");
    const b = characterBriefing(s);
    expect(b).toMatch(/Postmaster Ode \(postmaster_ode\): when quest the_route reaches .+ say the next step: "Bring .+ to Fen/);
    expect(b).toMatch(/sells .+: name them and say what each does/);
    s.meta.text = { voice: "plain", density: "lean", rules: TEXT_RULES };
    expect(characterBriefing(s)).toMatch(/the screen then shows the next step, "Bring .+ to Fen/);
    expect(characterBriefing(s)).not.toMatch(/say the next step|name them|taunt|repeat visit/);
    const o = openingFacts(s);
    expect(o).toMatch(/Winning requires: Defeat the Unread/);
    expect(o).toMatch(/The first step: Talk to Postmaster Ode/);
  });
});

describe("comprehension", () => {
  it("shows a new player's first look and judges answers against the spec", () => {
    const s = copy("top_lanternfox");
    const look = renderFirstLook(firstLook(s));
    expect(look).toContain(s.meta.title);
    expect(look).toContain("Postmaster Ode");
    const t = truthOf(s);
    expect(t.firstTarget).toBe("Postmaster Ode");
    expect(t.goalNames.length).toBeGreaterThan(0);
    const good = judge({ goal: `Defeat ${t.goalNames[0]}`, firstStep: "Talk to Postmaster Ode", where: t.firstPlace, confusing: "" }, t);
    expect(good.pass).toBe(true);
    const bad = judge({ goal: "unknown", firstStep: "Explore", where: "unknown", confusing: "everything" }, t);
    expect(bad).toMatchObject({ pass: false, goal: false, step: false });
  });
});

describe("step phrases use the engine's plurals", () => {
  it("says 2 Raw Fish, not 2 Raw Fishs", () => {
    const spec = structuredClone(Object.values(FIXTURES)[0] as GameSpec);
    spec.items.push({ ...structuredClone(spec.items[0]!), id: "raw_fish", name: "Raw Fish" });
    expect(stepPhrase(spec, { type: "collect", ref: "raw_fish", n: 2 } as never)).toMatch(/^Find 2 Raw Fish\b(?!s)/);
  });
});
