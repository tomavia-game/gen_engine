import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

export interface Provenance {
  code: string;
  library: string;
  dirty: boolean;
}

export const DRY_PROVENANCE: Provenance = { code: "dry", library: "dry", dirty: false };

const git = (repo: string, args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

export function provenance(repo: string): Provenance {
  let code = "unknown";
  let dirty = false;
  try {
    code = git(repo, ["rev-parse", "HEAD:packages"]).trim();
    dirty = git(repo, ["status", "--porcelain", "--", "packages", "library/manifest.json"]).trim().length > 0;
  } catch {
    code = "unknown";
  }
  let library = "unknown";
  try {
    library = createHash("sha256").update(readFileSync(path.join(repo, "library/manifest.json"))).digest("hex");
  } catch {
    library = "unknown";
  }
  return { code, library, dirty };
}
