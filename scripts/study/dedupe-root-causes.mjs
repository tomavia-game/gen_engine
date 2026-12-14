#!/usr/bin/env node
/**
 * Merge duplicate entries of docs/study/ROOT-CAUSES.md.
 *
 * Stream J collected one entry per issue (with a "- **Rule:**" line) and the streams' own entries
 * were merged beside them, so some issue numbers appear twice. For each issue number that appears
 * more than once this keeps J's entry (the one with a Rule line; the first one when none or several
 * have it), carries over the Fix and Check text of the other entries that J's lacks (a missing
 * field is added before the "Round C" line; a field J has gets " Also: <text>" when the text is
 * not already in it), and drops the other entries. Entries without an issue number are not touched.
 *
 *   node scripts/study/dedupe-root-causes.mjs [--dry-run] [path]
 *
 * --dry-run prints what it would do and writes nothing.
 */
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const path = args.find((a) => !a.startsWith("--")) ?? "docs/study/ROOT-CAUSES.md";
const text = readFileSync(path, "utf8");

// Split into blocks: each starts at a "## " or "### " heading (the preamble is the first block).
const lines = text.split("\n");
const blocks = [];
let cur = { head: "", lines: [] };
for (const l of lines) {
  if (/^#{2,3} /.test(l)) {
    blocks.push(cur);
    cur = { head: l, lines: [l] };
  } else cur.lines.push(l);
}
blocks.push(cur);

const issueOf = (b) => /^### #(\d+)\b/.exec(b.head)?.[1];
const fieldRe = (name) => new RegExp(`^- \\*\\*${name}:\\*\\* ?`);
const field = (b, name) => b.lines.find((l) => fieldRe(name).test(l));
const textOf = (line, name) => line.replace(fieldRe(name), "").trim();

const groups = new Map();
blocks.forEach((b, i) => {
  const n = issueOf(b);
  if (n) (groups.get(n) ?? groups.set(n, []).get(n)).push(i);
});

const drop = new Set();
const report = [];
for (const [n, idx] of groups) {
  if (idx.length < 2) continue;
  const withRule = idx.filter((i) => field(blocks[i], "Rule"));
  const keep = withRule[0] ?? idx[0];
  const kept = blocks[keep];
  const notes = [`#${n}: keep "${kept.head.slice(4, 90)}"${withRule.length === 1 ? " (has the Rule line)" : withRule.length ? " (several have a Rule line: the first)" : " (none has a Rule line: the first)"}`];
  for (const i of idx) {
    if (i === keep) continue;
    const other = blocks[i];
    for (const name of ["Fix", "Check"]) {
      const theirs = field(other, name);
      if (!theirs) continue;
      const t = textOf(theirs, name);
      const mine = field(kept, name);
      if (!mine) {
        const at = kept.lines.findIndex((l) => fieldRe("Round C").test(l));
        kept.lines.splice(at < 0 ? kept.lines.length : at, 0, `- **${name}:** ${t}`);
        notes.push(`  ${name}: added from the other entry`);
      } else if (!textOf(mine, name).includes(t)) {
        kept.lines[kept.lines.indexOf(mine)] = `${mine.trimEnd()} Also: ${t}`;
        notes.push(`  ${name}: other entry's text appended`);
      }
    }
    drop.add(i);
    notes.push(`  drop "${other.head.slice(4, 90)}"`);
  }
  report.push(notes.join("\n"));
}

const out = blocks.filter((_, i) => !drop.has(i)).flatMap((b) => b.lines).join("\n");
console.log(report.length ? report.join("\n") : "no duplicate issue numbers");
console.log(`${drop.size} entries ${dry ? "would be" : ""} dropped`.replace("  ", " "));
if (!dry && drop.size) writeFileSync(path, out);
