import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const LOCK_FILE = "files.lock";

export interface Locked { sha256: string; size: number }
export interface LockIssue { file: string; problem: "missing" | "changed" | "not locked" }

const BOOKKEEPING = new Set(["manifest.json", "ledger.jsonl", LOCK_FILE]);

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
