import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSet, SET_ID, type ReadRepo, type VariantSet } from "./set";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");

export interface RepoFiles {
  root: string;
  read: ReadRepo;
  write(path: string, text: string): void;
  remove(path: string): void;
  list(dir: string): string[];
}

export function repoFiles(root: string = REPO_ROOT): RepoFiles {
  const at = (p: string) => join(root, p);
  return {
    root,
    read: (p) => (existsSync(at(p)) ? readFileSync(at(p), "utf8") : null),
    write: (p, text) => {
      mkdirSync(dirname(at(p)), { recursive: true });
      writeFileSync(at(p), text);
    },
    remove: (p) => rmSync(at(p), { force: true }),
    list: (dir) => (existsSync(at(dir)) ? readdirSync(at(dir)).sort() : []),
  };
}

export function listSets(files: Pick<RepoFiles, "list" | "read">): string[] {
  return files.list("variants").filter((name) => SET_ID.test(name) && files.read(`variants/${name}/set.json`) !== null);
}

export function setsNamed(names: string[] | "all", files: Pick<RepoFiles, "list" | "read">): VariantSet[] {
  if (names === "all") return listSets(files).map((id) => loadSet(id, files.read)).filter((s) => !s.example);
  return [...new Set(names)].map((id) => loadSet(id, files.read));
}
