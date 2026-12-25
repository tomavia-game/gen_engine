import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VOICE_CARDS, findProtectedNames, namePool } from "@gen/design";
import { SENTENCE_LIMITS, splitSentences, wordCount } from "@gen/spec";
import { beyondRhythm, overusedName, signsIn } from "@gen/verify";
import { BUNDLE_FILE, readSkillsDir } from "./files";
import { allSkills, getSkill, skillsBlock } from "./index";
import { parseSkill, renderBundle } from "./source";
import { OPEN_STAGE_SKILLS, PROMPT_STAGES, STAGE_SKILLS, stageSkills } from "../prompts/skills";

const WRITING_SKILLS = [
  "writing-objectives", "writing-briefings", "writing-directive-dialogue", "writing-feedback-text", "writing-item-and-ability-text", "writing-endings",
] as const;

function quotedExamples(body: string, side: "Before" | "After"): string[] {
  const line = new RegExp(`^\\s*(?:- )?${side}(?: \\([^)]*\\))?: "([^"]*)"$`, "gm");
  return [...body.matchAll(line)].map((m) => m[1]!);
}

describe("skills bundle", () => {
  it("matches skills/*/SKILL.md (run `pnpm --filter @gen/pipeline skills` after editing a skill)", () => {
    expect(readFileSync(BUNDLE_FILE, "utf8")).toBe(renderBundle(readSkillsDir()));
  });

  it("has the house skill and the six writing skills with descriptions, rules and before-and-after examples", () => {
    for (const n of ["plain-game-language", ...WRITING_SKILLS]) {
      const s = getSkill(n);
      expect(s.description.length, n).toBeGreaterThan(40);
      expect(s.body, n).toMatch(/^## (?:Rules|Titles|Who says what)$/m);
      expect(s.body, n).toMatch(/^## Before and after$/m);
      expect(quotedExamples(s.body, "Before").length, n).toBeGreaterThanOrEqual(4);
      expect(quotedExamples(s.body, "After").length, n).toBeGreaterThanOrEqual(4);
    }
    expect(getSkill("plain-game-language").body).toMatch(/## Checklist/);
  });

  it("puts the stakes in front of every stage that decides the story", () => {
    const { body } = getSkill("story-stakes");
    expect(body).toMatch(/^## Rules$/m);
    expect(quotedExamples(body, "After").length).toBeGreaterThanOrEqual(4);
    for (const st of ["brief", "brief_open", "story", "missions"] as const) expect(stageSkills(st, true), st).toContain('<skill name="story-stakes">');
  });

  it("writes every After line of a writing skill as one quoted line, so the checks below read it", () => {
    for (const n of ["plain-game-language", ...WRITING_SKILLS]) {
      const { body } = getSkill(n);
      expect(quotedExamples(body, "After").length, n).toBe((body.match(/^\s*(?:- )?After\b/gm) ?? []).length);
    }
  });

  it("shows After lines that keep the house voice", () => {
    for (const s of allSkills()) {
      for (const line of quotedExamples(s.body, "After")) {
        expect(signsIn(line, { spoken: true }).map((h) => h.sign), `${s.name}: ${line}`).toEqual([]);
        expect(wordCount(line), `${s.name}: ${line}`).toBeLessThanOrEqual(SENTENCE_LIMITS.lean.byKind.dialogue.words);
      }
    }
  });

  it("shows voices in lines that keep the house voice too, and none of them clipped", () => {
    const lines = Object.values(VOICE_CARDS).flatMap((c) => Object.values(c.lines));
    for (const line of lines) {
      expect(signsIn(line, { spoken: true }).map((h) => h.sign), line).toEqual([]);
      expect(splitSentences(line).length, line).toBeLessThanOrEqual(SENTENCE_LIMITS.lean.byKind.dialogue.sentences);
    }
    expect(beyondRhythm(lines)).toEqual([]);
  });

  it("deals no name that our games already use too much", () => {
    expect(namePool().filter((n) => overusedName(n))).toEqual([]);
  });

  it("puts the signs of machine writing in front of every stage that writes for the player", () => {
    for (const st of ["brief", "narrative", "tables", "text_repair", "story", "missions"] as const) expect(stageSkills(st, true), st).toContain('<skill name="signs-of-ai-writing">');
  });

  it("quotes nothing from the game the owner judges the variants on", () => {
    for (const s of allSkills()) {
      for (const name of ["Rosa Quill", "Dry Gulch", "Cornelius Vane", "Wade Cutter"]) expect(`${s.description}\n${s.body}`, s.name).not.toContain(name);
    }
  });

  it("keeps each writing skill short", () => {
    for (const n of WRITING_SKILLS) expect(getSkill(n).body.split(/\s+/).length, n).toBeLessThanOrEqual(720);
  });

  it("has the open-world design skills, each loaded by at least one stage of an open world", () => {
    const open = ["openworld-layout", "mission-design", "mission-chains", "sandbox-systems", "survival-loop", "traversal-vehicles", "openworld-onboarding", "side-activities"];
    const loaded = new Set(PROMPT_STAGES.flatMap((st) => [...STAGE_SKILLS[st], ...OPEN_STAGE_SKILLS[st]]));
    for (const n of open) {
      const s = getSkill(n);
      expect(s.description.length, n).toBeGreaterThan(80);
      expect(s.body, n).toMatch(/## What it decides/);
      expect(s.body, n).toMatch(/## Hard rules/);
      expect(s.body, n).toMatch(/## Checklist/);
      expect((s.body.match(/^\s*After/gm) ?? []).length, n).toBeGreaterThanOrEqual(3);
      expect(loaded.has(n), `${n} is loaded by no stage`).toBe(true);
    }
    expect(stageSkills("brief", true).startsWith(stageSkills("brief"))).toBe(true);
    expect(stageSkills("brief", true)).toContain('<skill name="openworld-layout">');
    expect(stageSkills("brief")).not.toContain("openworld-layout");
    expect(stageSkills("missions", true)).toContain('<skill name="mission-design">');
  });

  it("names no existing game, character or franchise", () => {
    for (const s of allSkills()) expect(findProtectedNames(`${s.description}\n${s.body}`), s.name).toEqual([]);
  });

  it("every stage declares only skills that exist, and its block is byte-stable", () => {
    for (const st of PROMPT_STAGES) {
      for (const n of STAGE_SKILLS[st]) expect(() => getSkill(n)).not.toThrow();
      expect(stageSkills(st)).toBe(stageSkills(st));
    }
    expect(stageSkills("narrative")).toContain('<skill name="writing-directive-dialogue">');
    expect(stageSkills("comprehension")).toBe("");
    expect(() => skillsBlock(["no-such-skill"])).toThrow(/unknown skill/);
  });

  it("rejects malformed skill files", () => {
    expect(() => parseSkill("no front matter")).toThrow(/front matter/);
    expect(() => parseSkill("---\nname: Bad Name\ndescription: x\n---\nbody")).toThrow(/lower-case/);
    expect(() => parseSkill("---\nname: a-b\ndescription: when\n---\nbody", "other")).toThrow(/folder/);
    expect(() => parseSkill("---\nname: a-b\n---\nbody")).toThrow(/description/);
    expect(parseSkill('---\nname: a-b\ndescription: "Use when x."\n---\n\n# A\ntext\n')).toEqual({ name: "a-b", description: "Use when x.", body: "# A\ntext" });
  });
});
