/**
 * Skills the pipeline's model stages load into their prompts.
 *
 * A skill is a writing (or design) guide kept as `skills/<name>/SKILL.md` at
 * the repository root, shared with coding agents through `.claude/skills`.
 * Stages declare the skills they load by name (`prompts/skills.ts`); the
 * bodies go into the stage's cached system prompt. Adding a skill needs no
 * change here: add the folder, run `pnpm --filter @gen/pipeline skills`, and
 * name it in a stage's list.
 */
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

/**
 * The prompt block for a list of skills: each body inside a <skill> tag, in
 * the order given. Byte-stable for a given list, so it can sit in a cached
 * system prompt.
 */
export function skillsBlock(names: readonly string[]): string {
  if (!names.length) return "";
  const parts = names.map((n) => {
    const s = getSkill(n);
    return `<skill name="${s.name}">\n${s.body}\n</skill>`;
  });
  return `# Writing skills\nFollow these skills for every player-facing line you write. Where a skill and any other guidance disagree about wording, the skill wins.\n\n${parts.join("\n\n")}`;
}
