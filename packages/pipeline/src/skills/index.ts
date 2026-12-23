import { SKILLS } from "./bundle.gen";
import type { Skill } from "./source";

export type { Skill } from "./source";

const byName = new Map(SKILLS.map((s) => [s.name, s]));

export function allSkills(): readonly Skill[] {
  return SKILLS;
}

export function getSkill(name: string): Skill {
  const s = byName.get(name);
  if (!s) throw new Error(`unknown skill "${name}"; known: ${[...byName.keys()].join(", ")}`);
  return s;
}

export function skillsBlock(names: readonly string[]): string {
  if (!names.length) return "";
  return `# Writing skills\nFollow these skills for every player-facing line you write. Where a skill and any other guidance disagree about wording, the skill wins.\n\n${bodies(names)}`;
}

export function designSkillsBlock(names: readonly string[]): string {
  if (!names.length) return "";
  return `# Design skills\nFollow these skills when you decide what this game contains. They use the engine vocabulary above.\n\n${bodies(names)}`;
}

function bodies(names: readonly string[]): string {
  return names
    .map((n) => {
      const s = getSkill(n);
      return `<skill name="${s.name}">\n${s.body}\n</skill>`;
    })
    .join("\n\n");
}
