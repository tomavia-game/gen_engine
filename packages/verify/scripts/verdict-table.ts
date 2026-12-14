/**
 * How often the human stage's verdict is each kind over stored regional games, at three difficulties (stream G).
 *   pnpm --filter @gen/verify exec tsx scripts/verdict-table.ts --list               candidate games after dedupe
 *   pnpm --filter @gen/verify exec tsx scripts/verdict-table.ts [--every=k] [--offset=o] [--limit=n]
 *   pnpm --filter @gen/verify exec tsx scripts/verdict-table.ts --summarize out.jsonl   summary from earlier lines
 * Games: smoke results (every folder), study bundles, verify's dynamic fixtures and the two regional spec fixtures;
 * open worlds are skipped and identical specs (ignoring meta.difficulty) are measured once. Prints one JSON line per
 * (game, difficulty), games one at a time, then a summary.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";
import { parseSpec, type Difficulty, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../src/pipeline";

const ROOT = new URL("../../../", import.meta.url).pathname;
const DIFFS: Difficulty[] = ["relaxed", "standard", "tough"];
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];

const walk = (dir: string): string[] => {
  let out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out = out.concat(walk(p));
    else if (n.endsWith(".json")) out.push(p);
  }
  return out;
};

function candidates(): { name: string; spec: GameSpec }[] {
  const files = [
    ...walk(join(ROOT, "packages/pipeline/smoke-results")),
    ...readdirSync(join(ROOT, "docs/study")).flatMap((d) => {
      const b = join(ROOT, "docs/study", d, "bundles");
      try { return walk(b); } catch { return []; }
    }),
    ...walk(join(ROOT, "packages/verify/src/dynamic")).filter((f) => f.includes("/fixtures/")),
  ].map((f) => relative(ROOT, f)).sort();
  const seen = new Set<string>();
  const out: { name: string; spec: GameSpec }[] = [];
  const add = (name: string, spec: GameSpec) => {
    if (spec.open) return;
    // Compared without the difficulty: the same game made at another difficulty is one game here.
    const c = { ...structuredClone(spec), meta: { ...spec.meta, difficulty: undefined } };
    const h = createHash("sha1").update(JSON.stringify(c)).digest("hex");
    if (seen.has(h)) return;
    seen.add(h);
    out.push({ name, spec });
  };
  for (const name of ["side_emberwake", "top_lanternfox"]) add(`fixture:${name}`, FIXTURES[name]!);
  for (const f of files) {
    try {
      const raw = JSON.parse(readFileSync(join(ROOT, f), "utf8"));
      const s = raw.spec ?? raw.bundle?.spec ?? raw.result?.spec ?? raw;
      if (!s || typeof s !== "object" || !s.meta) continue;
      add(f, parseSpec(s));
    } catch {
      // Not a spec (summaries, probes) or a spec that no longer parses: skipped.
    }
  }
  return out;
}

interface BossRow { ref: string; verdict: string; steered: boolean; mult: Record<string, number>; wonShare: number; tries: number; judged?: number; issue?: string; cut?: string }
interface Row { game: string; difficulty: Difficulty; verdict: string; ok: boolean; bosses: BossRow[]; humanErrors: string[]; errors?: string[]; error?: string; ms: number }

const cutOf = (m: string) =>
  /all its \d+ rounds/.test(m) ? "rounds" : /changed nothing in how the fights went/.test(m) ? "stall"
    : /budget of simulated fighting time/.test(m) ? "purse" : /clock/i.test(m) ? "clock" : "other";

async function measure(name: string, base: GameSpec, difficulty: Difficulty): Promise<Row> {
  const spec = structuredClone(base);
  spec.meta.difficulty = difficulty;
  const t = performance.now();
  try {
    const { report } = await verify(spec);
    const h = report.human;
    const human = report.issues.filter((i) => i.code.startsWith("human."));
    const bosses: BossRow[] = (h?.bosses ?? []).map((b) => {
      const mult: Record<string, number> = {};
      for (const [k, v] of Object.entries(report.balance)) if (k.startsWith(`${b.ref}.`)) mult[k.slice(b.ref.length + 1)] = v as number;
      const row: BossRow = { ref: b.ref, verdict: b.verdict, steered: Object.values(mult).some((v) => v !== 1), mult, wonShare: b.wonShare, tries: b.tries, judged: b.judged };
      if (b.verdict === "unproven") {
        const m = human.find((i) => (i.code === "human.unproven" || i.code.startsWith("human.boss_")) && i.message.includes(b.ref));
        if (m) { row.issue = `${m.code}: ${m.message}`; row.cut = cutOf(m.message); }
      }
      return row;
    });
    return { game: name, difficulty, verdict: h?.verdict ?? (report.ok ? "no-human-report" : "verify-failed"), ok: report.ok, bosses,
      humanErrors: human.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code),
      errors: [...new Set(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code))], ms: Math.round(performance.now() - t) };
  } catch (e) {
    return { game: name, difficulty, verdict: "crash", ok: false, bosses: [], humanErrors: [], error: String((e as Error)?.stack ?? e).slice(0, 400), ms: Math.round(performance.now() - t) };
  }
}

function summarize(rows: Row[]) {
  const KINDS = ["ok (not steered)", "ok (steered)", "trivial", "unproven", "hard"] as const;
  const kind = (b: BossRow) => (b.verdict === "ok" ? (b.steered ? "ok (steered)" : "ok (not steered)") : b.verdict);
  console.log(`\n## Summary (${new Set(rows.map((r) => r.game)).size} games)\n`);
  console.log(`| Difficulty | Games | Bosses | ${KINDS.join(" | ")} | Game verdicts | Errors |`);
  console.log(`|---|---|---|${KINDS.map(() => "---").join("|")}|---|---|`);
  for (const d of DIFFS) {
    const rs = rows.filter((r) => r.difficulty === d);
    const bs = rs.flatMap((r) => r.bosses);
    const gv: Record<string, number> = {};
    for (const r of rs) gv[r.verdict] = (gv[r.verdict] ?? 0) + 1;
    const errs: Record<string, number> = {};
    for (const r of rs) for (const c of r.humanErrors) errs[c] = (errs[c] ?? 0) + 1;
    console.log(`| ${d} | ${rs.length} | ${bs.length} | ${KINDS.map((k) => bs.filter((b) => kind(b) === k).length).join(" | ")} | ${Object.entries(gv).map(([k, v]) => `${k} ${v}`).join(", ")} | ${Object.entries(errs).map(([k, v]) => `${k} ${v}`).join(", ") || "-"} |`);
  }
  console.log(`\n## Unproven bosses\n`);
  console.log("| Game | Difficulty | Boss | Won share | Usual try | Judged seeds | Multipliers | Cut by | Issue |");
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) for (const b of r.bosses) if (b.verdict === "unproven")
    console.log(`| ${r.game} | ${r.difficulty} | ${b.ref} | ${Math.round(b.wonShare * 100)}% | ${b.tries} | ${b.judged ?? "-"} | ${Object.entries(b.mult).map(([k, v]) => `${k} x${v}`).join(", ") || "x1"} | ${b.cut ?? "-"} | ${(b.issue ?? "(no matching issue)").replace(/\|/g, "/")} |`);
  const bad = rows.filter((r) => r.error || r.verdict === "verify-failed" || r.verdict === "no-human-report");
  if (bad.length) {
    console.log(`\n## Odd rows\n`);
    for (const r of bad) console.log(`- ${r.game} ${r.difficulty}: ${r.verdict}${r.errors?.length ? ` (${r.errors.join(", ")})` : ""}${r.error ? ` ${r.error.split("\n")[0]}` : ""}`);
  }
}

const sumFile = arg("summarize");
if (sumFile) {
  summarize(readFileSync(sumFile, "utf8").split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Row));
} else {
  const all = candidates();
  if (process.argv.includes("--list")) {
    all.forEach((g, i) => console.log(`${i} ${g.name}`));
    console.log(`${all.length} regional games after dedupe`);
  } else {
    const every = Number(arg("every") ?? 1), offset = Number(arg("offset") ?? 0), limit = Number(arg("limit") ?? Infinity);
    // --stride=k orders every game as offsets 0, k, 2k, ..., then 1, k+1, ...: a run stopped early has still measured a
    // deterministic every-k-th sample of the sorted list.
    const stride = Number(arg("stride") ?? 0);
    const order = stride > 1 ? Array.from({ length: stride }, (_, o) => all.filter((_, i) => i % stride === o)).flat() : all;
    const only = arg("only")?.split(",");
    const picked = order.filter((g) => !only || only.includes(g.name)).filter((_, i) => stride > 1 || i % every === offset % every).slice(0, limit);
    console.error(`measuring ${picked.length} of ${all.length} games (every ${every}, offset ${offset}, stride ${stride})`);
    const rows: Row[] = [];
    for (const g of picked) for (const d of DIFFS) {
      const r = await measure(g.name, g.spec, d);
      rows.push(r);
      console.log(JSON.stringify(r));
    }
    summarize(rows);
  }
}
