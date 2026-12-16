// Prove that each root cause in docs/study/ROOT-CAUSES.md is caught by its check: take the test files
// an entry's "Check:" line names, as they are on the ref that holds the fix, copy only those tests
// (and the test-only helpers, fixtures and study data they need) onto a clean checkout of the round's
// base commit, run them there and record whether they fail.
//
//   node scripts/study/prove-causes.mjs [--only '#39,#58'] [--base f6758bc6]
//        [--ref origin/claude/dazzling-turing-xmvez6] [--timeout 300] [--scratch <dir>]
//        [--fix-check] [--cleanup] [--plan] [--report]
//
// Classes per entry:
//   fails on the base      a named test fails there by assertion (or by an error that is not a
//                          missing symbol); the check catches the cause
//   passes on the base     every named test passes there: the test does not prove the cause
//   cannot run there       the file cannot be collected or its tests stop on code the base lacks
//                          (an import that does not resolve, a missing export)
//   timed out on the base  the per-file cap (default 300 s) ran out first
//   no test named          the Check line names no test file
//   named test not found on any ref
//
// Nothing is cached between runs except the scratch worktree(s) under --scratch, which the script
// creates when missing (`git worktree add`) and removes with --cleanup. Every test command goes through
// scripts/heavy.sh, one at a time. Files gated behind GEN_OPEN_ACCEPTANCE are never run.
// --only updates those entries' rows in docs/study/proof.json and PROOF.md and keeps the others.
// --plan prints which files, refs and names each entry resolves to and runs nothing; --report
// rewrites PROOF.md from proof.json.
// --fix-check also runs, on a worktree of --ref, the files taken from --ref whose base run was short,
// to record that they pass where the fix is.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : dflt;
};
const flag = (name) => argv.includes(name);
const BASE = opt("--base", "f6758bc6");
const REF = opt("--ref", "origin/claude/dazzling-turing-xmvez6");
const CAP = Number(opt("--timeout", "300"));
const SCRATCH = resolve(opt("--scratch", process.env.PROVE_SCRATCH || join(tmpdir(), "gen-prove-causes")));
const ONLY = opt("--only", null);
const STREAM_PREFIX = REF.replace(/^origin\//, "origin/") + "-";
const STREAMS = ["openworld", "regional", "difficulty", "art", "controls", "gallery", "mechanics", "visuals", "revise"];
const DOC = join(root, "docs/study/ROOT-CAUSES.md");
const OUT_JSON = join(root, "docs/study/proof.json");
const OUT_MD = join(root, "docs/study/PROOF.md");

const git = (args, opts = {}) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, ...opts });
const gitOk = (args) => {
  try {
    git(args, { stdio: ["ignore", "pipe", "ignore"] });
    return true;
  } catch {
    return false;
  }
};
const log = (...a) => console.log(...a);

// ---------------------------------------------------------------------------------------------
// Parsing ROOT-CAUSES.md

function parseEntries(text) {
  const entries = [];
  let fenced = false;
  let area = "";
  let cur = null;
  let lineNo = 0;
  for (const line of text.split("\n")) {
    lineNo++;
    if (line.startsWith("```")) fenced = !fenced;
    if (fenced) continue;
    if (line.startsWith("## ")) {
      area = line.slice(3).trim();
      cur = null;
      continue;
    }
    if (line.startsWith("### ")) {
      const h = line.slice(4).trim();
      let id;
      let title;
      const m = /^((?:#\d+(?:\s*\([^)]*\))?(?:,\s*)?)+):\s*(.*)$/.exec(h);
      const n = /^\((no issue number:[^)]*)\)\s*(.*)$/.exec(h);
      if (m) [id, title] = [m[1].trim(), m[2]];
      else if (n) [id, title] = [`(${n[1]})`, n[2]];
      else [id, title] = [h, h];
      const issues = [...id.matchAll(/#(\d+)/g)].map((x) => Number(x[1]));
      // The file can hold two entries for one issue (a stream's own copy beside the collected one):
      // each is proven on its own, the second keyed by its line.
      if (entries.some((e) => e.id === id)) id = `${id} (line ${lineNo})`;
      cur = { id, title, area, issues, line: lineNo, fields: {}, text: line + "\n" };
      entries.push(cur);
      continue;
    }
    if (!cur) continue;
    cur.text += line + "\n";
    const f = /^- \*\*([^:*]+):\*\*\s*(.*)$/.exec(line);
    if (f) cur.fields[f[1].trim()] = f[2];
  }
  return entries;
}

function branchHints(entry, first = "") {
  const found = [];
  // Only the dash form (`-regional`) or the full branch name count, never the bare word.
  const re2 = new RegExp(`(?:claude/dazzling-turing-xmvez6-|(?<=[\\s\`(,;])-)(${STREAMS.join("|")})\\b`, "g");
  for (const src of [first, entry.fields.Fix || "", entry.fields.Check || "", entry.text]) {
    for (const m of src.matchAll(re2)) if (!found.includes(m[1])) found.push(m[1]);
  }
  return found;
}

// Tokens of a Check line in order: test files, double-quoted names, backticked strings.
function tokenize(check) {
  const toks = [];
  const re = /`([^`]+)`|"([^"]+)"|“([^”]+)”|mutation case/g;
  let m;
  while ((m = re.exec(check))) {
    const at = m.index;
    const end = re.lastIndex;
    if (m[0] === "mutation case") toks.push({ kind: "mutation", at, end });
    else if (m[1] !== undefined) {
      const s = m[1];
      const files = s.match(/[\w./-]*[\w-]+\.test\.ts/g);
      if (files) for (const f of files) toks.push({ kind: "file", value: f, at, end });
      else toks.push({ kind: "tick", value: s, at, end });
    } else toks.push({ kind: "quote", value: (m[2] ?? m[3]).trim(), at, end });
  }
  // Bare (unquoted) test file paths.
  const bare = /(?<![`\w./-])([\w./-]*[\w-]+\.test\.ts)/g;
  while ((m = bare.exec(check))) {
    const inside = toks.some((t) => t.at <= m.index && m.index < t.end);
    if (!inside) toks.push({ kind: "file", value: m[1], at: m.index, end: bare.lastIndex });
  }
  toks.sort((a, b) => a.at - b.at);
  // A double quote inside a quoted name (`the model's "ok" keeps`) splits it: keep long pieces only.
  return toks.filter((t) => t.kind !== "quote" || t.value.length >= 3);
}

// ---------------------------------------------------------------------------------------------
// Refs and file lookup

const treeCache = new Map();
function testTree(ref) {
  if (!treeCache.has(ref)) {
    let list = [];
    try {
      list = git(["ls-tree", "-r", "--name-only", ref, "--", "packages", "apps", "scripts"])
        .split("\n")
        .filter((p) => p.endsWith(".test.ts"));
    } catch {}
    treeCache.set(ref, list);
  }
  return treeCache.get(ref);
}
const existsAt = (ref, path) => gitOk(["cat-file", "-e", `${ref}:${path}`]);
const showAt = (ref, path) => git(["show", `${ref}:${path}`], { encoding: "buffer" });

function refsFor(entry, first = "") {
  const hinted = branchHints(entry, first).map((s) => STREAM_PREFIX + s);
  const others = STREAMS.map((s) => STREAM_PREFIX + s).filter((r) => !hinted.includes(r));
  return { hinted, ordered: [REF, ...hinted, ...others].filter((r) => gitOk(["rev-parse", "--verify", "-q", r])) };
}

// Resolve a file mention (full path or a suffix such as `study-a.test.ts`, `human/split.test.ts`).
function resolveFile(mention, entry, docPaths, refs, contextBefore) {
  const all = new Set();
  for (const r of refs) for (const p of testTree(r)) all.add(p);
  if (all.has(mention)) return { paths: [mention] };
  const cands = [...all].filter((p) => p === mention || p.endsWith("/" + mention));
  if (cands.length <= 1) return { paths: cands, note: cands.length ? undefined : `no file \`${mention}\` on any ref` };
  const entryDirs = new Set(entry.fullPaths.map((p) => posix.dirname(p)));
  const sameDir = cands.filter((p) => entryDirs.has(posix.dirname(p)));
  if (sameDir.length === 1) return { paths: sameDir };
  const inDoc = cands.filter((p) => docPaths.has(p));
  if (inDoc.length === 1) return { paths: inDoc };
  const pkg = /\b(spec|design|sim|worldgen|verify|runtime|assets|pipeline|server)\s*$/.exec(contextBefore);
  let pool = inDoc.length ? inDoc : cands;
  if (pkg) {
    const p = pool.filter((x) => x.startsWith(`packages/${pkg[1]}/`));
    if (p.length) pool = p;
  }
  if (pool.length === 1) return { paths: pool };
  return { paths: pool.slice(0, 3), note: `\`${mention}\` is ambiguous: ${pool.join(", ")}` };
}

// ---------------------------------------------------------------------------------------------
// Copying a test onto the base

// A file the harness may copy onto the base: a test file, a file under a testing/, fixtures/ or
// __fixtures__/ folder, one named testkit or fixture(s), or a data file. A name that merely contains
// "test" (playtest.ts) is source. Only a test-only file the base lacks is copied; a file the base has
// keeps the base's copy, and a source file the base lacks is never copied (that is the "needs new
// code" class: it is recorded as missing).
const TEST_ONLY = (p) =>
  /\.test\.ts$/.test(p) ||
  /(^|\/)(testing|fixtures|__fixtures__)\//.test(p) ||
  /(^|\/)(testkit|fixtures?)\.(ts|mts|js|mjs)$/.test(p) ||
  /\.(json|jsonl|csv|txt|svg|png)$/.test(p);

function importsOf(src) {
  const out = new Set();
  const res = [
    /\bfrom\s+["'](\.{1,2}\/[^"']+)["']/g,
    /\bimport\s*\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g,
    /\bimport\s+["'](\.{1,2}\/[^"']+)["']/g,
  ];
  for (const re of res) for (const m of src.matchAll(re)) out.add(m[1]);
  return [...out];
}

function resolveImport(ref, fromFile, spec) {
  const base = posix.normalize(posix.join(posix.dirname(fromFile), spec));
  const tries = [base, base + ".ts", base + ".tsx", base.replace(/\.js$/, ".ts"), base.replace(/\.mjs$/, ".mts"), base + "/index.ts"];
  for (const t of tries) if (existsAt(ref, t)) return t;
  return null;
}

// Copy `file` from `ref` into the scratch tree (over the base's copy when it has one), then,
// recursively, the test-only files it imports that the base lacks. Returns what was copied and the
// source files the test needs that are missing on the base.
function stage(scratch, ref, file) {
  const copied = [];
  const missingSource = [];
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const buf = showAt(ref, path);
    const dest = join(scratch, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
    copied.push(path);
    if (!/\.(ts|tsx|mts|js|mjs)$/.test(path)) return;
    for (const spec of importsOf(buf.toString("utf8"))) {
      const onRef = resolveImport(ref, path, spec);
      if (resolveImport(BASE, path, spec)) continue; // the base has it: the base's copy is used
      if (!onRef) continue;
      if (TEST_ONLY(onRef)) visit(onRef);
      else missingSource.push(onRef);
    }
  };
  visit(file);
  // Fixtures read from disk rather than imported: what the ref added under a fixtures/ folder of
  // the test's package.
  const pkg = /^(packages\/[^/]+|apps\/[^/]+)\//.exec(file);
  if (pkg) {
    let added = [];
    try {
      added = git(["diff", "--name-only", "--diff-filter=A", BASE, ref, "--", pkg[1]])
        .split("\n")
        .filter((p) => {
          // Only a fixtures folder beside the test or above it (dynamic/fixtures/ for dynamic/x.test.ts).
          const m = /^(.*)\/(?:fixtures|__fixtures__)\//.exec(p);
          return m && !seen.has(p) && (posix.dirname(file) + "/").startsWith(m[1] + "/");
        });
    } catch {}
    for (const p of added) visit(p);
  }
  return { copied, missingSource: [...new Set(missingSource)] };
}

// Study data (bundles, reconstructions) the tests read from disk: every JSON under docs/study on the
// ref that the base lacks.
function stageStudyData(scratch, ref) {
  let added = [];
  try {
    added = git(["diff", "--name-only", "--diff-filter=A", BASE, ref, "--", "docs/study"])
      .split("\n")
      .filter((p) => /\.(json|jsonl)$/.test(p));
  } catch {}
  for (const p of added) {
    const dest = join(scratch, p);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, showAt(ref, p));
  }
  return added.length;
}

// ---------------------------------------------------------------------------------------------
// Scratch worktrees

function ensureWorktree(dir, commit) {
  if (existsSync(join(dir, ".git"))) {
    execFileSync("git", ["checkout", "-q", "--detach", commit], { cwd: dir });
  } else {
    mkdirSync(dirname(dir), { recursive: true });
    git(["worktree", "add", "--detach", dir, commit]);
  }
  resetWorktree(dir, commit);
  log(`installing in ${dir}`);
  execFileSync("pnpm", ["install", "--offline", "--frozen-lockfile"], { cwd: dir, stdio: "ignore" });
}
function resetWorktree(dir, commit) {
  execFileSync("git", ["reset", "-q", "--hard", commit], { cwd: dir });
  execFileSync("git", ["clean", "-fdq"], { cwd: dir });
}

// ---------------------------------------------------------------------------------------------
// Running

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A quoted name may elide words with "..." or "…"; apostrophes may be straight or curly.
const namePattern = (s) =>
  s
    .split(/\s*(?:\.\.\.|…)\s*/)
    .filter(Boolean)
    .map((part) => esc(part).replace(/['’]/g, "['’]"))
    .join(".*");

function runVitest(cwd, file, pattern, outFile) {
  return new Promise((done) => {
    const args = ["timeout", "-k", "20", String(CAP), "pnpm", "vitest", "run", file, "--reporter=json", `--outputFile=${outFile}`];
    if (pattern) args.push("-t", pattern);
    rmSync(outFile, { force: true });
    const t0 = Date.now();
    let started = 0;
    const child = spawn(join(cwd, "scripts/heavy.sh"), args, {
      cwd,
      detached: true,
      env: { ...process.env, GEN_OPEN_ACCEPTANCE: "", CI: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let tail = "";
    const keep = (d) => {
      if (!started) started = Date.now();
      tail = (tail + d.toString()).slice(-20000);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    child.on("close", (code) => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
      let json = null;
      try {
        json = JSON.parse(readFileSync(outFile, "utf8"));
      } catch {}
      done({ code, json, tail, wallSec: Math.round((Date.now() - t0) / 1000) });
    });
  });
}

const firstLine = (s) => (s || "").split("\n").find((l) => l.trim()) || "";
function failLocation(msg, file) {
  const m = new RegExp(`${esc(file)}:(\\d+):(\\d+)`).exec(msg || "");
  return m ? `${file}:${m[1]}` : null;
}

function missingSymbol(msg) {
  let m = /([A-Za-z_$][\w$]*)\)? is not a (function|constructor)/.exec(msg);
  if (m) return { symbol: m[1], why: `${m[1]} is not a ${m[2]}` };
  m = /does not provide an export named ['"]?([\w$]+)/.exec(msg);
  if (m) return { symbol: m[1], why: `no export named ${m[1]}` };
  m = /ReferenceError: ([\w$]+) is not defined/.exec(msg);
  if (m) return { symbol: m[1], why: `${m[1]} is not defined` };
  m = /(?:Cannot find module|Failed to load url|Cannot find package) ['"]?([^'"\s]+)/.exec(msg);
  if (m) return { symbol: m[1], why: `cannot resolve ${m[1]}` };
  return null;
}

// Is a symbol absent from the base's copy of the modules the test imports?
function absentOnBase(scratch, file, symbol) {
  const src = readFileSync(join(scratch, file), "utf8");
  const importLine = [...src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+["']([^"']+)["']/g)].find((m) =>
    m[1].split(",").some((n) => n.trim().split(/\s+as\s+/)[0].trim() === symbol || n.trim().split(/\s+as\s+/)[1]?.trim() === symbol),
  );
  if (!importLine) return null;
  return { module: importLine[2] };
}

// A verify code reads `area.snake_case`; file names and method calls do not count.
const isCode = (m) => !/^(expected|object\.is|this\.|vi\.|node\.)/.test(m) && !/\.(test|js|ts|mjs|json)$/.test(m);

// Verify codes (`object.chest_empty`) that a failing assertion names and that the base does not know.
function newCodes(scratch, msg) {
  const out = [];
  for (const m of new Set((msg.match(/\b[a-z][a-z_]*\.[a-z][a-z_]+\b/g) || []).slice(0, 8))) {
    if (!isCode(m)) continue;
    try {
      execFileSync("git", ["grep", "-q", "-F", `"${m}"`, "HEAD", "--", "packages/verify/src", "packages/spec/src"], { cwd: scratch });
    } catch {
      out.push(m);
    }
  }
  return out;
}

// Mutation tables name cases by `name:`; a backticked verify code in a Check line means the case
// whose literal carries it (a case's own `name:` starts its line; a made object's is inline).
function caseNamesForCode(src, code) {
  const names = [];
  let i = -1;
  while ((i = src.indexOf(`"${code}"`, i + 1)) >= 0) {
    const before = src.slice(Math.max(0, i - 1500), i);
    const all = [...before.matchAll(/\n[ \t]*name:\s*(["'`])((?:\\.|(?!\1).)*)\1/g)];
    if (all.length) names.push(all[all.length - 1][2]);
  }
  return [...new Set(names)];
}

async function proveFile(scratch, item) {
  const { path, ref, names } = item;
  const out = { file: path, ref: ref.replace(/^origin\//, ""), names: names.map((n) => n.text), ran: "named" };
  if (/acceptance\.test\.ts$/.test(path) || /GEN_OPEN_ACCEPTANCE/.test(showAt(ref, path).toString("utf8"))) {
    out.result = "skipped";
    out.detail = "gated behind GEN_OPEN_ACCEPTANCE: not run";
    return out;
  }
  resetWorktree(scratch, BASE);
  const st = stage(scratch, ref, path);
  out.studyData = stageStudyData(scratch, ref);
  out.copied = st.copied;
  out.missingSource = st.missingSource;
  out.onBase = existsAt(BASE, path) ? "modified" : "new";

  // Optional (backticked) names count only when the file's source holds them as a string.
  const src = readFileSync(join(scratch, path), "utf8");
  const pats = [];
  for (const n of names) {
    if (n.kind === "quote" || n.kind === "issue") pats.push(n);
    else if (/^[a-z_]+\.[a-z_]+$/.test(n.text) && !/mutations/.test(path)) continue;
    else if (src.includes(`"${n.text}"`) || src.includes(`'${n.text}'`) || src.includes(n.text + '"') || src.includes(`"${n.text}`)) {
      if (/^[a-z_]+\.[a-z_]+$/.test(n.text) && /mutations/.test(path)) {
        for (const c of caseNamesForCode(src, n.text)) pats.push({ kind: "case", text: c, from: n.text });
      } else pats.push(n);
    }
  }
  let pattern = pats.length ? pats.map((p) => `(?:${namePattern(p.text)})`).join("|") : null;
  const outFile = join(SCRATCH, "last-run.json");
  log(`  run ${path} (${out.ref})${pattern ? ` -t ${pats.length} name(s)` : " whole file"}`);
  let r = await runVitest(scratch, path, pattern, outFile);
  let sel = selected(r.json);
  if (pattern && r.json && !collectError(r.json) && sel.length === 0) {
    out.ran = "whole file (no named test matched)";
    pattern = null;
    log(`  no named test matched; whole file`);
    r = await runVitest(scratch, path, null, outFile);
    sel = selected(r.json);
  } else if (!pattern) out.ran = "whole file";
  out.wallSec = r.wallSec;
  out.pattern = pattern;
  out.matched = {};
  for (const p of pats) {
    const re = new RegExp(namePattern(p.text));
    out.matched[p.from ? `${p.from} → ${p.text}` : p.text] = sel.filter((t) => re.test(t.title) || re.test(t.fullName)).length;
  }
  // Names can be looked for only in a file that was collected.
  const collected = r.json && !collectError(r.json) && sel.length > 0;
  out.notFound = collected ? pats.filter((p) => p.kind === "quote" && out.matched[p.text] === 0).map((p) => p.text) : [];
  if (!collected) out.matched = {};

  if (r.code === 124 || r.code === 137 || (!r.json && /Terminated|timed out/i.test(r.tail))) {
    out.result = "timed out";
    out.detail = `stopped after the ${CAP} s cap`;
    return out;
  }
  if (!r.json) {
    out.result = "cannot run";
    const sym = missingSymbol(r.tail);
    out.detail = sym ? sym.why : `no result: ${firstLine(r.tail.split("\n").filter((l) => /Error|error/.test(l)).join("\n")) || "exit " + r.code}`;
    return out;
  }
  const ce = collectError(r.json);
  if (ce) {
    out.result = "cannot run";
    const sym = missingSymbol(ce);
    out.detail = sym ? sym.why : firstLine(ce);
    if (st.missingSource.length) out.detail += ` (source files missing on the base: ${st.missingSource.join(", ")})`;
    return out;
  }
  out.tests = sel.map((t) => ({ name: t.fullName, status: t.status }));
  const failed = sel.filter((t) => t.status === "failed");
  out.passed = sel.filter((t) => t.status === "passed").length;
  out.failed = failed.length;
  if (!failed.length) {
    out.result = sel.length ? "passes" : "no tests ran";
    return out;
  }
  const asserted = [];
  const missing = [];
  const errored = [];
  for (const t of failed) {
    const msg = (t.failureMessages || []).join("\n");
    const head = firstLine(msg);
    const where = failLocation(msg, join(scratch, path)) || "";
    const rec = { test: t.fullName, message: head.slice(0, 300), at: where.replace(scratch + "/", "") };
    if (/^AssertionError|^Error: expect|toBe|toEqual|expected /.test(head) && !/is not a (function|constructor)/.test(head)) {
      const codes = newCodes(scratch, msg.split("\n").slice(0, 6).join("\n"));
      if (codes.length) rec.newCodes = codes;
      asserted.push(rec);
      continue;
    }
    const sym = missingSymbol(head);
    if (sym && (/cannot resolve/.test(sym.why) || absentOnBase(scratch, path, sym.symbol) || /not defined|no export/.test(sym.why))) {
      const imp = absentOnBase(scratch, path, sym.symbol);
      rec.missing = imp ? `${sym.symbol} (imported from ${imp.module})` : sym.symbol;
      missing.push(rec);
      continue;
    }
    errored.push(rec);
  }
  out.asserted = asserted;
  out.missing = missing;
  out.errored = errored;
  if (asserted.length) out.result = "fails";
  else if (errored.length) out.result = "fails (error)";
  else out.result = "cannot run";
  const first = asserted[0] || errored[0] || missing[0];
  out.detail = first.missing ? `missing ${first.missing}` : `${first.message}${first.at ? ` (${first.at})` : ""}`;
  return out;
}

function collectError(json) {
  for (const f of json.testResults || []) {
    if (f.status === "failed" && (!f.assertionResults || f.assertionResults.length === 0)) return f.message || "failed to collect";
    if (f.message && f.status === "failed" && f.assertionResults.every((a) => a.status !== "failed")) return f.message;
  }
  if ((json.testResults || []).length === 0) return "no test file collected";
  return null;
}
const selected = (json) =>
  json ? (json.testResults || []).flatMap((f) => f.assertionResults || []).filter((a) => a.status === "passed" || a.status === "failed") : [];

// ---------------------------------------------------------------------------------------------
// Entry plan and verdict

// A Check line holds the original check and, where a stream added one, a "Base-seam check": a test
// written to run on the base through code that existed there. The two are proven separately.
const SEAM = /Base-seam check/;
const checkPart = (entry, part) => {
  const c = entry.fields.Check || "";
  const i = c.search(SEAM);
  if (part === "check") return i >= 0 ? c.slice(0, i) : c;
  return i >= 0 ? c.slice(i) : "";
};

function planEntry(entry, docPaths, part = "check") {
  const seam = part === "seam";
  // In a base-seam sentence, parentheses carry what the test showed (error text, counts), not names,
  // and only full paths name its files (a bare name there points back at the original check).
  const check = seam ? checkPart(entry, part).replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "") : checkPart(entry, part);
  const raw = checkPart(entry, part);
  const { hinted, ordered } = refsFor(entry, seam ? raw : "");
  const toks = tokenize(check).filter(
    (t) =>
      !seam ||
      (t.kind === "file" ? t.value.startsWith("packages/") : t.kind !== "mutation" && !(t.kind === "quote" && (/:$/.test(t.value) || /^expected /.test(t.value)))),
  );
  entry.fullPaths = toks.filter((t) => t.kind === "file" && t.value.startsWith("packages/")).map((t) => t.value);
  const problems = [];
  const files = []; // { path, ref, names: [] }
  const fileAt = []; // token index -> files entry
  const explicitMutations = toks.some((t) => t.kind === "file" && /mutations\.test\.ts$/.test(t.value));
  for (const [i, t] of toks.entries()) {
    if (t.kind === "mutation" && !explicitMutations) t.kind = "file", (t.value = "packages/verify/src/mutations.test.ts"), (t.implicit = true);
    if (t.kind !== "file") continue;
    const before = check.slice(Math.max(0, t.at - 12), t.at).replace(/`/g, "");
    const res = resolveFile(t.value, entry, docPaths, ordered, before);
    // A full path on no ref is still a file of the check (reported as missing or not pushed yet).
    if (!res.paths.length && t.value.startsWith("packages/")) res.paths = [t.value];
    else if (res.note) problems.push(res.note);
    fileAt[i] = [];
    for (const p of res.paths) {
      const ref = ordered.find((r) => existsAt(r, p));
      let f = files.find((x) => x.path === p);
      if (!f) files.push((f = { path: p, ref, names: [], hinted: hinted.includes(ref) || ref === REF }));
      fileAt[i].push(f);
    }
  }
  // Names go to the file mentioned just before them, or the next one when they lead into it ("... in `x.test.ts`").
  for (const [i, t] of toks.entries()) {
    if (t.kind !== "quote" && t.kind !== "tick") continue;
    // A backticked string counts as a test name only when it reads like one (several words), or as a
    // verify code a mutation table names; identifiers and single words do not.
    if (t.kind === "tick" && !(/\s/.test(t.value) && t.value.length >= 12 && !t.value.includes("/") && !/^\S+\.ts\b/.test(t.value)) && !/^[a-z_]+\.[a-z_]+$/.test(t.value)) continue;
    let target = null;
    const next = toks.findIndex((x, j) => j > i && x.kind === "file");
    if (next >= 0 && fileAt[next] && /^\W{0,3}(?:(?:the )?(?:case|cases|test|tests) )?(in|of)\W{0,3}$/.test(check.slice(t.end, toks[next].at).trim().replace(/`/g, "")))
      target = fileAt[next];
    if (!target) for (let j = i - 1; j >= 0; j--) if (fileAt[j]) { target = fileAt[j]; break; }
    if (!target) for (let j = i + 1; j < toks.length; j++) if (fileAt[j]) { target = fileAt[j]; break; }
    for (const f of target || []) f.names.push({ kind: t.kind, text: t.value.replace(/[’]/g, "'") });
  }
  // The ref for each file: the one (integration first, then the branches the entry names, then the
  // others) whose copy holds most of the names the Check line gives for it, so a test added on a stream
  // branch after its file reached integration is taken from where it is.
  for (const f of files) {
    const quoted = f.names.filter((n) => n.kind === "quote");
    let best = f.ref;
    let bestScore = -1;
    for (const r of ordered) {
      if (!existsAt(r, f.path)) continue;
      const src = showAt(r, f.path).toString("utf8");
      const score = quoted.filter((n) => n.text.split(/\s*(?:\.\.\.|…)\s*/).filter(Boolean).every((part) => src.includes(part))).length;
      if (score > bestScore) [best, bestScore] = [r, score];
      if (quoted.length === 0 || score === quoted.length) break;
    }
    f.ref = best;
    f.hinted = hinted.includes(best) || best === REF;
    if (best && !f.hinted) problems.push(`\`${f.path}\` taken from ${best.replace(/^origin\//, "")}, which the entry does not name`);
  }
  // A base-seam test that the sentence names no test of: its tests that carry the entry's issue numbers.
  if (seam) for (const f of files) if (!f.names.some((n) => n.kind === "quote")) for (const n of entry.issues) f.names.push({ kind: "issue", text: `#${n}` });
  for (const f of files) if (!f.ref) f.pushed = /to be pushed|when (?:they are )?pushed/.test(raw) ? "not pushed yet" : "on no ref";
  return { files, problems, hinted };
}

function verdict(files, problems, part = "check") {
  if (part === "seam" && !files.length) return "none";
  if (files.length && files.every((f) => f.result === "not pushed yet")) return "not pushed yet";
  if (!files.length) return problems.some((p) => /no file/.test(p)) ? "named test not found on any ref" : "no test named";
  const runnable = files.filter((f) => f.result !== "skipped");
  const has = (r) => runnable.some((f) => f.result === r);
  if (has("fails")) return "fails on the base";
  if (has("fails (error)")) return "fails on the base";
  if (has("cannot run")) return "cannot run there";
  if (has("timed out")) return "timed out on the base";
  if (runnable.length && runnable.every((f) => f.result === "passes")) return "passes on the base";
  if (!runnable.length) return "not run (acceptance only)";
  return "passes on the base";
}

// ---------------------------------------------------------------------------------------------
// Report

function writeReport(all) {
  const meta = { base: BASE, ref: REF, capSec: CAP, writtenBy: "scripts/study/prove-causes.mjs" };
  writeFileSync(OUT_JSON, JSON.stringify({ ...meta, entries: all }, null, 2) + "\n");
  const tally = (key) => {
    const c = {};
    for (const e of all) if (e[key] && e[key] !== "none") c[e[key]] = (c[e[key]] || 0) + 1;
    return c;
  };
  const count = tally("verdict");
  const seamCount = tally("seamVerdict");
  const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const short = (p) => p.replace(/^packages\//, "");
  const L = [];
  L.push("# Proof that the root causes are caught");
  L.push("");
  L.push(
    `For every entry of [ROOT-CAUSES.md](ROOT-CAUSES.md), the test files its "Check:" line names were taken from the ref that holds the fix (the integration branch \`${REF.replace(/^origin\//, "")}\` when the file is there with the named tests, else the stream branch), copied onto a clean checkout of the round's base commit \`${BASE}\`, and run there with \`scripts/heavy.sh pnpm vitest run <file> -t <the named tests>\` (cap ${CAP} s per file). Only test files are copied: the test itself, the test-only files it imports that the base lacks (a \`*.test.ts\`, a file under \`testing/\`, \`fixtures/\` or \`__fixtures__/\`, one named testkit or fixture(s), a data file), the files its package added under \`fixtures/\`, and the study's data under \`docs/study\`. A source file the base has keeps the base's copy; a source file the base lacks is never copied and is named as missing. Each row lists what was copied. Where an entry also names a **base-seam check** (a test written to run on the base through code that existed there), it is run the same way and reported in its own column. Written by \`node scripts/study/prove-causes.mjs\`; the raw results are in [proof.json](proof.json).`,
  );
  L.push("");
  L.push("- **fails on the base**: a named test fails there, so the check catches the cause (by assertion unless the row says \"error\").");
  L.push("- **passes on the base**: every named test passes on the old code, so it does not prove the cause.");
  L.push("- **cannot run there**: the test needs code the base lacks (the missing file or symbol is named): weaker proof than a failing assertion.");
  L.push("- **timed out on the base**, **no test named**, **named test not found on any ref**, **not pushed yet**: as they say.");
  L.push("");
  L.push(
    "The middle class is reported as its own class, not as proof (the lead's ruling, 11:58 UTC): such a test exercises the fixed path; it does not show that the old code had the fault. For the blockers and majors in it, the owning stream adds for Milestone 2 one check through a seam that existed on the base (the cheapest: a verify code on a stored bundle of the study); minors and polish stay in the class. An entry that passes on the base goes back to its stream as not proved. A test that exists only on a stream branch is marked so until it is merged.",
  );
  L.push("");
  const proved = all.filter((e) => e.verdict === "fails on the base" || e.seamVerdict === "fails on the base").length;
  L.push("| Result | Original checks | Base-seam checks |");
  L.push("|---|---|---|");
  for (const k of [...new Set([...Object.keys(count), ...Object.keys(seamCount)])].sort((a, b) => (count[b] || 0) - (count[a] || 0)))
    L.push(`| ${k} | ${count[k] || 0} | ${seamCount[k] || 0} |`);
  L.push(`| **entries proved by either check** | ${proved} of ${all.length} | |`);
  L.push("");
  const twice = all.filter((e) => / \(line \d+\)$/.test(e.id));
  if (twice.length) {
    L.push(`**ROOT-CAUSES.md holds two entries for ${twice.length} issues** (each is proven on its own; the second is keyed by its line): ${twice.map((e) => e.id).join(", ")}. The counts above include both.`);
    L.push("");
  }
  const pick = (v) => all.filter((e) => e.verdict === v);
  if (pick("passes on the base").length) {
    L.push("**Original check passes on the base** (does not prove the cause; back to the stream): " + pick("passes on the base").map((e) => e.id).join(", ") + ".");
    L.push("");
  }
  const seamPasses = all.filter((e) => e.seamVerdict === "passes on the base");
  if (seamPasses.length) {
    L.push("**Base-seam check passes on the base**: " + seamPasses.map((e) => e.id).join(", ") + ".");
    L.push("");
  }
  if (pick("cannot run there").length) {
    L.push("**Original check cannot run there** (what the base lacks; the base-seam result follows where there is one):");
    L.push("");
    for (const e of pick("cannot run there"))
      L.push(
        `- ${e.id}: ${[...new Set(e.files.filter((f) => f.result === "cannot run").map((f) => (f.detail || "").replace(/ \(source files missing on the base:.*$/, "")))].join("; ")}${e.seamVerdict && e.seamVerdict !== "none" ? `; base-seam check: ${e.seamVerdict}` : ""}`,
      );
    L.push("");
  }
  const odd = all.filter((e) => [...(e.files || []), ...(e.seamFiles || [])].some((f) => (f.notFound || []).length || /no named test matched/.test(f.ran || "")) || (e.problems || []).length || (e.seamProblems || []).length);
  if (odd.length) {
    L.push("**Check lines that do not match the tests** (a name not found, an ambiguous or unnamed file, a ref the entry does not name):");
    L.push("");
    for (const e of odd) {
      const n = [
        ...(e.problems || []),
        ...(e.seamProblems || []).map((x) => `base-seam: ${x}`),
        ...[...(e.files || []), ...(e.seamFiles || [])].flatMap((f) => (f.notFound || []).map((x) => `no test "${x}" in \`${f.file}\` (${f.ref})`)),
        ...[...(e.files || []), ...(e.seamFiles || [])].filter((f) => /no named test matched/.test(f.ran || "")).map((f) => `\`${f.file}\` ran whole: no named test matched`),
      ];
      L.push(`- ${e.id}: ${[...new Set(n)].join("; ")}`);
    }
    L.push("");
  }
  const testsCell = (files) =>
    files
      .map((f) => {
        const n = f.result === "skipped" ? "not run (acceptance)" : f.tests ? `${f.failed || 0} failed, ${f.passed || 0} passed` : f.result;
        return `\`${short(f.file)}\` (${f.ran === "named" ? "named" : f.ran || ""}${f.ran ? "; " : ""}${n})`;
      })
      .join("<br>");
  const detailCell = (files) =>
    files
      .filter((f) => f.result && f.result !== "passes" && f.result !== "skipped")
      .map((f) => {
        const codes = (f.asserted || []).flatMap((a) => a.newCodes || []).filter(isCode);
        return `${f.file.split("/").pop()}: ${f.result}: ${f.detail || ""}${codes.length ? ` [code new to the fix: ${[...new Set(codes)].join(", ")}]` : ""}`;
      })
      .join("<br>");
  L.push("| Entry | Issues | Check: tests | Result on the base | Base-seam check: tests | Base-seam result | First failing assertion, or the missing symbol | Tests from | Copied onto the base |");
  L.push("|---|---|---|---|---|---|---|---|---|");
  for (const e of all) {
    const sf = e.seamFiles || [];
    const details = [detailCell(e.files), sf.length ? detailCell(sf).split("<br>").filter(Boolean).map((x) => `base-seam ${x}`).join("<br>") : ""].filter(Boolean).join("<br>");
    const refs = [...new Set([...e.files, ...sf].map((f) => f.ref).filter(Boolean))].join(", ");
    const copied = (e.copied || []).map(short).join(", ");
    L.push(
      `| ${cell(e.id)} | ${cell(e.issues.map((n) => "#" + n).join(", "))} | ${testsCell(e.files) || "none"} | ${cell(e.verdict)} | ${sf.length ? testsCell(sf) : ""} | ${e.seamVerdict && e.seamVerdict !== "none" ? cell(e.seamVerdict) : ""} | ${cell(details)} | ${cell(refs)} | ${cell(copied)} |`,
    );
  }
  L.push("");
  writeFileSync(OUT_MD, L.join("\n"));
}

// ---------------------------------------------------------------------------------------------

async function main() {
  const text = readFileSync(DOC, "utf8");
  const entries = parseEntries(text);
  const docPaths = new Set([...text.matchAll(/packages\/[\w./-]+\.test\.ts/g)].map((m) => m[0]));
  const only = ONLY ? ONLY.split(",").map((s) => s.trim()).filter(Boolean) : null;
  const want = (e) => !only || only.some((o) => (o.startsWith("#") ? e.issues.includes(Number(o.slice(1))) : e.id.includes(o) || e.title.includes(o)));
  const todo = entries.filter(want);
  log(`${entries.length} entries in ROOT-CAUSES.md; proving ${todo.length} on ${BASE}`);
  if (flag("--report")) {
    // Rewrite PROOF.md from proof.json without running anything.
    writeReport(JSON.parse(readFileSync(OUT_JSON, "utf8")).entries);
    log(`wrote ${OUT_MD}`);
    return;
  }
  if (flag("--plan")) {
    for (const entry of todo) {
      log(`\n${entry.id}: ${entry.title.slice(0, 70)}`);
      for (const part of ["check", "seam"]) {
        if (!checkPart(entry, part)) continue;
        const { files, problems } = planEntry(entry, docPaths, part);
        log(` ${part}:`);
        for (const f of files) log(`  ${f.path} @ ${f.ref || f.pushed}${f.names.length ? "\n    " + f.names.map((n) => `${n.kind}:${n.text}`).join("\n    ") : ""}`);
        for (const p of problems) log(`  ! ${p}`);
      }
    }
    return;
  }
  git(["worktree", "prune"]);
  const baseDir = join(SCRATCH, "base");
  ensureWorktree(baseDir, BASE);

  let previous = [];
  if (only && existsSync(OUT_JSON)) {
    try {
      previous = JSON.parse(readFileSync(OUT_JSON, "utf8")).entries || [];
    } catch {}
  }
  const results = new Map(previous.map((e) => [e.id, e]));
  const order = entries.map((e) => e.id);
  const flush = () => writeReport(order.filter((id) => results.has(id)).map((id) => results.get(id)));

  const provePart = async (entry, part) => {
    const { files, problems } = planEntry(entry, docPaths, part);
    const outFiles = [];
    for (const f of files) {
      if (!f.ref) {
        outFiles.push({ file: f.path, ref: "", result: f.pushed, detail: f.pushed === "not pushed yet" ? "the entry says it is to be pushed; on no remote branch yet" : "on no ref" });
      } else {
        try {
          outFiles.push(await proveFile(baseDir, f));
        } catch (err) {
          outFiles.push({ file: f.path, ref: f.ref.replace(/^origin\//, ""), result: "cannot run", detail: `script error: ${firstLine(String(err && err.message))}` });
        }
      }
      const last = outFiles[outFiles.length - 1];
      log(`  -> ${last.result}${last.detail ? ": " + last.detail.slice(0, 160) : ""}`);
      if (last.copied) log(`     copied onto the base: ${last.copied.join(", ")}${last.studyData ? ` (+ ${last.studyData} study data files under docs/study)` : ""}`);
      if (last.missingSource && last.missingSource.length) log(`     source the base lacks (not copied): ${last.missingSource.join(", ")}`);
    }
    return { files: outFiles, problems, verdict: verdict(outFiles, problems, part) };
  };

  for (const entry of todo) {
    log(`\n${entry.id}: ${entry.title.slice(0, 80)}`);
    log(` check:`);
    const orig = await provePart(entry, "check");
    log(`  = ${orig.verdict}`);
    let seam = { files: [], problems: [], verdict: "none" };
    if (checkPart(entry, "seam")) {
      log(` base-seam check:`);
      seam = await provePart(entry, "seam");
      log(`  = base-seam: ${seam.verdict}`);
    }
    const copied = [...new Set([...orig.files, ...seam.files].flatMap((f) => f.copied || []))];
    results.set(entry.id, {
      id: entry.id,
      line: entry.line,
      issues: entry.issues,
      title: entry.title,
      area: entry.area,
      check: checkPart(entry, "check"),
      seamCheck: checkPart(entry, "seam"),
      verdict: orig.verdict,
      seamVerdict: seam.verdict,
      problems: orig.problems,
      seamProblems: seam.problems,
      files: orig.files,
      seamFiles: seam.files,
      copied,
      checkedAt: new Date().toISOString(),
    });
    flush();
  }
  resetWorktree(baseDir, BASE);

  if (flag("--fix-check")) {
    const refDir = join(SCRATCH, "ref");
    ensureWorktree(refDir, REF);
    for (const entry of todo) {
      const e = results.get(entry.id);
      for (const f of [...e.files, ...(e.seamFiles || [])]) {
        if (f.ref !== REF.replace(/^origin\//, "") || f.result === "skipped" || !(f.wallSec < 90)) continue;
        const pattern = f.pattern || null;
        log(`fix-check ${f.file}`);
        const r = await runVitest(refDir, f.file, pattern, join(SCRATCH, "last-fix.json"));
        const sel = selected(r.json);
        f.onRef = !r.json ? "no result" : sel.some((t) => t.status === "failed") ? `fails (${sel.filter((t) => t.status === "failed").length})` : sel.length ? "passes" : "no tests ran";
      }
      flush();
    }
    if (flag("--cleanup")) git(["worktree", "remove", "--force", refDir]);
  }
  if (flag("--cleanup")) git(["worktree", "remove", "--force", baseDir]);
  flush();
  log(`\nwrote ${OUT_MD} and ${OUT_JSON}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
