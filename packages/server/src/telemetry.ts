import { createHash, createHmac } from "node:crypto";
import { OBJECTIVES, TELEMETRY_ACTIONS as SPEC_TELEMETRY_ACTIONS, parseTelemetryBatch, type TelemetryBatch } from "@gen/spec";
import type { ApiContext, ServerDeps } from "./deps";
import { HttpError } from "./errors";
import { LIMITS, clientIp, readJson } from "./http";
import { COUNTER_TTL_SECONDS, dayKey } from "./util";

const DAY_MS = 86_400_000;

export const GAME_CACHE = {
  max: 2_000,
  existsMs: 60 * 60_000,
  missingMs: 60_000,
};

type Known = { version: number | null; published: boolean; until: number };

export function keyedHash(salt: string, parts: readonly string[]): string {
  return createHmac("sha256", salt).update(parts.join("|")).digest("hex").slice(0, 24);
}

export function batchShapeOk(batch: TelemetryBatch): boolean {
  let begins = 0;
  let ends = 0;
  for (const ev of batch.ev) {
    if (ev.e === "begin") begins++;
    else if (ev.e === "end") ends++;
  }
  return begins <= (batch.seq === 0 ? 1 : 0) && ends <= 1;
}

export function senderHash(ip: string, day: string, salt: string): string {
  return createHash("sha256").update(`${ip}|${day}|${salt}`).digest("hex").slice(0, 16);
}

export const TELEMETRY_ACTIONS: ReadonlySet<string> = new Set(SPEC_TELEMETRY_ACTIONS);

export function batchInVocabulary(batch: TelemetryBatch): boolean {
  for (const ev of batch.ev) {
    const k = (ev as { k?: unknown }).k;
    if (k !== undefined && !(typeof k === "string" && Object.hasOwn(OBJECTIVES, k))) return false;
  }
  for (const a of Object.keys(batch.acts ?? {})) if (!TELEMETRY_ACTIONS.has(a)) return false;
  for (const a of batch.rebound ?? []) if (!TELEMETRY_ACTIONS.has(a)) return false;
  return true;
}

export function createTelemetryRoute(deps: Pick<ServerDeps, "config" | "storage">) {
  const { config, storage } = deps;
  const known = new Map<string, Known>();
  const salts = new Map<string, Promise<string>>();

  function daySalt(day: string): Promise<string> {
    const hit = salts.get(day);
    if (hit) return hit;
    const value = storage.getOrCreateDailySecret(day).then((secret) =>
      createHash("sha256").update(`${secret}|${config.telemetrySalt ?? ""}`).digest("hex"),
    );
    value.catch(() => {
      if (salts.get(day) === value) salts.delete(day);
    });
    if (salts.size >= 2) for (const d of [...salts.keys()].sort().slice(0, salts.size - 1)) salts.delete(d);
    salts.set(day, value);
    return value;
  }

  function remember(id: string, entry: Omit<Known, "until">, now: number): Known {
    known.delete(id);
    if (known.size >= GAME_CACHE.max) known.delete(known.keys().next().value!);
    const k = { ...entry, until: now + (entry.version === null ? GAME_CACHE.missingMs : GAME_CACHE.existsMs) };
    known.set(id, k);
    return k;
  }

  async function gameState(id: string, fresh: boolean, now: number): Promise<Known> {
    const hit = known.get(id);
    if (hit && hit.until > now && !fresh) return hit;
    const game = await storage.getGame(id);
    return remember(id, { version: game ? game.version : null, published: !!game?.published }, now);
  }

  async function countOrRefuse(name: string, max: number): Promise<void> {
    const n = await storage.addToCounter(name, 1, COUNTER_TTL_SECONDS);
    if (n > max) throw new HttpError(429, "rate_limited", "Too many play reports today.");
  }

  return async function postTelemetry(request: Request, ctx: ApiContext | undefined): Promise<Response> {
    if (!config.telemetry) return noContent();
    const body = await readJson(request, LIMITS.telemetry);
    const batch = parseTelemetryBatch(body);
    if (!batch || !batchInVocabulary(batch) || !batchShapeOk(batch)) throw new HttpError(400, "invalid_telemetry", "That play report is not in the expected format.");
    if (batch.gv === 0) return noContent();

    const now = Date.now();
    const day = dayKey(now);
    try {
      const ip = clientIp(config, request, ctx?.clientIp);
      const daySaltValue = await daySalt(day);
      const sender = senderHash(ip, day, daySaltValue);
      await countOrRefuse(`tel#${sender}#${day}`, config.telemetryMaxPerSenderPerDay);

      let game = await gameState(batch.g, false, now);
      if (game.version !== null && batch.gv > game.version) game = await gameState(batch.g, true, now);
      if (game.version === null || batch.gv > game.version) throw new HttpError(404, "unknown_game", "That game does not exist.");
      if (!game.published) return noContent();

      const auto = batch.auto === true;
      const kind = auto ? "a" : "h";
      const mark = (salt: string) => `telok#${keyedHash(salt, [batch.g, kind, batch.s])}`;
      const markNow = mark(daySaltValue);
      let newSender = false;
      if (batch.seq === 0) {
        if ((await storage.getCounter(markNow)) > 0) return noContent();
        const n = await storage.addToCounter(`telses#${keyedHash(daySaltValue, [sender, batch.g, day, kind])}`, 1, COUNTER_TTL_SECONDS);
        if (n > (auto ? config.telemetryMaxAutoSessionsPerSenderPerGamePerDay : config.telemetryMaxSessionsPerSenderPerGamePerDay)) return noContent();
        newSender = !auto && n === 1;
      } else {
        if ((await storage.getCounter(markNow)) <= 0 && (await storage.getCounter(mark(await daySalt(dayKey(now - DAY_MS))))) <= 0) return noContent();
        if ((await storage.addToCounter(`telsq#${keyedHash(daySaltValue, [batch.g, kind, batch.s, String(batch.seq)])}`, 1, COUNTER_TTL_SECONDS)) > 1) return noContent();
      }

      if ((await storage.addToCounter(`telg#${batch.g}#${day}#b`, 1, COUNTER_TTL_SECONDS)) > config.telemetryMaxBatchesPerGamePerDay) return noContent();
      if (batch.seq === 0) {
        const sessions = await storage.addToCounter(`telg#${batch.g}#${day}#${kind}`, 1, COUNTER_TTL_SECONDS);
        if (sessions > (auto ? config.telemetryMaxAutoSessionsPerGamePerDay : config.telemetryMaxSessionsPerGamePerDay)) return noContent();
      }

      await countOrRefuse(`telall#${day}`, config.telemetryMaxPerDay);
      if (batch.seq === 0 && (await storage.addToCounter(markNow, 1, COUNTER_TTL_SECONDS)) > 1) return noContent();
      await storage.putTelemetry(batch, now, newSender ? { newSender: true } : undefined);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const e = err as { name?: string; message?: string };
      console.error(`[gen/server] telemetry storage failed: ${e?.name ?? "Error"}: ${e?.message ?? String(err)}`);
      throw new HttpError(503, "unavailable", "Play reports cannot be stored right now.");
    }
    return noContent();
  };
}

function noContent(): Response {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
