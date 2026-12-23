import type { BriefFinding, BriefIndex, GameBrief } from "@gen/spec";
import { readFor } from "./read";
import { BRIEF } from "./thresholds";
import { UNKNOWN, plural } from "./text";

const NOT_COMPARED = new Set<BriefFinding["kind"]>(["unused", "transport"]);

export function sharedSubject(f: BriefFinding, sourceKind: string | undefined): string | null {
  if (NOT_COMPARED.has(f.kind)) return null;
  if (f.kind === "boss") return "boss";
  if (f.kind === "deaths") return sourceKind ?? null;
  if (f.kind === "fault") return f.id.slice("fault:".length);
  if (f.kind === "performance" || f.kind === "first_minute") return "start and frames";
  return f.place.objective && f.place.objective !== UNKNOWN ? f.place.objective : null;
}

const KIND_OF_TABLE: Record<string, string> = { bosses: "boss", enemies: "enemy", vehicles: "vehicle", creatures: "creature", peds: "passer-by", objects: "object" };
const sourceKindOf = (f: BriefFinding) => KIND_OF_TABLE[f.place.subjectPath?.split("[")[0] ?? ""];

export function buildBriefIndex(briefs: readonly GameBrief[]): BriefIndex {
  const found = briefs.filter((b) => b.findings.length > 0);
  const serious = (b: GameBrief) => b.findings.filter((f) => f.serious).length;
  const games = found.map((b) => {
    const w = b.findings[0];
    return {
      game: b.game, title: b.title, sessions: b.sessions || b.automated, serious: serious(b), findings: b.findings.length,
      worst: w ? { id: w.id, kind: w.kind, title: w.title, hurt: w.hurt, of: w.of } : null,
    };
  }).sort((a, b) => b.serious - a.serious || (b.worst?.hurt ?? 0) - (a.worst?.hurt ?? 0) || (a.game < b.game ? -1 : 1));

  const groups = new Map<string, { kind: BriefFinding["kind"]; subject: string; rows: { b: GameBrief; f: BriefFinding }[] }>();
  for (const b of found) {
    if (b.sessions === 0) continue;
    for (const f of b.findings) {
      const subject = sharedSubject(f, sourceKindOf(f));
      if (subject === null) continue;
      const key = `${f.kind}|${subject}`;
      const g = groups.get(key) ?? { kind: f.kind, subject, rows: [] };
      g.rows.push({ b, f });
      groups.set(key, g);
    }
  }
  const across = [...groups.values()].flatMap((g) => {
    const ids = [...new Set(g.rows.map((r) => r.b.game))].sort();
    if (ids.length < BRIEF.acrossGames) return [];
    const objective = g.rows.some((r) => r.f.place.objective === g.subject) ? { objective: g.subject } : {};
    return [{
      kind: g.kind, subject: g.subject, games: ids,
      hurt: g.rows.reduce((n, r) => n + r.f.hurt, 0), of: g.rows.reduce((n, r) => n + r.f.of, 0),
      note: `The same kind of trouble in ${plural(ids.length, "game")} is more likely the engine than each game's content, whatever the single briefs say.`,
      read: readFor(g.kind, { ...objective, open: g.rows.every((r) => r.b.kind.startsWith("open_")) }),
    }];
  }).sort((a, b) => b.games.length - a.games.length || b.hurt - a.hurt || (`${a.kind}${a.subject}` < `${b.kind}${b.subject}` ? -1 : 1));
  const times = briefs.map((b) => b.generatedAt).filter((t) => t !== UNKNOWN).sort();
  return { v: 1, generatedAt: times[times.length - 1] ?? null, games, across };
}
