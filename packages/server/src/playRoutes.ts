import type { PlayDataGameResponse, PlayDataGameRow, PlayDataListResponse } from "@gen/spec";
import type { Config } from "./config";
import type { ServerDeps } from "./deps";
import { HttpError, notFound } from "./errors";
import { json } from "./http";
import { PLAY_GAME_DOC, PLAY_INDEX_DOC, PLAY_PROBE_DOC } from "./storage/types";
import type { TelemetryCountsReader } from "./telemetry";
import { ID_RE } from "./util";

type Doc = Record<string, unknown>;

export function assertFeedbackKey(config: Pick<Config, "feedbackKey">, request: Request, url: URL, message: string): void {
  if (!config.feedbackKey) return;
  const given = (request.headers.get("x-feedback-key") ?? url.searchParams.get("key") ?? "").trim().toLowerCase();
  if (given !== config.feedbackKey.toLowerCase()) throw new HttpError(401, "unauthorized", message);
}

function asDoc(value: unknown): Doc | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Doc) : null;
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const time = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

function gameRow(value: unknown): PlayDataGameRow | null {
  const row = asDoc(value);
  if (!row || typeof row.id !== "string" || !ID_RE.test(row.id)) return null;
  return {
    id: row.id,
    title: text(row.title),
    thumbUrl: text(row.thumbUrl),
    version: count(row.version),
    sessions: count(row.sessions),
    people: count(row.people),
    automated: count(row.automated),
    wins: count(row.wins),
    minutes: count(row.minutes),
    findings: count(row.findings),
    serious: count(row.serious),
    worst: text(row.worst) || null,
    updated: text(row.updated),
  };
}

export function createPlayRoutes(deps: Pick<ServerDeps, "config" | "storage">, readCounts: TelemetryCountsReader) {
  const { config, storage } = deps;
  const assertKey = (request: Request, url: URL) => assertFeedbackKey(config, request, url, "The play data needs its key.");

  async function listPlayData(request: Request, url: URL): Promise<Response> {
    assertKey(request, url);
    const [indexDoc, probeDoc, counts] = await Promise.all([storage.getPrivateDoc(PLAY_INDEX_DOC), storage.getPrivateDoc(PLAY_PROBE_DOC), readCounts()]);
    const index = asDoc(indexDoc);
    const rows = Array.isArray(index?.games) ? index.games : [];
    const body: PlayDataListResponse = {
      at: time(index?.at),
      games: rows.map(gameRow).filter((row) => row !== null),
      index: asDoc(index?.index),
      probe: asDoc(asDoc(probeDoc)?.probe),
      ...(counts ? { counts } : {}),
    };
    return json(200, body);
  }

  async function getPlayData(id: string, request: Request, url: URL): Promise<Response> {
    assertKey(request, url);
    const game = ID_RE.test(id) ? await storage.getGame(id) : null;
    if (!game) throw notFound("That game does not exist.");
    const doc = asDoc(await storage.getPrivateDoc(PLAY_GAME_DOC(game.id)));
    const body: PlayDataGameResponse = {
      game: { id: game.id, title: game.title, thumbUrl: game.thumbUrl, version: game.version },
      at: time(doc?.at),
      summary: asDoc(doc?.summary),
      traces: asDoc(doc?.traces),
      brief: asDoc(doc?.brief),
      briefMarkdown: text(doc?.briefMarkdown) || null,
    };
    return json(200, body);
  }

  return { listPlayData, getPlayData };
}
