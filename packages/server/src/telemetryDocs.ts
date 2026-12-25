import { parseGameSummary, parseGameTraces, parseProbeFile, type BriefIndex, type GameBrief, type GameSummary, type GameTraces, type PlayDataGameRow } from "@gen/spec";
import { PLAY_GAME_DOC, PLAY_INDEX_DOC, PLAY_PROBE_DOC, type Storage, type StoredGame } from "./storage/types";
import type { ExportFsLike } from "./telemetryExport";

const GAME_PATH = /^(?:games|traces|briefs)\/([a-z0-9]{8,32})\.(?:json|md)$/;
const GAME_FILE = /^([a-z0-9]{8,32})\.json$/;

export interface PlayBrief {
  brief: GameBrief;
  markdown: string;
}

export interface PlayBriefs {
  briefs: ReadonlyMap<string, PlayBrief>;
  index: BriefIndex;
}

export function buildPlayGameDoc(at: number, file: GameSummary, traces: GameTraces | null, brief: PlayBrief | null = null) {
  const { acc: _acc, ...summary } = file;
  return { v: 1 as const, at, summary, traces, brief: brief?.brief ?? null, briefMarkdown: brief?.markdown ?? null };
}

export function playGameRow(game: StoredGame, file: GameSummary, brief: GameBrief | null = null): PlayDataGameRow {
  const findings = brief?.findings ?? [];
  return {
    id: game.id, title: game.title, thumbUrl: game.thumbUrl, version: game.version,
    sessions: file.fared.sessions, people: file.fared.people ?? 0, automated: file.automated?.sessions ?? 0,
    wins: file.fared.wins, minutes: file.fared.minutes,
    findings: findings.length, serious: findings.filter((f) => f.serious).length, worst: findings[0]?.title ?? null, updated: file.generatedAt,
  };
}

async function readAs<T>(fs: ExportFsLike, path: string, parse: (value: unknown) => T | null): Promise<T | null> {
  const text = await fs.read(path);
  if (text === null) return null;
  try {
    return parse(JSON.parse(text));
  } catch {
    return null;
  }
}

export interface PlayDocsInput {
  storage: Pick<Storage, "getGame">;
  fs: ExportFsLike;
  dir: string;
  wrote: readonly string[];
  at: number;
  docs: { putDoc(name: string, value: unknown): void; deleteDoc(name: string): void };
  briefs?: PlayBriefs | null;
}

export async function recordPlayDocs({ storage, fs, dir, wrote, at, docs, briefs }: PlayDocsInput): Promise<void> {
  const written = new Set(wrote.flatMap((f) => GAME_PATH.exec(f)?.[1] ?? []));
  if (written.size || wrote.includes("briefs/index.json")) {
    const games: PlayDataGameRow[] = [];
    for (const name of (await fs.list(`${dir}/games`)).sort()) {
      const id = GAME_FILE.exec(name)?.[1];
      const file = id ? await readAs(fs, `${dir}/games/${name}`, parseGameSummary) : null;
      if (!id || !file) continue;
      const game = await storage.getGame(id);
      const brief = briefs?.briefs.get(id) ?? null;
      if (game) games.push(playGameRow(game, file, brief?.brief ?? null));
      if (!written.has(id)) continue;
      if (game) docs.putDoc(PLAY_GAME_DOC(id), buildPlayGameDoc(at, file, await readAs(fs, `${dir}/traces/${name}`, parseGameTraces), brief));
      else docs.deleteDoc(PLAY_GAME_DOC(id));
    }
    docs.putDoc(PLAY_INDEX_DOC, { v: 1, at, games, index: briefs?.index ?? null });
  }
  if (wrote.includes("probe.json")) {
    const probe = await readAs(fs, `${dir}/probe.json`, parseProbeFile);
    if (probe) docs.putDoc(PLAY_PROBE_DOC, { v: 1, at, probe });
  }
}
