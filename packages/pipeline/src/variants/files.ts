import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReadRepo } from "./set";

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
