import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSkill, type Skill } from "./source";

const here = path.dirname(fileURLToPath(import.meta.url));
export const SKILLS_DIR = path.resolve(here, "../../../../skills");
export const BUNDLE_FILE = path.resolve(here, "bundle.gen.ts");

export function readSkillsDir(dir = SKILLS_DIR): Skill[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(dir, d.name, "SKILL.md")))
    .map((d) => parseSkill(readFileSync(path.join(dir, d.name, "SKILL.md"), "utf8"), d.name));
}
