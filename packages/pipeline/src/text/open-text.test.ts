/**
 * Q2: the text pass repairs the text the fleshing-out round added, or rebuilds it from
 * templates: barks and bystander lines (small talk, dropped when they instruct or say
 * nothing), calls, notes, act titles and intros, endings; stale names in them after the
 * ladder; protected names in bystander lines; and the content review reads them.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { plainTextIssues } from "@gen/verify";
import { enforcePlainText, storyTemplate } from "./templates";
import { openStepPhrase } from "./open";
import { refreshText } from "./stale";
import { renameProtected } from "../protected";
import { reviewStrings } from "../stages/review";

function fleshed(): GameSpec {
  const s = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
  s.npcs[0]!.barks = [{ if: [], text: "Nice night for a drive." }];
  s.peds![0]!.lines = ["The fish market smells worse in summer."];
  s.open!.story = {
    acts: [{ title: "Small Change", intro: "You need a car and a name in this town." }, { title: "Hot Water", intro: "The gulls want you gone." }],
    endings: [{ id: "crowned", title: "Harbour Boss", text: "The harbour is yours, and the gulls answer to you now.", if: [] }],
    rival: "",
  };
  return s;
}
const issuesAt = (s: GameSpec, re: RegExp) => plainTextIssues(s).filter((i) => re.test(i.path));

describe("templates for the new text", () => {
  it("leaves well-written new text alone", () => {
    const s = fleshed();
    const before = JSON.stringify(s);
    expect(enforcePlainText(s).rewrites.filter((r) => /barks|lines|open\.story/.test(r))).toEqual([]);
    expect(JSON.stringify(s.open!.story)).toBe(JSON.stringify(JSON.parse(before).open.story));
  });

  it("drops barks and bystander lines that instruct or say nothing, and cleans a tic", () => {
    const s = fleshed();
    const place = s.regions[1]!.landmarks[0]!.name;
    s.npcs[0]!.barks = [{ if: [], text: `Head to ${place} and wait for me.` }, { if: [], text: "Nice night for a drive." }, { if: [], text: "Hey, hey!" }];
    s.peds![0]!.lines = ["Lovely weather... for the gulls, anyway.", `You need to talk to ${s.npcs[1]!.name}.`];
    const r = enforcePlainText(s);
    expect(s.npcs[0]!.barks!.map((b) => b.text)).toEqual(["Nice night for a drive."]);
    expect(s.peds![0]!.lines).toEqual(["Lovely weather. For the gulls, anyway."]);
    expect(r.rewrites.some((x) => /left out/.test(x))).toBe(true);
    expect(issuesAt(s, /barks|lines/)).toEqual([]);
  });

  it("rebuilds act and ending text that says nothing from the game", () => {
    const s = fleshed();
    s.open!.story!.acts[0]!.title = "";
    s.open!.story!.acts[1]!.intro = "And then...";
    s.open!.story!.endings[0]!.text = "";
    enforcePlainText(s);
    expect(s.open!.story!.acts[0]!.title).toBe("Act 1");
    // The intro says what the act's first story mission asks (Saltmarrow's act 2 opens with the runner chase).
    expect(s.quests.find((q) => q.mission?.kind === "story" && q.mission.act === 2)!.id).toBe("m3_runner");
    expect(s.open!.story!.acts[1]!.intro).toBe("Next: catch the Syndicate Runner before it reaches Lighthouse Point in Harbor Row.");
    // An act no story mission belongs to says nothing rather than something empty.
    expect(storyTemplate(s, "open.story.acts[4].intro")).toBe("");
    expect(s.open!.story!.endings[0]!.text).toMatch(/^You did it: /);
    expect(issuesAt(s, /open\.story/)).toEqual([]);
  });

  it("story templates name the act's first step and the goal", () => {
    const s = fleshed();
    for (const q of s.quests) if (q.mission && q.mission.kind !== "side" && q.mission.kind !== "activity") q.mission.act = 1;
    expect(storyTemplate(s, "open.story.acts[0].intro")).toMatch(/^Next: /);
    expect(storyTemplate(s, "open.story.endings[0].title")).toBe("The End");
  });

  it("a call that trails off is cleaned, one that says nothing gets its stage's step", () => {
    const s = fleshed();
    const begin = s.quests[0]!.stages[0]!.begin ?? [];
    s.quests[0]!.stages[0]!.begin = [...begin, { do: "call", ref: s.npcs[0]!.id, n: 0, at: "", text: "Kid... you there? I have a job." }, { do: "call", ref: s.npcs[0]!.id, n: 0, at: "", text: "Hey!" }];
    enforcePlainText(s);
    const texts = s.quests[0]!.stages[0]!.begin!.slice(-2).map((a) => a.text);
    expect(texts[0]).toBe("Kid. You there? I have a job.");
    expect(texts[1]).toMatch(/^[A-Z][a-z]+ .+\.$/);
    expect(texts[1]).not.toBe("Hey!");
  });
});

describe("after the ladder", () => {
  it("a bark naming a cut character is dropped; an ending naming a removed place is rebuilt", () => {
    const authored = fleshed();
    const gone = authored.npcs[2]!;
    authored.npcs[0]!.barks = [{ if: [], text: `${gone.name} owes me money.` }, { if: [], text: "Nice night for a drive." }];
    authored.open!.story!.endings[0]!.text = `${gone.name} runs the harbour now.`;
    const spec = structuredClone(authored);
    spec.npcs = spec.npcs.filter((n) => n.id !== gone.id);
    refreshText(spec, authored);
    expect(spec.npcs[0]!.barks!.map((b) => b.text)).toEqual(["Nice night for a drive."]);
    expect(spec.open!.story!.endings[0]!.text).toMatch(/^You did it: /);
  });
});

describe("protected names and the content review", () => {
  it("renames protected names in bystander lines and barks", () => {
    const s = fleshed();
    s.peds![0]!.lines = ["I saw Zorblax down by the docks."];
    s.npcs[0]!.barks = [{ if: [], text: "Zorblax owes me a car." }];
    const r = renameProtected(s, (t) => (/\bZorblax\b/.test(t) ? ["Zorblax"] : []));
    expect(r.spec.peds![0]!.lines![0]).not.toMatch(/Zorblax/);
    expect(r.spec.npcs[0]!.barks![0]!.text).not.toMatch(/Zorblax/);
    expect(r.renamed.map((x) => x.path)).toEqual(expect.arrayContaining(["peds[0].lines[0]", "npcs[0].barks[0].text"]));
  });

  it("the content review reads barks, bystander lines, acts and endings once each", () => {
    const s = fleshed();
    const paths = reviewStrings(s).map((x) => x.path);
    for (const p of ["npcs[0].barks[0].text", "peds[0].lines[0]", "open.story.acts[1].intro", "open.story.endings[0].text"]) expect(paths.filter((x) => x === p)).toHaveLength(1);
  });
});

describe("drive and steal lines follow the vehicle (#90)", () => {
  const drive = { type: "drive", ref: "", to: "palm_gazebo", n: 1 } as GameSpec["quests"][number]["stages"][number]["objective"];
  it("a game of mounts rides, a game of boats sails, the city still drives", () => {
    const city = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    expect(openStepPhrase(city, drive)).toBe("Drive to Palm Gazebo in Palm Heights");
    const mounts = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    for (const v of mounts.vehicles ?? []) v.kind = "mount";
    expect(openStepPhrase(mounts, drive)).toBe("Ride to Palm Gazebo in Palm Heights");
    expect(openStepPhrase(mounts, { ...drive, type: "steal", ref: "courier_van", to: "rooks_garage" })).toMatch(/^Steal the Courier Van and ride it to /);
    const boats = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    for (const v of boats.vehicles ?? []) v.kind = "boat";
    expect(openStepPhrase(boats, drive)).toBe("Sail to Palm Gazebo in Palm Heights");
    // A drive that names a kind uses that kind's verb.
    expect(openStepPhrase(city, { ...drive, ref: "mount" })).toBe("Ride to Palm Gazebo in Palm Heights");
  });

  it("the ridden line passes the plain-text checks", () => {
    const s = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    for (const v of s.vehicles ?? []) v.kind = "mount";
    const q = s.quests.find((x) => x.stages.some((st) => st.objective.type === "drive"))!;
    const st = q.stages.find((x) => x.objective.type === "drive")!;
    st.text = openStepPhrase(s, st.objective);
    expect(st.text).toMatch(/^Ride to /);
    expect(plainTextIssues(s).filter((i) => i.path.includes(q.id) && /stages/.test(i.path))).toEqual([]);
  });
});
