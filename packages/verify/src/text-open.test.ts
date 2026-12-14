/**
 * Q2: the text checks cover the text the fleshing-out round added: barks, bystander lines,
 * notes, call lines, act titles and intros, endings, side job, property and animal names.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OBJECTIVES, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { checkText, collectText, plainTextIssues, readableText, startsWithVerb } from "./text";
import { staticCheck } from "./static";
import { openFixture } from "./open/testkit";
import type { TextFinder } from "./context";

/** The city fixture with one of everything new written into it. */
function fleshed(): GameSpec {
  const s = openFixture("open_saltmarrow");
  s.npcs[0]!.barks = [{ if: [], text: "Nice night for a drive." }];
  s.peds![0]!.lines = ["The fish market smells worse in summer."];
  s.items.push({ id: "harbour_note", name: "Torn Note", kind: "note", desc: "The crates come in at dawn.", n: 0, ref: "", look: { tags: "a torn note" } } as GameSpec["items"][number]);
  s.open!.story = {
    acts: [{ title: "Small Change", intro: "You need a car and a name in this town." }, { title: "Hot Water", intro: "The gulls want you gone." }],
    endings: [{ id: "crowned", title: "Harbour Boss", text: "The harbour is yours, and the gulls answer to you now.", if: [] }],
    rival: "",
  };
  s.jobs = [{ id: "cab", name: "Night Cab", kind: "taxi", vehicle: "", at: "", faction: "", target: "", item: "", pay: 2, regions: [] }];
  s.properties = [{ id: "loft", name: "Dock Loft", at: s.regions[0]!.landmarks[0]!.id, price: 2, income: 0, safehouse: true, vehicle: "" }];
  s.creatures = [{ id: "gull", name: "Dock Gull", kind: "prey", look: { tags: "a grey gull" }, regions: [], abundance: 2, hp: 1, drops: [], food: "", gives: "", vehicle: "", bite: 0, night: false }];
  s.quests[0]!.stages[0]!.begin = [...(s.quests[0]!.stages[0]!.begin ?? []), { do: "call", ref: s.npcs[0]!.id, n: 0, at: "", text: "Got a job for you. Come see me." }];
  return s;
}

describe("collectText covers the new text", () => {
  it("lists barks, bystander lines, notes, calls, acts, endings and the new tables", () => {
    const s = fleshed();
    const paths = new Map(collectText(s).map((x) => [x.path, x]));
    for (const p of ["npcs[0].barks[0].text", "peds[0].lines[0]", "open.story.acts[0].title", "open.story.acts[1].intro", "open.story.endings[0].title",
      "open.story.endings[0].text", "jobs[0].name", "properties[0].name", "creatures[0].name", "creatures[0].look.tags", `items[${s.items.length - 1}].desc`]) {
      expect(paths.has(p), p).toBe(true);
    }
    expect([...paths.keys()].some((p) => /^quests\[0\]\.stages\[0\]\.begin\[\d+\]\.text$/.test(p))).toBe(true);
    // Optional content is never a blocking "required" string.
    expect(paths.get("npcs[0].barks[0].text")).toMatchObject({ required: false, max: 100 });
    expect(paths.get("open.story.endings[0].text")).toMatchObject({ required: false, max: 240 });
    // Barks and endings are read in play, so stale-name checks look at them.
    expect(readableText(s).some((x) => x.path === "npcs[0].barks[0].text")).toBe(true);
  });

  it("the protected-name check and the length limits reach them", () => {
    const s = fleshed();
    s.npcs[0]!.barks![0]!.text = "I drove in Zorblax once.";
    s.open!.story!.endings[0]!.title = "E".repeat(60);
    const finder: TextFinder = (t) => (/\bZorblax\b/.test(t) ? [{ match: "Zorblax" }] : []);
    expect(checkText(collectText(s), finder)).toMatchObject([{ code: "text.protected_name", path: "npcs[0].barks[0].text" }]);
    const long = collectText(s).filter((x) => x.text.length > x.max).map((x) => x.path);
    expect(long).toEqual(["open.story.endings[0].title"]);
  });
});

describe("plain-text rules for the new text", () => {
  const codesAt = (s: GameSpec, path: string) => plainTextIssues(s).filter((i) => i.path === path).map((i) => i.code);

  it("well-written new text passes", () => {
    const s = fleshed();
    const fresh = plainTextIssues(s).filter((i) => /barks|lines|open\.story|begin/.test(i.path));
    expect(fresh).toEqual([]);
  });

  it("barks and bystander lines are small talk: an instruction naming a place or person is reported", () => {
    const s = fleshed();
    const place = s.regions[1]!.landmarks[0]!.name;
    s.npcs[0]!.barks![0]!.text = `Head to ${place} and wait for me.`;
    s.peds![0]!.lines = [`You need to talk to ${s.npcs[1]!.name}.`, "Watch it!", "Lovely weather... for ducks."];
    expect(codesAt(s, "npcs[0].barks[0].text")).toEqual(["text.small_talk"]);
    expect(codesAt(s, "peds[0].lines[0]")).toEqual(["text.small_talk"]);
    expect(codesAt(s, "peds[0].lines[1]")).toEqual(["text.filler_line"]);
    expect(codesAt(s, "peds[0].lines[2]")).toEqual(["text.filler_line"]);
    // An imperative with no place or person in it is just talk.
    s.npcs[0]!.barks![0]!.text = "Get off the road, you maniac.";
    expect(codesAt(s, "npcs[0].barks[0].text")).toEqual([]);
  });

  it("act intros, endings and calls are full, plain sentences", () => {
    const s = fleshed();
    s.open!.story!.acts[1]!.intro = "And then...";
    s.open!.story!.endings[0]!.text = "";
    s.open!.story!.acts[0]!.title = "";
    const call = s.quests[0]!.stages[0]!.begin!.length - 1;
    s.quests[0]!.stages[0]!.begin![call]!.text = "Kid... you there?";
    expect(codesAt(s, "open.story.acts[1].intro")).toEqual(["text.filler_line"]);
    expect(codesAt(s, "open.story.acts[0].title")).toEqual(["text.filler_line"]);
    expect(codesAt(s, "open.story.endings[0].text")).toEqual(["text.filler_line"]);
    expect(codesAt(s, `quests[0].stages[0].begin[${call}].text`)).toEqual(["text.filler_line"]);
  });

  it("a note that trails off is reported", () => {
    const s = fleshed();
    s.items.at(-1)!.desc = "The crates come in at...";
    expect(codesAt(s, `items[${s.items.length - 1}].desc`)).toEqual(["text.filler_line"]);
  });
});

describe("objective verbs (#115)", () => {
  it("\"Tame an animal\" starts with a verb, and so does every objective the engine names", () => {
    const s = openFixture("open_sundered_vale");
    s.quests[0]!.stages[0]!.text = "Tame an animal";
    s.quests[0]!.stages[0]!.objective = { type: "tame", ref: "", to: "", n: 1 };
    expect(plainTextIssues(s).filter((i) => i.path === "quests[0].stages[0].text" && i.code === "text.no_verb")).toEqual([]);
    for (const k of Object.keys(OBJECTIVES)) if (k !== "choice" && k !== "job") expect(startsWithVerb(`${k} the thing`, true), k).toBe(true);
    for (const w of ["Discover a ruin", "Tail Vesh to the docks", "Sail to Pier Nine", "Finish 3 fares for Night Cab", "Make the Stone Pick"]) expect(startsWithVerb(w, true), w).toBe(true);
  });

  it("in a regional game the engine's open-world verbs are not a title's verb: \"Race Day\" is still not an instruction", () => {
    for (const w of ["Race Day", "Tail of the Comet", "Make Haste", "Craft Fair", "Tame Hearts", "Ride Home", "Discover Hour"]) expect(startsWithVerb(w), w).toBe(false);
    const s = parseSpec(FIXTURES.top_lanternfox!);
    s.quests[0]!.title = "Race Day";
    expect(plainTextIssues(s).filter((i) => i.path === "quests[0].title").map((i) => i.code)).toEqual(["text.no_verb"]);
    // An open world's mission title is a name on the offer card and is not asked to be an instruction.
    const o = openFixture("open_saltmarrow");
    const mi = o.quests.findIndex((q) => q.mission);
    o.quests[mi]!.title = "Race the Harbour Loop";
    expect(plainTextIssues(o).filter((i) => i.path === `quests[${mi}].title`)).toEqual([]);
  });

  it("the shipped Woolwind no longer warns no_verb on its tame stage; the untargeted tame is its own warning", () => {
    const s = parseSpec(JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "pipeline", "src", "testing", "study", "sky-shepherd.spec.json"), "utf8")));
    const qi = s.quests.findIndex((q) => q.stages.some((st) => st.text === "Tame an animal"));
    const si = s.quests[qi]!.stages.findIndex((st) => st.text === "Tame an animal");
    const issues = staticCheck(s).issues;
    expect(issues.filter((i) => i.code === "text.no_verb" && i.path === `quests[${qi}].stages[${si}].text`)).toEqual([]);
    expect(issues.filter((i) => i.code === "wild.tame_any").map((i) => i.path)).toEqual([`quests[${qi}].stages[${si}].objective.ref`]);
  });
});
