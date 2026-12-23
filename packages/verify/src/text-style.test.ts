import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type TextDensity } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { collectText, plainTextIssues, type PlainCode } from "./text";
import { dropName, longestTurn, nameCounter, textKinds } from "./text-style";

const city = (density: TextDensity = "lean"): GameSpec => {
  const s = structuredClone(FIXTURES.open_saltmarrow!);
  s.meta.text = { voice: "plain", density };
  return s;
};
const at = (s: GameSpec, code: PlainCode) => plainTextIssues(s).filter((i) => i.code === code).map((i) => i.path);

describe("kinds of text", () => {
  it("cover strings by the same paths collectText uses, and leave names and looks out", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const known = new Map(collectText(spec).map((s) => [s.path, s.text]));
      const kinds = textKinds(spec);
      expect(kinds.length, name).toBeGreaterThan(40);
      for (const k of kinds) expect(known.get(k.path), `${name} ${k.path}`).toBe(k.text);
      expect(kinds.some((k) => /\.name$|\.tags$|^brief|bible|^meta\.(title|tone)/.test(k.path))).toBe(false);
      expect(new Set(kinds.map((k) => k.path)).size).toBe(kinds.length);
    }
  });

  it("give a player's line the choice kind, a call its caller and a found note the note kind", () => {
    const s = city();
    const d = s.dialogues[0]!;
    d.nodes[0]!.who = "player";
    s.quests[0]!.rewards.push({ do: "call", ref: s.npcs[1]!.id, n: 0, at: "", text: "Nice driving." });
    s.items[0]!.kind = "note";
    s.items[0]!.desc = "Meet me at the pier.";
    const kinds = textKinds(s);
    expect(kinds.find((k) => k.path === "dialogues[0].nodes[0].text")).toMatchObject({ kind: "choice", spoken: true });
    expect(kinds.find((k) => k.text === "Nice driving.")).toMatchObject({ kind: "call", spoken: true, speaker: s.npcs[1]!.name });
    expect(kinds.find((k) => k.path === "items[0].desc")?.kind).toBe("note");
  });
});

describe("the written-style checks", () => {
  it("run only for a written style", () => {
    const s = city("full");
    const codes = new Set(plainTextIssues(s).map((i) => i.code));
    for (const c of ["text.over_limit", "text.tell", "text.recites", "text.long_talk"] as const) expect(codes.has(c)).toBe(false);
    delete s.meta.text;
    expect(plainTextIssues(s)).toEqual(plainTextIssues(FIXTURES.open_saltmarrow!));
  });

  it("retire the checks that asked for more words", () => {
    const s = city();
    s.quests[0]!.title = "Cold Start";
    s.regions[0]!.intro = "Rain on tin.";
    for (const d of s.dialogues) for (const n of d.nodes) n.text = `The rent went up in ${n.id}.`;
    const codes = plainTextIssues(s);
    for (const c of ["text.quest_giver_vague", "text.shop_vague", "text.region_intro", "text.wordy"]) expect(codes.some((i) => i.code === c), c).toBe(false);
    expect(codes.some((i) => i.code === "text.no_verb" && /title$/.test(i.path))).toBe(false);
    s.quests[0]!.stages[0]!.text = "The van waits";
    expect(at(s, "text.no_verb")).toContain("quests[0].stages[0].text");
  });

  it("text.over_limit: words, sentences, intro lines and banners", () => {
    const s = city();
    s.win.text = "One. Two. Three.";
    s.lose.text = "The harbour keeps you.";
    s.text.intro = ["The harbour froze.", "Nobody left."];
    s.regions[0]!.intro = s.regions[0]!.name;
    s.regions[1]!.intro = `${s.regions[1]!.name}: gulls.`;
    s.regions[2]!.intro = "";
    const hit = at(s, "text.over_limit");
    expect(hit).toEqual(expect.arrayContaining(["win.text", "text.intro", "regions[1].intro"]));
    for (const p of ["lose.text", "regions[0].intro", "regions[2].intro", "text.intro[0]"]) expect(hit).not.toContain(p);
    s.meta.text!.density = "bare";
    s.quests[0]!.desc = "Rent is due.";
    expect(at(s, "text.over_limit")).toContain("quests[0].desc");
  });

  it("text.tell: one issue a string, and a name is never a tell", () => {
    const s = city();
    s.win.text = "You must embark on an ancient journey!!";
    s.npcs[0]!.name = "Ancient Shadows of Fate";
    s.lose.text = "Ancient Shadows of Fate won.";
    s.text.goal = "Beat Cole, Dunn and Marsh.";
    const hit = plainTextIssues(s).filter((i) => i.code === "text.tell");
    expect(hit.filter((i) => i.path === "win.text")).toHaveLength(1);
    expect(hit.some((i) => i.path === "lose.text" || i.path === "text.goal")).toBe(false);
  });

  it("text.recites: counts names, not the speaker's or the player's, and catches a title read out", () => {
    const s = city();
    const d = s.dialogues.findIndex((x) => s.npcs.some((n) => n.dialogue === x.id));
    const me = s.npcs.find((n) => n.dialogue === s.dialogues[d]!.id)!;
    const node = s.dialogues[d]!.nodes[0]!;
    node.who = me.id;
    const path = `dialogues[${d}].nodes[0].text`;
    const [a, b, c] = s.regions.map((r) => r.name) as [string, string, string];
    node.text = `${s.player.name}, ${me.name} knows ${a} and ${b}.`;
    expect(at(s, "text.recites")).not.toContain(path);
    node.text = `I know ${a} and ${b}. I hate ${c}.`;
    expect(at(s, "text.recites")).toContain(path);
    node.text = `${s.quests[0]!.title}: be quick.`;
    expect(at(s, "text.recites")).toContain(path);
  });

  it("text.same_shape: one speaker opening twice the same way, or three lines across the game", () => {
    const s = city();
    for (const d of s.dialogues) for (const n of d.nodes) n.text = "";
    for (const n of s.npcs) n.barks = [];
    s.peds = [];
    const [a, b, c] = s.npcs;
    a!.barks = [{ if: [], text: "I can pay you Friday." }, { if: [], text: "I can wait a day." }, { if: [], text: "Rent is due." }];
    expect(at(s, "text.same_shape")).toEqual(["npcs[0].barks[1].text"]);
    a!.barks = [{ if: [], text: "Nobody saw the van leave." }];
    b!.barks = [{ if: [], text: "Nobody saw the van come back." }];
    c!.barks = [{ if: [], text: "Nobody saw the van at all." }, { if: [], text: "The van is late." }, { if: [], text: "The van is full again." }];
    expect(at(s, "text.same_shape")).toEqual(["npcs[2].barks[0].text"]);
    s.meta.text = { voice: "plain", density: "full" };
    expect(at(s, "text.same_shape")).toEqual([]);
  });

  it("text.same_shape: a speaker who calls the player by name a second time", () => {
    const s = city();
    for (const n of s.npcs) n.barks = [];
    const me = s.player.name;
    s.npcs[0]!.barks = [{ if: [], text: `${me}, the van is late.` }, { if: [], text: `Rent is due, ${me}.` }, { if: [], text: `Nobody asked ${me} to come.` }];
    expect(at(s, "text.same_shape")).toEqual(["npcs[0].barks[1].text"]);
    expect(dropName(`Rent is due, ${me}.`, me)).toBe("Rent is due.");
    expect(dropName(`${me}, the van is late.`, me)).toBe("The van is late.");
    expect(dropName(`Nobody asked ${me} to come.`, me)).toBe(`Nobody asked ${me} to come.`);
  });

  it("text.long_talk: lines in a row before a choice or the end", () => {
    const s = city();
    const d = s.dialogues[0]!;
    const base = { ...d.nodes[0]!, who: s.npcs[0]!.id, do: [], choices: [] };
    const line = (id: string, next: string) => ({ ...base, id, next, text: `The rent is due ${id}.` });
    d.starts = [{ node: "a", if: [] }];
    d.nodes = [line("a", "b"), line("b", "end")];
    expect(longestTurn(d)).toBe(2);
    expect(at(s, "text.long_talk")).not.toContain("dialogues[0]");
    d.nodes = [line("a", "b"), line("b", "c"), line("c", "a")];
    expect(longestTurn(d)).toBe(3);
    expect(at(s, "text.long_talk")).toContain("dialogues[0]");
  });

  it("counts a long name once and a person by either name", () => {
    const s = parseSpec(FIXTURES.open_saltmarrow!);
    s.npcs[0]!.name = "Rosa Quill";
    s.regions[0]!.name = "Rosa's Saloon";
    const named = nameCounter(s);
    expect(named("Rosa Quill said Quill is out.")).toHaveLength(1);
    expect(named("Meet at Rosa’s Saloon.")).toHaveLength(1);
    expect(named("Rosa left the Rosa's Saloon lights on.")).toHaveLength(2);
  });
});
