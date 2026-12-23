#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const STYLE = /\.css$/;
const SKIP = /^(docs|library|evals|telemetry|node_modules)\/|next-env\.d\.ts$/;
const DIRECTIVE =
  /@ts-(expect-error|ignore|nocheck|check)|eslint-(disable|enable|env)|prettier-ignore|@vite-ignore|webpack[A-Z]\w+|turbopackIgnore|[#@]__PURE__|@__NO_SIDE_EFFECTS__|@(vitest|jest)-environment|(istanbul|c8|v8) ignore|@jsx\w*|@license|@preserve|^\/\/\/\s*<|^\/\/[#@]\s*source(Mapping)?URL|@(type|typedef|satisfies|template|import)\b|@(param|returns?)\s*\{/;
const BUDGET_SHARE = 0.005;

function tracked() {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, maxBuffer: 1 << 28 }).toString();
  return out.split("\0").filter((f) => f && !SKIP.test(f) && (CODE.test(f) || STYLE.test(f)));
}

function scriptKind(file) {
  if (/\.tsx$/.test(file)) return ts.ScriptKind.TSX;
  if (/\.(jsx)$/.test(file)) return ts.ScriptKind.JSX;
  if (/\.(js|mjs|cjs)$/.test(file)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function codeComments(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const seen = new Map();
  const add = (r) => {
    if (r) for (const c of r) seen.set(c.pos, { pos: c.pos, end: c.end });
  };
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxExpression && !node.expression) {
      const inner = text.slice(node.getStart(source) + 1, node.getEnd() - 1);
      if (/^\s*(\/\*[\s\S]*?\*\/\s*)+$/.test(inner) && !DIRECTIVE.test(inner)) {
        seen.set(node.getStart(source), { pos: node.getStart(source), end: node.getEnd(), whole: true });
        return;
      }
    }
    const kids = node.getChildren(source);
    if (kids.length === 0) {
      if (node.kind !== ts.SyntaxKind.JsxText) {
        const at = node.getFullStart();
        add(ts.getLeadingCommentRanges(text, at));
        add(ts.getTrailingCommentRanges(text, at));
      }
      return;
    }
    for (const k of kids) visit(k);
  };
  visit(source);
  const all = [...seen.values()].sort((a, b) => a.pos - b.pos);
  const wholes = all.filter((c) => c.whole);
  return all.filter((c) => c.whole || !wholes.some((w) => c.pos >= w.pos && c.end <= w.end));
}

function styleComments(text) {
  const out = [];
  const re = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\*[\s\S]*?\*\//g;
  for (let m; (m = re.exec(text)); ) if (m[0].startsWith("/*")) out.push({ pos: m.index, end: m.index + m[0].length });
  return out;
}

function commentsOf(file, text) {
  const found = STYLE.test(file) ? styleComments(text) : codeComments(file, text);
  return found.map((c) => ({ ...c, keep: !c.whole && DIRECTIVE.test(text.slice(c.pos, c.end)) }));
}

function strip(text, comments) {
  let out = text;
  for (const c of [...comments].reverse()) {
    if (c.keep) continue;
    let lineStart = out.lastIndexOf("\n", c.pos - 1) + 1;
    let lineEnd = out.indexOf("\n", c.end);
    if (lineEnd === -1) lineEnd = out.length;
    const before = out.slice(lineStart, c.pos);
    const after = out.slice(c.end, lineEnd);
    if (before.trim() === "" && after.trim() === "") {
      let cutEnd = Math.min(lineEnd + 1, out.length);
      const prev = lineStart === 0 ? "" : out.slice(out.lastIndexOf("\n", lineStart - 2) + 1, lineStart - 1);
      const nextEnd = out.indexOf("\n", cutEnd);
      const next = out.slice(cutEnd, nextEnd === -1 ? out.length : nextEnd);
      const opens = lineStart === 0 || prev.trim() === "" || /[{[(]$/.test(prev.trimEnd());
      if (opens && next.trim() === "" && cutEnd < out.length) cutEnd = nextEnd === -1 ? out.length : nextEnd + 1;
      out = out.slice(0, lineStart) + out.slice(cutEnd);
    } else if (after.trim() === "") {
      out = out.slice(0, c.pos).replace(/[ \t]+$/, "") + out.slice(lineEnd);
    } else {
      const left = out.slice(0, c.pos);
      const right = out.slice(c.end);
      const gap = /[ \t]$/.test(left) && /^[ \t]/.test(right) ? right.replace(/^[ \t]+/, "") : right;
      out = left + gap;
    }
  }
  return out.replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
}

function leaves(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const out = [];
  const visit = (node) => {
    const kids = node.getChildren(source);
    if (kids.length === 0) out.push(node.getText(source).trim());
    else for (const k of kids) visit(k);
  };
  visit(source);
  return out.join("\u0001");
}

function emit(file, text) {
  if (STYLE.test(file)) return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
  if (/\.d\.[cm]?ts$/.test(file)) return leaves(file, text);
  return ts.transpileModule(text, {
    fileName: file,
    compilerOptions: { removeComments: true, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, verbatimModuleSyntax: true },
  }).outputText;
}

function lineCount(text, c) {
  return text.slice(c.pos, c.end).split("\n").length;
}

function groupOf(file) {
  const m = /^(packages\/[^/]+|apps\/[^/]+)\//.exec(file);
  return m ? m[1] : file.split("/")[0];
}

function runStrip() {
  let files = 0;
  let removed = 0;
  const refused = [];
  for (const file of tracked()) {
    const path = join(ROOT, file);
    const text = readFileSync(path, "utf8");
    const comments = commentsOf(file, text);
    if (!comments.some((c) => !c.keep)) continue;
    const next = strip(text, comments);
    if (emit(file, text) !== emit(file, next)) {
      refused.push(file);
      continue;
    }
    writeFileSync(path, next);
    files += 1;
    removed += comments.filter((c) => !c.keep).length;
  }
  console.log(`stripped ${removed} comments in ${files} files`);
  if (refused.length) {
    console.log(`left alone, output would change (${refused.length}):`);
    for (const f of refused) console.log(`  ${f}`);
    process.exitCode = 1;
  }
}

function runCheck(verbose) {
  const groups = new Map();
  for (const file of tracked()) {
    const text = readFileSync(join(ROOT, file), "utf8");
    const g = groups.get(groupOf(file)) ?? { lines: 0, comment: 0, files: [] };
    groups.set(groupOf(file), g);
    g.lines += text.split("\n").length;
    const own = commentsOf(file, text).filter((c) => !c.keep);
    const n = own.reduce((sum, c) => sum + lineCount(text, c), 0);
    if (n) g.files.push([file, n]);
    g.comment += n;
  }
  let failed = false;
  for (const [name, g] of [...groups].sort()) {
    const allowed = Math.floor(g.lines * BUDGET_SHARE);
    const over = g.comment > allowed;
    failed ||= over;
    if (over || verbose) console.log(`${over ? "OVER" : "ok  "} ${name}: ${g.comment} comment lines, ${allowed} allowed (${g.lines} lines)`);
    if (over || verbose) for (const [f, n] of g.files.sort((a, b) => b[1] - a[1]).slice(0, over ? 30 : 5)) console.log(`       ${n}  ${f}`);
  }
  if (failed) {
    console.log("\nCode in this repo carries almost no comments (CLAUDE.md, Style). Delete them or move what matters into the package README.");
    process.exitCode = 1;
  }
}

const mode = process.argv[2];
if (mode === "strip") runStrip();
else if (mode === "check") runCheck(process.argv.includes("--verbose"));
else {
  console.log("usage: node scripts/comments.mjs strip | check [--verbose]");
  process.exitCode = 2;
}
