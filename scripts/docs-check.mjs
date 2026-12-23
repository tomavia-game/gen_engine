#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = /^(docs\/(PLAN|FEEDBACK)\.md$|docs\/(feedback|study|design)\/|scripts\/study|evals\/|library\/|skills\/|telemetry\/LESSONS\.md$|packages\/pipeline\/smoke-results\/)/;
const SOURCE = /\.(ts|tsx|mts|js|jsx|mjs|cjs|json|ya?ml|sh|py|css|html|toml|txt)$|(^|\/)[^./]+$/;
const NOT_SOURCE = /^(docs|library|evals\/(runs|judged)|telemetry\/games|packages\/pipeline\/smoke-results)\/|pnpm-lock\.yaml$/;
const PNPM_BUILTIN = new Set(
  "install add remove update exec dlx why list ls outdated store rebuild prune link publish pack init create audit dedupe i up vitest tsx tsc node playwright next".split(" "),
);
const PLACEHOLDER = /[<>*{}…|$]|\.\.\./;
const PLAIN_WORDS = new Set(readList("docs-check.words"));

function readList(name) {
  const path = join(ROOT, "scripts", name);
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").map((l) => l.trim()).filter(Boolean);
}

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split("\0").filter(Boolean);
const trackedSet = new Set(tracked);
const dirs = new Set();
const basenames = new Set();
for (const f of tracked) {
  basenames.add(basename(f));
  for (let d = dirname(f); d !== "."; d = dirname(d)) dirs.add(d);
}
const pages = tracked.filter((f) => f.endsWith(".md") && !ARCHIVE.test(f));

const words = new Set();
for (const f of tracked) {
  if (!SOURCE.test(f) || NOT_SOURCE.test(f)) continue;
  const path = join(ROOT, f);
  const stat = statSync(path);
  if (!stat.isFile() || stat.size > 4_000_000) continue;
  for (const w of readFileSync(path, "utf8").match(/[A-Za-z_$][\w$]*/g) ?? []) words.add(w);
}
for (const f of tracked) for (const part of f.split(/[/.]/)) words.add(part);

const packages = new Map();
for (const f of tracked) {
  if (!/^(packages|apps)\/[^/]+\/package\.json$/.test(f) && f !== "package.json") continue;
  const json = JSON.parse(readFileSync(join(ROOT, f), "utf8"));
  packages.set(json.name, { dir: dirname(f), scripts: json.scripts ?? {} });
}
const byDir = new Map([...packages.values()].map((p) => [p.dir, p]));
const rootScripts = byDir.get(".").scripts;

function exists(path) {
  const p = normalize(path).replace(/\/$/, "");
  return p === "." || trackedSet.has(p) || dirs.has(p);
}

function ignored(path) {
  try {
    execFileSync("git", ["check-ignore", "-q", normalize(path)], { cwd: ROOT });
    return true;
  } catch {
    return false;
  }
}

function slug(heading) {
  return heading.trim().toLowerCase().replace(/`/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
}

function anchorsOf(file) {
  const text = readFileSync(join(ROOT, file), "utf8").replace(/^```[\s\S]*?^```/gm, "");
  return new Set([...text.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((m) => slug(m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"))));
}

function checkLinks(page, text, fail) {
  for (const m of text.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    const [path, anchor] = target.split("#");
    const file = path ? normalize(join(dirname(page), path)) : page;
    if (!exists(file)) fail(`link to ${target}: no such file`);
    else if (anchor && file.endsWith(".md") && !anchorsOf(file).has(anchor.toLowerCase())) fail(`link to ${target}: no such heading`);
  }
}

function pathToken(page, token, fail, declared) {
  const clean = token.replace(/:\d+(-\d+)?$/, "").replace(/^\.\//, "");
  const first = clean.split("/")[0];
  const bases = [".", dirname(page), ...declared].filter((b) => exists(join(b, first)));
  if (bases.length === 0) return false;
  const cut = clean.search(PLACEHOLDER);
  const fixed = cut === -1 ? clean : clean.slice(0, clean.lastIndexOf("/", cut) + 1);
  if (fixed && !bases.some((b) => exists(join(b, fixed)) || ignored(join(b, fixed)))) fail(`path \`${token}\` does not exist`);
  return true;
}

function identToken(token, fail) {
  const name = token.replace(/\(.*\)$/, "").replace(/^@gen\//, "");
  if (token.startsWith("@gen/")) {
    if (!PLACEHOLDER.test(token) && !packages.has(token.split(/[\s/]/).slice(0, 2).join("/"))) fail(`package \`${token}\` does not exist`);
    return;
  }
  if (!/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(name)) return;
  if (/\.(md|ts|tsx|mjs|js|json|jsonl|sh|py|yml|yaml|css|html|webp|png|tsv|lock)$/.test(name) && !name.slice(0, name.lastIndexOf(".")).includes(".")) {
    if (!basenames.has(name)) fail(`file \`${token}\` does not exist`);
    return;
  }
  for (const part of name.split(".")) {
    if (words.has(part) || PLAIN_WORDS.has(part)) continue;
    fail(`\`${token}\`: nothing in the code is called ${part}`);
    return;
  }
}

function checkPnpm(page, text, fail) {
  const own = byDir.get(page.split("/").slice(0, 2).join("/"));
  for (const m of text.matchAll(/\bpnpm((?:\s+(?:-[\w-]+(?:[= ](?:@gen\/[\w-]+|\d+|\.{3}))?|--))*)\s+([\w:@/.-]+)(?:\s+([\w:-]+))?/g)) {
    const flags = m[1] ?? "";
    let script = m[2] === "run" ? m[3] : m[2];
    if (!script || script.startsWith("-")) continue;
    const filter = /(?:--filter|-F)[= ](@gen\/[\w-]+)/.exec(flags);
    if (filter) {
      const pkg = packages.get(filter[1]);
      const file = /\bexec\s+(?:tsx|node)\s+([\w./-]+\.\w+)/.exec(text.slice(m.index));
      if (!pkg) fail(`pnpm --filter ${filter[1]}: no such package`);
      else if (m[2] === "exec") {
        if (file && !exists(join(pkg.dir, file[1]))) fail(`pnpm --filter ${filter[1]} exec: ${file[1]} does not exist in ${pkg.dir}`);
      } else if (!(script in pkg.scripts) && !PNPM_BUILTIN.has(script)) fail(`pnpm --filter ${filter[1]} ${script}: no such script`);
    } else if (/(^|\s)(-r|--recursive)\b/.test(flags)) {
      if (![...packages.values()].some((p) => script in p.scripts)) fail(`pnpm -r ${script}: no package has this script`);
    } else if (m[2] !== "run" && PNPM_BUILTIN.has(script)) continue;
    else if (!(script in rootScripts) && !(own && script in own.scripts)) fail(`pnpm ${script}: no such script`);
  }
}

function checkPage(page) {
  const problems = [];
  const raw = readFileSync(join(ROOT, page), "utf8");
  const lines = raw.split("\n");
  const lineOf = (index) => raw.slice(0, index).split("\n").length;
  let at = 0;
  const fail = (msg) => problems.push(`${page}:${at} ${msg}`);

  const declared = [...raw.matchAll(/<!--\s*paths:\s*([^>]*?)\s*-->/g)].flatMap((m) => m[1].split(/[\s,]+/)).filter(Boolean);
  for (const d of declared) if (!exists(d)) problems.push(`${page}:1 paths base ${d} does not exist`);
  const prose = raw.replace(/^```[\s\S]*?^```/gm, (block) => block.replace(/[^\n]/g, " "));
  for (const m of prose.matchAll(/\[[^\]]*\]\([^)]*\)/g)) {
    at = lineOf(m.index);
    checkLinks(page, m[0], fail);
  }
  for (const m of prose.matchAll(/`([^`\n]+)`/g)) {
    at = lineOf(m.index);
    const token = m[1].trim();
    if (/\s/.test(token)) {
      if (/\bpnpm\s/.test(token)) checkPnpm(page, token, fail);
      continue;
    }
    if (token.includes("/") && !token.startsWith("@") && !/^(https?:)?\/\//.test(token) && !token.startsWith("/")) {
      if (pathToken(page, token, fail, declared)) continue;
    }
    identToken(token, fail);
  }
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^```/.test(line)) fenced = !fenced;
    else if (fenced && /\bpnpm\s/.test(line)) {
      at = i + 1;
      checkPnpm(page, line, fail);
    }
  });
  return problems;
}

const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const problems = pages.filter((p) => only.length === 0 || only.some((o) => p.startsWith(o))).flatMap(checkPage);
for (const p of problems) console.log(p);
if (problems.length) {
  console.log(`\n${problems.length} problems: a page names a link, path, script or identifier the repo does not have. Fix the page (or the name), do not delete the check.`);
  process.exitCode = 1;
} else if (process.argv.includes("--verbose")) console.log(`ok: ${pages.length} pages`);
