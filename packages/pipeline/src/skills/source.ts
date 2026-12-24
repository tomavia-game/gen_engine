export interface Skill {
  name: string;
  description: string;
  body: string;
}

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function parseSkill(md: string, folder?: string): Skill {
  const text = md.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${folder ?? "skill"}: SKILL.md must start with YAML front matter between --- lines`);
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split("\n")) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    let v = kv[2]!.trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    meta[kv[1]!] = v;
  }
  const name = meta.name ?? "";
  const description = meta.description ?? "";
  if (!NAME.test(name)) throw new Error(`${folder ?? "skill"}: front matter needs a name in lower-case-hyphen form, got "${name}"`);
  if (folder && folder !== name) throw new Error(`${folder}: the skill name "${name}" must equal its folder name`);
  if (!description) throw new Error(`${name}: front matter needs a description saying when to use the skill`);
  const body = m[2]!.trim();
  if (!body) throw new Error(`${name}: the skill has no body`);
  return { name, description, body };
}

export function renderBundle(skills: readonly Skill[]): string {
  const sorted = [...skills].sort((a, b) => a.name.localeCompare(b.name));
  const entries = sorted.map((s) => `  {\n    name: ${JSON.stringify(s.name)},\n    description: ${JSON.stringify(s.description)},\n    body: ${JSON.stringify(s.body)},\n  },`);
  return [
    'import type { Skill } from "./source";',
    "",
    "export const SKILLS: readonly Skill[] = [",
    ...entries,
    "];",
    "",
  ].join("\n");
}
