import { execFileSync } from "node:child_process";
import { parseGameBrief, type BriefIndex, BriefIndex as BriefIndexSchema } from "@gen/spec";
import { ISSUE_LABEL, planIssues, type ExistingIssue, type IssueOp, type WrittenBrief } from "../src/brief";
import { Args, fromCaller, main } from "./args";
import { diskFs } from "./files";

const USAGE = "usage: pnpm --filter @gen/telemetry issues [--dir telemetry] [--dry-run]";
const REPO_API = "repos/{owner}/{repo}";

function gh<T>(path: string, method = "GET", body?: unknown): T {
  const out = execFileSync("gh", ["api", path, "--method", method, ...(body === undefined ? [] : ["--input", "-"])], {
    encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"], ...(body === undefined ? {} : { input: JSON.stringify(body) }),
  });
  return (out.trim() ? JSON.parse(out) : null) as T;
}

function existingIssues(): ExistingIssue[] {
  const out: ExistingIssue[] = [];
  for (let page = 1; page <= 20; page++) {
    const rows = gh<{ number: number; state: string; title: string; body: string | null; pull_request?: unknown }[]>(`${REPO_API}/issues?labels=${ISSUE_LABEL}&state=all&per_page=100&page=${page}`);
    for (const r of rows) if (!r.pull_request) out.push({ number: r.number, state: r.state === "open" ? "open" : "closed", title: r.title, body: r.body ?? "" });
    if (rows.length < 100) return out;
  }
  throw new Error("there are more play-data issues than this command reads, so it cannot rule out a duplicate");
}

function ensureLabel(): void {
  const labels = gh<{ name: string }[]>(`${REPO_API}/labels?per_page=100`);
  if (labels.some((l) => l.name === ISSUE_LABEL)) return;
  try {
    gh(`${REPO_API}/labels/${ISSUE_LABEL}`);
  } catch {
    gh(`${REPO_API}/labels`, "POST", { name: ISSUE_LABEL, color: "1d76db", description: "What recorded play says is wrong with a game" });
  }
}

function apply(op: IssueOp): void {
  if (op.op === "create") {
    gh(`${REPO_API}/issues`, "POST", { title: op.title, body: op.body, labels: [op.label] });
    return;
  }
  const issue = `${REPO_API}/issues/${op.number}`;
  if (op.op === "update") gh(issue, "PATCH", { title: op.title, body: op.body });
  if (op.op === "reopen") {
    gh(issue, "PATCH", { state: "open", title: op.title, body: op.body });
    gh(`${issue}/comments`, "POST", { body: op.comment });
  }
  if (op.op === "close") {
    gh(`${issue}/comments`, "POST", { body: op.comment });
    gh(issue, "PATCH", { state: "closed" });
  }
}

const describe = (op: IssueOp) => (op.op === "create" ? `create an issue for ${op.game}: ${op.title}` : `${op.op} issue ${op.number} of ${op.game}`);

async function readIndex(dir: string): Promise<BriefIndex | null> {
  const text = await diskFs.read(`${dir}/briefs/index.json`);
  if (text === null) return null;
  const r = BriefIndexSchema.safeParse(JSON.parse(text));
  if (!r.success) throw new Error(`${dir}/briefs/index.json is not an index of briefs`);
  return r.data;
}

await main(USAGE, async () => {
  const args = new Args(process.argv.slice(2), ["dry-run"], ["dir"]);
  const dir = args.path("dir") ?? fromCaller("telemetry");
  const index = await readIndex(dir);
  if (!index) {
    console.log("notice: there are no briefs yet, so no issue was touched");
    return 0;
  }
  const briefs = new Map<string, WrittenBrief>();
  for (const { game } of index.games) {
    const json = await diskFs.read(`${dir}/briefs/${game}.json`);
    const markdown = await diskFs.read(`${dir}/briefs/${game}.md`);
    const brief = json === null ? null : parseGameBrief(JSON.parse(json));
    if (!brief || markdown === null) throw new Error(`the brief of ${game} is in the index but cannot be read; no issue was touched`);
    briefs.set(game, { brief, markdown });
  }
  const ops = planIssues(index, briefs, existingIssues());
  if (args.has("dry-run")) {
    console.log(ops.length ? ops.map((op) => `would ${describe(op)}`).join("\n") : "nothing to do");
    return 0;
  }
  if (ops.some((op) => op.op === "create")) ensureLabel();
  let failed = 0;
  for (const op of ops) {
    try {
      apply(op);
      console.log(`notice: ${describe(op)}`);
    } catch (err) {
      failed++;
      console.log(`warning: could not ${describe(op)}: ${(err instanceof Error ? err.message : String(err)).split("\n")[0]}`);
    }
  }
  console.log(`notice: ${ops.length - failed} of ${ops.length} issue changes made for ${index.games.length} games with a finding`);
  return failed ? 1 : 0;
});
