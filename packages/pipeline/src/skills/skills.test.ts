import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findProtectedNames } from "@gen/design";
import { BUNDLE_FILE, readSkillsDir } from "./files";
import { allSkills, getSkill, skillsBlock } from "./index";
import { parseSkill, renderBundle } from "./source";
import { OPEN_STAGE_SKILLS, PROMPT_STAGES, STAGE_SKILLS, stageSkills } from "../prompts/skills";

describe("skills bundle", () => {
  it("matches skills/*/SKILL.md (run `pnpm --filter @gen/pipeline skills` after editing a skill)", () => {
    expect(readFileSync(BUNDLE_FILE, "utf8")).toBe(renderBundle(readSkillsDir()));
  });

  it("has the writing skills with descriptions, bodies and before-and-after examples", () => {
    const names = allSkills().map((s) => s.name);
    for (const n of ["plain-game-language", "writing-objectives", "writing-briefings", "writing-directive-dialogue", "writing-feedback-text", "writing-item-and-ability-text", "writing-endings"]) {
      expect(names).toContain(n);
      const s = getSkill(n);
      expect(s.description.length).toBeGreaterThan(40);
      expect(s.body).toMatch(/## Hard rules/);
      expect(s.body).toMatch(/## Checklist/);
      expect((s.body.match(/^\s*After/gm) ?? []).length).toBeGreaterThanOrEqual(3);
    }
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
    // Ordinary games' prompts are unchanged; open worlds add a design block.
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
