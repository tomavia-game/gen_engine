import type { BriefIndex, GameBrief } from "@gen/spec";
import { BRIEF } from "./thresholds";

export const ISSUE_LABEL = "play-data";

export interface ExistingIssue {
  number: number;
  state: "open" | "closed";
  title: string;
  body: string;
}

export type IssueOp =
  | { op: "create"; game: string; title: string; body: string; label: string }
  | { op: "update"; game: string; number: number; title: string; body: string }
  | { op: "reopen"; game: string; number: number; title: string; body: string; comment: string }
  | { op: "close"; game: string; number: number; comment: string };

const MARKER = /<!-- play-data:([A-Za-z0-9_-]{1,48}) findings:([^\s>]*) -->/;

export function issueMarker(game: string, findings: readonly string[]): string {
  return `<!-- play-data:${game} findings:${[...findings].sort().join(",")} -->`;
}

export function readMarker(body: string): { game: string; findings: string[] } | null {
  const m = MARKER.exec(body);
  return m ? { game: m[1]!, findings: m[2] ? m[2].split(",") : [] } : null;
}

const sameText = (a: string, b: string) => a.replace(/\r\n/g, "\n").trim() === b.replace(/\r\n/g, "\n").trim();

export function planIssues(index: BriefIndex, briefs: Map<string, { brief: GameBrief; markdown: string }>, existing: readonly ExistingIssue[]): IssueOp[] {
  const byGame = new Map<string, ExistingIssue[]>();
  for (const i of [...existing].sort((a, b) => b.number - a.number)) {
    const game = readMarker(i.body)?.game;
    if (game) byGame.set(game, [...(byGame.get(game) ?? []), i]);
  }
  const ops: IssueOp[] = [];
  const serious = new Set<string>();
  for (const { game } of index.games) {
    const b = briefs.get(game);
    const ids = b?.brief.findings.filter((f) => f.serious).map((f) => f.id) ?? [];
    if (!b || !ids.length) continue;
    serious.add(game);
    const title = `Play data: ${b.brief.title} (${game})`;
    const body = `${issueMarker(game, ids)}\n${b.markdown}`;
    const mine = byGame.get(game) ?? [];
    const open = mine.find((i) => i.state === "open");
    if (open) {
      if (!sameText(open.body, body) || open.title !== title) ops.push({ op: "update", game, number: open.number, title, body });
      continue;
    }
    const closed = mine[0];
    if (!closed) {
      ops.push({ op: "create", game, title, body, label: ISSUE_LABEL });
      continue;
    }
    const seen = new Set(mine.flatMap((i) => readMarker(i.body)!.findings));
    const fresh = ids.filter((id) => !seen.has(id));
    if (fresh.length) {
      ops.push({ op: "reopen", game, number: closed.number, title, body, comment: `New since this was closed: ${fresh.map((id) => `\`${id}\``).join(", ")}.` });
    }
  }
  for (const [game, mine] of [...byGame].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (serious.has(game)) continue;
    for (const i of mine) if (i.state === "open") ops.push({ op: "close", game, number: i.number, comment: "The current play data holds no serious finding for this game any more, so this is closed." });
  }
  return ops.slice(0, BRIEF.maxIssueOps);
}
