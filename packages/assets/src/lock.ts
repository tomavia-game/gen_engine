/**
 * The library's lock: every art file with its size and sha256, in `library/files.lock`.
 *
 * Why. A published game is immutable JSON that carries its own copy of each picture's manifest entry (file, size,
 * frames), and the browser cuts the file it loads by those stored frames. Library files are uploaded to the CDN
 * as immutable for a year. So a file whose bytes change under its old name cuts sprites wrongly in every stored
 * game that uses it, and a file that disappears leaves them blank. The rule: a library file that has been locked
 * never changes its bytes and never disappears. A redraw keeps its asset id and gets a NEW file name
 * (`<id>_r1.webp`, then `_r2`); the manifest entry points at the new file; the old file stays.
 *
 * The lock only grows: `appendLock` adds the files that are not in it and refuses to go on when a locked file is
 * missing or differs. `checkLock` is what the test runs over the whole library (166 MB hashes in about a second).
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const LOCK_FILE = "files.lock";

export interface Locked { sha256: string; size: number }
export interface LockIssue { file: string; problem: "missing" | "changed" | "not locked" }

/** Files of the library folder that are bookkeeping, not art. */
const BOOKKEEPING = new Set(["manifest.json", "ledger.jsonl", LOCK_FILE]);

/** Every art file under the library, as library-relative paths with forward slashes, sorted. */
export function libraryFiles(library: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, rel: string) => {
    for (const name of readdirSync(dir).sort()) {
      const r = rel ? `${rel}/${name}` : name;
      if (!rel && (BOOKKEEPING.has(name) || name === "_jobs" || name.startsWith("."))) continue;
      if (statSync(join(dir, name)).isDirectory()) walk(join(dir, name), r);
      else out.push(r);
    }
  };
  walk(library, "");
  return out;
}

export function hashFile(path: string): Locked {
  const bytes = readFileSync(path);
  return { sha256: createHash("sha256").update(bytes).digest("hex"), size: bytes.length };
}

/** The lock as written: one line per file, `sha256 size path`. A path listed twice is a corrupt lock. */
export function readLock(library: string): Map<string, Locked> {
  const lock = new Map<string, Locked>();
  const path = join(library, LOCK_FILE);
  if (!existsSync(path)) return lock;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const m = /^([0-9a-f]{64}) (\d+) (.+)$/.exec(line);
    if (!m) throw new Error(`${LOCK_FILE}: unreadable line "${line.slice(0, 80)}"`);
    if (lock.has(m[3]!)) throw new Error(`${LOCK_FILE}: ${m[3]} is listed twice`);
    lock.set(m[3]!, { sha256: m[1]!, size: Number(m[2]) });
  }
  return lock;
}

/** What is wrong between the lock and the folder: locked files missing or changed, and files not locked yet. */
export function checkLock(library: string, lock = readLock(library)): LockIssue[] {
  const issues: LockIssue[] = [];
  const present = new Set(libraryFiles(library));
  for (const [file, want] of lock) {
    if (!present.has(file)) issues.push({ file, problem: "missing" });
    else {
      const got = hashFile(join(library, file));
      if (got.size !== want.size || got.sha256 !== want.sha256) issues.push({ file, problem: "changed" });
    }
  }
  for (const file of present) if (!lock.has(file)) issues.push({ file, problem: "not locked" });
  return issues;
}

/**
 * Lock the files that are not locked yet. Appends only; never rewrites a line. Throws, changing nothing, when a
 * locked file is missing or its bytes differ: that is a mistake to undo (restore the file, give the new art a new
 * name), not something to record.
 */
export function appendLock(library: string): string[] {
  const issues = checkLock(library);
  const broken = issues.filter((i) => i.problem !== "not locked");
  if (broken.length) throw new Error(`locked library files must not change or disappear: ${broken.map((i) => `${i.file} (${i.problem})`).join(", ")}`);
  const fresh = issues.map((i) => i.file);
  if (fresh.length) {
    const path = join(library, LOCK_FILE);
    const needsBreak = existsSync(path) && !readFileSync(path, "utf8").endsWith("\n") && statSync(path).size > 0;
    appendFileSync(path, (needsBreak ? "\n" : "") + fresh.map((f) => { const h = hashFile(join(library, f)); return `${h.sha256} ${h.size} ${f}`; }).join("\n") + "\n");
  }
  return fresh;
}

/**
 * The file name a picture may be written to. Its own name when that name is not locked. When it is locked: the
 * newest redraw (`_rN`) if that already holds these very bytes (a reprocess writes nothing new), else the next
 * free `_rN`. Once a redraw exists the base name is retired for good: the entry never moves back to it, even if
 * the base file holds the same bytes (the chef's old name does, and stored games must not be sent back to a name
 * that caches hold with another picture).
 */
export function freeFile(library: string, file: string, bytes: Uint8Array, lock = readLock(library)): string {
  const dot = file.lastIndexOf(".");
  const stem = file.slice(0, dot).replace(/_r\d+$/, ""), ext = file.slice(dot);
  const base = `${stem}${ext}`;
  const same = (f: string): boolean => {
    const l = lock.get(f);
    if (l) return l.size === bytes.length && l.sha256 === createHash("sha256").update(bytes).digest("hex");
    return existsSync(join(library, f)) && Buffer.compare(readFileSync(join(library, f)), bytes) === 0;
  };
  const taken = (f: string) => lock.has(f) || existsSync(join(library, f));
  let newest = 0;
  for (let n = 1; taken(`${stem}_r${n}${ext}`); n++) newest = n;
  if (!newest) return !lock.has(base) || same(base) ? base : `${stem}_r1${ext}`;
  return same(`${stem}_r${newest}${ext}`) ? `${stem}_r${newest}${ext}` : `${stem}_r${newest + 1}${ext}`;
}
