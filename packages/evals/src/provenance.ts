/**
 * What a run's results depend on besides the model: the code under `packages/` and the art library.
 *
 * The commit is not used for this: it changes with every docs or results commit, so two runs on the
 * same code would look different. The git tree hash of `packages/` changes only when a file under it
 * does, and the same checkout gives the same hash in Actions and in the workspace. The library is the
 * sha256 of `library/manifest.json`, which lists every asset with its tags and files.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

export interface Provenance {
  /** `git rev-parse HEAD:packages`, or "unknown" outside a git checkout. */
  code: string;
  /** sha256 of library/manifest.json, or "unknown" when it cannot be read. */
  library: string;
  /** True when `packages/` or the manifest has uncommitted changes (the tree hash then does not describe what ran). */
  dirty: boolean;
}

/** The fixed values of a dry run, so two dry runs stay byte-identical whatever the checkout. */
export const DRY_PROVENANCE: Provenance = { code: "dry", library: "dry", dirty: false };

const git = (repo: string, args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

export function provenance(repo: string): Provenance {
  let code = "unknown";
  let dirty = false;
  try {
    code = git(repo, ["rev-parse", "HEAD:packages"]).trim();
    // packages/evals/out and other ignored folders do not show here; only tracked or untracked source does.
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
